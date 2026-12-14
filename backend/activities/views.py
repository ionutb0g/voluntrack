import json
from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.http import require_http_methods
from datetime import timedelta
import csv
import math
from decimal import Decimal, InvalidOperation
from django.db.models import Sum
from django.http import HttpResponse

from activities.models import UserNotification,ActivityAnnouncement
from gamification.models import PointWallet, VolunteerBadge
from gamification.services import apply_points, calculate_points_for_minutes
from organizations.models import Organization, OrganizationMember,VolunteerRestriction
from organizations.permissions import (
    has_active_restriction,
    is_org_coordinator_or_organizer,
    is_org_organizer,
    require_auth,
)
from .models import (
    Activity,
    ActivityCoordinator,
    ActivityShift,
    Application,
    Challenge,
    ChallengeCompletion,
    ParticipationFeedback,
    ShiftAssignment,
    TimeEntry,
)

def _notify_activity_volunteers(activity: Activity, *, kind: str, title: str, message: str):
    volunteer_ids = (
        Application.objects.filter(
            activity=activity,
            status__in=[Application.Status.PENDING, Application.Status.APPROVED],
        )
        .values_list("volunteer_id", flat=True)
        .distinct()
    )
    notifications = [
        UserNotification(
            user_id=vid,
            organization=activity.organization,
            activity=activity,
            kind=kind,
            title=title,
            message=message,
        )
        for vid in volunteer_ids
    ]
    if notifications:
        UserNotification.objects.bulk_create(notifications)
        
def _parse_json_body(request):
    if not request.body:
        return {}
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def _can_manage_activity(user, activity: Activity) -> bool:
    if is_org_organizer(user, activity.organization):
        return True
    if not user or not user.is_authenticated:
        return False
    return ActivityCoordinator.objects.filter(
        activity=activity,
        organization=activity.organization,
        member__user=user,
        member__is_active=True,
    ).exists()


def _serialize_activity(act: Activity):
    approved_count = act.applications.filter(status=Application.Status.APPROVED).count()
    return {
        "id": act.id,
        "organization_id": act.organization_id,
        "created_by_id": act.created_by_id,
        "title": act.title,
        "description": act.description,
        "location_name": act.location_name,
        "address": act.address,
        "latitude": str(act.latitude) if act.latitude is not None else None,
        "longitude": str(act.longitude) if act.longitude is not None else None,
        "starts_at": act.starts_at.isoformat(),
        "ends_at": act.ends_at.isoformat(),
        "capacity": act.capacity,
        "approved_volunteers_count": approved_count,
        "remaining_spots": max(0, act.capacity - approved_count),
        "status": act.status,
        "created_at": act.created_at.isoformat(),
        "base_points_per_hour": act.base_points_per_hour,
        "difficulty_multiplier": str(act.difficulty_multiplier),
    }


def _serialize_shift(shift: ActivityShift):
    return {
        "id": shift.id,
        "activity_id": shift.activity_id,
        "organization_id": shift.organization_id,
        "title": shift.title,
        "starts_at": shift.starts_at.isoformat(),
        "ends_at": shift.ends_at.isoformat(),
        "capacity": shift.capacity,
    }


def _serialize_application(app: Application):
    return {
        "id": app.id,
        "activity_id": app.activity_id,
        "organization_id": app.organization_id,
        "volunteer_id": app.volunteer_id,
        "volunteer_username": app.volunteer.username,
        "status": app.status,
        "applied_at": app.applied_at.isoformat(),
        "reviewed_at": app.reviewed_at.isoformat() if app.reviewed_at else None,
        "reviewed_by_id": app.reviewed_by_id,
    }


def _serialize_assignment(assignment: ShiftAssignment):
    return {
        "id": assignment.id,
        "application_id": assignment.application_id,
        "shift_id": assignment.shift_id,
        "organization_id": assignment.organization_id,
        "activity_id": assignment.activity_id,
        "volunteer_id": assignment.volunteer_id,
        "task_description": assignment.task_description,
        "assigned_at": assignment.assigned_at.isoformat(),
    }


def _serialize_time_entry(entry: TimeEntry):
    return {
        "id": entry.id,
        "application_id": entry.application_id,
        "organization_id": entry.organization_id,
        "activity_id": entry.activity_id,
        "volunteer_id": entry.volunteer_id,
        "shift_id": entry.shift_id,
        "checked_in_at": entry.checked_in_at.isoformat() if entry.checked_in_at else None,
        "checked_out_at": entry.checked_out_at.isoformat() if entry.checked_out_at else None,
        "validated_minutes": entry.validated_minutes,
        "status": entry.status,
        "validated_by_id": entry.validated_by_id,
        "validated_at": entry.validated_at.isoformat() if entry.validated_at else None,
        "validation_note": entry.validation_note,
    }


# --- Activities CRUD & Discovery (Sprint 1 & Sprint 2) ---


