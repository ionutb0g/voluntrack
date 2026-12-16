from datetime import timedelta
from pathlib import Path

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.utils.timezone import localtime

from accounts.demo.catalog import CATALOG
from accounts.models import Person
from api.common import stamp
from organizations.images import upload


def account(pk, email, name, organization=False):
    address = f"{email}@example.test"
    existing = Person.objects.filter(pk=pk).first()
    if existing:
        if existing.user.email != address or existing.organization != organization:
            raise CommandError(f"Demo identity conflict for {pk}")
        return existing
    if User.objects.filter(username__iexact=address).exists() or User.objects.filter(
        email__iexact=address
    ).exists():
        raise CommandError(f"Demo email already in use: {address}")
    return Person.objects.create(
        pk=pk, name=name, organization=organization,
        user=User.objects.create_user(address, address, "voluntrack"),
    )


def photo(owner, key):
    path = Path(__file__).parents[2] / "demo" / f"{key}.jpg"
    return upload(owner, SimpleUploadedFile(path.name, path.read_bytes()), limit_mb=2)


def schedule(activity, volunteer, day, index):
    def shift(start):
        return activity.shifts.create(
            start=start, end=start + timedelta(minutes=95 + 15 * (index % 4)),
            capacity=6 + index % 8,
        )

    if index < 8:
        past = shift(day - timedelta(days=2 * index + 1))
        past.applications.create(
            person=volunteer, status="confirmed",
            attendance=dict(
                requestedAt=stamp(past.start - timedelta(minutes=2)),
                rejected=False, clockedInAt=stamp(past.start), clockedOutAt=stamp(past.end),
            ),
        )
    upcoming = shift(day + timedelta(days=index + 1))
    shift(day + timedelta(days=index + 22))
    if index < 6:
        upcoming.applications.create(
            person=volunteer, status="confirmed" if index < 4 else "pending"
        )


class Command(BaseCommand):
    help = "Add the local demo catalog once, preserving existing accounts and shifts."

    @transaction.atomic
    def handle(self, *args, **options):
        alex = account("volunteer", "alex", "Alex Popa")
        coordinators = [
            account("ioana", "ioana", "Ioana Dumitru"),
            account("mihai", "mihai", "Mihai Ionescu"),
        ]
        day = localtime().replace(hour=10, minute=0, second=0, microsecond=0)
        created = 0
        for number, (pk, email, name, portrait, entries) in enumerate(CATALOG):
            org = account(pk, email, name, organization=True)
            # Upgrade only the original demo name, preserving profile edits.
            if pk == "labute" and org.name == "Lăbuțe Acasă":
                org.name = name
                org.save(update_fields=["name"])
            if not org.logo:
                org.logo = photo(org, portrait)
                org.save(update_fields=["logo"])
            for row, (key, title, location, description) in enumerate(entries):
                activity_id = f"demo-{key}"
                if org.activities.filter(pk=activity_id).exists():
                    continue
                coordinator = coordinators[number % 2]
                org.members.add(coordinator)
                activity = org.activities.create(
                    pk=activity_id, title=title, description=description,
                    location_name=location, cover=photo(org, key),
                    published=True, challenge_budget=50,
                )
                activity.coordinators.add(coordinator)
                schedule(activity, alex, day.replace(hour=9 + number * 2), row * len(CATALOG) + number)
                created += 1
        self.stdout.write(f"Added {created} demo activities.")
