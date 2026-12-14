# Voluntrack frontend

SvelteKit client for volunteers, coordinators and organisations. Docker builds
the static app with the Django API. See [deployment setup](../DEPLOYMENT.md),
[API documentation](docs/api/README.md), [OpenAPI 3.1](docs/api/openapi.yaml)
and [Django integration](docs/api/django.md).

## Developing

From the frontend directory, run `vp install` and then `vp run dev`.
Set `VITE_API_MODE=django` in .env.development.local to use a standalone
Django server on port 8001. Set `VITE_API_MODE=mock` for the browser fixtures.
The four-service Docker stack runs on port 8080 independently of this setting.

Run `vp run check` for Svelte and TypeScript diagnostics and `vp test --run` for unit tests.

## Building

Run `vp run build` and then `vp run preview` to preview the production build.
