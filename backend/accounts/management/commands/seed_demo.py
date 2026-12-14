from datetime import timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.timezone import now

from accounts.models import Person
from activities.models import Activity


class Command(BaseCommand):
    help = "Populate a fresh development database with four example logins."

    @transaction.atomic
    def handle(self, *args, **options):
        if User.objects.exists():
            raise CommandError("Demo seeding requires an empty database.")

        for pk, email, name in [
            ("volunteer", "alex", "Alex Popa"),
            ("ioana", "ioana", "Ioana Dumitru"),
            ("mihai", "mihai", "Mihai Ionescu"),
            ("green-streets", "office", "Green Streets"),
        ]:
            if not Person.objects.filter(pk=pk).exists():
                addr = email + "@example.test"
                Person.objects.create(
                    pk=pk,
                    user=User.objects.create_user(addr, addr, "voluntrack"),
                    name=name,
                    organization=email == "office",
                )
        o = Person.objects.get(pk="green-streets")
        if not Activity.objects.filter(pk="garden").exists():
            o.members.add(*Person.objects.filter(pk__in=["ioana", "mihai"]))
            a = o.activity_set.create(
                pk="garden",
                title="Grădina comunitară",
                description="Plantăm flori și îngrijim grădina comunitară.",
                location_name="Parcul Central",
                challenge_budget=100,
                published=True,
            )
            a.coordinators.set(o.members.all())
            for n in range(3):
                start = now().replace(microsecond=0) + timedelta(days=n, minutes=-5)
                s = a.shifts.create(
                    start=start, end=start + timedelta(minutes=95), capacity=10
                )
                if not n:
                    s.applications.create(
                        person=Person.objects.get(pk="volunteer"), status="confirmed"
                    )
