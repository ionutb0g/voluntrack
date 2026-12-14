# Voluntrack containers

Run these commands from the repository root with Docker Compose v2.17 or newer.
The four services are PostgreSQL, the Django backend, the static SvelteKit frontend
and the public nginx proxy. The backend build includes the OpenAPI contract
from frontend/docs/api/ through a Docker build context.

## First install

For a fresh deployment, copy .env.example to .env and restrict permissions
with `chmod 600 .env`. Generate independent values for POSTGRES_PASSWORD
and DJANGO_SECRET_KEY with `openssl rand -hex 48`. Keep them outside Git.
On existing installations keep the current .env and database credentials.
Changing POSTGRES_PASSWORD in Compose does not rotate a stored database password.

## Local production build

```sh
docker compose up -d --build --wait
docker compose ps
docker compose logs -f backend nginx
```

Open http://localhost:8080. Rebuild after source changes. The frontend image
runs nginx with the SvelteKit static build and the Django adapter selected at
build time. The edge nginx proxies /api/ to Gunicorn and other requests to
the frontend. Dynamic routes use the SvelteKit 200.html fallback.
Only the edge listener is published, on loopback. PostgreSQL uses postgres_data.
Use `docker compose down` to stop without deleting data. Avoid the -v option.

## Public deployment checklist

- Use the main backend and provision accounts using the [backend instructions](backend/README.md).
  Never deploy known demo credentials. Change any existing test passwords
  or use a clean production database.
- Verify database migrations and run `docker compose exec backend python manage.py test`
  against an isolated test environment.
  Back up PostgreSQL and test restoration before applying database changes.
- Use fresh deployment secrets and a dedicated database. Keep .env private.
- Put a TLS terminator on the same host in front of 127.0.0.1:8080.
  Preserve the public Host header and redirect HTTP to HTTPS there. Set
  DJANGO_ALLOWED_HOSTS to your hostname, DJANGO_CSRF_TRUSTED_ORIGINS to its
  full HTTPS origin, and DJANGO_SECURE_COOKIES=1. Configure HSTS at the TLS
  terminator after verifying HTTPS.
- Build with `docker compose up -d --build --wait`. Run
  `docker compose exec backend python manage.py check --deploy`
  and review warnings in the context of the TLS terminator. Test authentication,
  uploads and deep links with a browser at the public origin.
