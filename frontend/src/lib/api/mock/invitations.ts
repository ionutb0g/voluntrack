export type Invitation = {
    organisation: { id: string; name: string };
    volunteer: { id: string; name: string; email: string };
    accepted: boolean;
};

const prefix = "voluntrack.mock.invitation.";

export function invitations(): Invitation[] {
    if (typeof localStorage === "undefined") return [];
    return Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix))
        .map((key) => JSON.parse(localStorage.getItem(key)!));
}

export function saveInvitation(invite: Invitation) {
    const key = prefix + invite.organisation.id + ":" + invite.volunteer.id;
    localStorage.setItem(key, JSON.stringify(invite));
}

export function acceptedCoordinators(orgId: string) {
    return invitations()
        .filter((i) => i.accepted && i.organisation.id === orgId)
        .map(({ volunteer: { id, name } }) => ({ id, name, avatarUrl: null }));
}
