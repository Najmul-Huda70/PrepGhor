# PrepGhor — Admin Dashboard Frontend Integration Guide

A complete reference of **routes, APIs, auth/RBAC, payloads, enums, helpers, and backend rules** for building the PrepGhor Admin Dashboard UI/UX.

> **Note:** This guide reflects the **actual current codebase** (which is newer than [public/docs/api-docs.md](public/docs/api-docs.md) and parts of [README.md](README.md)).

---

## Quick Navigation

- [1. Existing App Routes & Pages](#1-existing-app-routes--pages)
- [2. Route Protection & Authentication](#2-route-protection--authentication)
- [3. API Response & Error Formats](#3-api-response--error-formats)
- [4. Admin Pipeline Workflow](#4-admin-pipeline-workflow)
- [5. Complete API Endpoint Reference](#5-complete-api-endpoint-reference)
  - [Dashboard & Storage](#dashboard--storage)
  - [Subjects](#subjects)
  - [Topics](#topics)
  - [Books & Actions](#books--actions)
  - [Multipart PDF Upload (B2)](#multipart-pdf-upload-b2)
  - [Pages & Page Images](#pages--page-images)
  - [Exam Tags](#exam-tags)
  - [MCQs & Review](#mcqs--review)
  - [Users](#users)
- [6. Ready-to-Use Client Helpers & Files](#6-ready-to-use-client-helpers--files)
- [7. Database Enums & Key Types](#7-database-enums--key-types)
- [8. Important Rules & Frontend Gotchas](#8-important-rules--frontend-gotchas)
- [9. API Readiness for Planned UI Pages](#9-api-readiness-for-planned-ui-pages)

---

## 1. Existing App Routes & Pages

| Route | File | Access | Purpose / Current UI |
| --- | --- | --- | --- |
| `/login` | `app/login/page.tsx` | Public (redirects to `/dashboard` if cookie exists) | Email/password & Google login (`app/login/LoginForm.tsx`) |
| `/dashboard` | `app/dashboard/page.tsx` | Authenticated | Renders `AdminDashboard` for `ADMIN`/`MODERATOR`; published books list for `USER` |
| `/dashboard/books` | `app/dashboard/books/page.tsx` | `ADMIN`, `MODERATOR` | `BookManager` (Books & uploads grid + `UploadBookModal`) |
| `/dashboard/books/[bookId]` | `app/dashboard/books/[bookId]/page.tsx` | `ADMIN`, `MODERATOR` | `BookDetailClient` (5 stat cards, pipeline actions, topics breakdown) |
| `/dashboard/review/[bookId]` | `app/dashboard/review/[bookId]/page.tsx` | `ADMIN`, `MODERATOR` | `ReviewPanel` (`By topic` & side-by-side `By page` review workspace) |
| `/dashboard/subjects` | `app/dashboard/subjects/page.tsx` | `ADMIN`, `MODERATOR` | `SubjectsManager` (CRUD) |
| `/dashboard/topics` | `app/dashboard/topics/page.tsx` | `ADMIN`, `MODERATOR` | `TopicsManager` (filter by subject, CRUD) |
| `/dashboard/mcqs` | `app/dashboard/mcqs/page.tsx` | `ADMIN`, `MODERATOR` | `McqsManager` (search & filter MCQs, jump to review) |
| `/dashboard/exam-tags` | `app/dashboard/exam-tags/page.tsx` | `ADMIN`, `MODERATOR` | `ExamTagsManager` (CRUD) |
| `/dashboard/users` | `app/dashboard/users/page.tsx` | `ADMIN` | `UsersManager` (account pre-approval, roles, delete) |
| `/dashboard/settings` | `app/dashboard/settings/page.tsx` | `ADMIN`, `MODERATOR` | `SettingsPanel` (account, B2 storage quota, pipeline policy) |
| `/reader/[bookId]` | `app/reader/[bookId]/page.tsx` | Authenticated | `PdfReader` (page image viewer + original PDF link; redirects to `/practice/[bookId]` if `cleanedAt` is set) |
| `/practice/[bookId]` | `app/practice/[bookId]/page.tsx` | Authenticated | Public/user MCQ practice view (30 published MCQs per page) |

### Existing Dashboard & Shared Components

- `components/dashboard/AdminDashboard.tsx` — Polls `/api/admin/dashboard` every 5s and triggers book actions
- `components/dashboard/BookManager.tsx` — Book creation form + PDF upload trigger
- `components/dashboard/ReviewPanel.tsx` — MCQ review cards with AI suggestion apply button
- `components/reader/PdfReader.tsx` — Image-based PDF reader with zoom, fit mode, continuous scroll
- `components/ui/Modal.tsx` — Native `<dialog>` confirmation modal

### Existing Styles / Fonts

- `app/layout.tsx` — Loads `Geist` (`--font-geist-sans`) and `Geist_Mono` (`--font-geist-mono`)
- `app/globals.css` — Tailwind CSS 4 (`@import "tailwindcss"`)
- `public/logo/website/prepghor-logo.svg`, `public/logo/app/app-icon.svg`, `public/logo/app/app-icon-transparent.svg`
- `public/images/reader.svg`, `public/images/shelves.svg`

---

## 2. Route Protection & Authentication

### Next.js 16 Proxy (`proxy.ts`)

Matches: `["/dashboard/:path*", "/login"]`

- Checks `getSessionCookie(request)` from `better-auth/cookies`.
- Unauthenticated visit to `/dashboard/*` → redirects to `/login?callbackUrl=<pathname>`.
- Authenticated visit to `/login` → redirects to `/dashboard`.
- **Important:** `proxy.ts` only checks cookie presence. Real session and role checks happen server-side via `lib/rbac.ts`.

### Better Auth Config (`lib/auth.ts` + `/api/auth/[...all]`)

- **Email & Password:** enabled, `disableSignUp: true`
- **Google OAuth:** enabled, `disableImplicitSignUp: true`
- **Additional User Field:** `role` (`"USER" | "MODERATOR" | "ADMIN"`, default `"USER"`, `input: false`)
- Users **cannot** self-register. Accounts must exist in DB first (via `POST /api/users` or seed script).

### Client Auth Helper (`lib/auth-client.ts`)

```ts
import { authClient, signIn, signUp, signOut, useSession } from "@/lib/auth-client";
```

Use `useSession()` to read the current user and `session.user.role` in client components.

### Server RBAC Helpers (`lib/rbac.ts`)

| Helper | Use In | Behavior |
| --- | --- | --- |
| `getSession()` | Server Components / Route Handlers | Returns Better Auth session or `null` |
| `isStaff()` | Route Handlers | `true` for `ADMIN` or `MODERATOR` |
| `requireAuthPage(redirectTo = "/login")` | Server Components | Redirects if unauthenticated |
| `requireRolePage(allowedRoles, fallbackUrl = "/dashboard")` | Server Components | Redirects if unauthenticated or role disallowed |
| `requireAuthApi()` | API Routes | Returns `{ session, response }` (401 on fail) |
| `requireRoleApi(allowedRoles)` | API Routes | Returns `{ session, response }` (401/403 on fail) |

---

## 3. API Response & Error Formats

### Standard Success (`lib/api-response.ts`)

```json
{
  "success": true,
  "data": {}
}
```

### Standard Error (`lib/api-response.ts`)

```json
{
  "success": false,
  "error": "Validation failed",
  "details": {
    "title": ["Book title is required"]
  }
}
```

`details` is included mainly for Zod `400` validation errors (`parsed.error.flatten().fieldErrors`).

### Auth / Image Error Shape Exception ⚠️

`lib/rbac.ts` (`401`/`403`), `GET /api/pages/[id]/image`, and `GET /api/books/[id]/pdf-url` can return `{ "error": "..." }` **without** a `success: false` field. Always check **both** `response.ok` and `result.success`:

```ts
if (!response.ok || !result.success) {
  throw new Error(result.error ?? `Request failed (${response.status})`);
}
```

### Common HTTP Status Codes

| Status | Meaning |
| --- | --- |
| `200` / `201` | Success |
| `400` | Invalid ID, query param, Zod validation error, or invalid self-action |
| `401` | Unauthenticated |
| `403` | Insufficient role / forbidden |
| `404` | Record / upload session / image not found |
| `409` | Duplicate (`P2002`), FK conflict (`P2003`), storage full, book busy, or replace blocked |
| `422` | Uploaded PDF B2 verification failed |
| `500` | Internal server error |
| `503` | Rejected PDF cleanup failed — retry completion |

---

## 4. Admin Pipeline Workflow

```mermaid
flowchart LR
  A["1. Subject & Topic\n(POST /api/subjects, /api/topics)"] --> B["2. Create Book\n(POST /api/books)"]
  B --> C["3. Upload PDF\n(uploadBookPdf -> B2 Multipart)"]
  C --> D["4. Python Worker\n(PdfProcessingJob: QUEUED -> PROCESSING -> COMPLETED)"]
  D --> E["5. Generate MCQs\n(POST /api/books/:id/actions { action: 'generate' })"]
  E --> F["6. AI Check\n(PASSED / SUSPICIOUS / FAILED)"]
  F --> G["7. Manual Review\n(PATCH /api/mcqs/:id & POST /api/mcqs/:id/review)"]
  G --> H["8. Publish Approved\n(POST /api/books/:id/actions { action: 'publish' })"]
  H --> I["9. Cleanup PDF & Images\n(ADMIN: { action: 'cleanup' })"]
```

Background jobs run in `python-worker/main.py` and `python-worker/mcq_pipeline.py` (polls DB every ~5s by default).

---

## 5. Complete API Endpoint Reference

Base URL (local): `http://localhost:3000`

### Auth

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| `GET`, `POST` | `/api/auth/[...all]` | Open | Better Auth handler (email/password, Google OAuth, session, sign-out) |

---

### Dashboard & Storage

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard` | `ADMIN`, `MODERATOR` | Aggregated stats & per-book pipeline status |
| `GET` | `/api/storage` | `ADMIN`, `MODERATOR` | PDF storage slot usage |

#### `GET /api/admin/dashboard` Response (`data`)

```ts
{
  totalBooks: number;
  storage: { used: number; limit: number }; // limit is 5 (MAX_STORED_PDFS)
  publishedMcqs: number;
  books: Array<{
    id: number;
    title: string;
    subject: string;
    hasPdf: boolean;
    processing: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
    processingError: string | null; // populated only when processing === "FAILED"
    pages: number;
    aiDone: number;
    aiActive: number; // QUEUED + PROCESSING
    aiFailed: number;
    mcqs: number;
    checked: number; // PASSED + SUSPICIOUS
    suspicious: number;
    checkFailed: number;
    reviewed: number; // reviewStatus !== "PENDING"
    approvedUnpublished: number; // APPROVED && !published
    published: number;
    allPublished: boolean; // active (>0, non-REJECTED) all published
    canCleanup: boolean; // hasFiles && allPublished && processing === COMPLETED && all pages aiDone
    cleanup: "DONE" | "QUEUED" | "FAILED" | "NOT_STARTED";
    cleanupError: string | null;
  }>;
}
```

#### `GET /api/storage` Response (`data`)

```json
{ "used": 2, "limit": 5 }
```

---

### Subjects

Source: `app/api/subjects/**`, `lib/validations/curriculum.ts`, `lib/services/subject.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/subjects` | Open | List all subjects ordered by `name` (includes `_count: { topics, books }`) |
| `POST` | `/api/subjects` | `ADMIN`, `MODERATOR` | Create subject (`201`) |
| `GET` | `/api/subjects/[id]` | Open | Get subject with ordered `topics` and `books` |
| `PATCH` | `/api/subjects/[id]` | `ADMIN`, `MODERATOR` | Rename subject |
| `DELETE` | `/api/subjects/[id]` | `ADMIN` | Delete subject (`409` if referenced) |

Body (`POST` / `PATCH`):
```json
{ "name": "English" }
```
Validation: `name` trimmed, `1..120` chars, unique.

---

### Topics

Source: `app/api/topics/**`, `lib/validations/curriculum.ts`, `lib/services/topic.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/topics` | Open | List topics (optional `?subjectId=1`; includes `subject: { id, name }`, `_count: { mcqs }`) |
| `POST` | `/api/topics` | `ADMIN`, `MODERATOR` | Create topic (`201`) |
| `GET` | `/api/topics/[id]` | Open | Get single topic with `subject` & `_count.mcqs` |
| `PATCH` | `/api/topics/[id]` | `ADMIN`, `MODERATOR` | Update `subjectId` and/or `name` (at least one required) |
| `DELETE` | `/api/topics/[id]` | `ADMIN` | Delete topic (`409` if referenced) |

Body (`POST`):
```json
{ "subjectId": 1, "name": "Tense" }
```
Validation: `subjectId` positive int, `name` trimmed `1..120` chars, unique per `(subjectId, name)`.

---

### Books & Actions

Source: `app/api/books/route.ts`, `app/api/books/[id]/**`, `lib/validations/content.ts`, `lib/services/book.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/books` | Open | List books (optional `?subjectId=1`; includes `subject`, `_count.pages`, `hasPdf`, `pdfSize` string/null; omits `pdfKey`) |
| `POST` | `/api/books` | `ADMIN`, `MODERATOR` | Create book (`201`, returns `toPublicBook`) |
| `GET` | `/api/books/[id]` | Open | Get book with ordered `pages: [{ id, number, status }]`, `hasPdf`, `pdfSize` |
| `PATCH` | `/api/books/[id]` | `ADMIN`, `MODERATOR` | Update `subjectId`, `title`, `author`, `edition` (at least one required) |
| `DELETE` | `/api/books/[id]` | `ADMIN` | Deletes B2 files first, then DB record. Returns `409` (`BOOK_BUSY`) if upload/processing/cleanup is still active |
| `GET` | `/api/books/[id]/overview` | `ADMIN`, `MODERATOR` | Book detail stats (`toReview`, `approvedUnpublished`, `published`, `rejected`, `recheckNeeded`), pages list, and per-topic breakdown |
| `POST` | `/api/books/[id]/actions` | `ADMIN`, `MODERATOR` (`cleanup`: `ADMIN` only) | Trigger pipeline action on a book |
| `GET` | `/api/books/[id]/pdf-url` | Authenticated | Returns `{ url, title }` — presigned B2 download URL (`expiresIn: 3600`, `Cache-Control: private, no-store`) |

#### `POST /api/books` Body

```json
{
  "subjectId": 1,
  "title": "English Master Book",
  "author": "Author Name",
  "edition": "2026"
}
```
Validation: `title` required (`1..200`, unique), `author` optional/nullable (`<=120`), `edition` optional/nullable (`<=60`).

#### `POST /api/books/[id]/actions` Body & Behavior

| `action` | Allowed Role | Effect | Response (`data`) | Errors |
| --- | --- | --- | --- | --- |
| `"generate"` | `ADMIN`, `MODERATOR` | Queues `DONE` pages with `imageKey` & `aiStatus IN (NONE, FAILED)` for extraction; resets `FAILED` MCQ checks to `PENDING` | `{ pages: number, checks: number }` | — |
| `"publish"` | `ADMIN`, `MODERATOR` | Sets `published: true` on all MCQs in book where `reviewStatus === "APPROVED"` and `published === false` | `{ published: number }` | — |
| `"retry"` | `ADMIN`, `MODERATOR` | Re-queues latest `FAILED` `PdfProcessingJob` for the current `pdfKey` | `{ queued: true }` | `409` if no failed job to retry |
| `"cleanup"` | `ADMIN` only | Sets `cleanupRequestedAt = NOW()`, clears `cleanupError` (worker deletes B2 PDF & page images only if eligible) | `{ queued: true }` | `403` for `MODERATOR` |

---

### Multipart PDF Upload (B2)

Source: `app/api/books/upload/**`, `lib/services/pdf-upload.service.ts`, `lib/storage/browser-pdf-upload.ts`

> **Recommended:** Call `uploadBookPdf({ bookId, file, onProgress })` from `@/lib/storage/browser-pdf-upload` instead of calling these 4 endpoints manually. It handles validation, `%PDF-` signature check, 10 MB chunking, 3x concurrency, retries, idempotent completion, and abort on error.

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `POST` | `/api/books/upload` | `ADMIN`, `MODERATOR` | Init upload session (3h expiry) + B2 multipart upload (`201`) |
| `POST` | `/api/books/upload/part-url` | `ADMIN`, `MODERATOR` | Get presigned B2 `PUT` URL for part `1..10000` (expires in `3600s`) |
| `POST` | `/api/books/upload/complete` | `ADMIN`, `MODERATOR` | Complete B2 multipart (idempotent), verify size/type, delete old pages (only if 0 MCQs), queue `PdfProcessingJob` |
| `POST` | `/api/books/upload/abort` | `ADMIN`, `MODERATOR` | Abort B2 multipart upload + mark session `ABORTED` |

#### Upload Request & Response Shapes

1. **`POST /api/books/upload`**
   - Body: `{ bookId: number, fileName: string, fileSize: number }` (must end in `.pdf`, `1 byte` to `500 MB`)
   - Response (`201`): `{ sessionId, bookId, key, uploadId, fileName, fileSize, expiresAt }`
   - `409` errors: book already has MCQs, processing in progress, upload already in progress, or PDF storage full (`5/5`).

2. **`POST /api/books/upload/part-url`**
   - Body: `{ key: string, uploadId: string, partNumber: number }`
   - Response: `{ url, partNumber, expiresIn: 3600 }`
   - Upload chunk directly to `url` via `PUT`, read `ETag` response header.

3. **`POST /api/books/upload/complete`**
   - Body: `{ sessionId: string, key: string, uploadId: string, parts: [{ PartNumber: number, ETag: string }] }`
   - Response: `{ message, bookId, key, fileSize, processingJobId? }`
   - Errors: `409` (inactive session / has MCQs / processing), `422` (B2 metadata mismatch), `503` (rejected cleanup incomplete — retry).

4. **`POST /api/books/upload/abort`**
   - Body: `{ key: string, uploadId: string }`
   - Response: `{ message, sessionId }`

---

### Pages & Page Images

Source: `app/api/pages/**`, `lib/validations/content.ts`, `lib/services/page.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/pages` | Open (filtered for non-staff) | Optional `?bookId=1&status=DONE`. Staff get full page records with `book` & `_count.mcqs`; non-staff get only `{ id, bookId, number, book }` |
| `POST` | `/api/pages` | `ADMIN`, `MODERATOR` | Manually create a page (`createdById` set from session) (`201`) |
| `GET` | `/api/pages/[id]` | Open (filtered for non-staff) | Staff get page with all MCQs, options & tags; non-staff get `{ id, number, book, mcqs }` (published + sanitized only) |
| `PATCH` | `/api/pages/[id]` | `ADMIN`, `MODERATOR` | Update `number`, `imageUrl`, `status`, `error`, `attempts` |
| `DELETE` | `/api/pages/[id]` | `ADMIN` | Delete page (cascades its MCQs) |
| `GET` | `/api/pages/[id]/image` | Authenticated | Streams page image directly from B2 (`status === "DONE"` & `imageKey` required). `Cache-Control: private, max-age=3600, immutable`, `Vary: Cookie`, `X-Content-Type-Options: nosniff` |

#### `POST /api/pages` Body

```json
{
  "bookId": 1,
  "number": 1,
  "imageUrl": "https://example.com/page-1.png",
  "publicId": "unique-public-id-1",
  "status": "PENDING"
}
```

---

### Exam Tags

Source: `app/api/exam-tags/**`, `lib/validations/content.ts`, `lib/services/exam-tag.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/exam-tags` | Open | List all exam tags ordered by `year desc, name asc` (includes `_count.mcqTags`) |
| `POST` | `/api/exam-tags` | `ADMIN`, `MODERATOR` | Create exam tag (`201`) |
| `GET` | `/api/exam-tags/[id]` | Open | Get single exam tag with `_count.mcqTags` |
| `PATCH` | `/api/exam-tags/[id]` | `ADMIN`, `MODERATOR` | Update exam tag `name` and/or `year` |
| `DELETE` | `/api/exam-tags/[id]` | `ADMIN` | Delete exam tag |

Body (`POST`):
```json
{ "name": "BCS", "year": 45 }
```
Validation: `name` required (`1..100`), `year` optional/nullable (`1950..2100`), unique per `(name, year)`.

---

### MCQs & Review

Source: `app/api/mcqs/**`, `lib/validations/content.ts`, `lib/services/mcq.service.ts`, `lib/services/review.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/mcqs` | Open (filtered/masked for non-staff) | Paginated MCQ list |
| `POST` | `/api/mcqs` | `ADMIN`, `MODERATOR` | Create MCQ with options & optional `examTagIds` (`201`) |
| `GET` | `/api/mcqs/[id]` | Open (published & masked for non-staff) | Single MCQ with `page`, `topic`, `options`, `examTags` |
| `PATCH` | `/api/mcqs/[id]` | `ADMIN`, `MODERATOR` | Update MCQ; replaces `options`/`examTagIds` transactionally. **Resets `reviewStatus: "PENDING"` and `published: false`!** |
| `DELETE` | `/api/mcqs/[id]` | `ADMIN` | Delete MCQ |
| `POST` | `/api/mcqs/[id]/review` | `ADMIN`, `MODERATOR` | Review action: `"approve"`, `"reject"`, or `"recheck"` |

#### `GET /api/mcqs` Query Params

| Param | Type | Access | Description |
| --- | --- | --- | --- |
| `topicId` | int | Open | Filter by topic |
| `subjectId` | int | Open | Filter by subject |
| `pageId` | int | Open | Filter by page |
| `bookId` | int | Open | Filter by book (changes sort to `page.number ASC, id ASC`) |
| `examTagId` | int | Open | Filter by exam tag |
| `page` | int (default `1`) | Open | Page number |
| `limit` | int (default `20`, max `100`) | Open | Items per page |
| `reviewStatus` | `PENDING \| APPROVED \| REJECTED` | Staff only | Ignored for non-staff |
| `aiCheckStatus` | `PENDING \| PROCESSING \| PASSED \| SUSPICIOUS \| FAILED` | Staff only | Ignored for non-staff |
| `q` | string | Open | Case-insensitive search on `question`, `questionNo`, or `explanation` |
| `published` | `true \| false` | Staff only | Forced to `true` for non-staff |
| `needsReview` | `true \| false` | Staff only | Ignored for non-staff |

Response (`data`):
```ts
{
  items: Mcq[]; // non-staff items pass through toPublicMcq() (strips internal review/AI/imageKey fields)
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
```

#### `POST /api/mcqs` / `PATCH /api/mcqs/[id]` Body

```json
{
  "pageId": 1,
  "topicId": 1,
  "questionNo": "1",
  "question": "Question text",
  "explanation": "Optional explanation",
  "needsReview": false,
  "note": null,
  "options": [
    {
      "sortOrder": 1,
      "label": "A",
      "text": "Option A",
      "isCorrect": false,
      "isBookAnswer": false,
      "isAiAnswer": false
    },
    {
      "sortOrder": 2,
      "label": "B",
      "text": "Option B",
      "isCorrect": true,
      "isBookAnswer": true,
      "isAiAnswer": false
    }
  ],
  "examTagIds": [1]
}
```
Validation rules:
- `options`: min 2 items; on `POST`, at most 1 option can have `isCorrect: true`.
- `published` is **not** accepted in `createMcqSchema` or `updateMcqSchema`.
- `PATCH` requires at least 1 field; `options` and `examTagIds` replace the entire existing set when provided.

#### `POST /api/mcqs/[id]/review` Body

```json
{ "action": "approve" }
```

| `action` | Effect | Errors |
| --- | --- | --- |
| `"approve"` | Sets `reviewStatus: "APPROVED"`, `needsReview: false`, `reviewedById` | `409` if not exactly 1 option has `isCorrect: true` |
| `"reject"` | Sets `reviewStatus: "REJECTED"`, `published: false`, `reviewedById` | `404` if MCQ missing |
| `"recheck"` | Resets `reviewStatus: "PENDING"`, `published: false`, `aiCheckStatus: "PENDING"`, `aiCheckAttempts: 0`, `aiCheckNote: null`, `aiCheckNextTryAt: now` | `404` if MCQ missing |

#### `aiSuggestion` JSON Structure (from `python-worker/mcq_pipeline.py`)

When `aiCheckStatus === "SUSPICIOUS"`, `mcq.aiSuggestion` contains:
```ts
{
  question: string;
  explanation: string;
  correctIndex: number; // 0-based index into options[]
  options: Array<{ label: string; text: string }>;
}
```
The AI checker never overwrites MCQ data directly — the UI should let admins preview/apply the suggestion into the form and explicitly Save.

---

### Users

Source: `app/api/users/**`, `lib/validations/user.ts`, `lib/services/user.service.ts`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users` | `ADMIN` | List users (optional `?role=USER\|MODERATOR\|ADMIN&q=search` matching name/email case-insensitively) |
| `POST` | `/api/users` | `ADMIN` | Create pre-approved user record (no password) (`201`) |
| `GET` | `/api/users/[id]` | `ADMIN` or self | Get safe user profile with `_count: { createdPages, reviewedMcqs, sessions }` |
| `PATCH` | `/api/users/[id]` | `ADMIN` | Update `name`, `role`, `emailVerified` (blocks self-downgrade from `ADMIN` → `400`) |
| `DELETE` | `/api/users/[id]` | `ADMIN` | Delete user (blocks self-delete → `400`) |

Body (`POST`):
```json
{
  "name": "Moderator Name",
  "email": "mod@example.com",
  "role": "MODERATOR",
  "emailVerified": false
}
```
Note: `email` is automatically lowercased; `user.id` is a string UUID (not an integer).

---

## 6. Ready-to-Use Client Helpers & Files

| File | What It Gives You |
| --- | --- |
| `lib/auth-client.ts` | `authClient`, `signIn`, `signOut`, `useSession` |
| `lib/storage/browser-pdf-upload.ts` | `uploadBookPdf({ bookId, file, onProgress })` |
| `lib/validations/pdf.ts` | `MAX_PDF_SIZE` (500 MB), `pdfFileSchema`, `validatePdfFile(file)` |
| `lib/validations/content.ts` | Zod schemas for Book, Page, ExamTag, MCQ, Options |
| `lib/validations/curriculum.ts` | Zod schemas for Subject & Topic |
| `lib/validations/user.ts` | Zod schemas for User & `userRoleEnum` |
| `lib/public-data.ts` | `toPublicMcq()` sanitizer |
| `lib/api-response.ts` | `ok()`, `fail()`, `parseIntId()`, `handlePrismaError()` |
| `lib/services/*.service.ts` | Server-side Prisma services (useful for importing types like `Awaited<ReturnType<typeof getDashboard>>`) |

---

## 7. Database Enums & Key Types

From `prisma/schema.prisma` (generated client at `@/app/generated/prisma/client`):

| Enum | Values |
| --- | --- |
| `UserRole` | `USER`, `MODERATOR`, `ADMIN` |
| `PageStatus` | `PENDING`, `PROCESSING`, `DONE`, `FAILED` |
| `AiStatus` | `NONE`, `QUEUED`, `PROCESSING`, `DONE`, `FAILED` |
| `ReviewStatus` | `PENDING`, `APPROVED`, `REJECTED` |
| `AiCheckStatus` | `PENDING`, `PROCESSING`, `PASSED`, `SUSPICIOUS`, `FAILED` |
| `PdfUploadStatus` | `INITIATED`, `COMPLETED`, `ABORTED`, `EXPIRED` |
| `PdfProcessingStatus` | `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED` |

Also note on `McqOption`: keep `isCorrect`, `isBookAnswer`, and `isAiAnswer` visually distinct — do not collapse them into one flag.

---

## 8. Important Rules & Frontend Gotchas

1. **No single-MCQ publish toggle:** Publish happens **per book** via `POST /api/books/[id]/actions` with `{ action: "publish" }`. It publishes all `APPROVED` unpublished MCQs in that book.
2. **Editing resets approval:** Calling `PATCH /api/mcqs/[id]` automatically resets `reviewStatus: "PENDING"` and `published: false`. Warn users or disable Approve/Reject while a card has unsaved changes (see `ReviewPanel.tsx`).
3. **Strict approval rule:** `approve` returns `409` unless **exactly 1** option has `isCorrect: true`.
4. **`pdfSize` is a `string | null`:** Prisma stores `BigInt`; the API serializes it as a string to keep JSON safe.
5. **5-PDF storage limit:** `MAX_STORED_PDFS = 5` counts active `Book.pdfKey`, active `PdfUploadSession`, and `PdfProcessingJob.previousPdfKey`. Always check `/api/storage` before opening a file picker and still handle `409` from `/api/books/upload`.
6. **PDF replacement blocked with MCQs:** If a book already has ≥ 1 MCQ, uploading a replacement PDF returns `409`. Prompt the user to create a new Book for a new edition.
7. **Cleanup is irreversible & `ADMIN`-only:** `action: "cleanup"` deletes the PDF and page images from B2 while keeping `Book`, `Page` rows, and `Mcq` rows. Always use a confirmation dialog and check `book.canCleanup`.
8. **B2 CORS for multipart upload:** B2 must expose the `ETag` response header for browser `PUT` uploads, or `uploadBookPdf` throws `ETag missing for part ...`.
9. **Dashboard live updates:** No WebSockets/SSE exist yet. `AdminDashboard.tsx` polls `GET /api/admin/dashboard` every **5 seconds**.
10. **Non-staff masking:** Always test UI with `MODERATOR` and `ADMIN` accounts; `USER` accounts get masked MCQs/pages and `403` on admin routes.
11. **Unique constraints (`409` on duplicate):**
    - `Subject.name`
    - `Topic (subjectId, name)`
    - `Book.title`
    - `Page (bookId, number)`
    - `ExamTag (name, year)`
    - `McqOption (mcqId, sortOrder)` and `(mcqId, label)`
    - `User.email`
12. **Check `ADMIN` vs `MODERATOR` in UI:** Hide/disable `DELETE` endpoints, `POST /api/books/[id]/actions` (`cleanup`), and all `/api/users` management UI for `MODERATOR`.

---

## 9. API Readiness for Planned UI Pages

| Planned Dashboard Route | Backend API Status |
| --- | --- |
| `/dashboard` (overview) | ✅ Ready (`GET /api/admin/dashboard`, `GET /api/storage`) |
| `/dashboard/books` | ✅ Ready (`/api/books`, `/api/books/[id]`, `/api/books/[id]/actions`, `/api/books/upload/*`) |
| `/dashboard/review/[bookId]` | ✅ Ready (`/api/mcqs`, `/api/mcqs/[id]`, `/api/mcqs/[id]/review`, `/api/pages/[id]/image`, `/api/topics`) |
| `/dashboard/subjects` | ✅ Ready (`/api/subjects`, `/api/subjects/[id]`) |
| `/dashboard/topics` | ✅ Ready (`/api/topics`, `/api/topics/[id]`) |
| `/dashboard/pages` | ✅ APIs ready (`/api/pages`, `/api/pages/[id]`, `/api/pages/[id]/image`) — page viewer integrated inside `/reader/[bookId]` & Review `By page` mode |
| `/dashboard/mcqs` | ✅ Ready (`/api/mcqs`, `/api/mcqs/[id]`, `/api/mcqs/[id]/review`) |
| `/dashboard/exam-tags` | ✅ Ready (`/api/exam-tags`, `GET/PATCH/DELETE /api/exam-tags/[id]`) |
| `/dashboard/users` | ✅ Ready (`/api/users`, `/api/users/[id]`, `ADMIN` only) |
| `/dashboard/settings` | ✅ Implemented (account, storage quota, policy overview) |
