from api.common import allowed


def require_assignment(actor, activity):
    allowed(
        activity.org.members.contains(actor) and activity.coordinators.contains(actor)
    )
