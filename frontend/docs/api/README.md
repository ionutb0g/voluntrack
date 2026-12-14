# Voluntrack API handoff

**Proposed contract 0.1.0 for the current SvelteKit screens.** The app still uses
browser mocks. The Django branch has a different interface in several places.
Start with [the Django comparison](django.md) before assigning implementation work.

[OpenAPI 3.1](openapi.yaml) defines the HTTP paths, payloads, response codes and
examples. Import the file into a local OpenAPI 3.1 viewer or API client. All
paths in the file are relative to `/api`. The domain guides below define the
cross-record invariants that a single JSON schema cannot express.

| Read in order                              | What to implement                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------ |
| [Authentication](authentication.md)        | Session cookies, CSRF, email login and account routing                         |
| [Workspaces](workspaces.md)                | Organisation profiles, invitations, membership and assignment checks           |
| [Publishing](publishing.md)                | Draft revisions, budgets, cover upload and atomic publication                  |
| [Volunteers](volunteers.md)                | Explore, activity details, applications, overlaps and personal schedules       |
| [Attendance and feedback](attendance.md)   | Roster review, clock-in approval, checkout, time credits and optional feedback |
| [Challenges](challenges.md)                | Budget allocation, completion and award eligibility                            |
| [Model and acceptance scenarios](model.md) | Suggested relationships, write races and a three-account test                  |

## Permissions

| Actor                  | Access                                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guest                  | CSRF, sign-up and login                                                                                                                                                   |
| Volunteer              | Published activities and previews, own applications, attendance, invitations and balances                                                                                 |
| Coordinator            | A volunteer with an active organisation membership. Access to rosters, decisions, attendance, feedback and challenges also requires assignment to that specific activity. |
| Organisation           | Separate account. Own drafts, publishing, coordinator roster, invitations and profile. Scope writes to the authenticated organisation.                                    |
| Platform administrator | Provision and remove organisation accounts through Django admin. No public organisation registration or frontend administrator API in this release.                       |

A coordinator switches workspace without changing session. There is no global
coordinator role or designated coordinator per shift. Recheck permissions for
every resource and mutation, including after revocation. Never accept a caller's
account ID, role, organisation ownership, gem total or award author as authority.

## Shared wire conventions

- Use the exact trailing slashes and HTTP verbs in OpenAPI. JSON keys use camelCase. IDs are opaque JSON strings, including when backed by integer primary keys. Foreign keys in URLs use the IDs returned by the API.
- Send JSON with `Content-Type: application/json`. A body marked `Empty` is `{}`. DELETE requests have no body. A 204 response has no content. Lists are bare arrays unless the operation specifies an object. This release has no pagination.
- Use UTC ISO 8601 timestamps with a trailing `Z`. Persist timezone-aware datetimes. Compare schedule calendar dates in `Europe/Bucharest` for this release. The client converts local input to UTC. The server owns current time, including checkout and award timestamps.
- Use integer gem amounts. A negative amount is a signed adjustment, never an absolute balance. Scope balances to a volunteer and organisation. No cross-organisation spending or conversion.
- Images use a URL that the client can load directly. Absent cover on a draft is `null`, absent published `imageUrl` is `""`, and absent avatar or logo is `null`. Clients never send local blob URLs to Django.
- Fields marked optional may be omitted. For PATCH, omission preserves the existing field. Explicit null clears a value only where the schema permits it. The two multipart requests are illustrated in [publishing](publishing.md) and [workspaces](workspaces.md).
- Authenticate with the same-origin `sessionid` cookie. Send `X-CSRFToken` for every POST, PATCH and DELETE, including login, logout and multipart requests. Fetch a fresh token after login or registration. See [the session walkthrough](authentication.md).
- Responses containing personal state should be private and uncached. After writes, refetch the relevant list, detail and balance. The mock's tab events are an implementation detail. The HTTP contract does not require WebSockets.

## Errors and retries

Return JSON for API errors, including CSRF failures. The `error` string is
required. Clients decide recovery from HTTP status, independently of message wording.

```json
{ "error": "Tura se suprapune cu o altă înscriere." }
```

| Status    | Meaning and client behaviour                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 400       | Invalid input, missing required field or malformed request. Correct the input.                                                     |
| 401       | Invalid credentials or missing/expired session. Sign in again.                                                                     |
| 403       | Access denied or failed CSRF check. Check the session and token before retrying.                                                   |
| 404       | Unknown resource or private draft outside the caller's organisation.                                                               |
| 409       | Conflict with current state, including stale JSON revisions, duplicate awards or a full shift. Refetch before deciding what to do. |
| 412       | DELETE failed its quoted `If-Match` revision check. Reload the record.                                                             |
| 413 / 415 | Upload too large or unsupported media type. Choose another file.                                                                   |

On a lost response, read the resource before repeating a mutation. Duplicate
checkout, feedback or challenge requests must never produce a second credit.
Draft creation has no idempotency key in this proposal. Check the draft list
before resubmitting after a timeout.

## Scope and decisions to confirm

The proposed public paths, camelCase mapping, email login, unpaginated arrays,
Bucharest calendar timezone and revision headers are integration choices for
team review. Preserve the business rules if the team chooses different URLs.
The frontend adapters will need to translate any differences.

The current scope ends at earning gems and viewing balances. Reward purchases,
inventory and redemption, announcements and comments, push notifications,
location checks and offline sync are deferred. Return zero for `unreadUpdates`
and null for `distanceKm` when unavailable. No coordinates are required for
clock-in in this version. Editing published activities and cancelling published
shifts also remain outside this contract.

## Checking changes

Validate the file with an OpenAPI 3.1 validator. For example, from `frontend/`
with the Python package `openapi-spec-validator` installed, run
`openapi-spec-validator docs/api/openapi.yaml`. Keep examples aligned with
[frontend types](../../src/lib/types.ts) and [mock operations](../../src/lib/api/).
The existing frontend tests exercise the mock. Run the same business scenarios
against Django when the endpoints are available.
