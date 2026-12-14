# Organisation activities

Proposed Django contract for the draft editor. All routes below require an
organisation session. The session determines the organisation. Return 401
when signed out, 403 for personal accounts and 404 for another organisation's
activity.

| Method | Path                                         | Result                                                                                 |
| ------ | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| GET    | `/api/org/coordinators/`                     | Active members with id, name and avatarUrl                                             |
| GET    | `/api/org/activities/`                       | All drafts and published activities, including past events                             |
| POST   | `/api/org/activities/`                       | Create a private draft from a nonblank title, return 201 with id and revision          |
| GET    | `/api/org/activities/{activity_id}/`         | Saved sections, revision and publication status                                        |
| PATCH  | `/api/org/activities/{activity_id}/`         | Save changed fields and return the updated draft                                       |
| DELETE | `/api/org/activities/{activity_id}/`         | Delete a draft with If-Match. Stale revision returns 412, published record returns 409 |
| POST   | `/api/org/activities/{activity_id}/publish/` | Publish once, returning the same id                                                    |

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

Include the current revision in the body when saving or publishing. Reject stale body revisions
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
notifies other tabs on the same origin. Applications persist per volunteer in local storage. Attendance also persists locally in the mock.

## Edit sequence

1. `POST /api/org/activities/` with `{"title":"Grădina comunitară"}` returns 201 and `{"id":"42","revision":1}`. Start with empty description, location, coordinator and shift lists, no cover and a zero budget.
2. `PATCH /api/org/activities/42/` with `{"revision":1,"challengeBudget":100}` returns the complete draft at revision 2. A stale body revision returns 409. Each successful PATCH increments the revision once. The server owns ID, revision and status.
3. Send a multipart PATCH with `revision` and `cover` to replace the image. Send JSON `{"revision":3,"cover":null}` to clear it. A draft response represents a saved cover as a URL. Adapt it to a preview in the client. Never round-trip that URL as a file upload.
4. Save remaining fields, supplying the latest revision. Allow incomplete sections in a draft. An expired shift can be left unchanged while editing another section, but publication must validate the entire schedule.
5. `POST /api/org/activities/42/publish/` with `{"revision":6}` returns `{"id":"42","status":"published"}` if 6 is current and all checks pass. The draft and published representation share the same activity ID.
6. Alternatively delete the private draft with `DELETE /api/org/activities/42/` and header `If-Match: "6"`. Missing revision returns 400. A failed precondition returns 412 and leaves all data intact.

For multipart requests use a client that generates the boundary. In these
examples `$API` ends in `/api`, `$COOKIES` is an authenticated cookie jar and
`$CSRF` is the current token.

```sh
curl -X PATCH "$API/org/activities/42/" -b "$COOKIES" -H "X-CSRFToken: $CSRF" \
  -F 'revision=2' -F 'cover=@garden.webp;type=image/webp'
```

Use a multipart parser for PATCH. Accept JPEG, PNG or WebP. Organisation list
rows contain `id`, `title`, `draft`, `count` and `start`. The wire value of
`start` is a UTC timestamp or null. The mock sorts by epoch milliseconds.
