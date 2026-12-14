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

export function forgetInvitation(orgId: string, id: string) {
    localStorage.removeItem(prefix + orgId + ":" + id);
}

const removalKey = (orgId: string, id: string) => "voluntrack.mock.removed." + orgId + ":" + id;

export function removed(orgId: string, id: string) {
    return localStorage.getItem(removalKey(orgId, id)) !== null;
}

export function forgetMember(orgId: string, id: string, assignments: string[]) {
    const key = removalKey(orgId, id);
    const previous: string[] = JSON.parse(localStorage.getItem(key) ?? "[]");
    localStorage.setItem(key, JSON.stringify([...new Set([...previous, ...assignments])]));
    forgetInvitation(orgId, id);
}

export function assignedIds(activity: { orgId: string; id: string; coordinatorIds: string[] }) {
    return activity.coordinatorIds.filter((id) => {
        const excluded: string[] = JSON.parse(
            localStorage.getItem(removalKey(activity.orgId, id)) ?? "[]",
        );
        return !excluded.includes(activity.id);
    });
}
