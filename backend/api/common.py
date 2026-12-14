import re
from datetime import UTC, datetime
from uuid import uuid4

from django.http import JsonResponse


def new_id():
    return uuid4().hex


def stamp(value):
    return (
        value.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    )


def parse_time(value):
    result = datetime.fromisoformat(value)
    require(result.tzinfo is not None)
    return result


class Problem(Exception):
    def __init__(self, message, status):
        super().__init__(message)
        self.status = status


def require(condition, message="Date invalide.", status=400):
    if not condition:
        raise Problem(message, status)


def allowed(condition):
    require(condition, "Acces interzis.", 403)


def conflict(condition, message="Datele s-au modificat. Reîncarcă pagina."):
    require(condition, message, 409)


def csrf_failure(request, reason=""):
    return JsonResponse({"error": "Token CSRF invalid."}, status=403)


def check_revision(ctx, instance):
    if ctx.request.method == "DELETE":
        header = ctx.request.headers.get("If-Match", "")
        require(re.fullmatch(r'"[1-9][0-9]*"', header))
        require(header == f'"{instance.revision}"', "Versiune incorectă.", 412)
    else:
        conflict(instance.revision == ctx.data["revision"])
