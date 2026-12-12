from django.db import transaction
from .models import Badge, PointTransaction, PointWallet, VolunteerBadge


def calculate_points_for_minutes(minutes: int) -> int:
    # 1 point per 10 validated minutes (minimum 1 point if positive minutes)
    if minutes <= 0:
        return 0
    return max(1, minutes // 10)


@transaction.atomic
def apply_points(
    *,
    organization,
    volunteer,
    kind: str,
    points_delta: int,
    note: str = "",
    time_entry=None,
    challenge_completion=None,
    feedback=None,
    redemption_id=None,
):
    wallet, _ = PointWallet.objects.select_for_update().get_or_create(
        organization=organization,
        volunteer=volunteer,
        defaults={"score_points": 0, "available_points": 0},
    )

    if points_delta >= 0:
        wallet.score_points += points_delta
        wallet.available_points += points_delta
    else:
        # Penalties reduce available points and score points (floored at 0)
        wallet.available_points = max(0, wallet.available_points + points_delta)
        wallet.score_points = max(0, wallet.score_points + points_delta)

    wallet.save(update_fields=["score_points", "available_points", "updated_at"])

    tx = PointTransaction.objects.create(
        organization=organization,
        volunteer=volunteer,
        kind=kind,
        points_delta=points_delta,
        time_entry=time_entry,
        challenge_completion=challenge_completion,
        feedback=feedback,
        redemption_id=redemption_id,
        note=note,
    )

    evaluate_badges_for_volunteer(organization=organization, volunteer=volunteer, wallet=wallet)
    return wallet, tx


@transaction.atomic
def evaluate_badges_for_volunteer(*, organization, volunteer, wallet: PointWallet):
    eligible_badges = Badge.objects.filter(
        organization=organization,
        threshold_value__lte=wallet.score_points,
    )
    for badge in eligible_badges:
        VolunteerBadge.objects.get_or_create(
            badge=badge,
            organization=organization,
            volunteer=volunteer,
        )