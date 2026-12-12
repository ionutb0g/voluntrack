import json
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.http import require_GET, require_POST

User = get_user_model()


def _read_json_object(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None

    return data if isinstance(data, dict) else None


def _user_payload(user):
    return {"id": user.id, "username": user.username, "email": user.email}


@require_GET
def csrf_view(request):
    return JsonResponse({"csrfToken": get_token(request)})


@require_POST
def register_view(request):
    data = _read_json_object(request)
    if data is None:
        return JsonResponse({"error": "Corpul cererii trebuie să fie un obiect JSON valid"}, status=400)

    username = data.get("username")
    email = data.get("email", "")
    password = data.get("password")

    if not isinstance(username, str) or not username.strip():
        return JsonResponse({"error": "Username este obligatoriu"}, status=400)
    if not isinstance(email, str):
        return JsonResponse({"error": "Email trebuie să fie text"}, status=400)
    if not isinstance(password, str) or not password:
        return JsonResponse({"error": "Password este obligatoriu"}, status=400)

    username = username.strip()
    email = email.strip()
    if len(username) > User._meta.get_field("username").max_length:
        return JsonResponse({"error": "Username este prea lung"}, status=400)
    if email:
        try:
            validate_email(email)
        except ValidationError as error:
            return JsonResponse({"error": "Email invalid", "details": error.messages}, status=400)

    if User.objects.filter(username=username).exists():
        return JsonResponse({"error": "Acest username există deja"}, status=400)

    unsaved_user = User(username=username, email=email)
    try:
        validate_password(password, unsaved_user)
    except ValidationError as error:
        return JsonResponse(
            {"error": "Parola nu respectă cerințele", "details": error.messages},
            status=400,
        )

    try:
        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email, password=password)
    except IntegrityError:
        if User.objects.filter(username=username).exists():
            return JsonResponse({"error": "Username exists"}, status=400)
        raise

    login(request, user)
    return JsonResponse(_user_payload(user), status=201)


@require_POST
def login_view(request):
    data = _read_json_object(request)
    if data is None:
        return JsonResponse({"error": "JSON invalid"}, status=400)

    username = data.get("username")
    password = data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return JsonResponse({"error": "Username and password are mandatory!"}, status=400)

    username = username.strip()
    if not username or not password:
        return JsonResponse({"error": "Username and password are mandatory!"}, status=400)

    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"error": "Invalid credentials"}, status=401)

    login(request, user)
    return JsonResponse(_user_payload(user))


@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({"message": "Succesfully logged out!"})


@require_GET
def me_view(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Unauthenticated"}, status=401)

    return JsonResponse(_user_payload(request.user))