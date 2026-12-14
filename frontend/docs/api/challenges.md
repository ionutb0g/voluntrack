# Activity challenges

Proposed Django contract. An organisation sets a nonnegative integer
`challengeBudget` on an activity draft. Zero disables creation. The budget is
per volunteer across the entire activity. A budget of 100 and two challenges
worth 30 and 40 leave 30 available, whether one or fifty people complete them.
Attendance credits and feedback adjustments are separate.

## Reads

Return `challengeBudget` and `challenges` on activity details. Each challenge
has an ID, title, description, positive integer `gems` and a `completed` flag
for the caller. Never expose other volunteers' awards in the volunteer response.

The coordinator view additionally needs the current revision, existing award
recipients and eligible volunteers. Return each volunteer once, even when they
attended multiple shifts. A confirmed place alone is insufficient. Require a
validated clock-in on at least one shift of this activity. Both active and
completed attendance qualify.

## Coordinator writes

Use `/api/coordinator/activities/{activity_id}/challenges/` as the collection.
Require an active membership and an assignment to the specified activity on
every request. Derive the coordinator identity from the session.

| Method | Relative path            | Request                               |
| ------ | ------------------------ | ------------------------------------- |
| POST   | Collection               | Title, description and gems           |
| PATCH  | `{challenge_id}/`        | Title, description, gems and revision |
| DELETE | `{challenge_id}/`        | Expected revision                     |
| POST   | `{challenge_id}/awards/` | Revision and selected volunteer IDs   |

Reject blank titles and descriptions, fractional or nonpositive rewards, stale
revisions and allocations above budget. Lock the activity when checking the
total allocation to serialize concurrent edits. Allow edits and deletion only
before the first award. Deleting an unawarded challenge releases its allocation.

Validate the entire award batch in one transaction. Enforce a unique constraint
on challenge and volunteer, independent of shift and coordinator. Reject a
previously awarded recipient or a stale challenge with 409. Save the coordinator,
recipient, timestamp and credit together. An award locks the challenge terms
but other eligible volunteers can still earn it.

## Volunteer balance

Include a separate credit for each completion in the activity organisation's
gem history. Return the activity title, challenge title, award timestamp and
positive gem amount. The frontend mock derives the credit from the immutable
award, so reloads never credit it twice.
