"""Compile the shared OpenAPI document once, binding each operation to a Django handler."""

import json
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import yaml
from django.conf import settings
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.db import transaction
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.http.multipartparser import MultiPartParser, MultiPartParserError
from django.utils import timezone
from django.views.decorators.cache import never_cache
from jsonschema import Draft202012Validator, FormatChecker

from accounts.models import Person

from .common import Problem, allowed, require

path = Path(settings.BASE_DIR).parent / "frontend/docs/api/openapi.yaml"
spec = yaml.safe_load(path.read_text(encoding="utf-8"))


def validator(schema):
    return Draft202012Validator(
        dict(schema, components=spec["components"]), format_checker=FormatChecker()
    )


@dataclass(frozen=True)
class Context:
    request: HttpRequest
    data: dict
    actor: Person | None
    now: datetime


def parse_body(request, schemas):
    if not schemas:
        return {}
    media = request.content_type
    require(media in schemas, "Format invalid.", 415)
    if media == "multipart/form-data":
        post, files = MultiPartParser(
            request.META, request, request.upload_handlers
        ).parse()
        data = post.dict()
        if "revision" in data:
            data["revision"] = int(data["revision"])
        require(len(files) == 1)
        key = next(iter(files))
        require(key in {"cover", "logo"} and len(files.getlist(key)) == 1)
        data[key] = files[key].name
        require(schemas[media].is_valid(data))
        data[key] = files[key]
    else:
        data = json.loads(request.body)
        require(schemas[media].is_valid(data))
    return data


def resolve_actor(request, role):
    if role == "public":
        return None
    require(request.user.is_authenticated, "Autentifică-te.", 401)
    profiles = Person.objects.select_related("user")
    if role == "organization" and request.method != "GET":
        profiles = profiles.select_for_update(of=("self",))
    actor = profiles.filter(user=request.user).first()
    require(actor, "Autentifică-te.", 401)
    if role != "authenticated":
        allowed(actor.organization == (role == "organization"))
    return actor


def operation_view(operation, role, handler):
    content = operation.get("requestBody", {}).get("content", {})
    inputs = {key: validator(value["schema"]) for key, value in content.items()}
    status = next(code for code in operation["responses"] if code.startswith("2"))
    if status != "204":
        output = validator(
            operation["responses"][status]["content"]["application/json"]["schema"]
        )

    @transaction.atomic
    def execute(request, params):
        actor = resolve_actor(request, role)
        data = parse_body(request, inputs)
        now = timezone.now()
        now = now.replace(microsecond=now.microsecond // 1000 * 1000)
        result = handler(Context(request, data, actor, now), **params)
        if status == "204":
            return HttpResponse(status=204)
        output.validate(result)
        return JsonResponse(result, safe=False, status=int(status))

    return execute


def endpoint(methods, registry):
    operations = {
        method.upper(): operation_view(operation, *registry[operation["operationId"]])
        for method, operation in methods.items()
    }

    @never_cache
    def view(request, **params):
        try:
            require(request.method in operations, "Metodă invalidă.", 405)
            return operations[request.method](request, params)
        except Problem as error:
            return JsonResponse({"error": str(error)}, status=error.status)
        except ObjectDoesNotExist:
            return JsonResponse({"error": "Înregistrarea nu există."}, status=404)
        except ValidationError as error:
            return JsonResponse({"error": error.messages[0]}, status=400)
        except (ValueError, OverflowError, MultiPartParserError):
            return JsonResponse({"error": "Date invalide."}, status=400)

    return view
