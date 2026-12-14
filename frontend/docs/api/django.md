# Django integration

The [Django project](../../../backend/README.md) implements all 44 operations in [openapi.yaml](openapi.yaml). The SvelteKit production image uses [the HTTP adapter](../../src/lib/api/remote.ts). The [shared request helper](../../src/lib/api/http.ts) sends session credentials and refreshes CSRF tokens after authentication.

## Request lifecycle

1. Django loads the OpenAPI paths and maps each operation ID to a handler in the appropriate app's urls.py. The app registration declares the required role.
2. [The contract layer](../../../backend/api/contract.py) validates input, resolves the signed-in profile and opens a transaction for the operation. Domain handlers check ownership, membership, assignment and workflow state.
3. The handler returns the data for the documented success status. The contract layer validates it before committing. A failed operation rolls back the transaction.
4. Cookies are shared across tabs. Use separate browser contexts to exercise multiple roles at once.

## Domain implementation

| Area               | Source                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Authentication     | [Accounts](../../../backend/accounts/views.py)                                                                                   |
| Organisations      | [Invitations and membership](../../../backend/organizations/views.py), [image uploads](../../../backend/organizations/images.py) |
| Drafts             | [Publishing and revisions](../../../backend/activities/publishing.py)                                                            |
| Explore and shifts | [Activity views](../../../backend/activities/views.py), [application decisions](../../../backend/activities/applications.py)     |
| Attendance         | [Transitions and automatic checkout](../../../backend/activities/attendance.py)                                                  |
| Gems               | [Balances and feedback](../../../backend/gamification/services.py), [challenges](../../../backend/gamification/views.py)         |

Attendance is saved with each shift application. The first accepted feedback vote is final. Completed attendance and unique awards determine the balance for each organisation. Profile fields such as likes, city and biography still use defaults.

## Verification

Run `docker compose exec backend python manage.py test` from the repository root. The [lifecycle test](../../../backend/api/tests.py) covers every operation against an isolated database. The [PostgreSQL race tests](../../../backend/activities/tests.py) check competing confirmations, simultaneous feedback and shared challenge budgets. Rebuild the backend after editing the contract.
