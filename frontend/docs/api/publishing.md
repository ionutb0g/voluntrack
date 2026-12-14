# Organisation activities

Proposed Django contract for the draft editor. All routes below require an
organisation session. The session determines the organisation. Return 401
when signed out, 403 for personal accounts and 404 for another organisation's
activity.

| Method | Path                                | Result                                                                                 |
| ------ | ----------------------------------- | -------------------------------------------------------------------------------------- |
| GET    | `/api/org/coordinators/`            | Active members with id, name and avatarUrl                                             |
| GET    | `/api/org/activities/`              | All drafts and published activities, including past events                             |
| POST   | `/api/org/activities/`              | Create a private draft from a nonblank title, return 201 with id and revision          |
| GET    | `/api/org/activities/{id}/`         | Saved sections, revision and publication status                                        |
| PATCH  | `/api/org/activities/{id}/`         | Save changed fields and return the updated draft                                       |
| DELETE | `/api/org/activities/{id}/`         | Delete a draft at its expected revision, rejecting stale or published records with 409 |
| POST   | `/api/org/activities/{id}/publish/` | Publish once, returning the same id                                                    |

The list includes the title, status, earliest shift date and shift count.
Sort recently edited drafts first. Activity fields can be saved independently.
Omitted fields remain unchanged. Arrays replace the previous collection. Upload one optional
JPEG, PNG or WebP cover as a multipart file. Send null to remove it. The editor uses local dates and sends UTC.

Example of a saved draft before publishing

```json
{
    "id": "42",
    "revision": 4,
    "status": "draft",
    "title": "Grădina comunitară",
    "description": "Pregătim grădina pentru primăvară.",
    "locationName": "Intrarea dinspre lac",
    "cover": null,
    "challengeBudget": 100,
    "coordinatorIds": ["ioana"],
    "shifts": [
        { "startsAt": "2027-04-15T06:00:00Z", "endsAt": "2027-04-15T07:35:00Z", "capacity": 7 }
    ]
}
```

Set `challengeBudget` to a nonnegative integer per volunteer. Default to zero. See [activity challenges](challenges.md) for allocation and award rules.

Include the current revision when saving or publishing. Reject stale writes
and writes to published activities with 409. Never expose drafts to volunteers
or assigned coordinators, including via direct links.

Publishing requires a title, description, meeting location, at least one active
coordinator from the organisation and at least one shift. The cover is optional.
Each shift must start in the future and have positive integer capacity.
It must end after its start on the same local calendar day or the following day. Return 400 with a JSON `error` string for invalid data.

Publish the activity, coordinator assignments and shifts atomically. Each shift
starts with all spots available. Estimate one gem per started ten minutes per
shift. The example above awards up to ten gems.

The mock stores drafts and published records separately in IndexedDB. Publishing
notifies other tabs on the same origin. Applications persist per volunteer in local storage. Attendance remains in memory.
