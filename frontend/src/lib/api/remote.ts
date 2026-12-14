import { request, optional, ApiError } from "./http.ts";
import type { Account } from "./auth.ts";
import type {
    ActivityCard,
    ActivityDetail,
    Person,
    OrganisationProfile,
    CoordinatorProfile,
    MyShift,
    MyShifts,
    Attendance,
    MyApplication,
} from "#lib/types.ts";
import type { AttendanceCommand } from "./attendance.ts";
import type { ChallengeChange, Challenge } from "#lib/challenges.ts";
import type { Draft, Opportunity } from "./publishing.ts";
import type { Entry } from "./rewards.ts";
import { PublicationError } from "./opportunity.ts";

export { ApiError as AuthError, ApiError as InvitationError };
export function publicationMessage(error: unknown) {
    return error instanceof ApiError || error instanceof PublicationError
        ? error.message
        : "Nu am putut salva modificările.";
}
export const currentAccount = () => optional<Account>("auth/me/", [401]);
export const login = (email: string, password: string) =>
    request<Account>("auth/login/", "POST", { email: email.trim().toLowerCase(), password });
export const register = (name: string, email: string, password: string) =>
    request<Account>("auth/register/", "POST", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
    });
export const logout = () => request<void>("auth/logout/", "POST", {});
export const getActivities = () => request<ActivityCard[]>("activities/");
export const getActivity = (id: string) => optional<ActivityDetail>("activities/" + id + "/");
export const getOrganisationProfile = (id: string) =>
    optional<OrganisationProfile>("organisations/" + id + "/");
export const getCoordinatorProfile = (id: string) =>
    optional<CoordinatorProfile>("coordinators/" + id + "/");
export const getMyShifts = () => request<MyShifts>("me/shifts/?upcoming=1");
export const getNextShift = () => request<MyShift | null>("me/shifts/next/");
export const applyToShift = (id: string) =>
    request<MyApplication>("shifts/" + id + "/apply/", "POST", {});
export const withdrawFromShift = (id: string) =>
    request<MyApplication>("shifts/" + id + "/withdraw/", "POST", {});
export const clockIn = (id: string) =>
    request<Attendance>("shifts/" + id + "/clock-in/", "POST", {});
export const clockOut = (id: string) =>
    request<Attendance>("shifts/" + id + "/clock-out/", "POST", {});
export const balances = () =>
    request<{ id: string; name: string; gems: number; entries: Entry[] }[]>("me/gems/");

type Ref = { id: string; name: string };
type ManagedShift = {
    id: string;
    activityId: string;
    title: string;
    locationName: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    confirmedCount: number;
    pendingCount: number;
    waitlistCount: number;
};
type Workspace = Ref & { activities: ActivityCard[]; schedule: ManagedShift[] };
type Applicant = Ref & MyApplication & { attendance: Attendance | null };
export const getWorkspace = (id: string) =>
    optional<Workspace>("organisations/" + id + "/activities/", [403, 404]);
export const getApplicants = (_org: string, _activity: string, shift: string) =>
    optional<Applicant[]>("coordinator/shifts/" + shift + "/applications/", [403, 404]);
export const reviewApplication = (
    _org: string,
    _activity: string,
    shift: string,
    id: string,
    status: "confirmed" | "declined",
) =>
    request<MyApplication>("coordinator/shifts/" + shift + "/applications/" + id + "/", "PATCH", {
        status,
    });
export function recordAttendance(shift: string, action: AttendanceCommand, id: string) {
    const base = "coordinator/shifts/" + shift + "/attendance/" + id + "/";
    if (action.kind === "feedback")
        return request(base + "feedback/", "POST", { vote: action.vote });
    if (action.kind === "edit" || action.kind === "validate")
        return request(
            base + (action.kind === "edit" ? "" : "validate/"),
            action.kind === "edit" ? "PATCH" : "POST",
            { clockedInAt: new Date(action.start).toISOString() },
        );
    if (action.kind === "request") throw new Error("Acțiune nepermisă.");
    return request(base + (action.kind === "finish" ? "clock-out/" : "reject/"), "POST", {});
}
const challengePath = (id: string) => "coordinator/activities/" + id + "/challenges/";
export const challengeBoard = (id: string) =>
    request<{ challenges: Challenge[]; eligible: Ref[]; challengeBudget: number }>(
        challengePath(id),
    );
