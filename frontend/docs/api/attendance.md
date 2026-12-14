# Attendance and time rewards

The frontend mock shares records between tabs on the same origin. Django should
use server time, authenticate each action and enforce one record per volunteer
and shift. Store timestamps with timezone information.

## Volunteer

- `POST /api/shifts/{shift_id}/clock-in/` creates a pending request for a confirmed volunteer. Allow requests from five minutes before the start up to, but excluding, the end. Reject self-participation by assigned coordinators. A rejected request may be retried while the window is open.
- `POST /api/shifts/{shift_id}/clock-out/` closes the caller's validated attendance at the current time. Show a confirmation before leaving early.
- Include `attendance` on volunteer shifts. Use null before the first request. Otherwise return `requestedAt`, `rejected`, `clockedInAt` (validated paid start or null) and `clockedOutAt` (actual end or null).
- `GET /api/me/gems/` returns a list of organisation IDs, names and balances. Never pool rewards across organisations.

## Coordinator

Only allow current organisation members assigned to the activity. Include attendance
on the shift roster for confirmed volunteers. Keep completed shifts readable.

- `POST /api/coordinator/shifts/{shift_id}/attendance/{volunteer_id}/validate/` accepts a pending request with a chosen start timestamp. Default to the scheduled start for early arrivals and the validation time for late arrivals. Never credit time before both the schedule and the request. The latest selectable time is now, or the scheduled start if it is still in the future.
- `POST /api/coordinator/shifts/{shift_id}/attendance/{volunteer_id}/reject/` rejects a pending request without cancelling the volunteer's confirmed place.
- `PATCH /api/coordinator/shifts/{shift_id}/attendance/{volunteer_id}/` changes the validated start within the same bounds while attendance is open.
- `POST /api/coordinator/shifts/{shift_id}/attendance/{volunteer_id}/clock-out/` closes an active attendance early.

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

`POST /api/coordinator/shifts/{shift_id}/attendance/{volunteer_id}/feedback/`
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

## State and payload examples

Send `{}` for volunteer clock-in, either checkout and coordinator rejection.
For validation send `{}` to accept the default or the same timestamp field as
a correction, for example `{"clockedInAt":"2027-04-15T06:00:00Z"}`. The field
is required for PATCH. Apply these rules using the server's current time.

| Current state                      | Allowed action                                                               | Result                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------- |
| No request or rejected             | Confirmed volunteer requests clock-in in the allowed window                  | Pending with server request time                          |
| Pending                            | Assigned coordinator validates or rejects                                    | Validated with paid start, or rejected with no paid start |
| Validated                          | Assigned coordinator adjusts start before checkout and scheduled end         | Validated with corrected start                            |
| Validated                          | Volunteer or assigned coordinator checks out early, or scheduled end arrives | Completed, eligible for a single time credit              |
| No validated start at the deadline | No further clock-in actions                                                  | Absent, zero credit                                       |
| Completed with positive duration   | Assigned coordinator gives optional feedback                                 | Same attendance, one signed adjustment                    |

Derive state from the fields. `requestedAt` records the latest request.
`rejected` distinguishes a rejected request from a pending one. Reject a
second request while pending or validated. A future validated start leaves
the timer at zero until that instant. An early departure before the paid
start yields zero. Do not award feedback for zero worked time.

For a request at 05:58 UTC, scheduled start 06:00 and end 07:35, the completed
response after positive feedback is

```json
{
    "requestedAt": "2027-04-15T05:58:00Z",
    "rejected": false,
    "clockedInAt": "2027-04-15T06:00:00Z",
    "clockedOutAt": "2027-04-15T07:35:00Z",
    "feedback": {
        "vote": "positive",
        "coordinatorId": "9",
        "createdAt": "2027-04-15T07:40:00Z",
        "gems": 10
    }
}
```

Omit `feedback` when no vote exists. `GET /api/me/gems/` returns one balance
per organisation with credits. Sort entries newest first. Show shift credits
at checkout with a separate signed `feedback` amount (zero by default). A
challenge produces a separate entry at award time. Include a zero balance if
there is history. The example below includes 10 time gems, 10 feedback gems
and 30 challenge gems.

```json
[
    {
        "id": "7",
        "name": "Green Streets",
        "gems": 50,
        "entries": [
            {
                "kind": "shift",
                "title": "Community garden",
                "at": "2027-04-15T07:35:00Z",
                "attendance": 10,
                "feedback": 10
            },
            {
                "kind": "challenge",
                "title": "Community garden",
                "at": "2027-04-15T07:20:00Z",
                "challenge": "Tool sorting",
                "gems": 30
            }
        ]
    }
]
```
