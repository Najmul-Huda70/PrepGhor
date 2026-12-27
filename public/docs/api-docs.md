# PrepGhor API Documentation

This document lists all backend REST API endpoints for **PrepGhor**, intended for frontend integration.

## Base URL & Response Format

- **Local base URL:** `http://localhost:3000`
- All endpoints return JSON in a standardized format.

### Success

```json
{
  "success": true,
  "data": {}
}
```

### Error

```json
{
  "success": false,
  "error": "Error message",
  "details": {}
}
```

`details` is included mainly for Zod validation errors (`400 Bad Request`).

## Authentication & Roles

Authentication is handled by Better Auth at:

`/api/auth/[...all]`

Roles:

- `USER`
- `MODERATOR`
- `ADMIN`

### Common Status Codes

| Status | Meaning |
|---|---|
| `200` / `201` | Success |
| `400` | Invalid ID, query parameter, or validation failure |
| `401` | Unauthenticated |
| `403` | Insufficient role / forbidden |
| `404` | Record not found |
| `409` | Duplicate record or foreign key conflict |
| `500` | Internal server error |

---

## 1. Subjects (`/api/subjects`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/subjects` | Open | List all subjects (with topic and book counts) |
| POST | `/api/subjects` | `ADMIN`, `MODERATOR` | Create a subject |
| GET | `/api/subjects/[id]` | Open | Get subject details (includes topics and books) |
| PATCH | `/api/subjects/[id]` | `ADMIN`, `MODERATOR` | Update subject name |
| DELETE | `/api/subjects/[id]` | `ADMIN` | Delete a subject |

### Create / Update Body

```json
{
  "name": "Physics"
}
```

---

## 2. Topics (`/api/topics`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/topics` | Open | List topics (optional query: `?subjectId=1`) |
| POST | `/api/topics` | `ADMIN`, `MODERATOR` | Create a topic |
| GET | `/api/topics/[id]` | Open | Get a single topic (with subject and MCQ count) |
| PATCH | `/api/topics/[id]` | `ADMIN`, `MODERATOR` | Update topic `subjectId` and/or name |
| DELETE | `/api/topics/[id]` | `ADMIN` | Delete a topic |

### Create Body

```json
{
  "subjectId": 1,
  "name": "Vector"
}
```

---

## 3. Books (`/api/books`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/books` | Open | List books (optional query: `?subjectId=1`) |
| POST | `/api/books` | `ADMIN`, `MODERATOR` | Create a book |
| GET | `/api/books/[id]` | Open | Get book details with ordered pages |
| PATCH | `/api/books/[id]` | `ADMIN`, `MODERATOR` | Update book fields |
| DELETE | `/api/books/[id]` | `ADMIN` | Delete a book |

### Create Body

```json
{
  "subjectId": 1,
  "title": "Physics 1st Paper - Sample Bank",
  "author": "PrepGhor Editorial",
  "edition": "2026"
}
```

---

## 4. Pages (`/api/pages`)

Page status enum:

- `PENDING`
- `PROCESSING`
- `DONE`
- `FAILED`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/pages` | Open | List pages (optional filters: `?bookId=1&status=DONE`) |
| POST | `/api/pages` | `ADMIN`, `MODERATOR` | Create a page (`createdById` is set from the session) |
| GET | `/api/pages/[id]` | Open | Get page details with its MCQs, options, and tags |
| PATCH | `/api/pages/[id]` | `ADMIN`, `MODERATOR` | Update page (`number`, `imageUrl`, `status`, `error`, `attempts`) |
| DELETE | `/api/pages/[id]` | `ADMIN` | Delete a page |

### Create Body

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

## 5. Exam Tags (`/api/exam-tags`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/exam-tags` | Open | List all exam tags (with MCQ count) |
| POST | `/api/exam-tags` | `ADMIN`, `MODERATOR` | Create an exam tag |
| DELETE | `/api/exam-tags/[id]` | `ADMIN` | Delete an exam tag |

### Create Body

```json
{
  "name": "DU Ka",
  "year": 2024
}
```

---

## 6. MCQs (`/api/mcqs`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/mcqs` | Open | Paginated MCQ list with filters |
| POST | `/api/mcqs` | `ADMIN`, `MODERATOR` | Create an MCQ with options and exam tags |
| GET | `/api/mcqs/[id]` | Open | Get a single MCQ with page, topic, options, and tags |
| PATCH | `/api/mcqs/[id]` | `ADMIN`, `MODERATOR` | Update MCQ; replace options and `examTagIds` transactionally |
| DELETE | `/api/mcqs/[id]` | `ADMIN` | Delete an MCQ |

### Supported Query Parameters for `GET /api/mcqs`

| Parameter | Type / Allowed Values | Description |
|---|---|---|
| `topicId` | Integer | Filter by topic |
| `subjectId` | Integer | Filter by subject |
| `pageId` | Integer | Filter by page |
| `examTagId` | Integer | Filter by exam tag |
| `published` | `true` / `false` | Filter by publication status |
| `needsReview` | `true` / `false` | Filter by review status |
| `page` | Integer, default `1` | Page number |
| `limit` | Integer, default `20`, max `100` | Number of records per page |

### Create Body

```json
{
  "pageId": 1,
  "topicId": 1,
  "questionNo": "1",
  "question": "Question text here",
  "explanation": "Optional explanation",
  "needsReview": false,
  "published": true,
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

---

## 7. Users (`/api/users`)

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/users` | `ADMIN` | List users (optional filters: `?role=USER&q=search`) |
| POST | `/api/users` | `ADMIN` | Create a pre-approved user record (no password) |
| GET | `/api/users/[id]` | `ADMIN` or self | Get user profile |
| PATCH | `/api/users/[id]` | `ADMIN` | Update name, role, or `emailVerified` (blocks self-downgrade) |
| DELETE | `/api/users/[id]` | `ADMIN` | Delete user (blocks self-delete) |

### Create Body

```json
{
  "name": "Student Name",
  "email": "student@example.com",
  "role": "USER",
  "emailVerified": false
}
```

