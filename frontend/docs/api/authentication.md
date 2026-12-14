# Authentication

Proposed Django contract for the frontend mock. All paths are under `/api/auth/`.
Use same-origin session cookies. Fetch `GET csrf/` for `{ "csrfToken": "…" }`
and send the token as `X-CSRFToken` with POST, PATCH and DELETE requests, including multipart uploads. Refresh it after login or registration.

| Request        | JSON body             | Success                  |
| -------------- | --------------------- | ------------------------ |
| POST register/ | name, email, password | 201, signed-in volunteer |
| POST login/    | email, password       | 200, signed-in account   |
| GET me/        | —                     | 200, current account     |
| POST logout/   | {}                    | 204, empty body          |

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

## Example session

1. Request `GET /api/auth/csrf/` with cookies enabled. Keep the CSRF cookie and read `csrfToken` from the response.
2. Send the JSON below to `POST /api/auth/login/` with that token. Registration adds a nonblank `name` and requires at least eight password characters. Login accepts either account type.
3. Keep the returned session cookie and fetch CSRF again. Read `GET /api/auth/me/` when restoring the app. Expect the same account shape as login. A missing session returns 401.
4. Send `POST /api/auth/logout/` with `{}` and discard the cached account and CSRF token. A subsequent `GET /api/auth/me/` returns 401.

```json
{ "email": "alex@example.test", "password": "voluntrack" }
```

Coordinator access comes from `coordinatorOrganizations`. Reload the account
after accepting an invitation. Django cookies are shared between tabs. For
multi-account integration tests use separate browser contexts with separate
cookie jars.

## Local demo

The sample logins use `alex@example.test`, `ioana@example.test`, `mihai@example.test` and
`office@example.test` with password `voluntrack`. Use fictional details only.
Registered accounts persist in local storage. Sessions use session storage
per tab for testing. Django must enforce permissions when integrated.
