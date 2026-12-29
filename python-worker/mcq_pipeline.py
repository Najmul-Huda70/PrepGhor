"""AI jobs (one page or one MCQ at a time) and storage cleanup."""
import json
import logging
import os
import re
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory

import ai_client
from b2_storage import abort_upload, delete_file, download_file

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 3
STALE_SECONDS = 900


def fingerprint(question: str, options: list[str]) -> str:
    """Same question and same options (any order) give the same value."""
    def clean(text: str) -> str:
        text = unicodedata.normalize("NFC", text).casefold()
        return re.sub(r"\s+", "", text).rstrip(".,;:?!।")

    return clean(question) + "|" + "|".join(sorted(clean(o) for o in options))


def _claim(conn, table: str, prefix: str, ready: str):
    """Lease one row. The attempt number doubles as the lease token."""
    status, attempts = f'"{prefix}Status"', f'"{prefix}Attempts"'
    locked, next_try = f'"{prefix}LockedAt"', f'"{prefix}NextTryAt"'
    with conn.transaction():
        conn.execute(
            f'''UPDATE "{table}" SET {status} = 'FAILED'
                WHERE {status} = 'PROCESSING' AND {attempts} >= %s
                  AND {locked} < NOW() - (%s * INTERVAL '1 second')''',
            (MAX_ATTEMPTS, STALE_SECONDS),
        )
        return conn.execute(
            f'''UPDATE "{table}" SET {status} = 'PROCESSING',
                    {attempts} = {attempts} + 1, {locked} = NOW()
                WHERE "id" = (
                    SELECT "id" FROM "{table}"
                    WHERE ({status} = '{ready}' AND {next_try} <= NOW())
                       OR ({status} = 'PROCESSING'
                           AND {locked} < NOW() - (%s * INTERVAL '1 second'))
                    ORDER BY "id" LIMIT 1 FOR UPDATE SKIP LOCKED)
                RETURNING *''',
            (STALE_SECONDS,),
        ).fetchone()


def _fail(conn, table: str, prefix: str, row: dict, error: Exception, ready: str) -> None:
    attempts = row[f"{prefix}Attempts"]
    if isinstance(error, ai_client.RateLimited):
        # Give the attempt back and try again later.
        message_column = "aiError" if table == "Page" else "aiCheckNote"
        conn.execute(
            f'''UPDATE "{table}" SET "{prefix}Status" = '{ready}',
                    "{prefix}Attempts" = "{prefix}Attempts" - 1, "{message_column}" = %s,
                    "{prefix}NextTryAt" = NOW() + INTERVAL '15 minutes'
                WHERE "id" = %s AND "{prefix}Status" = 'PROCESSING' AND "{prefix}Attempts" = %s''',
            ("AI quota limit; will retry.", row["id"], attempts),
        )
        logger.warning("AI quota limit, retrying in 15 minutes: %s", error)
        return
    status = "FAILED" if attempts >= MAX_ATTEMPTS else ready
    message_column = "aiError" if table == "Page" else "aiCheckNote"
    conn.execute(
        f'''UPDATE "{table}" SET "{prefix}Status" = '{status}', "{message_column}" = %s,
                "{prefix}NextTryAt" = NOW() + (%s * INTERVAL '1 second')
            WHERE "id" = %s AND "{prefix}Status" = 'PROCESSING' AND "{prefix}Attempts" = %s''',
        (str(error)[:2000], 60 * attempts, row["id"], attempts),
    )
    logger.error("AI job failed: %s=%s attempt=%s error=%s", table, row["id"], attempts, error)


def _topic_id(conn, subject_id: int, name: str) -> int:
    name = name.strip()[:100] or "General"
    row = conn.execute(
        'SELECT "id" FROM "Topic" WHERE "subjectId" = %s AND lower("name") = lower(%s)',
        (subject_id, name),
    ).fetchone()
    if row:
        return row["id"]
    return conn.execute(
        '''INSERT INTO "Topic" ("subjectId", "name") VALUES (%s, %s)
           ON CONFLICT ("subjectId", "name") DO UPDATE SET "name" = EXCLUDED."name"
           RETURNING "id"''',
        (subject_id, name),
    ).fetchone()["id"]


