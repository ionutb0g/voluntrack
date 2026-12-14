from . import views

organization = {
    "ownProfile": views.own_profile,
    "replaceLogo": views.replace_logo,
    "roster": views.roster,
    "sentInvites": views.sent,
    "inviteCoordinator": views.invite,
    "revokeInvite": views.revoke,
    "removeCoordinator": views.remove,
}
volunteer = {
    "receivedInvites": views.received,
    "acceptInvite": views.accept,
    "organisationPreview": views.preview,
    "coordinatorPreview": views.coordinator_preview,
}
