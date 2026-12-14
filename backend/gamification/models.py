from django.conf import settings
from django.db import models
from organizations.models import Organization
from activities.models import ChallengeCompletion, ParticipationFeedback, TimeEntry


class PointWallet(models.Model):
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="point_wallets",
    )
    volunteer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="point_wallets",
    )
    score_points = models.IntegerField(default=0)
    available_points = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("organization", "volunteer")]
        ordering = ["-score_points"]

    def __str__(self):
        return f"{self.volunteer} @ {self.organization}: score={self.score_points}, avail={self.available_points}"


class PointTransaction(models.Model):
    class Kind(models.TextChoices):
        TIME_ENTRY = "time_entry", "Time entry"
        CHALLENGE = "challenge", "Challenge"
        FEEDBACK = "feedback", "Feedback"
        REDEMPTION = "redemption", "Redemption"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="point_transactions",
    )
    volunteer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="point_transactions",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    points_delta = models.IntegerField()
    time_entry = models.ForeignKey(
        TimeEntry,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="point_transactions",
    )
    challenge_completion = models.ForeignKey(
        ChallengeCompletion,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="point_transactions",
    )
    feedback = models.ForeignKey(
        ParticipationFeedback,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="point_transactions",
    )
    redemption_id = models.IntegerField(null=True, blank=True)
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Badge(models.Model):
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="badges",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    criterion = models.CharField(max_length=100, default="score_points")
    threshold_value = models.IntegerField(default=0)

    class Meta:
        ordering = ["threshold_value"]

    def __str__(self):
        return f"{self.name} ({self.organization})"


class VolunteerBadge(models.Model):
    badge = models.ForeignKey(
        Badge,
        on_delete=models.CASCADE,
        related_name="awarded_to",
    )
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="volunteer_badges",
    )
    volunteer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="earned_badges",
    )
    awarded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("badge", "volunteer")]