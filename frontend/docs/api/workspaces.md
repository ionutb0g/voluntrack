# Activity access

## GET /api/organisations/{id}/activities/

Return the organisation name and upcoming activity cards in the same order as
the volunteer feed. An organisation account sees its own activities. A personal
account needs an active coordinator membership and sees only its assignments.
A membership without assignments returns an empty list. Reject requests outside
the account's workspaces with 403.

```json
{
    "name": "Green Streets",
    "activities": []
}
```

## GET /api/activities/{id}/

Include the boolean `isCoordinator` for the current volunteer. Keep assigned
activities visible in Explore and show their shifts as read-only.

## POST /api/shifts/{id}/apply/

Only a volunteer may apply. Check the coordinator assignments for the shift's
activity before applying or joining its waitlist. Reject self-participation
with 403. Membership alone does not disqualify a volunteer from other activities
at the same organisation.

## Shift conflicts

Organisations may schedule overlapping shifts. Before creating an application
or waitlist entry, check this volunteer's pending, confirmed and waitlisted
shifts across all organisations in the same transaction. Reject overlaps with
409. Two intervals conflict when each starts before the other ends. Adjacent
intervals are allowed. Withdrawn and declined applications do not block time.

Each shift in the volunteer response includes `conflict`, either null or the
conflicting activity title, startsAt and endsAt. Recheck on submission.
