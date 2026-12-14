from django.db import models

from api.common import new_id


class Challenge(models.Model):
    id = models.CharField(primary_key=True, default=new_id, max_length=64)
    activity = models.ForeignKey(
        "activities.Activity", on_delete=models.CASCADE, related_name="challenges"
    )
    revision = models.PositiveIntegerField(default=1)
    title = models.TextField()
    description = models.TextField(default="")
    gems = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(gems__gt=0), name="challenge_positive_gems"
            )
        ]


class Award(models.Model):
    challenge = models.ForeignKey(
        Challenge, on_delete=models.PROTECT, related_name="awards"
    )
    person = models.ForeignKey(
        "accounts.Person", on_delete=models.CASCADE, related_name="awards"
    )
    coordinator = models.ForeignKey("accounts.Person", on_delete=models.PROTECT)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["challenge", "person"], name="one_award_per_person"
            )
        ]
