from django.db import models

from api.common import new_id


class Activity(models.Model):
    id = models.CharField(primary_key=True, default=new_id, max_length=64)
    org = models.ForeignKey(
        "accounts.Person", on_delete=models.CASCADE, related_name="activities"
    )
    published = models.BooleanField(default=False)
    revision = models.PositiveIntegerField(default=1)
    updated = models.DateTimeField(auto_now=True)
    title = models.TextField()
    description = models.TextField(default="")
    location_name = models.TextField(default="")
    challenge_budget = models.PositiveIntegerField(default=0)
    cover = models.TextField(null=True)
    coordinators = models.ManyToManyField("accounts.Person", related_name="assignments")


class Shift(models.Model):
    id = models.CharField(primary_key=True, default=new_id, max_length=64)
    activity = models.ForeignKey(
        Activity, on_delete=models.CASCADE, related_name="shifts"
    )
    start = models.DateTimeField(db_index=True)
    end = models.DateTimeField(db_index=True)
    capacity = models.PositiveIntegerField()

    class Meta:
        ordering = ["start", "id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(end__gt=models.F("start")),
                name="shift_positive_duration",
            ),
            models.CheckConstraint(
                condition=models.Q(capacity__gt=0), name="shift_positive_capacity"
            ),
        ]


class Application(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending"
        CONFIRMED = "confirmed"
        WAITLISTED = "waitlisted"
        DECLINED = "declined"
        WITHDRAWN = "withdrawn"

    shift = models.ForeignKey(
        Shift, on_delete=models.CASCADE, related_name="applications"
    )
    person = models.ForeignKey(
        "accounts.Person", on_delete=models.CASCADE, related_name="applications"
    )
    status = models.CharField(max_length=16, choices=Status)
    updated = models.DateTimeField(auto_now=True)
    attendance = models.JSONField(null=True)

    class Meta:
        ordering = ["updated", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["person", "shift"], name="one_application_per_shift"
            )
        ]
        indexes = [models.Index(fields=["shift", "status", "updated"])]
