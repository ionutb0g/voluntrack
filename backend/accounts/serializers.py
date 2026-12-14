def reference(profile):
    return dict(id=profile.pk, name=profile.name)


def organization(profile):
    return dict(**reference(profile), logoUrl=profile.logo)


def coordinator(profile):
    return dict(**reference(profile), avatarUrl=None)


def contact(profile):
    return dict(**reference(profile), email=profile.user.email)


def account(profile):
    if profile.organization:
        return dict(
            **contact(profile), accountType="organisation", organisationId=profile.pk
        )
    return dict(
        **contact(profile),
        accountType="volunteer",
        coordinatorOrganizations=[reference(org) for org in profile.teams.all()],
    )
