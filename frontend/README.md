# Voluntrack frontend

SvelteKit client for volunteers, coordinators and organisations. The Docker image uses
the browser fixtures. The Django adapter follows the
[API contract](docs/api/README.md) and [OpenAPI document](docs/api/openapi.yaml).

## Developing

From the frontend directory, run `vp install` and then `vp run dev`.
Set `VITE_API_MODE=django` in .env.development.local to use a standalone
Django server on port 8001. Set `VITE_API_MODE=mock` for the browser fixtures.
The four-service Docker stack runs on port 8080 independently of this setting.

Run `vp run check` for Svelte and TypeScript diagnostics and `vp test --run` for unit tests.

## Building

Run `vp run build` and then `vp run preview` to preview the production build.