def _tag(conn, mcq_id: int, tag: dict) -> None:
    name = tag["name"].strip()[:100]
    if not name:
        return
    year = tag["year"] if 1950 <= tag["year"] <= 2100 else None
    row = conn.execute(
        'SELECT "id" FROM "ExamTag" WHERE "name" = %s AND "year" IS NOT DISTINCT FROM %s LIMIT 1',
        (name, year),
    ).fetchone() or conn.execute(
        'INSERT INTO "ExamTag" ("name", "year") VALUES (%s, %s) RETURNING "id"',
        (name, year),
    ).fetchone()
    conn.execute(
        '''INSERT INTO "McqExamTag" ("mcqId", "examTagId") VALUES (%s, %s)
           ON CONFLICT DO NOTHING''',
        (mcq_id, row["id"]),
    )


def save_extracted(conn, page: dict, subject_id: int, items: list[dict]) -> int:
    """All MCQs of a page are saved together with the page's DONE status."""
    saved = 0
    with conn.transaction():
        conn.execute('SELECT "id" FROM "Book" WHERE "id" = %s FOR UPDATE', (page["bookId"],))
        owned = conn.execute(
            '''SELECT 1 FROM "Page" WHERE "id" = %s AND "aiStatus" = 'PROCESSING'
               AND "aiAttempts" = %s FOR UPDATE''',
            (page["id"], page["aiAttempts"]),
        ).fetchone()
        if not owned:
            raise RuntimeError("LOST_AI_LEASE")

        for item in items:
            options = [o for o in item["options"] if o["text"].strip()]
            question = item["question"].strip()
            if not question or len(options) < 2:
                continue

            def valid(index: int) -> bool:
                return 0 <= index < len(options)

            book_answer, ai_answer = item["bookAnswerIndex"], item["aiAnswerIndex"]
            correct = book_answer if valid(book_answer) else ai_answer
            conflict = valid(book_answer) and valid(ai_answer) and book_answer != ai_answer
            print_ = fingerprint(question, [o["text"] for o in options])
            original = conn.execute(
                '''SELECT m."id" FROM "Mcq" m JOIN "Topic" t ON t."id" = m."topicId"
                   WHERE m."fingerprint" = %s AND t."subjectId" = %s
                     AND m."duplicateOfId" IS NULL ORDER BY m."id" LIMIT 1''',
                (print_, subject_id),
            ).fetchone()
            notes = []
            if conflict:
                notes.append("Book answer and AI answer differ.")
            if original:
                notes.append(f"Possible duplicate of MCQ #{original['id']}.")

            mcq_id = conn.execute(
                '''INSERT INTO "Mcq" ("pageId", "topicId", "questionNo", "question",
                       "explanation", "needsReview", "note", "fingerprint",
                       "duplicateOfId", "createdAt", "updatedAt")
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW())
                   RETURNING "id"''',
                (
                    page["id"],
                    _topic_id(conn, subject_id, item["topic"]),
                    item["questionNo"].strip()[:30] or str(saved + 1),
                    question,
                    item["explanation"].strip() or None,
                    bool(item["uncertain"] or conflict or original or not valid(correct)),
                    " ".join(notes) or None,
                    print_,
                    original["id"] if original else None,
                ),
            ).fetchone()["id"]

            for index, option in enumerate(options):
                label = "ABCDEFGHIJ"[index] if index < 10 else str(index + 1)
                conn.execute(
                    '''INSERT INTO "McqOption" ("mcqId", "sortOrder", "label", "text",
                           "isCorrect", "isBookAnswer", "isAiAnswer")
                       VALUES (%s, %s, %s, %s, %s, %s, %s)''',
                    (mcq_id, index + 1, option["label"].strip()[:10] if _unique_labels(options)
                     else label, option["text"].strip(), index == correct,
                     index == book_answer, index == ai_answer),
                )

            for tag in item["examTags"]:
                _tag(conn, mcq_id, tag)
                if original:  # record on the original where else it appeared
                    _tag(conn, original["id"], tag)
            saved += 1

        conn.execute(
            '''UPDATE "Page" SET "aiStatus" = 'DONE', "aiError" = NULL, "aiLockedAt" = NULL
               WHERE "id" = %s''',
            (page["id"],),
        )
    return saved


