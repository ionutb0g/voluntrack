# Voluntrack Django API

The [OpenAPI document](../frontend/docs/api/openapi.yaml) defines paths, request schemas and success responses. Compose copies it into the backend image at build time. Run Docker commands from the repository root.

## Start and verify

Follow [deployment setup](../DEPLOYMENT.md) for the root .env file. The backend runs migrations, collects Django admin static files and starts Gunicorn. PostgreSQL persists between restarts.

```sh
docker compose up -d --build --wait
docker compose exec backend python manage.py test
docker compose exec backend python manage.py makemigrations --check --dry-run
```

Open http://localhost:8080. Register a volunteer through the app. Provision a separate organisation account with a password prompt.

```sh
docker compose exec backend python manage.py create_organization "Green Streets" office@example.org
```

On an **empty development database only**, you can instead run `docker compose exec backend python manage.py seed_demo`. It creates alex@example.test, ioana@example.test, mihai@example.test and office@example.test with the password `voluntrack`. Use separate browser profiles for concurrent sessions. The command refuses to seed an existing installation. Never seed a public deployment.

## Development without Docker

Run these commands from backend/ with uv and Python 3.12. This uses a separate SQLite file when POSTGRES_HOST is unset.

```sh
uv sync --locked
uv run manage.py migrate
uv run manage.py test
uv run manage.py runserver 127.0.0.1:8001
```

The PostgreSQL concurrency tests skip on SQLite. Gunicorn workers check for ended shifts every five seconds. The API also settles expired shifts when reading balances, activity details or rosters. Both paths use the scheduled end as checkout time.

## Code layout

- api/ binds the OpenAPI operations to domain handlers and handles sessions, roles, schema checks, HTTP errors and transaction boundaries.
- accounts/ manages email sign-in, user profiles and provisioning commands.
- organizations/ manages membership, invitations, access checks and image storage.
- activities/ separates publishing, feed queries, applications and attendance.
- gamification/ handles challenge budgets, award uniqueness and organisation balances.

See the [integration notes](../frontend/docs/api/django.md) and [domain rules](../frontend/docs/api/README.md). Run the PostgreSQL tests before changing concurrency rules.
