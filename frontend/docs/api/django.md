# Django integration checklist

This is a source comparison with [app-backend at af87372](https://github.com/ionutb0g/voluntrack/tree/af87372b28c9804021bb6b4b6824e6de711e95cc/backend).
It assumes the default `api/` prefix. It is not a report of requests run
against a deployed server. Check later backend commits before changing routes.

## Resolve first

1. **Shift identity.** At this revision `activities/models.py` makes applications unique by activity and volunteer. The shift views reference `preferred_shift` and `Application.Status.WAITLISTED`, which are missing from that model. A volunteer must be able to apply to two non-overlapping shifts in one activity. Align the model, migrations, serializers and queries around shift and volunteer. Decide how to migrate legacy activity applications that have no unambiguous shift.
2. **Account identity.** `accounts/views.py` authenticates by username and returns `id`, `username` and `email`. The client signs in with email, displays a name and needs account type, organisation ID or active memberships. Resolve duplicate or missing emails before enforcing normalized uniqueness. Registration and login already establish sessions.
3. **Draft isolation.** The target feed always filters to published activities, including full shifts. In `activities_collection`, the status filter currently depends on query parameters. Check that unauthorised callers cannot list or open drafts. The GET branch also references `data` before the POST body is parsed. Exercise a plain GET as a smoke test.
4. **Attendance state.** The shift clock-in view creates an in-progress entry, uses a 30-minute fallback and conditionally requires coordinates. The proposed flow requires a confirmed application, a five-minute window, a pending request and explicit coordinator validation. Store request, paid start and checkout separately.

## Route and payload mapping

All paths below omit the common `/api` prefix. Existing handlers may be reused
through aliases or explicit frontend adapters. Keep one business implementation.

| Area               | Backend snapshot                                                                                           | Proposed public interface                                                                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth               | `auth/{csrf,register,login,logout,me}/`                                                                    | Same paths. Map the account payload and email credentials. Logout returns 204.                                                                                              |
| Profiles           | `organizations/{id}/` is registered twice. Coordinator detail is under `organizations/coordinators/{id}/`. | Resolve the duplicate route. Expose `organisations/{org_id}/` and `coordinators/{coordinator_id}/`.                                                                         |
| Workspace          | `organizations/{org_id}/activities/`, organisation member routes                                           | `organisations/{org_id}/activities/` returns assignments and shift counts. Separate invitation acceptance from assignment.                                                  |
| Activities         | `activities/` combines reads and creation, list wrapped in `activities`                                    | Volunteer feed is an array. Owner writes use `org/activities/` with revision checks and atomic publish.                                                                     |
| Apply and withdraw | `activities/shifts/{shift_id}/apply/` and `withdraw/` exist alongside activity-based handlers              | Use `shifts/{shift_id}/apply/` and `withdraw/`. Map `approved` to `confirmed`, `rejected` to `declined` and `waitlist_position` to `waitlistPosition`. Overlaps return 409. |
| Schedule           | `activities/me/shifts/` returns `results`. Next shift is wrapped in `shift`.                               | `me/shifts/` returns `nextUp` and `upcoming`. `me/shifts/next/` returns a personal shift or null.                                                                           |
| Review             | `activities/{activity_id}/applications/{application_id}/decision/`                                         | `coordinator/shifts/{shift_id}/applications/{volunteer_id}/` identifies the same application by shift and volunteer.                                                        |
| Clock-in/out       | Both shift routes under `activities/shifts/` and older activity/time-entry routes exist.                   | Volunteer actions use `shifts/{shift_id}/`. Coordinator actions use shift and volunteer IDs. Keep internal entry IDs private.                                               |
| Feedback           | `activities/{activity_id}/feedback/` accepts an application ID and points adjustment.                      | Accept a vote only. Compute the adjustment server-side and enforce one vote per completed attendance.                                                                       |
| Challenges         | Activity challenge collection and `activities/challenges/{challenge_id}/complete/`                         | Add per-volunteer budget enforcement, revision checks, award locks and batch completion. Reuse the existing challenge and volunteer uniqueness rule.                        |
| Gems               | Gamification routes expose badges and a leaderboard.                                                       | `me/gems/` returns balances and dated credits grouped by organisation.                                                                                                      |

The target contract covers the current client. Backend-only features can stay
on their existing routes. No endpoint rename, model change or data migration
is performed by these documents.
