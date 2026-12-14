from collections import Counter

from django.db.models import Count, Min
from django.utils import timezone

from api.common import check_revision, conflict, parse_time, require, stamp
from organizations.images import upload

from .queries import detail, times


def summaries(ctx):
    rows = ctx.actor.activities.annotate(
        count=Count("shifts"), start=Min("shifts__start")
    ).order_by("published", "-updated")
    result = [
        dict(
            id=row.pk,
            title=row.title,
            draft=not row.published,
            count=row.count,
            start=stamp(row.start) if row.start else None,
        )
        for row in rows
    ]
    return sorted(result, key=lambda item: "" if item["draft"] else item["start"])


def create(ctx):
    draft = ctx.actor.activities.create(title=ctx.data["title"].strip())
    return dict(id=draft.pk, revision=draft.revision)


def serialize(draft):
    return dict(
        id=draft.pk,
        status="draft",
        revision=draft.revision,
        title=draft.title,
        description=draft.description,
        locationName=draft.location_name,
        challengeBudget=draft.challenge_budget,
        cover=draft.cover,
        coordinatorIds=list(draft.coordinators.values_list("pk", flat=True)),
        shifts=[times(row) for row in draft.shifts.all()],
    )


def read(ctx, activity_id):
    activity = ctx.actor.activities.get(pk=activity_id)
    if activity.published:
        return dict(**detail(activity, ctx.actor), status="published")
    return serialize(activity)


def lock_draft(ctx, activity_id):
    draft = ctx.actor.activities.select_for_update().get(pk=activity_id)
    conflict(not draft.published)
    check_revision(ctx, draft)
    return draft


def delete(ctx, activity_id):
    lock_draft(ctx, activity_id).delete()


def publish(ctx, activity_id):
    draft = lock_draft(ctx, activity_id)
    require(
        draft.title
        and draft.description
        and draft.location_name
        and draft.coordinators.exists()
        and draft.shifts.exists()
        and not draft.shifts.filter(start__lte=ctx.now).exists(),
        "Completează detaliile, coordonatorii și turele viitoare.",
    )
    draft.published = True
    draft.save()
    return dict(id=draft.pk, status="published")


def replace_shifts(draft, items, now):
    # Existing dates may have expired while the draft was closed.
    existing = Counter(draft.shifts.values_list("start", "end", "capacity"))
    draft.shifts.all().delete()
    for item in items:
        start = parse_time(item["startsAt"])
        end = parse_time(item["endsAt"])
        capacity = item["capacity"]
        key = (start, end, capacity)
        if start <= now:
            require(existing[key] > 0, "Tura trebuie să înceapă în viitor.")
            existing[key] -= 1
        require(
            start < end
            and (timezone.localdate(end) - timezone.localdate(start)).days <= 1
        )
        draft.shifts.create(start=start, end=end, capacity=capacity)


def edit(ctx, activity_id):
    draft = lock_draft(ctx, activity_id)
    data = ctx.data
    for wire, field in [
        ("title", "title"),
        ("description", "description"),
        ("locationName", "location_name"),
    ]:
        if wire in data:
            setattr(draft, field, data[wire].strip())
    if "challengeBudget" in data:
        draft.challenge_budget = data["challengeBudget"]
    if "cover" in data:
        draft.cover = (
            upload(ctx.actor, data["cover"], limit_mb=10)
            if data["cover"] is not None
            else None
        )
    if "coordinatorIds" in data:
        members = ctx.actor.members.filter(pk__in=data["coordinatorIds"])
        require(len(members) == len(data["coordinatorIds"]))
        draft.coordinators.set(members)
    if "shifts" in data:
        replace_shifts(draft, data["shifts"], ctx.now)
    draft.revision += 1
    draft.save()
    return serialize(draft)
