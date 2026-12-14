# Authentication

Proposed Django contract for the frontend mock. All paths are under `/api/auth/`.
Use same-origin session cookies. Fetch `GET csrf/` for `{ "csrfToken": "…" }`
and send the token as `X-CSRFToken` with JSON POST requests. Refresh it after login.

| Request        | JSON body             | Success                  |
| -------------- | --------------------- | ------------------------ |
| POST register/ | name, email, password | 201, signed-in volunteer |
| POST login/    | email, password       | 200, signed-in account   |
| GET me/        | —                     | 200, current account     |
| POST logout/   | {}                    | 200, session ended       |

Registration trims names, normalizes emails to lowercase, requires unique emails
across account types and at least eight password characters. Only the platform
admin provisions organisation accounts. Return 400 for invalid registration,
401 for invalid credentials or missing session, and 403 for denied access.
Errors have a JSON `error` string.

Personal accounts enter `/`. The profile lists active coordinator memberships.
A volunteer without memberships gets an empty array.

```json
{
    "id": "ioana",
    "name": "Ioana Dumitru",
    "email": "ioana@example.test",
    "accountType": "volunteer",
    "coordinatorOrganizations": [{ "id": "green-streets", "name": "Green Streets" }]
}
```

Organisation accounts enter `/org`.

```json
{
    "id": "green-streets",
    "name": "Green Streets",
    "email": "office@example.test",
    "accountType": "organisation",
    "organisationId": "green-streets"
}
```

## Local demo

The sample logins use `alex@example.test`, `ioana@example.test`, `mihai@example.test` and
`office@example.test` with password `voluntrack`. Use fictional details only.
Registered accounts persist in local storage. Sessions use session storage
per tab for testing. Django must enforce permissions when integrated.
