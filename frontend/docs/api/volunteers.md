# Volunteer activity and shift API

All requests require a session. Use [OpenAPI](openapi.yaml) for complete payloads.
A volunteer who also coordinates an organisation keeps the same personal account.

## Browse and inspect

| Request                                   | Result                                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /api/activities/`                    | Array of `ActivityCard` for published activities with at least one unfinished shift                             |
| `GET /api/activities/{activity_id}/`      | `ActivityDetail` with the viewer's application, conflict, attendance and challenge state                        |
| `GET /api/organisations/{org_id}/`        | Public organisation profile, metrics and upcoming activity summaries                                            |
| `GET /api/coordinators/{coordinator_id}/` | Public person, biography and coordination metrics. Use the volunteer ID from the activity's coordinators array. |
| `GET /api/me/shifts/?upcoming=1`          | `MySchedule`, including active applications only                                                                |
| `GET /api/me/shifts/next/`                | `MyShift` for the nearest confirmed, unfinished shift without checkout, or JSON null                            |

Exclude drafts. Keep full activities visible for waitlisting. Order cards by
earliest remaining shift with space, or earliest remaining shift if all are full.
Break ties by activity ID. Card start, end and count describe all unfinished
shifts. `maxGems` sums the rounded planned time credits per shift, excluding
challenges and feedback. Overlapping shifts can make this theoretical total
unattainable. Return shift details in ascending start order, then by ID.

An example shift as seen by a volunteer before applying

```json
{
    "id": "73",
    "startsAt": "2027-04-15T06:00:00Z",
    "endsAt": "2027-04-15T07:35:00Z",
    "capacity": 7,
    "spotsLeft": 6,
    "gems": 10,
    "myApplication": null,
    "attendance": null,
    "conflict": null
}
```

Only confirmed applications occupy capacity. Return `spotsLeft = max(0, capacity

- confirmedCount)`. A non-null conflict contains the other activity's title and
  shift timestamps. Exclude the current shift from its own conflict lookup.
  Do not expose another volunteer's application, attendance or contact details here.

## Apply, review and withdraw

A volunteer posts `{}` to `/api/shifts/73/apply/`. Return 201 with one of
these application objects according to current capacity.

```json
{ "status": "pending", "waitlistPosition": null }
```

```json
{ "status": "waitlisted", "waitlistPosition": 1 }
```

| Current state               | Action                                                                                                               | Result                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| No application or withdrawn | Volunteer applies                                                                                                    | Pending or waitlisted                                                           |
| Pending or waitlisted       | Volunteer posts `{}` to `/api/shifts/{shift_id}/withdraw/`                                                           | Withdrawn, position cleared                                                     |
| Pending or waitlisted       | Assigned coordinator sends `{"status":"confirmed"}` to the [review endpoint](workspaces.md#coordinator-shift-review) | Confirmed if capacity and eligibility still allow it                            |
| Pending or waitlisted       | Assigned coordinator sends `{"status":"declined"}`                                                                   | Declined, position cleared                                                      |
| Declined                    | Volunteer reapplies while eligible                                                                                   | Pending or waitlisted under the same checks as a new request                    |
| Confirmed                   | Volunteer requests clock-in                                                                                          | Application stays confirmed. [Attendance](attendance.md) has its own lifecycle. |

The API permits a new request after decline as in the mock's apply operation.
The current volunteer UI displays the decline. Confirm the desired retry policy
before exposing a retry action. Confirmed withdrawal and automatic waitlist
promotion are outside this release.

Use one current application per volunteer and shift. Reject duplicate active
applications, ended shifts and overlaps with 409. Block self-participation
only for activities assigned to this coordinator. Use half-open intervals
`[start, end)` across all organisations. Pending, waitlisted and confirmed
applications block overlaps. An end exactly equal to another start is valid.
Serialize concurrent submissions for the same volunteer even on different
shifts. Assign waitlist positions in application order, starting at one. Only
waitlisted entries have a position. A position does not guarantee admission.

## Personal schedule

Include unended shifts with a pending, waitlisted or confirmed application.
Select the earliest confirmed shift without checkout as `nextUp`. Place all
other qualifying shifts in `upcoming` in chronological order. Count those from
the same activity in `nextUp.otherShiftsInActivity`. An early checkout removes
a shift from consideration for `nextUp` even if it remains in the list until
its scheduled end. A pending clock-in still belongs to the confirmed shift.

The empty response is

```json
{ "nextUp": null, "upcoming": [] }
```

For a populated example see `myShifts` in OpenAPI. The separate `nextShift`
operation returns the object directly without a list wrapper or the extra count.
