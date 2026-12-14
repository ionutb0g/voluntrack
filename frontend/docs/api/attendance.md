# Attendance and time rewards

The frontend mock shares records between tabs on the same origin. Django should
use server time, authenticate each action and enforce one record per volunteer
and shift. Store timestamps with timezone information.

## Volunteer

- `POST /api/shifts/{id}/clock-in/` creates a pending request for a confirmed volunteer. Allow requests from five minutes before the start up to, but excluding, the end. Reject self-participation by assigned coordinators. A rejected request may be retried while the window is open.
- `POST /api/shifts/{id}/clock-out/` closes the caller's validated attendance at the current time. Show a confirmation before leaving early.
- Include `attendance` on volunteer shifts. Use null before the first request. Otherwise return `requestedAt`, `rejected`, `clockedInAt` (validated paid start or null) and `clockedOutAt` (actual end or null).
- `GET /api/me/gems/` returns a list of organisation IDs, names and balances. Never pool rewards across organisations.

## Coordinator

Only allow current organisation members assigned to the activity. Include attendance
on the shift roster for confirmed volunteers. Keep completed shifts readable.

- `POST /api/coordinator/shifts/{id}/attendance/{volunteer_id}/validate/` accepts a pending request with a chosen start timestamp. Default to the scheduled start for early arrivals and the validation time for late arrivals. Never credit time before both the schedule and the request. The latest selectable time is now, or the scheduled start if it is still in the future.
- `POST /api/coordinator/shifts/{id}/attendance/{volunteer_id}/reject/` rejects a pending request without cancelling the volunteer's confirmed place.
- `PATCH /api/coordinator/shifts/{id}/attendance/{volunteer_id}/` changes the validated start within the same bounds while attendance is open.
- `POST /api/coordinator/shifts/{id}/attendance/{volunteer_id}/clock-out/` closes an active attendance early.

## Settlement

At the scheduled end, close every remaining validated attendance at the scheduled
timestamp. A confirmed volunteer without a validated start is absent. Reject edits
after checkout. Calculate each shift independently with
`ceil(max(0, end - validatedStart) / 600 seconds)`. An attendance of 95 minutes
earns 10 gems. Pending, rejected and zero-duration records earn nothing.

In Django, settle the credit exactly once per attendance in the same transaction
as checkout, including retries and races with automatic checkout. The browser
mock derives a completed record on read after the deadline and totals the records
for each organisation. No background browser task is required to earn the credit.

## Optional coordinator feedback

`POST /api/coordinator/shifts/{id}/attendance/{volunteer_id}/feedback/`
accepts `{"vote":"positive"}` or `{"vote":"negative"}` after a validated
checkout with positive worked time. Any current coordinator assigned to the
activity can submit. Use the authenticated coordinator ID and server timestamp.

Allow one immutable feedback row per attendance. Enforce uniqueness in the
database and commit the row and gem adjustment together. The first successful
submission wins. Return 409 on a repeated or concurrent submission, including
one by the same coordinator. Show the recorded vote to all assigned coordinators.

A positive vote adds 10 gems. A negative vote deducts the smaller of 10 gems and
that shift's attendance award. Other shifts and challenge rewards are unaffected.
No feedback means zero adjustment. Include the signed adjustment alongside the
attendance credit in the volunteer's organisation balance breakdown.
