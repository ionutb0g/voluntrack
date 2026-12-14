import { currentAccount, accountByEmail } from "./auth.ts";
import { forgetInvitation, invitations, saveInvitation } from "./mock/invitations.ts";

export class InvitationError extends Error {}

export async function pendingInvitations() {
    const account = currentAccount();
    if (!account) return [];
    return invitations().filter(
        (i) =>
            !i.accepted &&
            (account.accountType === "organisation"
                ? i.organisation.id === account.organisationId
                : i.volunteer.id === account.id),
    );
}

export async function inviteCoordinator(email: string) {
    const org = currentAccount();
    if (org?.accountType !== "organisation")
        throw new InvitationError("Nu poți trimite invitații.");
    const volunteer = accountByEmail(email);
    if (volunteer?.accountType !== "volunteer")
        throw new InvitationError("Nu există un cont de voluntar cu această adresă.");
    const { id, name } = volunteer;
    if (volunteer.coordinatorOrganizations.some((o) => o.id === org.organisationId))
        throw new InvitationError("Acest voluntar este deja coordonator.");
    if (
        invitations().some((i) => i.volunteer.id === id && i.organisation.id === org.organisationId)
    )
        throw new InvitationError("Există deja o invitație în așteptare.");
    saveInvitation({
        organisation: { id: org.organisationId, name: org.name },
        volunteer: { id, name, email: volunteer.email },
        accepted: false,
    });
}

export async function acceptInvitation(orgId: string) {
    const account = currentAccount();
    const invite = invitations().find(
        (i) => i.organisation.id === orgId && i.volunteer.id === account?.id,
    );
    if (account?.accountType !== "volunteer" || !invite)
        throw new InvitationError("Invitația nu este disponibilă.");
    saveInvitation({ ...invite, accepted: true });
}

export async function revokeInvitation(id: string) {
    const org = currentAccount();
    if (
        org?.accountType !== "organisation" ||
        !invitations().some(
            (i) => !i.accepted && i.organisation.id === org.organisationId && i.volunteer.id === id,
        )
    )
        throw new InvitationError("Invitația nu mai este în așteptare.");
    forgetInvitation(org.organisationId, id);
}
