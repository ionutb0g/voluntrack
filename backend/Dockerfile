FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /usr/local/bin/uv
WORKDIR /app/backend
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DJANGO_SETTINGS_MODULE=config.production PATH="/app/backend/.venv/bin:$PATH"
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-python-downloads
COPY --from=contract /openapi.yaml /app/frontend/docs/api/openapi.yaml
COPY . .
RUN mkdir -p staticfiles && chown 10001:10001 staticfiles
USER 10001:10001
CMD ["sh", "-ec", "python manage.py migrate --noinput && if [ \"$SEED_DEMO\" = 1 ]; then python manage.py seed_demo; fi && python manage.py collectstatic --noinput && exec gunicorn --config gunicorn_conf.py config.wsgi:application"]
