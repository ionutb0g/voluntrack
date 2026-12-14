from django.db.models import Count, Q

from accounts.serializers import coordinator, organization
from api.common import stamp
from gamification.services import challenge_data, gems

from .models import Application, Shift

ACTIVE = ("pending", "confirmed", "waitlisted")


def shifts_with_counts():
    return Shift.objects.order_by("start", "pk").annotate(
        **{
            key: Count("applications", filter=Q(applications__status=status))
            for key, status in [
                ("confirmed", "confirmed"),
                ("pending", "pending"),
                ("waiting", "waitlisted"),
            ]
        }
    )


def available(shift):
    confirmed = getattr(shift, "confirmed", None)
    if confirmed is None:
        confirmed = shift.applications.filter(status="confirmed").count()
    return shift.capacity - confirmed


def overlap(shift, person):
    return (
        person.applications.filter(
            status__in=ACTIVE, shift__start__lt=shift.end, shift__end__gt=shift.start
        )
        .exclude(shift=shift)
        .select_related("shift__activity")
        .first()
    )


def application_data(application):
    position = None
    if application.status == "waitlisted":
        earlier = Q(updated__lt=application.updated) | Q(
            updated=application.updated, pk__lt=application.pk
        )
        position = (
            Application.objects.filter(
                earlier, shift_id=application.shift_id, status="waitlisted"
            ).count()
            + 1
        )
    return dict(status=application.status, waitlistPosition=position)


def times(shift):
    return dict(
        startsAt=stamp(shift.start), endsAt=stamp(shift.end), capacity=shift.capacity
    )


def shift_data(shift, actor, application=None):
    if application is None:
        application = shift.applications.filter(person=actor).first()
    other = overlap(shift, actor)
    return dict(
        id=shift.pk,
        **times(shift),
        spotsLeft=available(shift),
        gems=gems(shift.start, shift.end),
        myApplication=application_data(application) if application else None,
        attendance=application.attendance if application else None,
        conflict=dict(
            title=other.shift.activity.title,
            startsAt=stamp(other.shift.start),
            endsAt=stamp(other.shift.end),
        )
        if other
        else None,
    )


def base(activity):
    return dict(
        id=activity.pk,
        title=activity.title,
        description=activity.description,
        imageUrl=activity.cover or "",
        distanceKm=None,
        organisation=organization(activity.org),
    )


def card(activity, shifts):
    return dict(
        **base(activity),
        likes=0,
        startsAt=stamp(shifts[0].start),
        endsAt=stamp(max(row.end for row in shifts)),
        shiftsCount=len(shifts),
        maxGems=sum(gems(row.start, row.end) for row in shifts),
    )


def detail(activity, actor):
    return dict(
        **base(activity),
        locationName=activity.location_name,
        isCoordinator=activity.coordinators.contains(actor),
        coordinators=[coordinator(member) for member in activity.coordinators.all()],
        shifts=[
            shift_data(row, actor)
            for row in shifts_with_counts().filter(activity=activity)
        ],
        challengeBudget=activity.challenge_budget,
        challenges=[
            dict(
                **challenge_data(task),
                completed=task.awards.filter(person=actor).exists(),
            )
            for task in activity.challenges.all()
        ],
        unreadUpdates=0,
    )


def managed_shift(shift, activity):
    return dict(
        id=shift.pk,
        activityId=activity.pk,
        title=activity.title,
        locationName=activity.location_name,
        **times(shift),
        confirmedCount=shift.confirmed,
        pendingCount=shift.pending,
        waitlistCount=shift.waiting,
    )


def my_shift(application, actor):
    activity = application.shift.activity
    return dict(
        shift=shift_data(application.shift, actor, application),
        activity=dict(
            id=activity.pk,
            title=activity.title,
            imageUrl=activity.cover or "",
            locationName=activity.location_name,
            organisationName=activity.org.name,
        ),
        unreadUpdates=0,
    )
