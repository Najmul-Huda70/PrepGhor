import logging
import uuid
from pathlib import Path
from tempfile import TemporaryDirectory

import pymupdf
import psycopg

from b2_storage import delete_file, download_file, upload_file


logger = logging.getLogger(__name__)

# A stable API path is stored instead of an expiring B2 URL.
# The corresponding authenticated Next.js image route must be implemented.
PAGE_IMAGE_URL = "/api/pages/{page_id}/image"



def _assert_job_ownership(
    conn: psycopg.Connection,
    job_id: str,
    worker_token: str,
) -> None:
    row = conn.execute(
        """
        SELECT 1
        FROM "PdfProcessingJob"
        WHERE
            "id" = %s
            AND "status" = 'PROCESSING'
            AND "workerToken" = %s
        """,
        (job_id, worker_token),
    ).fetchone()

    if not row:
        raise RuntimeError("LOST_WORKER_LEASE")

def _touch_job(
    conn: psycopg.Connection,
    job_id: str,
    worker_token: str,
) -> None:
    result = conn.execute(
        '''
        UPDATE "PdfProcessingJob"
        SET "lockedAt" = NOW(), "updatedAt" = NOW()
        WHERE
            "id" = %s
            AND "workerToken" = %s
            AND "status" = 'PROCESSING'
        ''',
        (job_id, worker_token),
    )

    if result.rowcount != 1:
        raise RuntimeError("LOST_WORKER_LEASE")


def _save_page(
    conn: psycopg.Connection,
    *,
    job_id: str,
    book_id: int,
    page_number: int,
    image_key: str,
    source_pdf_key: str,
    worker_token: str,
) -> int:
    public_id = f"pdf-worker-{job_id}-{page_number}"

    with conn.transaction():
        owned_job = conn.execute(
            '''
            SELECT "workerToken", "status"
            FROM "PdfProcessingJob"
            WHERE "id" = %s
            FOR UPDATE
            ''',
            (job_id,),
        ).fetchone()

        if (
            not owned_job
            or owned_job["status"] != "PROCESSING"
            or owned_job["workerToken"] != worker_token
        ):
            raise RuntimeError("LOST_WORKER_LEASE")

        book = conn.execute(
            'SELECT "pdfKey" FROM "Book" WHERE "id" = %s FOR UPDATE',
            (book_id,),
        ).fetchone()

        if not book or book["pdfKey"] != source_pdf_key:
            raise RuntimeError("STALE_PDF_PROCESSING_JOB")

        row = conn.execute(
            '''
            INSERT INTO "Page" (
                "bookId", "number", "imageUrl", "imageKey",
                "publicId", "status", "attempts", "createdAt", "nextTryAt"
            )
            VALUES (%s, %s, %s, %s, %s, 'PENDING', 0, NOW(), NOW())
            ON CONFLICT ("bookId", "number")
            DO UPDATE SET
                "imageUrl" = EXCLUDED."imageUrl",
                "imageKey" = EXCLUDED."imageKey",
                "publicId" = EXCLUDED."publicId",
                "status" = 'PENDING',
                "attempts" = 0,
                "error" = NULL,
                "lockedAt" = NULL,
                "nextTryAt" = NOW()
            RETURNING "id"
            ''',
            (
                book_id,
                page_number,
                "/api/pages/pending/image",
                image_key,
                public_id,
            ),
        ).fetchone()

        page_id = row["id"]

        conn.execute(
            'UPDATE "Page" SET "imageUrl" = %s WHERE "id" = %s',
            (PAGE_IMAGE_URL.format(page_id=page_id), page_id),
        )

    return page_id


def process_pdf_job(
    conn: psycopg.Connection,
    job: dict,
    render_dpi: int = 150,
) -> int:
    job_id = job["id"]
    book_id = job["bookId"]
    source_pdf_key = job["sourcePdfKey"]
    worker_token = job.get("workerToken")

    if not worker_token:
        raise RuntimeError("MISSING_WORKER_TOKEN")

    if render_dpi < 72 or render_dpi > 300:
        raise ValueError("PDF_RENDER_DPI must be between 72 and 300.")

    with TemporaryDirectory(prefix="prepghor-pdf-") as temp_dir:
        work_dir = Path(temp_dir)
        pdf_path = work_dir / "source.pdf"

        logger.info(
            "Downloading PDF for job=%s book=%s",
            job_id,
            book_id,
        )
        download_file(source_pdf_key, pdf_path)

        processed_pages = 0
        scale = render_dpi / 72
        matrix = pymupdf.Matrix(scale, scale)

        with pymupdf.open(pdf_path) as document:
            if document.page_count < 1:
                raise ValueError("The uploaded PDF contains no pages.")

            logger.info(
                "Rendering %s pages for job=%s",
                document.page_count,
                job_id,
            )

            for index, page in enumerate(document):
                page_number = index + 1
                _touch_job(conn, job_id, worker_token)

                image_path = work_dir / f"page-{page_number:05d}.png"

                pixmap = page.get_pixmap(
                    matrix=matrix,
                    colorspace=pymupdf.csRGB,
                    alpha=False,
                )
                pixmap.save(image_path)

                image_key = (
                    f"books/{book_id}/processing/{job_id}/"
                    f"pages/{page_number:05d}-{worker_token}.png"
                )

                # Do not start an external upload after losing the lease.
                _assert_job_ownership(conn, job_id, worker_token)

                # Upload first. Create/update the DB record only after
                # B2 confirms the upload call completed successfully.
                upload_file(
                    image_path,
                    image_key,
                    content_type="image/png",
                )

                try:
                    _assert_job_ownership(conn, job_id, worker_token)
                    page_id = _save_page(
                        conn,
                        job_id=job_id,
                        book_id=book_id,
                        page_number=page_number,
                        image_key=image_key,
                        source_pdf_key=source_pdf_key,
                        worker_token=worker_token,
                    )
                except Exception:
                    # This object belongs only to this attempt. If its lease
                    # was lost, remove the upload instead of leaving an orphan.
                    try:
                        delete_file(image_key)
                    except Exception:
                        logger.exception(
                            "Could not remove orphaned attempt image: %s",
                            image_key,
                        )
                    raise

                processed_pages += 1
                _touch_job(conn, job_id, worker_token)

                logger.info(
                    "Processed job=%s page=%s page_id=%s",
                    job_id,
                    page_number,
                    page_id,
                )

        return processed_pages