@require_auth
@require_http_methods(["GET", "POST"])
def activities_collection(request):
    if request.method == "GET":
        qs = Activity.objects.select_related("organization").prefetch_related("applications").all()
        org_id = request.GET.get("organization_id")
        status_filter = request.GET.get("status")
        search_q = (request.GET.get("q") or "").strip()
        available_only = request.GET.get("available_only") in ("1", "true", "True")

        if org_id:
            qs = qs.filter(organization_id=org_id)
        if status_filter:
            qs = qs.filter(status=status_filter)
        elif available_only:
            qs = qs.filter(status=Activity.Status.PUBLISHED, organization__is_active=True)

        if search_q:
            qs = qs.filter(title__icontains=search_q)
        
        items = [_serialize_activity(a) for a in qs]
        if available_only:
            items = [item for item in items if item["remaining_spots"] > 0]
        try:
            base_points_per_hour = int(data.get("base_points_per_hour", 6))
            if base_points_per_hour < 0:
                raise ValueError()
        except (TypeError, ValueError):
            return JsonResponse(
                {"error": "base_points_per_hour must be an integer >= 0"},
                status=400,
            )

        try:
            difficulty_multiplier = Decimal(str(data.get("difficulty_multiplier", "1.00")))
            if difficulty_multiplier <= Decimal("0"):
                raise ValueError()
        except (InvalidOperation, ValueError):
            return JsonResponse(
                {"error": "difficulty_multiplier must be a positive number"},
                status=400,
            )
        return JsonResponse({"activities": items})

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    org_id = data.get("organization_id")
    if not org_id:
        return JsonResponse({"error": "organization_id is required"}, status=400)

    org = get_object_or_404(Organization, pk=org_id, is_active=True)
    if not is_org_organizer(request.user, org):
        return JsonResponse(
            {"error": "Only an organization organizer can create activities"},
            status=403,
        )

    title = (data.get("title") or "").strip()
    starts_at = parse_datetime(str(data.get("starts_at") or ""))
    ends_at = parse_datetime(str(data.get("ends_at") or ""))
    capacity = data.get("capacity", 10)

    if not title or not starts_at or not ends_at:
        return JsonResponse(
            {"error": "title, starts_at, and ends_at (ISO datetime) are required"},
            status=400,
        )
    if ends_at <= starts_at:
        return JsonResponse({"error": "ends_at must be after starts_at"}, status=400)

    try:
        capacity = int(capacity)
        if capacity < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return JsonResponse({"error": "capacity must be an integer >= 1"}, status=400)

    status_val = data.get("status", Activity.Status.PUBLISHED)
    if status_val not in Activity.Status.values:
        return JsonResponse({"error": "Invalid status"}, status=400)

    with transaction.atomic():
        activity = Activity.objects.create(
            organization=org,
            created_by=request.user,
            title=title,
            description=(data.get("description") or "").strip(),
            location_name=(data.get("location_name") or "").strip(),
            address=(data.get("address") or "").strip(),
            latitude=data.get("latitude"),
            longitude=data.get("longitude"),
            starts_at=starts_at,
            ends_at=ends_at,
            capacity=capacity,
            status=status_val,
        )

    return JsonResponse(_serialize_activity(activity), status=201)


