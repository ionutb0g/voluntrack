from django.db.models import Sum

from accounts.serializers import reference
from activities.attendance import finish_due
from activities.models import Activity, Application
from api.common import check_revision, conflict
from organizations.permissions import require_assignment

from .models import Challenge
from .services import award_data, balances, managed


def activity_for(ctx, activity_id):
    activities = Activity.objects.select_related("org")
    if ctx.request.method != "GET":
        activities = activities.select_for_update(of=("self",))
    activity = activities.get(pk=activity_id, published=True)
    require_assignment(ctx.actor, activity)
    return activity


def eligible(activity):
    applications = Application.objects.filter(
        shift__activity=activity, status="confirmed"
    ).select_related("person")
    return {
        row.person_id: reference(row.person)
        for row in applications
        if (row.attendance or {}).get("clockedInAt")
    }


def board(ctx, activity_id):
    activity = activity_for(ctx, activity_id)
    return dict(
        challengeBudget=activity.challenge_budget,
        challenges=[
            managed(task) for task in activity.challenges.prefetch_related("awards")
        ],
        eligible=list(eligible(activity).values()),
    )


def existing(ctx, activity_id, challenge_id):
    activity = activity_for(ctx, activity_id)
    task = activity.challenges.get(pk=challenge_id)
    check_revision(ctx, task)
    return task


def change(ctx, activity_id, challenge_id=None):
    if challenge_id is None:
        task = Challenge(activity=activity_for(ctx, activity_id))
    else:
        task = existing(ctx, activity_id, challenge_id)
        conflict(not task.awards.exists(), "Provocarea are deja recompense.")
        task.revision += 1
    task.title = ctx.data["title"].strip()
    task.description = ctx.data["description"].strip()
    task.gems = ctx.data["gems"]
    committed = task.activity.challenges.exclude(pk=task.pk).aggregate(
        total=Sum("gems", default=0)
    )["total"]
    conflict(committed + task.gems <= task.activity.challenge_budget, "Buget depășit.")
    task.save()
    return managed(task)


def delete(ctx, activity_id, challenge_id):
    task = existing(ctx, activity_id, challenge_id)
    conflict(not task.awards.exists(), "Provocarea are deja recompense.")
    task.delete()


def award(ctx, activity_id, challenge_id):
    task = existing(ctx, activity_id, challenge_id)
    ids = ctx.data["userIds"]
    conflict(
        set(ids) <= eligible(task.activity).keys()
        and not task.awards.filter(person_id__in=ids).exists(),
        "Voluntari neeligibili sau deja recompensați.",
    )
    task.revision += 1
    task.save(update_fields=["revision"])
    return [
        award_data(task.awards.create(person_id=recipient, coordinator=ctx.actor))
        for recipient in ids
    ]


def wallet(ctx):
    finish_due(ctx.now, person=ctx.actor)
    return balances(ctx.actor)
