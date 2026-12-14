# Voluntrack frontend

SvelteKit client for volunteers, coordinators and organisations. The current
client uses a browser mock. For the proposed Django interface, start with the
[API handoff](docs/api/README.md), [OpenAPI 3.1 file](docs/api/openapi.yaml)
and [backend integration checklist](docs/api/django.md).

## Developing

From the frontend directory, run `vp install` and then `vp run dev`.

Run `vp run check` for Svelte and TypeScript diagnostics and `vp test --run` for unit tests.

## Building

Run `vp run build` and then `vp run preview` to preview the production build.