export function manageChallenge(id: string, c: ChallengeChange) {
    const base = challengePath(id);
    if (c.kind === "create") return request(base, "POST", c.input);
    const path = base + c.id + "/";
    if (c.kind === "delete") return request(path, "DELETE", undefined, c.revision);
    if (c.kind === "award")
        return request(path + "awards/", "POST", { revision: c.revision, userIds: c.userIds });
    return request(path, "PATCH", { revision: c.revision, ...c.input });
}

export const ownProfile = () => request<OrganisationProfile & { email: string }>("org/profile/");
export function saveLogo(file: File) {
    const body = new FormData();
    body.set("logo", file);
    return request("org/profile/", "PATCH", body);
}
export const getCoordinators = () => request<Person[]>("org/coordinators/");
export const removeCoordinator = (id: string) => request("org/coordinators/" + id + "/", "DELETE");
const invitations = "org/coordinator-invitations/";
export const sentInvitations = async () =>
    (await request<(Ref & { email: string })[]>(invitations)).map((volunteer) => ({ volunteer }));
export const receivedInvitations = async () =>
    (await request<Ref[]>("me/coordinator-invitations/")).map((organisation) => ({ organisation }));
export const inviteCoordinator = (email: string) =>
    request(invitations, "POST", { email: email.trim().toLowerCase() });
export const revokeInvitation = (id: string) => request(invitations + id + "/", "DELETE");
export const acceptInvitation = (id: string) =>
    request<Account>("me/coordinator-invitations/" + id + "/accept/", "POST", {});

const drafts = "org/activities/";
type Summary = { id: string; title: string; draft: boolean; count: number; start: string | null };
export async function listActivities() {
    return (await request<Summary[]>(drafts)).map((a) => ({
        ...a,
        start: a.start ? Date.parse(a.start) : Infinity,
    }));
}
type WireDraft = Omit<Draft, "orgId" | "updated" | "cover"> & {
    status: "draft";
    cover: string | null;
};
async function draftModel(item: WireDraft, orgId: string): Promise<Draft> {
    let cover = null;
    if (item.cover) {
        const url = new URL(item.cover, location.origin);
        if (url.origin !== location.origin) throw new Error("Adresă imagine invalidă.");
        const response = await fetch(url);
        if (!response.ok) throw new Error("Fotografia nu este disponibilă.");
        const blob = await response.blob();
        cover = new File([blob], "cover", { type: blob.type });
    }
    return { ...item, orgId, updated: Date.now(), cover };
}
export async function getDraft(id: string, orgId: string) {
    const result = await optional<WireDraft | { status: "published" }>(drafts + id + "/");
    return result?.status === "draft" ? draftModel(result, orgId) : undefined;
}
export async function createDraft(title: string) {
    return (await request<{ id: string }>(drafts, "POST", { title: title.trim() })).id;
}
export async function updateDraft(draft: Draft, changes: Partial<Opportunity>) {
    const body = changes.cover ? new FormData() : { revision: draft.revision, ...changes };
    if (body instanceof FormData && changes.cover) {
        body.set("revision", String(draft.revision));
        body.set("cover", changes.cover);
    }
    const result = await request<WireDraft>(drafts + draft.id + "/", "PATCH", body);
    return draftModel(result, draft.orgId);
}
export const publishDraft = (id: string, revision: number) =>
    request(drafts + id + "/publish/", "POST", { revision });
export const deleteDraft = (draft: Draft) =>
    request(drafts + draft.id + "/", "DELETE", undefined, draft.revision);
export function watchChanges(refresh: () => void) {
    const visible = () => {
        if (!document.hidden) refresh();
    };
    window.addEventListener("focus", visible);
    const interval = setInterval(visible, 15000);
    return () => {
        window.removeEventListener("focus", visible);
        clearInterval(interval);
    };
}
