from django.http import JsonResponse
from django.utils import timezone
from .models import OrganizationMember, VolunteerRestriction


def is_platform_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.is_superuser or user.is_staff))


def get_membership(user, organization):
    if not user or not user.is_authenticated or organization is None:
        return None
    return OrganizationMember.objects.filter(
        organization=organization,
        user=user,
        is_active=True,
    ).first()


def is_org_organizer(user, organization) -> bool:
    if is_platform_admin(user):
        return True
    membership = get_membership(user, organization)
    return bool(membership and membership.role == OrganizationMember.Role.ORGANIZER)


def is_org_coordinator_or_organizer(user, organization) -> bool:
    if is_platform_admin(user):
        return True
    membership = get_membership(user, organization)
    return bool(
        membership
        and membership.role in (
            OrganizationMember.Role.ORGANIZER,
            OrganizationMember.Role.COORDINATOR,
        )
    )


def has_active_restriction(user, organization) -> bool:
    if not user or not user.is_authenticated or organization is None:
        return False
    now = timezone.now()
    return (
        VolunteerRestriction.objects.filter(
            organization=organization,
            volunteer=user,
            revoked_at__isnull=True,
        )
        .filter(expires_at__isnull=True)
        .exists()
        or VolunteerRestriction.objects.filter(
            organization=organization,
            volunteer=user,
            revoked_at__isnull=True,
            expires_at__gt=now,
        ).exists()
    )


def require_auth(view_func):
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Unauthenticated"}, status=401)
        return view_func(request, *args, **kwargs)

    return wrapper