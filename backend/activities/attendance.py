from datetime import timedelta

from django.db import transaction

from api.common import allowed, conflict, parse_time, require, stamp
from gamification.services import feedback
from organizations.permissions import require_assignment

from .models import Application, Shift


@transaction.atomic
def finish_due(now, *, activity=None, person=None):
    """Settle once at the scheduled end, including after server downtime."""
    due = Application.objects.filter(
        shift__end__lte=now, status="confirmed", attendance__clockedOutAt=None
    ).exclude(attendance__clockedInAt=None)
    if activity:
        due = due.filter(shift__activity=activity)
    if person:
        due = due.filter(person=person)
    for application in (
        due.order_by("pk").select_related("shift").select_for_update(of=("self",))
    ):
        application.attendance["clockedOutAt"] = stamp(application.shift.end)
        application.save(update_fields=["attendance"])


def start_time(ctx, shift, record):
    requested = parse_time(record["requestedAt"])
    value = ctx.data.get("clockedInAt")
    start = (
        parse_time(value)
        if value
        else (shift.start if requested <= shift.start else ctx.now)
    )
    require(
        max(shift.start, requested) <= start <= max(ctx.now, shift.start),
        "Ora de început nu este validă.",
    )
    return stamp(start)


def update(ctx, shift_id, volunteer_id=None, *, action):
    shift = (
        Shift.objects.select_related("activity")
        .select_for_update()
        .get(pk=shift_id, activity__published=True)
    )
    if volunteer_id is None:
        volunteer_id = ctx.actor.pk
        allowed(not shift.activity.coordinators.contains(ctx.actor))
    else:
        require_assignment(ctx.actor, shift.activity)
    if action == "feedback":
        finish_due(ctx.now, activity=shift.activity)
    else:
        conflict(ctx.now < shift.end, "Tura s-a încheiat.")
    application = (
        shift.applications.select_for_update()
        .filter(person_id=volunteer_id, status="confirmed")
        .first()
    )
    conflict(
        application
        and not shift.activity.coordinators.filter(pk=volunteer_id).exists(),
        "Participarea nu este confirmată.",
    )
    record = application.attendance
    if action == "request":
        conflict(
            ctx.now >= shift.start - timedelta(minutes=5)
            and (not record or record["rejected"]),
            "Pontaj indisponibil.",
        )
        record = dict(
            requestedAt=stamp(ctx.now),
            rejected=False,
            clockedInAt=None,
            clockedOutAt=None,
        )
    else:
        conflict(record and not record["rejected"])
        if action == "feedback":
            record["feedback"] = feedback(ctx, record)
        else:
            conflict(not record["clockedOutAt"])
            pending = not record["clockedInAt"]
            conflict(pending == (action in ("validate", "reject")))
            if action == "reject":
                record["rejected"] = True
            elif action in ("validate", "edit"):
                record["clockedInAt"] = start_time(ctx, shift, record)
            elif action == "checkout":
                conflict(
                    ctx.now >= parse_time(record["clockedInAt"]), "Tura nu a început."
                )
                record["clockedOutAt"] = stamp(ctx.now)
    application.attendance = record
    application.save(update_fields=["attendance"])
    return record["feedback"] if action == "feedback" else record
