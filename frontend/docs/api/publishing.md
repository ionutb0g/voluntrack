# Publishing opportunities

Proposed organisation endpoints. Both require an organisation session. Return
401 if signed out and 403 for personal accounts, including coordinators.
The session determines the organisation.

## GET /api/org/coordinators/

Return active coordinator members as an array of people with `id`, `name` and
`avatarUrl`. The current Green Streets roster includes Ioana and Mihai.

## POST /api/org/activities/

Accept multipart form data with a JSON `activity` part and an optional `cover`
file (JPEG, PNG or WebP). The form uses the device's local time and sends UTC
ISO timestamps.

```json
{
    "title": "Grădina comunitară",
    "description": "Pregătim grădina pentru primăvară.",
    "locationName": "Intrarea dinspre lac",
    "coordinatorIds": ["ioana"],
    "shifts": [
        { "startsAt": "2027-04-15T06:00:00Z", "endsAt": "2027-04-15T07:35:00Z", "capacity": 7 }
    ]
}
```

Trim and require all three text fields. Require at least one active coordinator
from this organisation and one future shift. Each shift must end after it
starts and have a positive integer capacity. Reject the entire request on
validation failure with 400 and a JSON `error` string.

Create the activity, coordinator assignments and shifts atomically. Return
201 with the new `id`. The opportunity appears immediately in Explore, the
organisation workspace and the assigned coordinators' workspaces. Each shift
starts with all spots available. Estimate one gem per started ten minutes
on each shift, so this example awards up to ten gems.

The mock stores publications in IndexedDB and notifies other tabs on the same
origin. Applications and attendance remain in memory.
