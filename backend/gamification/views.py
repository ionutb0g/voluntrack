import json
from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_http_methods
from django.db.models import Sum
from django.utils.dateparse import parse_datetime
from .models import Badge, PointTransaction, PointWallet, VolunteerBadge


from organizations.models import Organization
from organizations.permissions import is_org_organizer, require_auth
from .models import Badge, PointWallet, VolunteerBadge


def _parse_json_body(request):
    if not request.body:
        return {}
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


@require_auth
@require_http_methods(["GET", "POST"])
def organization_badges_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)

    if request.method == "GET":
        badges = Badge.objects.filter(organization=org)
        return JsonResponse(
            {
                "badges": [
                    {
                        "id": b.id,
                        "organization_id": b.organization_id,
                        "name": b.name,
                        "description": b.description,
                        "criterion": b.criterion,
                        "threshold_value": b.threshold_value,
                    }
                    for b in badges
                ]
            }
        )

    if not is_org_organizer(request.user, org):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    name = (data.get("name") or "").strip()
    if not name:
        return JsonResponse({"error": "name is required"}, status=400)

    try:
        threshold_value = int(data.get("threshold_value", 0))
    except (TypeError, ValueError):
        return JsonResponse({"error": "threshold_value must be an integer"}, status=400)

    with transaction.atomic():
        badge = Badge.objects.create(
            organization=org,
            name=name,
            description=(data.get("description") or "").strip(),
            criterion=(data.get("criterion") or "score_points").strip(),
            threshold_value=threshold_value,
        )

    return JsonResponse(
        {
            "id": badge.id,
            "organization_id": badge.organization_id,
            "name": badge.name,
            "description": badge.description,
            "criterion": badge.criterion,
            "threshold_value": badge.threshold_value,
        },
        status=201,
    )


@require_auth
@require_http_methods(["GET"])
def organization_leaderboard_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)
    wallets = (
        PointWallet.objects.select_related("volunteer")
        .filter(organization=org)
        .order_by("-score_points", "volunteer__username")
    )
    badges_by_volunteer = {}
    for vb in VolunteerBadge.objects.select_related("badge").filter(organization=org):
        badges_by_volunteer.setdefault(vb.volunteer_id, []).append(
            {"id": vb.badge_id, "name": vb.badge.name}
        )

    leaderboard = []
    for idx, wallet in enumerate(wallets, start=1):
        leaderboard.append(
            {
                "rank": idx,
                "volunteer_id": wallet.volunteer_id,
                "username": wallet.volunteer.username,
                "score_points": wallet.score_points,
                "available_points": wallet.available_points,
                "badges": badges_by_volunteer.get(wallet.volunteer_id, []),
            }
        )

    return JsonResponse({"organization_id": org.id, "leaderboard": leaderboard})


@require_auth
@require_http_methods(["GET"])
def organization_leaderboard_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)
    from_param = request.GET.get("from")
    to_param = request.GET.get("to")

    badges_by_volunteer = {}
    for vb in VolunteerBadge.objects.select_related("badge").filter(organization=org):
        badges_by_volunteer.setdefault(vb.volunteer_id, []).append(
            {"id": vb.badge_id, "name": vb.badge.name}
        )

    if from_param or to_param:
        tx_qs = PointTransaction.objects.select_related("volunteer").filter(organization=org)
        if from_param:
            dt_from = parse_datetime(from_param)
            if not dt_from:
                return JsonResponse({"error": "Invalid 'from' ISO datetime"}, status=400)
            tx_qs = tx_qs.filter(created_at__gte=dt_from)
        if to_param:
            dt_to = parse_datetime(to_param)
            if not dt_to:
                return JsonResponse({"error": "Invalid 'to' ISO datetime"}, status=400)
            tx_qs = tx_qs.filter(created_at__lte=dt_to)

        aggregated = (
            tx_qs.values("volunteer_id", "volunteer__username")
            .annotate(period_points=Sum("points_delta"))
            .order_by("-period_points", "volunteer__username")
        )
        leaderboard = [
            {
                "rank": idx,
                "volunteer_id": row["volunteer_id"],
                "username": row["volunteer__username"],
                "score_points": max(0, row["period_points"] or 0),
                "badges": badges_by_volunteer.get(row["volunteer_id"], []),
            }
            for idx, row in enumerate(aggregated, start=1)
        ]
        return JsonResponse({"organization_id": org.id, "leaderboard": leaderboard})

    wallets = (
        PointWallet.objects.select_related("volunteer")
        .filter(organization=org)
        .order_by("-score_points", "volunteer__username")
    )
    leaderboard = [
        {
            "rank": idx,
            "volunteer_id": wallet.volunteer_id,
            "username": wallet.volunteer.username,
            "score_points": wallet.score_points,
            "available_points": wallet.available_points,
            "badges": badges_by_volunteer.get(wallet.volunteer_id, []),
        }
        for idx, wallet in enumerate(wallets, start=1)
    ]
    return JsonResponse({"organization_id": org.id, "leaderboard": leaderboard})