def _unique_labels(options: list[dict]) -> bool:
    labels = [o["label"].strip()[:10] for o in options]
    return all(labels) and len(set(labels)) == len(labels)


def run_extraction(conn) -> bool:
    page = _claim(conn, "Page", "ai", "QUEUED")
    if not page:
        return False
    try:
        subject = conn.execute(
            '''SELECT s."id", s."name" FROM "Book" b JOIN "Subject" s ON s."id" = b."subjectId"
               WHERE b."id" = %s''',
            (page["bookId"],),
        ).fetchone()
        topics = [r["name"] for r in conn.execute(
            'SELECT "name" FROM "Topic" WHERE "subjectId" = %s', (subject["id"],)
        ).fetchall()]
        with TemporaryDirectory() as temp:
            image = Path(temp) / "page.png"
            download_file(page["imageKey"], image)
            items = ai_client.extract_mcqs(image, subject["name"], topics)
        count = save_extracted(conn, page, subject["id"], items)
        logger.info("Extracted page=%s mcqs=%s", page["id"], count)
    except Exception as error:
        _fail(conn, "Page", "ai", page, error, "QUEUED")
    return True


def save_check(conn, mcq: dict, options: list[dict], result: dict) -> None:
    """The checker only suggests. An admin decides what changes."""
    index = result["correctIndex"]
    current = next((i for i, o in enumerate(options) if o["isCorrect"]), -1)
    suspicious = result["verdict"] != "ok" or index != current or current < 0
    suggestion = {k: result[k] for k in ("question", "options", "correctIndex", "explanation")}
    with conn.transaction():
        updated = conn.execute(
            '''UPDATE "Mcq" SET "aiCheckStatus" = %s, "aiCheckNote" = %s,
                   "aiSuggestion" = %s, "aiCheckLockedAt" = NULL
               WHERE "id" = %s AND "aiCheckStatus" = 'PROCESSING'
                 AND "aiCheckAttempts" = %s AND "updatedAt" = %s''',
            (
                "SUSPICIOUS" if suspicious else "PASSED",
                result["issues"] or ("Checker chose a different answer." if suspicious else None),
                json.dumps(suggestion, ensure_ascii=False) if suspicious else None,
                mcq["id"], mcq["aiCheckAttempts"], mcq["updatedAt"],
            ),
        )
        if updated.rowcount:  # not edited by an admin meanwhile
            conn.execute(
                'UPDATE "McqOption" SET "isAiAnswer" = ("sortOrder" = %s) WHERE "mcqId" = %s',
                (options[index]["sortOrder"] if 0 <= index < len(options) else -1, mcq["id"]),
            )


def run_check(conn) -> bool:
    if not ai_client.checking_enabled():
        return False
    mcq = _claim(conn, "Mcq", "aiCheck", "PENDING")
    if not mcq:
        return False
    try:
        options = conn.execute(
            'SELECT * FROM "McqOption" WHERE "mcqId" = %s ORDER BY "sortOrder"', (mcq["id"],)
        ).fetchall()
        page = conn.execute(
            'SELECT "imageKey" FROM "Page" WHERE "id" = %s', (mcq["pageId"],)
        ).fetchone()
        payload = {
            "question": mcq["question"],
            "options": [{"label": o["label"], "text": o["text"]} for o in options],
            "correctIndex": next((i for i, o in enumerate(options) if o["isCorrect"]), -1),
            "explanation": mcq["explanation"] or "",
        }
        with TemporaryDirectory() as temp:
            image = None
            if page["imageKey"]:
                image = Path(temp) / "page.png"
                download_file(page["imageKey"], image)
            result = ai_client.check_mcq(payload, image)
        save_check(conn, mcq, options, result)
    except Exception as error:
        _fail(conn, "Mcq", "aiCheck", mcq, error, "PENDING")
    return True


