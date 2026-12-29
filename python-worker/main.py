import logging
import os
import time
import uuid
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row


ROOT_DIR = Path(__file__).resolve().parents[1]

# Load environment before importing modules that read B2 credentials.
load_dotenv(ROOT_DIR / ".env")
load_dotenv(ROOT_DIR / ".env.local", override=True)

from b2_storage import delete_file, delete_processing_images
from pdf_processor import process_pdf_job
import ai_client
import mcq_pipeline


def configure_logging() -> None:
    logging.basicConfig(
        level=os.getenv("WORKER_LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )


logger = logging.getLogger("prepghor-worker")


def get_database_url() -> str:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("Missing environment variable: DATABASE_URL")

    # Prisma uses schema=public in some connection URLs.
    # It is a Prisma parameter, not a libpq connection parameter.
    parts = urlsplit(database_url)
    query = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if key != "schema"
    ]

    return urlunsplit(
        (
            parts.scheme,
            parts.netloc,
            parts.path,
            urlencode(query),
            parts.fragment,
        )
    )


def connect_database() -> psycopg.Connection:
    conn = psycopg.connect(
        get_database_url(),
        row_factory=dict_row,
        connect_timeout=15,
        autocommit=True,
    )
    # Prisma stores UTC in timestamp-without-time-zone columns.
    conn.execute("SET TIME ZONE 'UTC'")
    return conn


def claim_next_job(
    conn: psycopg.Connection,
    lock_timeout_seconds: int,
):
    with conn.transaction():
        # Mark exhausted queued/stale jobs as failed.
        conn.execute(
            '''
            UPDATE "PdfProcessingJob"
            SET
                "status" = 'FAILED',
                "error" = COALESCE(
                    "error",
                    'Worker stopped before completing the maximum attempts.'
                ),
                "lockedAt" = NULL,
                "workerToken" = NULL,
                "updatedAt" = NOW()
            WHERE
                "attempts" >= "maxAttempts"
                AND (
                    "status" = 'QUEUED'
                    OR (
                        "status" = 'PROCESSING'
                        AND "lockedAt" < NOW() - (%s * INTERVAL '1 second')
                    )
                )
            ''',
            (lock_timeout_seconds,),
        )

        job = conn.execute(
            '''
            SELECT
                "id",
                "bookId",
                "uploadSessionId",
                "sourcePdfKey",
                "previousPdfKey",
                "obsoleteImageKeys",
                "attempts",
                "maxAttempts"
            FROM "PdfProcessingJob"
            WHERE
                "attempts" < "maxAttempts"
                AND (
                    (
                        "status" = 'QUEUED'
                        AND "nextTryAt" <= NOW()
                    )
                    OR (
                        "status" = 'PROCESSING'
                        AND "lockedAt" IS NOT NULL
                        AND "lockedAt" < NOW() - (%s * INTERVAL '1 second')
                    )
                )
            ORDER BY "nextTryAt" ASC, "createdAt" ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
            ''',
            (lock_timeout_seconds,),
        ).fetchone()

        if not job:
            return None

        worker_token = str(uuid.uuid4())

        claimed = conn.execute(
            '''
            UPDATE "PdfProcessingJob"
            SET
                "status" = 'PROCESSING',
                "attempts" = "attempts" + 1,
                "lockedAt" = NOW(),
                "workerToken" = %s,
                "startedAt" = COALESCE("startedAt", NOW()),
                "error" = NULL,
                "updatedAt" = NOW()
            WHERE "id" = %s
            RETURNING
                "id",
                "bookId",
                "sourcePdfKey",
                "previousPdfKey",
                "obsoleteImageKeys",
                "attempts",
                "maxAttempts",
                "workerToken"
            ''',
            (worker_token, job["id"]),
        ).fetchone()

        return claimed


def mark_job_completed(conn: psycopg.Connection, job: dict) -> None:
    with conn.transaction():
        owned_job = conn.execute(
            """
            SELECT "workerToken", "status"
            FROM "PdfProcessingJob"
            WHERE "id" = %s
            FOR UPDATE
            """,
            (job["id"],),
        ).fetchone()

        if (
            not owned_job
            or owned_job["status"] != "PROCESSING"
            or owned_job["workerToken"] != job["workerToken"]
        ):
            raise RuntimeError("LOST_WORKER_LEASE")

        book = conn.execute(
            'SELECT "pdfKey" FROM "Book" WHERE "id" = %s FOR UPDATE',
            (job["bookId"],),
        ).fetchone()

        if not book or book["pdfKey"] != job["sourcePdfKey"]:
            raise RuntimeError("STALE_PDF_PROCESSING_JOB")

        page_key_prefix = (
            f'books/{job["bookId"]}/processing/{job["id"]}/pages/%'
        )

        conn.execute(
            '''
            UPDATE "Page"
            SET "status" = 'DONE'
            WHERE
                "bookId" = %s
                AND "status" = 'PENDING'
                AND "imageKey" LIKE %s
            ''',
            (job["bookId"], page_key_prefix),
        )

        conn.execute(
            '''
            UPDATE "PdfProcessingJob"
            SET
                "status" = 'COMPLETED',
                "completedAt" = NOW(),
                "lockedAt" = NULL,
                "workerToken" = NULL,
                "error" = NULL,
                "updatedAt" = NOW()
            WHERE "id" = %s
            ''',
            (job["id"],),
        )



def cleanup_completed_jobs(conn: psycopg.Connection) -> None:
    jobs = conn.execute(
        '''
        SELECT
            "id",
            "previousPdfKey",
            "obsoleteImageKeys"
        FROM "PdfProcessingJob"
        WHERE
            (
                "status" = 'COMPLETED'
                OR ("status" = 'FAILED' AND "updatedAt" < NOW() - INTERVAL '5 minutes')
            )
            AND (
                "previousPdfKey" IS NOT NULL
                OR cardinality("obsoleteImageKeys") > 0
            )
        ORDER BY "completedAt" ASC
        LIMIT 10
        '''
    ).fetchall()

    for job in jobs:
        keys = []

        if job["previousPdfKey"]:
            keys.append(job["previousPdfKey"])

        keys.extend(job["obsoleteImageKeys"] or [])

        try:
            for key in dict.fromkeys(keys):
                delete_file(key)

            with conn.transaction():
                conn.execute(
                    '''
                    UPDATE "PdfProcessingJob"
                    SET
                        "previousPdfKey" = NULL,
                        "obsoleteImageKeys" = ARRAY[]::TEXT[],
                        "updatedAt" = NOW()
                    WHERE
                        "id" = %s
                        AND "status" IN ('COMPLETED', 'FAILED')
                    ''',
                    (job["id"],),
                )

            logger.info(
                "Cleaned old PDF objects: job=%s objects=%s",
                job["id"],
                len(set(keys)),
            )

        except Exception:
            logger.exception(
                "Old PDF cleanup failed; will retry: job=%s",
                job["id"],
            )



def cleanup_failed_jobs(conn: psycopg.Connection) -> None:
    jobs = conn.execute(
        """
        SELECT "id", "bookId"
        FROM "PdfProcessingJob"
        WHERE
            "status" = 'FAILED'
            AND "failedImagesCleanedAt" IS NULL
            AND "updatedAt" < NOW() - INTERVAL '5 minutes'
        ORDER BY "updatedAt" ASC
        LIMIT 10
        """
    ).fetchall()

    for job in jobs:
        try:
            deleted_count = delete_processing_images(
                book_id=job["bookId"],
                job_id=job["id"],
            )

            with conn.transaction():
                conn.execute(
                    """
                    UPDATE "PdfProcessingJob"
                    SET
                        "failedImagesCleanedAt" = NOW(),
                        "updatedAt" = NOW()
                    WHERE
                        "id" = %s
                        AND "status" = 'FAILED'
                        AND "failedImagesCleanedAt" IS NULL
                    """,
                    (job["id"],),
                )

            logger.info(
                "Cleaned failed job page images: job=%s book=%s objects=%s",
                job["id"],
                job["bookId"],
                deleted_count,
            )

        except Exception:
            logger.exception(
                "Failed-job image cleanup failed; will retry: job=%s",
                job["id"],
            )


def mark_job_failed(
    conn: psycopg.Connection,
    job: dict,
    error: Exception,
) -> None:
    is_stale_job = (
        isinstance(error, RuntimeError)
        and str(error) == "STALE_PDF_PROCESSING_JOB"
    )
    attempts = job["attempts"]
    max_attempts = job["maxAttempts"]
    is_final_attempt = attempts >= max_attempts

    retry_delay = (
        0
        if is_stale_job
        else min(30 * (2 ** max(attempts - 1, 0)), 1800)
    )

    status = "FAILED" if is_stale_job or is_final_attempt else "QUEUED"
    error_message = f"{type(error).__name__}: {error}"[:4000]

    with conn.transaction():
        result = conn.execute(
            '''
            UPDATE "PdfProcessingJob"
            SET
                "status" = %s,
                "error" = %s,
                "lockedAt" = NULL,
                "workerToken" = NULL,
                "nextTryAt" = NOW() + (%s * INTERVAL '1 second'),
                "updatedAt" = NOW()
            WHERE
                "id" = %s
                AND "status" = 'PROCESSING'
                AND "workerToken" = %s
            ''',
            (status, error_message, retry_delay, job["id"], job["workerToken"]),
        )

    if result.rowcount != 1:
        logger.warning(
            "Failure ignored because worker no longer owns job: id=%s",
            job["id"],
        )
        return

    if is_stale_job:
        logger.warning(
            "Stale PDF processing job marked FAILED: id=%s book=%s",
            job["id"],
            job["bookId"],
        )
    else:
        logger.error(
            "PDF processing job failed: id=%s attempt=%s/%s status=%s error=%s",
            job["id"],
            attempts,
            max_attempts,
            status,
            error_message,
        )


def run_worker() -> None:
    poll_interval = max(
        1,
        int(os.getenv("WORKER_POLL_INTERVAL_SECONDS", "5")),
    )
    lock_timeout = max(
        60,
        int(os.getenv("WORKER_LOCK_TIMEOUT_SECONDS", "1800")),
    )
    render_dpi = int(os.getenv("PDF_RENDER_DPI", "150"))

    logger.info("PrepGhor PDF worker started.")
    if not ai_client.enabled():
        logger.warning("No GEMINI_API_KEY or ANTHROPIC_API_KEY; AI jobs will stay queued.")

    while True:
        try:
            with connect_database() as conn:
                cleanup_completed_jobs(conn)
                cleanup_failed_jobs(conn)
                mcq_pipeline.expire_uploads(conn)
                mcq_pipeline.run_cleanups(conn)
                job = claim_next_job(conn, lock_timeout)

                if not job:
                    # One AI step per loop, so new PDFs are not kept waiting.
                    worked = ai_client.enabled() and (
                        mcq_pipeline.run_extraction(conn)
                        or mcq_pipeline.run_check(conn)
                    )
                    if not worked:
                        time.sleep(poll_interval)
                    continue

                logger.info(
                    "Claimed job=%s book=%s attempt=%s/%s",
                    job["id"],
                    job["bookId"],
                    job["attempts"],
                    job["maxAttempts"],
                )

                try:
                    page_count = process_pdf_job(
                        conn,
                        job,
                        render_dpi=render_dpi,
                    )
                    mark_job_completed(conn, job)

                    logger.info(
                        "Completed job=%s pages=%s",
                        job["id"],
                        page_count,
                    )
                except Exception as error:
                    mark_job_failed(conn, job, error)

        except psycopg.Error:
            logger.exception("Database connection/query failed.")
            time.sleep(poll_interval)
        except Exception:
            logger.exception("Unexpected worker error.")
            time.sleep(poll_interval)


if __name__ == "__main__":
    configure_logging()
    run_worker()
