import json
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from django.contrib.auth.models import User
from django.db import connections
from django.test import Client, TransactionTestCase, skipUnlessDBFeature
from django.utils.timezone import now

from accounts.models import Person
from api.common import stamp

from .models import Activity


@skipUnlessDBFeature("has_select_for_update")
class ConcurrentDecisions(TransactionTestCase):
    def setUp(self):
        def person(name, **kwargs):
            return Person.objects.create(
                name=name, user=User.objects.create_user(name), **kwargs
            )

        org = person("Owner", organization=True)
        self.coordinators = [person("First"), person("Second")]
        org.members.add(*self.coordinators)
        self.activity = Activity.objects.create(
            title="Community garden", org=org, published=True, challenge_budget=10
        )
        self.activity.coordinators.set(self.coordinators)
        self.start = now() - timedelta(minutes=30)
        self.shift = self.activity.shifts.create(
            start=self.start, end=now() + timedelta(minutes=45), capacity=1
        )
        self.volunteers = [person("Alex"), person("Sam")]

    def race(self, method, requests):
        barrier = Barrier(2)

        def submit(actor, request):
            try:
                client = Client()
                client.force_login(actor.user)
                url, data = request
                barrier.wait(timeout=10)
                return client.generic(
                    method,
                    "/api/coordinator/" + url + "/",
                    data=json.dumps(data),
                    content_type="application/json",
                ).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            return sorted(pool.map(submit, self.coordinators, requests))

    def test_last_place(self):
        for volunteer in self.volunteers:
            self.shift.applications.create(person=volunteer, status="pending")
        decisions = [
            (
                f"shifts/{self.shift.pk}/applications/{person.pk}",
                {"status": "confirmed"},
            )
            for person in self.volunteers
        ]
        self.assertEqual(self.race("PATCH", decisions), [200, 409])
        self.assertEqual(self.shift.applications.filter(status="confirmed").count(), 1)

    def test_first_feedback_wins(self):
        volunteer = self.volunteers[0]
        self.shift.applications.create(
            person=volunteer,
            status="confirmed",
            attendance=dict(
                requestedAt=stamp(self.start),
                clockedInAt=stamp(self.start),
                clockedOutAt=stamp(self.start + timedelta(minutes=15)),
                rejected=False,
            ),
        )
        url = f"shifts/{self.shift.pk}/attendance/{volunteer.pk}/feedback"
        self.assertEqual(
            self.race(
                "POST", [(url, {"vote": "positive"}), (url, {"vote": "negative"})]
            ),
            [201, 409],
        )

    def test_challenges_share_budget(self):
        url = f"activities/{self.activity.pk}/challenges"
        data = dict(title="Tree", description="Plant a tree", gems=7)
        self.assertEqual(self.race("POST", [(url, data), (url, data)]), [201, 409])