# A book is safe to clean only when nothing still needs its files.
ELIGIBLE = '''
    EXISTS (SELECT 1 FROM "Page" p JOIN "Mcq" m ON m."pageId" = p."id"
            WHERE p."bookId" = b."id" AND m."published")
    AND NOT EXISTS (SELECT 1 FROM "Page" p JOIN "Mcq" m ON m."pageId" = p."id"
            WHERE p."bookId" = b."id" AND m."reviewStatus" <> 'REJECTED' AND NOT m."published")
    AND NOT EXISTS (SELECT 1 FROM "Page" p WHERE p."bookId" = b."id" AND p."aiStatus" <> 'DONE')
    AND (SELECT "status" FROM "PdfProcessingJob" j WHERE j."bookId" = b."id"
            ORDER BY j."createdAt" DESC LIMIT 1) = 'COMPLETED'
    AND NOT EXISTS (SELECT 1 FROM "PdfUploadSession" u WHERE u."bookId" = b."id"
            AND u."status" = 'INITIATED' AND u."expiresAt" > NOW())
'''


def cleanup_book(conn, book_id: int) -> None:
    with conn.transaction():
        book = conn.execute(
            'SELECT * FROM "Book" WHERE "id" = %s FOR UPDATE', (book_id,)
        ).fetchone()
        eligible = conn.execute(
            f'SELECT 1 FROM "Book" b WHERE b."id" = %s AND {ELIGIBLE}', (book_id,)
        ).fetchone()
        if not eligible:
            conn.execute(
                '''UPDATE "Book" SET "cleanupRequestedAt" = NULL, "cleanupError" =
                   'Not eligible: every page must be extracted and every MCQ published.'
                   WHERE "id" = %s''',
                (book_id,),
            )
            return
        keys = [r["imageKey"] for r in conn.execute(
            'SELECT "imageKey" FROM "Page" WHERE "bookId" = %s AND "imageKey" IS NOT NULL',
            (book_id,),
        ).fetchall()]
        if book["pdfKey"]:
            keys.append(book["pdfKey"])
        for key in keys:  # deleting twice is harmless, so a retry is safe
            delete_file(key)
        # Page rows stay: MCQs depend on them.
        conn.execute(
            '''UPDATE "Page" SET "imageKey" = NULL, "imageUrl" = '' WHERE "bookId" = %s''',
            (book_id,),
        )
        conn.execute(
            '''UPDATE "Book" SET "pdfKey" = NULL, "pdfSize" = NULL, "pdfUploadedAt" = NULL,
                   "cleanedAt" = NOW(), "cleanupRequestedAt" = NULL, "cleanupError" = NULL
               WHERE "id" = %s''',
            (book_id,),
        )
    logger.info("Cleaned storage: book=%s objects=%s", book_id, len(keys))


def run_cleanups(conn) -> None:
    if os.getenv("CLEANUP_AUTO", "false").lower() == "true":
        conn.execute(
            f'''UPDATE "Book" b SET "cleanupRequestedAt" = NOW()
                WHERE b."cleanupRequestedAt" IS NULL AND b."cleanupError" IS NULL
                  AND b."pdfKey" IS NOT NULL AND {ELIGIBLE}'''
        )
    for book in conn.execute(
        'SELECT "id" FROM "Book" WHERE "cleanupRequestedAt" IS NOT NULL LIMIT 5'
    ).fetchall():
        try:
            cleanup_book(conn, book["id"])
        except Exception as error:
            logger.exception("Cleanup failed: book=%s", book["id"])
            conn.execute(
                '''UPDATE "Book" SET "cleanupRequestedAt" = NULL, "cleanupError" = %s
                   WHERE "id" = %s''',
                (str(error)[:2000], book["id"]),
            )


def expire_uploads(conn) -> None:
    """Free the files of uploads that were started and never finished."""
    rows = conn.execute(
        '''SELECT u."id", u."key", u."uploadId" FROM "PdfUploadSession" u
           WHERE u."status" = 'INITIATED' AND u."expiresAt" < NOW() - INTERVAL '5 minutes'
             AND NOT EXISTS (SELECT 1 FROM "Book" b WHERE b."pdfKey" = u."key")
           LIMIT 10'''
    ).fetchall()
    for row in rows:
        try:
            abort_upload(row["key"], row["uploadId"])
            delete_file(row["key"])
            conn.execute(
                '''UPDATE "PdfUploadSession" SET "status" = 'EXPIRED' WHERE "id" = %s''',
                (row["id"],),
            )
        except Exception:
            logger.exception("Could not expire upload: %s", row["id"])
