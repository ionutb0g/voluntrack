from accounts.models import Person
from accounts.serializers import reference
from api.common import allowed, conflict
from organizations.permissions import require_assignment

from .attendance import finish_due
from .models import Shift
from .queries import ACTIVE, application_data, available, overlap


def lock_shift(shift_id, person_id, now):
    # One volunteer across shifts and one shift across volunteers.
    Person.objects.select_for_update().get(pk=person_id, organization=False)
    shift = (
        Shift.objects.select_related("activity")
        .select_for_update()
        .get(pk=shift_id, activity__published=True)
    )
    conflict(now < shift.end, "Tura s-a încheiat.")
    return shift


def apply(ctx, shift_id):
    actor = ctx.actor
    shift = lock_shift(shift_id, actor.pk, ctx.now)
    allowed(not shift.activity.coordinators.contains(actor))
    conflict(
        not shift.applications.filter(person=actor, status__in=ACTIVE).exists(),
        "Ai aplicat deja.",
    )
    conflict(not overlap(shift, actor), "Tura se suprapune cu altă tură.")
    application, _ = shift.applications.update_or_create(
        person=actor,
        defaults=dict(
            status="pending" if available(shift) > 0 else "waitlisted", attendance=None
        ),
    )
    return application_data(application)


def withdraw(ctx, shift_id):
    shift = lock_shift(shift_id, ctx.actor.pk, ctx.now)
    application = shift.applications.select_for_update().get(person=ctx.actor)
    conflict(application.status in ("pending", "waitlisted"))
    application.status = "withdrawn"
    application.save()
    return application_data(application)


def review(ctx, shift_id, volunteer_id):
    shift = lock_shift(shift_id, volunteer_id, ctx.now)
    require_assignment(ctx.actor, shift.activity)
    application = shift.applications.select_for_update().get(person_id=volunteer_id)
    conflict(application.status in ("pending", "waitlisted"))
    application.status = ctx.data["status"]
    if application.status == "confirmed":
        conflict(available(shift) > 0, "Nu mai sunt locuri disponibile.")
        conflict(
            not shift.activity.coordinators.contains(application.person)
            and not overlap(shift, application.person),
            "Voluntarul nu poate participa.",
        )
    application.save()
    return application_data(application)


def roster(ctx, shift_id):
    shift = Shift.objects.get(pk=shift_id, activity__published=True)
    require_assignment(ctx.actor, shift.activity)
    finish_due(ctx.now, activity=shift.activity)
    return [
        dict(
            **reference(item.person),
            **application_data(item),
            attendance=item.attendance,
        )
        for item in shift.applications.exclude(status="withdrawn").select_related(
            "person"
        )
    ]
