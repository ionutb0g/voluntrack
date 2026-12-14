import json
from django.contrib.auth import get_user_model
from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_http_methods

from .models import Organization, OrganizationMember
from .permissions import is_org_organizer, is_platform_admin, require_auth

User = get_user_model()


def _parse_json_body(request):
    if not request.body:
        return {}
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def _serialize_org(org: Organization):
    return {
        "id": org.id,
        "name": org.name,
        "description": org.description,
        "contact_email": org.contact_email,
        "is_active": org.is_active,
        "created_at": org.created_at.isoformat(),
    }


def _serialize_member(member: OrganizationMember):
    return {
        "id": member.id,
        "organization_id": member.organization_id,
        "user_id": member.user_id,
        "username": member.user.username,
        "email": member.user.email,
        "role": member.role,
        "is_active": member.is_active,
        "joined_at": member.joined_at.isoformat(),
    }


@require_auth
@require_http_methods(["GET", "POST"])
def organizations_collection(request):
    if request.method == "GET":
        qs = Organization.objects.all()
        if not is_platform_admin(request.user):
            qs = qs.filter(is_active=True)
        return JsonResponse({"organizations": [_serialize_org(o) for o in qs]})

    if not is_platform_admin(request.user):
        return JsonResponse(
            {"error": "Doar administratorul platformei poate crea organizații"},
            status=403,
        )

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "JSON invalid"}, status=400)

    name = (data.get("name") or "").strip()
    if not name:
        return JsonResponse({"error": "Numele organizației este obligatoriu"}, status=400)

    with transaction.atomic():
        org = Organization.objects.create(
            name=name,
            description=(data.get("description") or "").strip(),
            contact_email=(data.get("contact_email") or "").strip(),
            is_active=bool(data.get("is_active", True)),
        )

    return JsonResponse(_serialize_org(org), status=201)


@require_auth
@require_http_methods(["GET", "PATCH", "PUT", "DELETE"])
def organization_detail(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)

    if request.method == "GET":
        if not org.is_active and not is_org_organizer(request.user, org):
            return JsonResponse({"error": "Organizație inactivă"}, status=404)
        return JsonResponse(_serialize_org(org))

    if not is_org_organizer(request.user, org):
        return JsonResponse({"error": "Acces interzis"}, status=403)

    if request.method == "DELETE":
        with transaction.atomic():
            org.is_active = False
            org.save(update_fields=["is_active"])
        return JsonResponse({"message": "Organizația a fost dezactivată"})

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "JSON invalid"}, status=400)

    with transaction.atomic():
        if "name" in data:
            name = (data["name"] or "").strip()
            if not name:
                return JsonResponse({"error": "Numele nu poate fi gol"}, status=400)
            org.name = name
        if "description" in data:
            org.description = (data["description"] or "").strip()
        if "contact_email" in data:
            org.contact_email = (data["contact_email"] or "").strip()
        if "is_active" in data and is_platform_admin(request.user):
            org.is_active = bool(data["is_active"])
        org.save()

    return JsonResponse(_serialize_org(org))


@require_auth
@require_http_methods(["GET", "POST"])
def organization_members_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)

    if not is_org_organizer(request.user, org):
        return JsonResponse({"error": "Acces interzis pentru gestionarea membrilor"}, status=403)

    if request.method == "GET":
        members = OrganizationMember.objects.select_related("user").filter(organization=org)
        return JsonResponse({"members": [_serialize_member(m) for m in members]})

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "JSON invalid"}, status=400)

    user_id = data.get("user_id")
    role = data.get("role")
    valid_roles = {OrganizationMember.Role.ORGANIZER, OrganizationMember.Role.COORDINATOR}

    if not user_id or role not in valid_roles:
        return JsonResponse(
            {"error": "Sunt necesare user_id și role ('organizer' sau 'coordinator')"},
            status=400,
        )

    target_user = get_object_or_404(User, pk=user_id)

    with transaction.atomic():
        member, created = OrganizationMember.objects.update_or_create(
            organization=org,
            user=target_user,
            defaults={"role": role, "is_active": bool(data.get("is_active", True))},
        )

    return JsonResponse(
        _serialize_member(member),
        status=201 if created else 200,
    )


@require_auth
@require_http_methods(["PATCH", "DELETE"])
def organization_member_detail(request, org_id: int, member_id: int):
    org = get_object_or_404(Organization, pk=org_id)
    if not is_org_organizer(request.user, org):
        return JsonResponse({"error": "Acces interzis"}, status=403)

    member = get_object_or_404(OrganizationMember, pk=member_id, organization=org)

    if request.method == "DELETE":
        with transaction.atomic():
            member.delete()
        return JsonResponse({"message": "Membrul a fost eliminat din organizație"})

    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "JSON invalid"}, status=400)

    valid_roles = {OrganizationMember.Role.ORGANIZER, OrganizationMember.Role.COORDINATOR}
    with transaction.atomic():
        if "role" in data:
            if data["role"] not in valid_roles:
                return JsonResponse({"error": "Rol invalid"}, status=400)
            member.role = data["role"]
        if "is_active" in data:
            member.is_active = bool(data["is_active"])
        member.save()

    return JsonResponse(_serialize_member(member))
