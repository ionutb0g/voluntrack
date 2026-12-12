# Backend

The backend uses Django's built-in user model, password hashing, and session
authentication. The API prefix defaults to `/api/` and can be changed with
`DJANGO_URL_PREFIX`.

## Authentication API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/auth/csrf/` | Get a CSRF token before a state-changing request |
| POST | `/api/auth/register/` | Create an account and start a session |
| POST | `/api/auth/login/` | Start a session |
| POST | `/api/auth/logout/` | End the current session |
| GET | `/api/auth/me/` | Return the current user, or `401` if unauthenticated |

Send JSON to register and login. Before each POST, fetch the CSRF endpoint and
send its `csrfToken` value in the `X-CSRFToken` header. Keep the session cookie;
the frontend and API are expected to use the same origin.

## Local development

From `backend/`, run migrations and start Django:

```sh
uv run python manage.py migrate
uv run python manage.py runserver
```

Run the authentication tests with:

```sh
uv run python manage.py test accounts
```
