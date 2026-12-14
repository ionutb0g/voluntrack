import math

from accounts.serializers import reference
from api.common import conflict, parse_time, stamp


def gems(start, end):
    return max(0, math.ceil((end - start).total_seconds() / 600))


def feedback(ctx, record):
    conflict(
        record["clockedOutAt"] and "feedback" not in record,
        "Feedback indisponibil sau deja acordat.",
    )
    credit = gems(parse_time(record["clockedInAt"]), parse_time(record["clockedOutAt"]))
    conflict(credit > 0)
    vote = ctx.data["vote"]
    return dict(
        vote=vote,
        coordinatorId=ctx.actor.pk,
        createdAt=stamp(ctx.now),
        gems=10 if vote == "positive" else -min(10, credit),
    )


def challenge_data(task):
    return dict(
        id=task.pk, title=task.title, description=task.description, gems=task.gems
    )


def award_data(award):
    return dict(
        userId=award.person_id, coordinatorId=award.coordinator_id, at=stamp(award.at)
    )


def managed(task):
    return dict(
        **challenge_data(task),
        revision=task.revision,
        awards=[award_data(row) for row in task.awards.all()],
    )


def balances(person):
    """Use completed shifts and unique awards as the source of each organisation's balance."""
    wallets = {}

    def add(activity, amount, **entry):
        wallet = wallets.setdefault(
            activity.org_id, dict(**reference(activity.org), gems=0, entries=[])
        )
        wallet["gems"] += amount
        wallet["entries"].append(dict(title=activity.title, **entry))

    for application in person.applications.filter(
        attendance__isnull=False
    ).select_related("shift__activity__org"):
        record = application.attendance
        if not record["clockedOutAt"]:
            continue
        credit = gems(
            parse_time(record["clockedInAt"]), parse_time(record["clockedOutAt"])
        )
        adjustment = record.get("feedback", {}).get("gems", 0)
        if credit:
            add(
                application.shift.activity,
                credit + adjustment,
                kind="shift",
                at=record["clockedOutAt"],
                attendance=credit,
                feedback=adjustment,
            )
    for award in person.awards.select_related("challenge__activity__org"):
        task = award.challenge
        add(
            task.activity,
            task.gems,
            kind="challenge",
            at=stamp(award.at),
            challenge=task.title,
            gems=task.gems,
        )
    for wallet in wallets.values():
        wallet["entries"].sort(key=lambda entry: entry["at"], reverse=True)
    return list(wallets.values())
