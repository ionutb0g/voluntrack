from django.db.models import Prefetch

from accounts.models import Person
from accounts.serializers import reference
from api.common import allowed, require

from .attendance import finish_due
from .models import Activity
from .queries import (
    ACTIVE,
    available,
    card,
    detail,
    managed_shift,
    my_shift,
    shifts_with_counts,
)


def explore(ctx):
    cards = []
    remaining = shifts_with_counts().filter(end__gt=ctx.now)
    activities = (
        Activity.objects.filter(published=True)
        .select_related("org")
        .prefetch_related(Prefetch("shifts", queryset=remaining, to_attr="remaining"))
    )
    for activity in activities:
        rows = activity.remaining
        if rows:
            first = next((row.start for row in rows if available(row)), rows[0].start)
            cards.append((first, activity.pk, card(activity, rows)))
    return [item for _, _, item in sorted(cards)]


def activity_detail(ctx, activity_id):
    activity = Activity.objects.select_related("org").get(
        pk=activity_id, published=True
    )
    allowed(not ctx.actor.organization or activity.org_id == ctx.actor.pk)
    finish_due(ctx.now, activity=activity)
    return detail(activity, ctx.actor)


def workspace(ctx, org_id):
    org = Person.objects.get(pk=org_id, organization=True)
    allowed(org == ctx.actor or org.members.contains(ctx.actor))
    activities = (
        org.activities if org == ctx.actor else ctx.actor.assignments.filter(org=org)
    )
    cards = []
    schedule = []
    for activity in (
        activities.filter(published=True)
        .select_related("org")
        .prefetch_related(Prefetch("shifts", queryset=shifts_with_counts()))
    ):
        shifts = list(activity.shifts.all())
        cards.append(card(activity, shifts))
        schedule.extend(managed_shift(row, activity) for row in shifts)
    return dict(
        **reference(org),
        activities=sorted(cards, key=lambda item: item["startsAt"]),
        schedule=sorted(schedule, key=lambda item: item["startsAt"]),
    )


def schedule(ctx):
    require(ctx.request.GET.get("upcoming", "1") == "1")
    return personal_schedule(ctx, next_only=False)


def next_shift(ctx):
    return personal_schedule(ctx, next_only=True)


def personal_schedule(ctx, *, next_only):
    upcoming = []
    nearest = None
    applications = (
        ctx.actor.applications.filter(status__in=ACTIVE, shift__end__gt=ctx.now)
        .select_related("shift__activity__org")
        .order_by("shift__start", "shift_id")
    )
    for application in applications:
        if (
            nearest is None
            and application.status == "confirmed"
            and not (application.attendance or {}).get("clockedOutAt")
        ):
            nearest = my_shift(application, ctx.actor)
            if next_only:
                return nearest
        elif not next_only:
            upcoming.append(my_shift(application, ctx.actor))
    if next_only:
        return None
    if nearest:
        nearest["otherShiftsInActivity"] = sum(
            item["activity"]["id"] == nearest["activity"]["id"] for item in upcoming
        )
    return dict(nextUp=nearest, upcoming=upcoming)
