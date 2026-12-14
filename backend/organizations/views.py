from django.db.models import Min, Q

from accounts.models import Person
from accounts.serializers import account, contact, coordinator, organization, reference
from activities.models import Application
from api.common import conflict, require, stamp

from .images import upload


def volunteer_count(activities):
    return (
        Application.objects.filter(shift__activity__in=activities, status="confirmed")
        .order_by()
        .values("person")
        .distinct()
        .count()
    )


def profile(org, now):
    activities = org.activities.filter(published=True)
    upcoming = (
        activities.annotate(start=Min("shifts__start", filter=Q(shifts__start__gt=now)))
        .filter(start__isnull=False)
        .order_by("start", "id")
    )
    return dict(
        **organization(org),
        about="",
        city="",
        foundedYear=org.user.date_joined.year,
        likes=0,
        volunteerCount=volunteer_count(activities),
        upcomingActivities=[
            dict(id=item.pk, title=item.title, startsAt=stamp(item.start))
            for item in upcoming
        ],
    )


def own_profile(ctx):
    return dict(**profile(ctx.actor, ctx.now), email=ctx.actor.user.email)


def replace_logo(ctx):
    ctx.actor.logo = upload(ctx.actor, ctx.data["logo"], limit_mb=5)
    ctx.actor.save(update_fields=["logo"])
    return own_profile(ctx)


def preview(ctx, org_id):
    return profile(Person.objects.get(pk=org_id, organization=True), ctx.now)


def coordinator_preview(ctx, coordinator_id):
    member = Person.objects.get(pk=coordinator_id, organization=False)
    require(member.teams.exists(), "Coordonator indisponibil.", 404)
    assignments = member.assignments.filter(published=True)
    return dict(
        **coordinator(member),
        bio="",
        joinedYear=member.user.date_joined.year,
        activitiesCoordinated=assignments.count(),
        volunteersGuided=volunteer_count(assignments),
    )


def roster(ctx):
    return [coordinator(member) for member in ctx.actor.members.all()]


def sent(ctx):
    return [contact(member) for member in ctx.actor.invited.select_related("user")]


def received(ctx):
    return [reference(org) for org in ctx.actor.offers.all()]


def invite(ctx):
    org = ctx.actor
    member = Person.objects.get(
        user__email=ctx.data["email"].strip().lower(), organization=False
    )
    conflict(
        not org.members.contains(member) and not org.invited.contains(member),
        "Voluntarul este deja coordonator sau invitat.",
    )
    org.invited.add(member)
    return contact(member)


def accept(ctx, org_id):
    org = Person.objects.select_for_update().get(pk=org_id, organization=True)
    require(org.invited.contains(ctx.actor), "Invitația nu este disponibilă.", 404)
    org.invited.remove(ctx.actor)
    org.members.add(ctx.actor)
    return account(ctx.actor)


def revoke(ctx, volunteer_id):
    ctx.actor.invited.remove(ctx.actor.invited.get(pk=volunteer_id))


def remove(ctx, volunteer_id):
    org = ctx.actor
    member = org.members.get(pk=volunteer_id)
    for activity in (
        member.assignments.select_for_update().filter(org=org).order_by("pk")
    ):
        conflict(
            not activity.published
            or activity.coordinators.count() > 1
            or not activity.shifts.filter(end__gt=ctx.now).exists(),
            "Activitatea ar rămâne fără coordonator.",
        )
        activity.coordinators.remove(member)
        activity.revision += 1
        activity.save(update_fields=["revision", "updated"])
    org.members.remove(member)