@require_auth
@require_http_methods(["POST"])
def review_organization_view(request, org_id: int):
    if not is_platform_admin(request.user):
        return JsonResponse({"error": "Only platform administrators can review organizations"}, status=403)

    org = get_object_or_404(Organization, pk=org_id)
    data = _parse_json_body(request)
    if data is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    decision = data.get("approval_status")
    if decision not in (Organization.ApprovalStatus.APPROVED, Organization.ApprovalStatus.REJECTED):
        return JsonResponse({"error": "approval_status must be 'approved' or 'rejected'"}, status=400)

    with transaction.atomic():
        org.approval_status = decision
        org.is_active = (decision == Organization.ApprovalStatus.APPROVED)
        org.save(update_fields=["approval_status", "is_active"])
        if org.is_active and org.contact_email:
            creator = User.objects.filter(email__iexact=org.contact_email).first()
            if creator:
                OrganizationMember.objects.get_or_create(
                    organization=org,
                    user=creator,
                    defaults={"role": OrganizationMember.Role.ORGANIZER, "is_active": True},
                )

    return JsonResponse(_serialize_org(org))


@require_auth
@require_http_methods(["GET"])
def my_memberships_view(request):
    memberships = OrganizationMember.objects.select_related("organization").filter(
        user=request.user,
        is_active=True,
    )
    return JsonResponse(
        {
            "memberships": [
                {
                    "id": m.id,
                    "organization_id": m.organization_id,
                    "organization_name": m.organization.name,
                    "role": m.role,
                    "joined_at": m.joined_at.isoformat(),
                }
                for m in memberships
            ]
        }
    )
@require_auth
@require_http_methods(["GET"])
def organization_detail_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)
    return JsonResponse(_serialize_org(org))


@require_auth
@require_http_methods(["GET"])
def organization_activities_view(request, org_id: int):
    org = get_object_or_404(Organization, pk=org_id)
    membership = OrganizationMember.objects.filter(
        organization=org, user=request.user, is_active=True
    ).first()
    if not is_platform_admin(request.user) and not membership:
        return JsonResponse({"error": "Forbidden"}, status=403)

    qs = Activity.objects.select_related("organization").prefetch_related("shifts").filter(organization=org)
    if not is_platform_admin(request.user) and membership.role == OrganizationMember.Role.COORDINATOR:
        assigned_ids = ActivityCoordinator.objects.filter(
            activity__organization=org, user=request.user
        ).values_list("activity_id", flat=True)
        qs = qs.filter(id__in=assigned_ids)

    return JsonResponse({"results": [_serialize_activity(a) for a in qs.order_by("starts_at", "id")]})


@require_auth
@require_http_methods(["GET"])
def org_coordinators_view(request):
    org_id = request.GET.get("org_id")
    qs = OrganizationMember.objects.select_related("user", "organization").filter(
        is_active=True,
        role__in=[OrganizationMember.Role.COORDINATOR, OrganizationMember.Role.ORGANIZER],
    )
    if org_id:
        qs = qs.filter(organization_id=org_id)
    else:
        my_org_ids = OrganizationMember.objects.filter(
            user=request.user, is_active=True
        ).values_list("organization_id", flat=True)
        qs = qs.filter(organization_id__in=my_org_ids)

    return JsonResponse(
        {
            "results": [
                {
                    "member_id": m.id,
                    "user_id": m.user_id,
                    "username": m.user.username,
                    "full_name": m.user.get_full_name() or m.user.username,
                    "role": m.role,
                    "organization_id": m.organization_id,
                    "organization_name": m.organization.name,
                }
                for m in qs
            ]
        }
    )


@require_auth
@require_http_methods(["GET"])
def coordinator_detail_view(request, coordinator_id: int):
    user = get_object_or_404(User, pk=coordinator_id)
    memberships = OrganizationMember.objects.select_related("organization").filter(
        user=user, role=OrganizationMember.Role.COORDINATOR, is_active=True
    )
    assigned_ids = list(
        ActivityCoordinator.objects.filter(user=user).values_list("activity_id", flat=True)
    )
    return JsonResponse(
        {
            "id": user.id,
            "username": user.username,
            "full_name": user.get_full_name() or user.username,
            "organisations": [{"id": m.organization_id, "name": m.organization.name} for m in memberships],
            "activity_ids": assigned_ids,
        }
    )