FROM python:3.9-slim

COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /usr/local/bin/uv
WORKDIR /app

ENV PYTHONUNBUFFERED=1

COPY . .
RUN uv sync --locked --no-dev

CMD ["sh", "-c", ".venv/bin/python manage.py migrate && exec .venv/bin/python manage.py runserver 0.0.0.0:8000"]
