from functools import partial

from . import applications, publishing, views
from .attendance import update

authenticated = {"activityDetail": views.activity_detail, "workspace": views.workspace}
organization = {
    "orgActivities": publishing.summaries,
    "createDraft": publishing.create,
    "orgActivity": publishing.read,
    "editDraft": publishing.edit,
    "publishDraft": publishing.publish,
    "deleteDraft": publishing.delete,
}
volunteer = {
    "explore": views.explore,
    "myShifts": views.schedule,
    "nextShift": views.next_shift,
    "apply": applications.apply,
    "withdraw": applications.withdraw,
    "shiftRoster": applications.roster,
    "reviewApplication": applications.review,
    "clockIn": partial(update, action="request"),
    "clockOut": partial(update, action="checkout"),
    "validateAttendance": partial(update, action="validate"),
    "rejectAttendance": partial(update, action="reject"),
    "editAttendance": partial(update, action="edit"),
    "endAttendance": partial(update, action="checkout"),
    "giveFeedback": partial(update, action="feedback"),
}
