# Activity access

## GET /api/organisations/{org_id}/activities/

Return the organisation ID, name, assigned published activity cards and schedule.
Include active, upcoming and past shifts so attendance and feedback remain
accessible after checkout. The volunteer Explore feed still omits ended shifts.
An owner sees its own organisation. A volunteer needs an active membership and
sees only the activities they coordinate. Return 403 outside the caller's
workspaces. Never include drafts.

A membership without assignments returns

```json
{
    "id": "7",
    "name": "Green Streets",
    "activities": [],
    "schedule": []
}
```

Each schedule row carries its shift ID, activity ID, activity title and location,
UTC start and end, capacity, and counts of confirmed, pending and waitlisted
applications. The client groups these rows by activity and computes the shortcut
window from the shift times. See `Workspace` and `ManagedShift` in OpenAPI.

## GET /api/activities/{activity_id}/

Include the boolean `isCoordinator` for the current volunteer. Keep assigned
activities visible in Explore and show their shifts as read-only.

## POST /api/shifts/{shift_id}/apply/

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

Include historical, upcoming and active shifts on assigned activities with start and end times,
capacity and counts for pending, confirmed and waitlisted volunteers. Restrict
both operations below to current members assigned to the shift's activity.
Verify the organisation, activity and shift belong together.

- `GET /api/coordinator/shifts/{shift_id}/applications/` returns volunteer ID, display name, status and waitlist position, plus attendance or null. The row ID identifies the volunteer. Omit withdrawn applications.
- `PATCH /api/coordinator/shifts/{shift_id}/applications/{volunteer_id}/` accepts a status of `confirmed` or `declined` for pending and waitlisted applications. Clear the waitlist position after a decision.

Check the current application state and shift end time in the same transaction
as the update. For confirmations, lock the shift and recheck capacity, conflicting
applications and self-participation. Return 409 on a stale decision or a full shift.
The volunteer's shift list and the coordinator's roster should reflect the same record.

## Invitation and profile examples

Post `{"email":"alex@example.test"}` to the invitation collection. Return the
invited volunteer's ID, name and normalized email. Use the same shape for sent
invitations. Received invitations expose only organisation ID and name.
`POST /api/me/coordinator-invitations/7/accept/` accepts `{}` and returns the
updated volunteer account. Recheck the pending invitation in the write
transaction. An accepted invitation cannot be revoked. A removed member must
be invited again to rejoin.

To update the organisation photo, use the same credentials as the
[publishing upload example](publishing.md#edit-sequence).

```sh
curl -X PATCH "$API/org/profile/" -b "$COOKIES" -H "X-CSRFToken: $CSRF" \
  -F 'logo=@logo.png;type=image/png'
```

Return the updated profile including the new `logoUrl`. The client currently
edits only this field.