@require_auth
@require_http_methods(["GET", "PATCH", "PUT", "DELETE"])
def activity_detail(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        return JsonResponse(_serialize_activity(activity))

    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    if request.method == "DELETE":
        with transaction.atomic():
            activity.status = Activity.Status.CANCELLED
            activity.save(update_fields=["status"])
        return JsonResponse({"message": "Activity cancelled"})

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    with transaction.atomic():
        if "title" in data:
            title = (data["title"] or "").strip()
            if not title:
                return JsonResponse({"error": "Title cannot be blank"}, status=400)
            activity.title = title
        if "description" in data:
            activity.description = (data["description"] or "").strip()
        if "location_name" in data:
            activity.location_name = (data["location_name"] or "").strip()
        if "address" in data:
            activity.address = (data["address"] or "").strip()
        if "latitude" in data:
            activity.latitude = data["latitude"]
        if "longitude" in data:
            activity.longitude = data["longitude"]
        if "starts_at" in data:
            dt = parse_datetime(str(data["starts_at"] or ""))
            if not dt:
                return JsonResponse({"error": "Invalid starts_at"}, status=400)
            activity.starts_at = dt
        if "ends_at" in data:
            dt = parse_datetime(str(data["ends_at"] or ""))
            if not dt:
                return JsonResponse({"error": "Invalid ends_at"}, status=400)
            activity.ends_at = dt
        if activity.ends_at <= activity.starts_at:
            return JsonResponse({"error": "ends_at must be after starts_at"}, status=400)
        if "capacity" in data:
            try:
                cap = int(data["capacity"])
                if cap < 1:
                    raise ValueError()
                activity.capacity = cap
            except (TypeError, ValueError):
                return JsonResponse({"error": "Invalid capacity"}, status=400)
        if "status" in data:
            if data["status"] not in Activity.Status.values:
                return JsonResponse({"error": "Invalid status"}, status=400)
            activity.status = data["status"]

        activity.save()

    return JsonResponse(_serialize_activity(activity))


# --- Shifts & Coordinators (Sprint 2) ---


@require_auth
@require_http_methods(["GET", "POST"])
def activity_shifts_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        shifts = ActivityShift.objects.filter(activity=activity)
        return JsonResponse({"shifts": [_serialize_shift(s) for s in shifts]})

    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    title = (data.get("title") or "").strip()
    starts_at = parse_datetime(str(data.get("starts_at") or ""))
    ends_at = parse_datetime(str(data.get("ends_at") or ""))
    capacity = data.get("capacity", 1)

    if not title or not starts_at or not ends_at:
        return JsonResponse(
            {"error": "title, starts_at, and ends_at are required"},
            status=400,
        )
    if ends_at <= starts_at:
        return JsonResponse({"error": "ends_at must be after starts_at"}, status=400)

    try:
        capacity = int(capacity)
        if capacity < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return JsonResponse({"error": "capacity must be an integer >= 1"}, status=400)

    with transaction.atomic():
        shift = ActivityShift.objects.create(
            activity=activity,
            organization=activity.organization,
            title=title,
            starts_at=starts_at,
            ends_at=ends_at,
            capacity=capacity,
        )

    return JsonResponse(_serialize_shift(shift), status=201)


@require_auth
@require_http_methods(["GET", "POST"])
def activity_coordinators_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    if not is_org_organizer(request.user, activity.organization):
        return JsonResponse({"error": "Only organization organizers can assign coordinators"}, status=403)

    if request.method == "GET":
        items = ActivityCoordinator.objects.select_related("member__user").filter(activity=activity)
        return JsonResponse(
            {
                "coordinators": [
                    {
                        "id": item.id,
                        "activity_id": item.activity_id,
                        "organization_id": item.organization_id,
                        "member_id": item.member_id,
                        "user_id": item.member.user_id,
                        "username": item.member.user.username,
                    }
                    for item in items
                ]
            }
        )

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    member_id = data.get("member_id")
    if not member_id:
        return JsonResponse({"error": "member_id is required"}, status=400)

    member = get_object_or_404(
        OrganizationMember,
        pk=member_id,
        organization=activity.organization,
        is_active=True,
    )
    if member.role not in (
        OrganizationMember.Role.COORDINATOR,
        OrganizationMember.Role.ORGANIZER,
    ):
        return JsonResponse({"error": "Member must be a coordinator or organizer"}, status=400)

    with transaction.atomic():
        coord, created = ActivityCoordinator.objects.get_or_create(
            activity=activity,
            organization=activity.organization,
            member=member,
        )

    return JsonResponse(
        {
            "id": coord.id,
            "activity_id": coord.activity_id,
            "organization_id": coord.organization_id,
            "member_id": coord.member_id,
        },
        status=201 if created else 200,
    )


# --- Applications: Submit, Withdraw & Review (Sprint 2 & Sprint 3) ---


@require_auth
@require_http_methods(["GET", "POST"])
def activity_applications_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        if _can_manage_activity(request.user, activity):
            apps = Application.objects.select_related("volunteer").filter(activity=activity)
        else:
            apps = Application.objects.select_related("volunteer").filter(
                activity=activity,
                volunteer=request.user,
            )
        return JsonResponse({"applications": [_serialize_application(a) for a in apps]})

    # POST -> Volunteer submits application
    if activity.status != Activity.Status.PUBLISHED or not activity.organization.is_active:
        return JsonResponse({"error": "Activity is not open for applications"}, status=400)

    if has_active_restriction(request.user, activity.organization):
        return JsonResponse(
            {"error": "Volunteer is restricted from this organization"},
            status=403,
        )

    with transaction.atomic():
        existing = Application.objects.select_for_update().filter(
            activity=activity,
            volunteer=request.user,
        ).first()

        if existing and existing.status in (
            Application.Status.PENDING,
            Application.Status.APPROVED,
        ):
            return JsonResponse(
                {"error": "Application already exists for this activity"},
                status=400,
            )

        if existing:
            existing.status = Application.Status.PENDING
            existing.reviewed_at = None
            existing.reviewed_by = None
            existing.save(update_fields=["status", "reviewed_at", "reviewed_by"])
            app = existing
            status_code = 200
        else:
            app = Application.objects.create(
                activity=activity,
                organization=activity.organization,
                volunteer=request.user,
                status=Application.Status.PENDING,
            )
            status_code = 201

    return JsonResponse(_serialize_application(app), status=status_code)


@require_auth
@require_http_methods(["POST"])
def withdraw_application_view(request, activity_id: int, application_id: int):
    app = get_object_or_404(
        Application,
        pk=application_id,
        activity_id=activity_id,
        volunteer=request.user,
    )
    if app.status not in (Application.Status.PENDING, Application.Status.APPROVED):
        return JsonResponse(
            {"error": f"Cannot withdraw application in '{app.status}' status"},
            status=400,
        )

    with transaction.atomic():
        app.status = Application.Status.WITHDRAWN
        app.save(update_fields=["status"])
        ShiftAssignment.objects.filter(application=app).delete()

    return JsonResponse(_serialize_application(app))


@require_auth
@require_http_methods(["POST"])
def review_application_view(request, activity_id: int, application_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    decision = data.get("status")
    if decision not in (Application.Status.APPROVED, Application.Status.REJECTED):
        return JsonResponse(
            {"error": "status must be 'approved' or 'rejected'"},
            status=400,
        )
    UserNotification.objects.create(
            user=app.volunteer,
            organization=locked_activity.organization,
            activity=locked_activity,
            kind=UserNotification.Kind.APPLICATION_STATUS,
            title=f"Application {decision}: {locked_activity.title}",
            message=f"Your application for '{locked_activity.title}' has been {decision}.",
        )
    with transaction.atomic():
        locked_activity = Activity.objects.select_for_update().get(pk=activity.pk)
        app = get_object_or_404(Application.objects.select_for_update(), pk=application_id, activity=locked_activity)

        if app.status != Application.Status.PENDING:
            return JsonResponse(
                {"error": f"Only pending applications can be reviewed (current: {app.status})"},
                status=400,
            )

        if decision == Application.Status.APPROVED:
            approved_count = Application.objects.filter(
                activity=locked_activity,
                status=Application.Status.APPROVED,
            ).count()
            if approved_count >= locked_activity.capacity:
                return JsonResponse({"error": "Activity has reached full capacity"}, status=400)

        app.status = decision
        app.reviewed_at = timezone.now()
        app.reviewed_by = request.user
        app.save(update_fields=["status", "reviewed_at", "reviewed_by"])

    return JsonResponse(_serialize_application(app))


# --- Shift Assignments (Sprint 2) ---


@require_auth
@require_http_methods(["GET", "POST"])
def shift_assignments_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        if _can_manage_activity(request.user, activity):
            items = ShiftAssignment.objects.filter(activity=activity)
        else:
            items = ShiftAssignment.objects.filter(activity=activity, volunteer=request.user)
        return JsonResponse({"assignments": [_serialize_assignment(a) for a in items]})

    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    application_id = data.get("application_id")
    shift_id = data.get("shift_id")
    if not application_id or not shift_id:
        return JsonResponse({"error": "application_id and shift_id are required"}, status=400)

    with transaction.atomic():
        app = get_object_or_404(
            Application,
            pk=application_id,
            activity=activity,
            status=Application.Status.APPROVED,
        )
        shift = get_object_or_404(ActivityShift, pk=shift_id, activity=activity)

        assigned_count = ShiftAssignment.objects.filter(shift=shift).count()
        if assigned_count >= shift.capacity and not ShiftAssignment.objects.filter(
            shift=shift, volunteer=app.volunteer
        ).exists():
            return JsonResponse({"error": "Shift has reached full capacity"}, status=400)

        assignment, created = ShiftAssignment.objects.update_or_create(
            shift=shift,
            volunteer=app.volunteer,
            defaults={
                "application": app,
                "organization": activity.organization,
                "activity": activity,
                "task_description": (data.get("task_description") or "").strip(),
            },
        )

    return JsonResponse(_serialize_assignment(assignment), status=201 if created else 200)

@require_auth
@require_http_methods(["POST"])
def clock_in_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    app = get_object_or_404(
        Application,
        activity=activity,
        volunteer=request.user,
        status=Application.Status.APPROVED,
    )
    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    shift_id = data.get("shift_id")
    if not shift_id:
        return JsonResponse({"error": "shift_id is required for clock-in"}, status=400)
    shift = get_object_or_404(ActivityShift, pk=shift_id, activity=activity)
    if ShiftAssignment.objects.filter(shift=shift).exists() and not ShiftAssignment.objects.filter(
        shift=shift, volunteer=request.user
    ).exists():
        return JsonResponse({"error": "Volunteer is not assigned to this shift"}, status=403)
    with transaction.atomic():
        open_entry = TimeEntry.objects.select_for_update().filter(
            application=app,
            volunteer=request.user,
            status=TimeEntry.Status.IN_PROGRESS,
        ).first()
        if open_entry:
            return JsonResponse({"error": "An active clock-in already exists"}, status=400)

        entry = TimeEntry.objects.create(
            application=app,
            organization=activity.organization,
            activity=activity,
            volunteer=request.user,
            shift=shift,
            checked_in_at=timezone.now(),
            status=TimeEntry.Status.IN_PROGRESS,
        )

    return JsonResponse(_serialize_time_entry(entry), status=201)


@require_auth
@require_http_methods(["POST"])
def clock_out_view(request, entry_id: int):
    with transaction.atomic():
        entry = get_object_or_404(
            TimeEntry.objects.select_for_update(),
            pk=entry_id,
            volunteer=request.user,
        )
        if entry.status != TimeEntry.Status.IN_PROGRESS or not entry.checked_in_at:
            return JsonResponse({"error": "Time entry is not currently in progress"}, status=400)

        now = timezone.now()
        entry.checked_out_at = now
        entry.status = TimeEntry.Status.RECORDED
        entry.save(update_fields=["checked_out_at", "status"])

    return JsonResponse(_serialize_time_entry(entry))


@require_auth
@require_http_methods(["POST"])
def validate_time_entry_view(request, entry_id: int):
    entry = get_object_or_404(TimeEntry.objects.select_related("activity__organization"), pk=entry_id)
    if not _can_manage_activity(request.user, entry.activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    decision = data.get("status")
    if decision not in (TimeEntry.Status.VALIDATED, TimeEntry.Status.REJECTED):
        return JsonResponse({"error": "status must be 'validated' or 'rejected'"}, status=400)

    with transaction.atomic():
        locked_entry = TimeEntry.objects.select_for_update().get(pk=entry.pk)
        if locked_entry.status == TimeEntry.Status.VALIDATED:
            return JsonResponse({"error": "Time entry is already validated"}, status=400)

        minutes = data.get("validated_minutes")
        if decision == TimeEntry.Status.VALIDATED:
            if minutes is None and locked_entry.checked_in_at and locked_entry.checked_out_at:
                delta = locked_entry.checked_out_at - locked_entry.checked_in_at
                minutes = max(1, int(delta.total_seconds() // 60))
            try:
                minutes = int(minutes)
                if minutes < 1:
                    raise ValueError()
            except (TypeError, ValueError):
                return JsonResponse(
                    {"error": "validated_minutes must be a positive integer"},
                    status=400,
                )
            locked_entry.validated_minutes = minutes

        locked_entry.status = decision
        locked_entry.validated_by = request.user
        locked_entry.validated_at = timezone.now()
        locked_entry.validation_note = (data.get("validation_note") or "").strip()
        locked_entry.save()

        if decision == TimeEntry.Status.VALIDATED:
            pts = calculate_points_for_minutes(locked_entry.validated_minutes)
            apply_points(
                organization=locked_entry.organization,
                volunteer=locked_entry.volunteer,
                kind="time_entry",
                points_delta=pts,
                note=f"Validated {locked_entry.validated_minutes} minutes",
                time_entry=locked_entry,
            )

    return JsonResponse(_serialize_time_entry(locked_entry))


# --- Challenges, Completions & Feedback (Sprint 2 & Sprint 3) ---


@require_auth
@require_http_methods(["GET", "POST"])
def activity_challenges_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        challenges = Challenge.objects.filter(activity=activity)
        return JsonResponse(
            {
                "challenges": [
                    {
                        "id": c.id,
                        "activity_id": c.activity_id,
                        "organization_id": c.organization_id,
                        "title": c.title,
                        "description": c.description,
                        "bonus_points": c.bonus_points,
                        "is_active": c.is_active,
                    }
                    for c in challenges
                ]
            }
        )

    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    title = (data.get("title") or "").strip()
    if not title:
        return JsonResponse({"error": "title is required"}, status=400)

    try:
        bonus_points = int(data.get("bonus_points", 0))
    except (TypeError, ValueError):
        return JsonResponse({"error": "bonus_points must be an integer"}, status=400)

    with transaction.atomic():
        challenge = Challenge.objects.create(
            activity=activity,
            organization=activity.organization,
            title=title,
            description=(data.get("description") or "").strip(),
            bonus_points=bonus_points,
            is_active=bool(data.get("is_active", True)),
        )

    return JsonResponse(
        {
            "id": challenge.id,
            "activity_id": challenge.activity_id,
            "organization_id": challenge.organization_id,
            "title": challenge.title,
            "description": challenge.description,
            "bonus_points": challenge.bonus_points,
            "is_active": challenge.is_active,
        },
        status=201,
    )


@require_auth
@require_http_methods(["POST"])
def confirm_challenge_completion_view(request, challenge_id: int):
    challenge = get_object_or_404(
        Challenge.objects.select_related("activity__organization"),
        pk=challenge_id,
    )
    if not _can_manage_activity(request.user, challenge.activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    application_id = data.get("application_id")
    if not application_id:
        return JsonResponse({"error": "application_id is required"}, status=400)

    app = get_object_or_404(
        Application,
        pk=application_id,
        activity=challenge.activity,
        status=Application.Status.APPROVED,
    )

    with transaction.atomic():
        completion, created = ChallengeCompletion.objects.get_or_create(
            challenge=challenge,
            volunteer=app.volunteer,
            defaults={
                "application": app,
                "organization": challenge.organization,
                "activity": challenge.activity,
                "confirmed_by": request.user,
                "confirmed_at": timezone.now(),
            },
        )
        if not created and completion.confirmed_at is None:
            completion.confirmed_by = request.user
            completion.confirmed_at = timezone.now()
            completion.save(update_fields=["confirmed_by", "confirmed_at"])

        if created and challenge.bonus_points != 0:
            apply_points(
                organization=challenge.organization,
                volunteer=app.volunteer,
                kind="challenge",
                points_delta=challenge.bonus_points,
                note=f"Challenge completed: {challenge.title}",
                challenge_completion=completion,
            )

    return JsonResponse(
        {
            "id": completion.id,
            "challenge_id": completion.challenge_id,
            "application_id": completion.application_id,
            "volunteer_id": completion.volunteer_id,
            "confirmed_by_id": completion.confirmed_by_id,
            "confirmed_at": completion.confirmed_at.isoformat() if completion.confirmed_at else None,
        },
        status=201 if created else 200,
    )


@require_auth
@require_http_methods(["POST"])
def create_feedback_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    application_id = data.get("application_id")
    if not application_id:
        return JsonResponse({"error": "application_id is required"}, status=400)

    app = get_object_or_404(Application, pk=application_id, activity=activity)

    try:
        points_adjustment = int(data.get("points_adjustment", 0))
    except (TypeError, ValueError):
        return JsonResponse({"error": "points_adjustment must be an integer"}, status=400)

    with transaction.atomic():
        fb = ParticipationFeedback.objects.create(
            application=app,
            organization=activity.organization,
            activity=activity,
            volunteer=app.volunteer,
            coordinator=request.user,
            comments=(data.get("comments") or "").strip(),
            points_adjustment=points_adjustment,
        )
        if points_adjustment != 0:
            apply_points(
                organization=activity.organization,
                volunteer=app.volunteer,
                kind="feedback",
                points_delta=points_adjustment,
                note=fb.comments or "Coordinator participation feedback",
                feedback=fb,
            )

    return JsonResponse(
        {
            "id": fb.id,
            "application_id": fb.application_id,
            "organization_id": fb.organization_id,
            "activity_id": fb.activity_id,
            "volunteer_id": fb.volunteer_id,
            "coordinator_id": fb.coordinator_id,
            "comments": fb.comments,
            "points_adjustment": fb.points_adjustment,
            "created_at": fb.created_at.isoformat(),
        },
        status=201,
    )
# --- Volunteer Schedule & Contribution History (Sprint 2 & Sprint 3) ---


@require_auth
@require_http_methods(["GET"])
def my_schedule_view(request):
    apps = (
        Application.objects.select_related("activity", "organization")
        .filter(
            volunteer=request.user,
            status__in=[Application.Status.PENDING, Application.Status.APPROVED],
        )
        .order_by("activity__starts_at")
    )
    assignments_by_app = {}
    for sa in ShiftAssignment.objects.select_related("shift").filter(volunteer=request.user):
        assignments_by_app.setdefault(sa.application_id, []).append(
            {
                "assignment_id": sa.id,
                "shift_id": sa.shift_id,
                "shift_title": sa.shift.title,
                "starts_at": sa.shift.starts_at.isoformat(),
                "ends_at": sa.shift.ends_at.isoformat(),
                "task_description": sa.task_description,
            }
        )

    schedule = [
        {
            "application_id": app.id,
            "application_status": app.status,
            "organization_id": app.organization_id,
            "organization_name": app.organization.name,
            "activity_id": app.activity_id,
            "activity_title": app.activity.title,
            "location_name": app.activity.location_name,
            "address": app.activity.address,
            "starts_at": app.activity.starts_at.isoformat(),
            "ends_at": app.activity.ends_at.isoformat(),
            "activity_status": app.activity.status,
            "shifts": assignments_by_app.get(app.id, []),
        }
        for app in apps
    ]
    return JsonResponse({"schedule": schedule})


@require_auth
@require_http_methods(["GET"])
def my_history_view(request):
    entries = (
        TimeEntry.objects.select_related("activity", "organization")
        .filter(volunteer=request.user)
        .order_by("-checked_in_at", "-id")
    )
    total_validated_minutes = (
        entries.filter(status=TimeEntry.Status.VALIDATED).aggregate(
            total=Sum("validated_minutes")
        )["total"]
        or 0
    )
    wallets = PointWallet.objects.select_related("organization").filter(volunteer=request.user)
    badges = VolunteerBadge.objects.select_related("badge", "organization").filter(
        volunteer=request.user
    )

    return JsonResponse(
        {
            "total_validated_minutes": total_validated_minutes,
            "total_validated_hours": round(total_validated_minutes / 60, 2),
            "wallets": [
                {
                    "organization_id": w.organization_id,
                    "organization_name": w.organization.name,
                    "score_points": w.score_points,
                    "available_points": w.available_points,
                }
                for w in wallets
            ],
            "badges": [
                {
                    "badge_id": vb.badge_id,
                    "badge_name": vb.badge.name,
                    "organization_id": vb.organization_id,
                    "awarded_at": vb.awarded_at.isoformat(),
                }
                for vb in badges
            ],
            "time_entries": [
                {
                    **_serialize_time_entry(e),
                    "activity_title": e.activity.title,
                    "organization_name": e.organization.name,
                }
                for e in entries
            ],
        }
    )


# --- Announcements & User Notifications (Sprint 2 & Sprint 3) ---


@require_auth
@require_http_methods(["GET", "POST"])
def activity_announcements_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)

    if request.method == "GET":
        is_participant = Application.objects.filter(
            activity=activity,
            volunteer=request.user,
            status__in=[Application.Status.PENDING, Application.Status.APPROVED],
        ).exists()
        if not is_participant and not _can_manage_activity(request.user, activity):
            return JsonResponse({"error": "Forbidden"}, status=403)

        items = ActivityAnnouncement.objects.select_related("author").filter(activity=activity)
        return JsonResponse(
            {
                "announcements": [
                    {
                        "id": a.id,
                        "activity_id": a.activity_id,
                        "organization_id": a.organization_id,
                        "author_id": a.author_id,
                        "author_username": a.author.username if a.author else None,
                        "title": a.title,
                        "body": a.body,
                        "created_at": a.created_at.isoformat(),
                    }
                    for a in items
                ]
            }
        )

    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    title = (data.get("title") or "").strip()
    body = (data.get("body") or "").strip()
    if not title or not body:
        return JsonResponse({"error": "title and body are required"}, status=400)

    with transaction.atomic():
        ann = ActivityAnnouncement.objects.create(
            activity=activity,
            organization=activity.organization,
            author=request.user,
            title=title,
            body=body,
        )
        _notify_activity_volunteers(
            activity,
            kind=UserNotification.Kind.ANNOUNCEMENT,
            title=f"[{activity.title}] {title}",
            message=body,
        )

    return JsonResponse(
        {
            "id": ann.id,
            "activity_id": ann.activity_id,
            "organization_id": ann.organization_id,
            "author_id": ann.author_id,
            "title": ann.title,
            "body": ann.body,
            "created_at": ann.created_at.isoformat(),
        },
        status=201,
    )


@require_auth
@require_http_methods(["GET"])
def my_notifications_view(request):
    qs = UserNotification.objects.filter(user=request.user)
    if request.GET.get("unread_only") in ("1", "true", "True"):
        qs = qs.filter(is_read=False)
    return JsonResponse(
        {
            "notifications": [
                {
                    "id": n.id,
                    "organization_id": n.organization_id,
                    "activity_id": n.activity_id,
                    "kind": n.kind,
                    "title": n.title,
                    "message": n.message,
                    "is_read": n.is_read,
                    "created_at": n.created_at.isoformat(),
                }
                for n in qs
            ]
        }
    )


@require_auth
@require_http_methods(["PATCH", "POST"])
def mark_notification_read_view(request, notification_id: int):
    notif = get_object_or_404(UserNotification, pk=notification_id, user=request.user)
    with transaction.atomic():
        notif.is_read = True
        notif.save(update_fields=["is_read"])
    return JsonResponse({"id": notif.id, "is_read": notif.is_read})


# --- Monitoring Statistics & CSV Export (Sprint 3) ---


@require_auth
@require_http_methods(["GET"])
def activity_stats_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    apps = Application.objects.filter(activity=activity)
    approved_count = apps.filter(status=Application.Status.APPROVED).count()
    pending_count = apps.filter(status=Application.Status.PENDING).count()
    rejected_count = apps.filter(status=Application.Status.REJECTED).count()

    entries = TimeEntry.objects.filter(activity=activity)
    validated_minutes = (
        entries.filter(status=TimeEntry.Status.VALIDATED).aggregate(
            total=Sum("validated_minutes")
        )["total"]
        or 0
    )

    occupancy_rate = round((approved_count / activity.capacity) * 100, 2) if activity.capacity else 0.0

    return JsonResponse(
        {
            "activity_id": activity.id,
            "title": activity.title,
            "capacity": activity.capacity,
            "approved_volunteers": approved_count,
            "pending_applications": pending_count,
            "rejected_applications": rejected_count,
            "occupancy_percent": occupancy_rate,
            "total_time_entries": entries.count(),
            "validated_time_entries": entries.filter(status=TimeEntry.Status.VALIDATED).count(),
            "total_validated_minutes": validated_minutes,
            "total_validated_hours": round(validated_minutes / 60, 2),
        }
    )


@require_auth
@require_http_methods(["GET"])
def export_activity_report_csv_view(request, activity_id: int):
    activity = get_object_or_404(Activity.objects.select_related("organization"), pk=activity_id)
    if not _can_manage_activity(request.user, activity):
        return JsonResponse({"error": "Forbidden"}, status=403)

    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="activity_{activity.id}_report.csv"'

    writer = csv.writer(response)
    writer.writerow(
        [
            "application_id",
            "volunteer_id",
            "username",
            "email",
            "application_status",
            "validated_minutes",
            "validated_hours",
        ]
    )

    apps = Application.objects.select_related("volunteer").filter(activity=activity)
    for app in apps:
        mins = (
            TimeEntry.objects.filter(
                application=app,
                status=TimeEntry.Status.VALIDATED,
            ).aggregate(total=Sum("validated_minutes"))["total"]
            or 0
        )
        writer.writerow(
            [
                app.id,
                app.volunteer_id,
                app.volunteer.username,
                app.volunteer.email,
                app.status,
                mins,
                round(mins / 60, 2),
            ]
        )

    return response
@require_auth
@require_http_methods(["GET"])
def my_shifts_view(request):
    upcoming_only = request.GET.get("upcoming") in ("1", "true", "yes")
    now = timezone.now()
    apps = (
        Application.objects.select_related("preferred_shift__activity")
        .filter(volunteer=request.user, preferred_shift__isnull=False)
        .exclude(status=Application.Status.WITHDRAWN)
    )
    shifts = [a.preferred_shift for a in apps if not upcoming_only or a.preferred_shift.ends_at >= now]
    shifts.sort(key=lambda s: (s.starts_at, s.id))
    return JsonResponse({"results": [_serialize_shift(s, request.user) for s in shifts]})


@require_auth
@require_http_methods(["GET"])
def my_next_shift_view(request):
    now = timezone.now()
    app = (
        Application.objects.select_related("preferred_shift__activity")
        .filter(
            volunteer=request.user,
            status=Application.Status.APPROVED,
            preferred_shift__isnull=False,
            preferred_shift__ends_at__gte=now,
        )
        .order_by("preferred_shift__starts_at", "preferred_shift__id")
        .first()
    )
    return JsonResponse({"shift": _serialize_shift(app.preferred_shift, request.user) if app else None})


@require_auth
@require_http_methods(["POST"])
def shift_apply_view(request, shift_id: int):
    with transaction.atomic():
        shift = get_object_or_404(
            ActivityShift.objects.select_for_update().select_related("activity__organization"),
            pk=shift_id,
        )
        activity = shift.activity

        if ActivityCoordinator.objects.filter(activity=activity, user=request.user).exists():
            return JsonResponse({"error": "Coordinators cannot apply to their own activity"}, status=403)

        if VolunteerRestriction.objects.filter(
            organization=activity.organization, volunteer=request.user, revoked_at__isnull=True
        ).exists():
            return JsonResponse({"error": "Restricted in this organization"}, status=403)

        existing = Application.objects.filter(
            activity=activity, volunteer=request.user, preferred_shift=shift
        ).exclude(status=Application.Status.WITHDRAWN).first()
        if existing:
            return JsonResponse({"error": "Already applied to this shift"}, status=400)

        active_apps = Application.objects.select_related("preferred_shift", "activity").filter(
            volunteer=request.user,
            status__in=[Application.Status.PENDING, Application.Status.WAITLISTED, Application.Status.APPROVED],
            preferred_shift__isnull=False,
        )
        for other in active_apps:
            s = other.preferred_shift
            if s.starts_at < shift.ends_at and shift.starts_at < s.ends_at:
                return JsonResponse({"error": f"Shift overlaps with '{other.activity.title}'"}, status=400)

        confirmed = Application.objects.filter(
            activity=activity, preferred_shift=shift, status=Application.Status.APPROVED
        ).count()
        status = Application.Status.WAITLISTED if confirmed >= shift.capacity else Application.Status.PENDING

        app = Application.objects.create(
            activity=activity,
            organization=activity.organization,
            volunteer=request.user,
            preferred_shift=shift,
            status=status,
        )
        waitlist_position = (
            Application.objects.filter(
                activity=activity, preferred_shift=shift, status=Application.Status.WAITLISTED, id__lte=app.id
            ).count()
            if status == Application.Status.WAITLISTED
            else None
        )

    return JsonResponse(
        {
            "id": app.id,
            "shift_id": shift.id,
            "status": app.status,
            "waitlist_position": waitlist_position,
        },
        status=201,
    )


@require_auth
@require_http_methods(["POST"])
def shift_withdraw_view(request, shift_id: int):
    with transaction.atomic():
        shift = get_object_or_404(ActivityShift.objects.select_related("activity"), pk=shift_id)
        app = get_object_or_404(
            Application.objects.select_for_update(),
            activity=shift.activity,
            preferred_shift=shift,
            volunteer=request.user,
        )
        was_approved = app.status == Application.Status.APPROVED
        app.status = Application.Status.WITHDRAWN
        app.save(update_fields=["status"])

        if was_approved:
            nxt = (
                Application.objects.select_for_update()
                .filter(activity=shift.activity, preferred_shift=shift, status=Application.Status.WAITLISTED)
                .order_by("created_at", "id")
                .first()
            )
            if nxt:
                nxt.status = Application.Status.APPROVED
                nxt.save(update_fields=["status"])

    return JsonResponse({"shift_id": shift.id, "status": Application.Status.WITHDRAWN})


@require_auth
@require_http_methods(["POST"])
def shift_clock_in_view(request, shift_id: int):
    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    shift = get_object_or_404(ActivityShift.objects.select_related("activity__organization"), pk=shift_id)
    activity = shift.activity
    now = timezone.now()

    early_mins = getattr(activity, "clock_in_early_minutes", 30)
    if now < shift.starts_at - timedelta(minutes=early_mins) or now > shift.ends_at:
        return JsonResponse({"error": "Outside clock-in time window"}, status=400)

    if activity.latitude is not None and activity.longitude is not None:
        lat, lng = data.get("lat"), data.get("lng")
        if lat is None or lng is None:
            return JsonResponse({"error": "lat and lng are required"}, status=400)
        radius = getattr(activity, "geofence_radius_meters", 500)
        if _distance_meters(float(lat), float(lng), float(activity.latitude), float(activity.longitude)) > radius:
            return JsonResponse({"error": "Outside activity geofence"}, status=403)

    entry, created = TimeEntry.objects.get_or_create(
        activity=activity,
        shift=shift,
        volunteer=request.user,
        defaults={
            "organization": activity.organization,
            "checked_in_at": now,
            "status": TimeEntry.Status.IN_PROGRESS,
        },
    )
    if not created and entry.checked_in_at is None:
        entry.checked_in_at = now
        entry.status = TimeEntry.Status.IN_PROGRESS
        entry.save(update_fields=["checked_in_at", "status"])

    return JsonResponse(
        {
            "id": entry.id,
            "shift_id": shift.id,
            "status": entry.status,
            "clocked_in_at": entry.checked_in_at.isoformat() if entry.checked_in_at else None,
        },
        status=201 if created else 200,
    )


@require_auth
@require_http_methods(["POST"])
def shift_clock_out_view(request, shift_id: int):
    shift = get_object_or_404(ActivityShift.objects.select_related("activity"), pk=shift_id)
    entry = get_object_or_404(TimeEntry, activity=shift.activity, shift=shift, volunteer=request.user)
    now = timezone.now()
    entry.checked_out_at = now
    if entry.checked_in_at and now > entry.checked_in_at:
        entry.raw_minutes = int((now - entry.checked_in_at).total_seconds() // 60)
    entry.status = TimeEntry.Status.RECORDED
    entry.save(update_fields=["checked_out_at", "raw_minutes", "status"])

    return JsonResponse(
        {
            "id": entry.id,
            "shift_id": shift.id,
            "status": entry.status,
            "clocked_in_at": entry.checked_in_at.isoformat() if entry.checked_in_at else None,
            "clocked_out_at": entry.checked_out_at.isoformat() if entry.checked_out_at else None,
            "raw_minutes": entry.raw_minutes,
        }
    )

def _distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    return 2.0 * earth_radius * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def _promote_next_waitlisted(activity: Activity, shift=None):
    qs = Application.objects.filter(activity=activity, status=Application.Status.WAITLISTED)
    if shift is not None:
        qs = qs.filter(preferred_shift=shift)
    next_app = qs.order_by("created_at", "id").first()
    if next_app:
        next_app.status = Application.Status.APPROVED
        next_app.save(update_fields=["status"])
        UserNotification.objects.create(
            user=next_app.volunteer,
            organization=activity.organization,
            activity=activity,
            kind=UserNotification.Kind.APPLICATION_STATUS,
            title=f"Spot opened: {activity.title}",
            message="A spot opened up and your waitlisted application is now approved.",
        )