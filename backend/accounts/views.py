from django.contrib import auth
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.validators import validate_email
from django.db import IntegrityError
from django.middleware.csrf import get_token

from api.common import Problem, require

from .models import Person
from .serializers import account


def csrf(ctx):
    return {"csrfToken": get_token(ctx.request)}


def register(ctx):
    email = ctx.data["email"].strip().lower()
    password = ctx.data["password"]
    name = ctx.data["name"].strip()
    require(name and len(email) <= 150)
    validate_email(email)
    validate_password(password, User(username=email, email=email))
    duplicate = "Există deja un cont cu această adresă de e-mail."
    require(not User.objects.filter(email__iexact=email).exists(), duplicate)
    try:
        user = User.objects.create_user(email, email, password)
    except IntegrityError as error:
        raise Problem(duplicate, 400) from error
    profile = Person.objects.create(user=user, name=name)
    auth.login(ctx.request, user)
    return account(profile)


def login(ctx):
    email = ctx.data["email"].strip().lower()
    user = auth.authenticate(ctx.request, username=email, password=ctx.data["password"])
    require(
        user and hasattr(user, "person"),
        "Adresa de e-mail sau parola este incorectă.",
        401,
    )
    auth.login(ctx.request, user)
    return account(user.person)


def me(ctx):
    return account(ctx.actor)


def logout(ctx):
    auth.logout(ctx.request)
