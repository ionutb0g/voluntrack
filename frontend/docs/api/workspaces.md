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
shifts across all organisations in the same transaction. Reject overlaps with 409. Two intervals conflict when each starts before the other ends. Adjacent
intervals are allowed. Withdrawn and declined applications do not block time.

Each shift in the volunteer response includes `conflict`, either null or the
conflicting activity title, startsAt and endsAt. Recheck on submission.

## Coordinator invitations

- `POST /api/org/coordinator-invitations/` accepts `{ "email": "alex@example.test" }` from an organisation. Trim and lowercase the email and match an existing volunteer. Reject existing memberships and duplicate pending invitations. Derive the organisation from the session.
- `GET /api/org/coordinator-invitations/` lists pending volunteers for the signed-in organisation. Return each volunteer's ID, name and email.
- `GET /api/me/coordinator-invitations/` lists pending organisations (ID and name) for the signed-in volunteer.
- `POST /api/me/coordinator-invitations/{org_id}/accept/` accepts only the caller's invitation. Atomically activate membership and clear the pending invitation. Include the organisation in the volunteer's workspaces and the volunteer in the organisation's coordinator roster. Activity assignments remain separate.

The browser mock shares invitations between tabs on the same origin. It does not send email.

## Organisation administration

These proposed endpoints use the organisation from the signed-in session.

- `DELETE /api/org/coordinator-invitations/{volunteer_id}/` revokes a pending invitation. Reject an already accepted invitation without altering the membership.
- `DELETE /api/org/coordinators/{volunteer_id}/` ends membership and removes assignments for this organisation. Preserve the volunteer account. Return 409 if any activity with an active or upcoming shift would lose its last coordinator.
- `GET /api/org/profile/` returns the organisation name, email, city, founding year, description and logo URL.
- `PATCH /api/org/profile/` accepts a multipart logo upload (JPEG, PNG or WebP up to 5 MB). Return the updated profile. The mock stores a square, centre-cropped image locally.

## Coordinator shift review

Include upcoming and active shifts on assigned activities with start and end times,
capacity and counts for pending, confirmed and waitlisted volunteers. Restrict
both operations below to current members assigned to the shift's activity.
Verify the organisation, activity and shift belong together.

- `GET /api/coordinator/shifts/{shift_id}/applications/` returns volunteer ID, display name, status and waitlist position. Omit withdrawn applications.
- `PATCH /api/coordinator/shifts/{shift_id}/applications/{volunteer_id}/` accepts a status of `confirmed` or `declined` for pending and waitlisted applications. Clear the waitlist position after a decision.

Check the current application state and shift end time in the same transaction
as the update. For confirmations, lock the shift and recheck capacity, conflicting
applications and self-participation. Return 409 on a stale decision or a full shift.
The volunteer's shift list and the coordinator's roster should reflect the same record.
