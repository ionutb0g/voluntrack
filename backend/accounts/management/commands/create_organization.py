from getpass import getpass

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction

from accounts.models import Person


class Command(BaseCommand):
    help = (
        "Provision an organisation with an email login and a private password prompt."
    )

    def add_arguments(self, parser):
        parser.add_argument("name")
        parser.add_argument("email")

    @transaction.atomic
    def handle(self, name, email, **options):
        name = name.strip()
        email = email.strip().lower()
        if not name or len(email) > 150 or User.objects.filter(username=email).exists():
            raise CommandError("Check organisation name and email availability.")
        user = User(username=email, email=email)
        try:
            validate_email(email)
            password = getpass("Password: ")
            validate_password(password, user)
        except ValidationError as error:
            raise CommandError("; ".join(error.messages)) from error
        if password != getpass("Repeat password: "):
            raise CommandError("Passwords differ.")
        user.set_password(password)
        user.save()
        Person.objects.create(user=user, name=name, organization=True)
        self.stdout.write("Organisation created.")
