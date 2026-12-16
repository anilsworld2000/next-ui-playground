# Goals API contract

The source of truth is [openapi.yaml](openapi.yaml). It describes the public
versioned API under `/api/v1`.

## Authentication

Every path except `GET /api/v1/health` requires authentication.

- A browser sends the Clerk session cookie (`__session`).
- API tests and non-browser clients send `Authorization: Bearer <JWT>`.
- Clerk sessions and bearer JWTs must resolve to the same stable user id.
- An unauthenticated request returns `401 UNAUTHENTICATED`.
- Goals belong to one stable user id. Requesting another user's goal returns
  `404 NOT_FOUND`, never `403 FORBIDDEN`.

## Request and storage rules

- JSON request bodies are limited to 256 KB, except goal import, which is limited
  to 1 MB.
- Unknown JSON properties are ignored.
- A user may store at most 500 goals.
- The server owns `createdAt` and `updatedAt`; ignored input values must not alter
  them.
- Goal and settings writes use optimistic revisions.
- Server validation does not impose create-only restrictions not present in the
  contract. For example, past target years remain valid for existing goals.

## Goal idempotency and revisions

`PUT /api/v1/goals/{id}` upserts a client-supplied UUID and is idempotent. A new
goal uses revision `0`; the server returns revision `1` after creation. Repeating
the same successful create or update is safe only when the sent revision remains
valid for that state.

- Revision `0` creates a goal.
- Subsequent updates send the current revision.
- A successful update increments the revision.
- Sending a stale revision returns `409 REVISION_CONFLICT` with `{ code,
  message, current }`.
- `PUT` may undo a delete by recreating the goal.
- `DELETE` is idempotent: deleting an existing goal or an unknown/missing goal
  both return `204`.
- Goal settings use the same revision and conflict behavior.

## Import replacement

`POST /api/v1/goals/import` replaces all caller-owned goals in one transaction.
It also replaces settings when `settings` is supplied. The response contains only
the imported goal count.

The server must not run or duplicate `computeGoalMetrics` or any other financial
formula. Goal values and settings are data; derived frontend metrics remain in
the frontend.

## Error shape

Every non-2xx response uses:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "A human-readable message.",
  "fields": {
    "name": "Must contain 1 to 150 characters."
  }
}
```

`fields` is optional. Revision conflicts include `current`, containing the
current `Goal` or `GoalSettings`.

| Code | HTTP status |
| --- | --- |
| `VALIDATION_ERROR` | 400 |
| `UNAUTHENTICATED` | 401 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `REVISION_CONFLICT` | 409 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 |
| `GOAL_LIMIT_REACHED` | 422 |
| `RATE_LIMITED` | 429 |
| `INTERNAL_ERROR` | 500 |

All API responses, including errors, use `Cache-Control: no-store`.

## Contract cases

[examples/cases.json](examples/cases.json) is a reusable list of HTTP contract
cases. Implementations, including Node and a later .NET rewrite, use the same
method, path, body, status, code, and field expectations. The matrix contains
valid full/minimal goals and the major validation and lifecycle cases.

Cases that synthesize very large data sets use explicit case fields:
`bodySizeBytes`, `generateValueHistoryCount`, or `generateGoalCount`. Test runners
must construct the corresponding JSON body before sending the request.
