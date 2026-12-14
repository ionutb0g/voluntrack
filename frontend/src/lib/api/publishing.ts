import { acceptedCoordinators, assignedIds, removed, forgetMember } from "./mock/invitations.ts";
import { currentAccount } from "./auth.ts";
import { activities, shifts, people } from "./mock/db.ts";
import { readDrafts, writeDraft, DraftConflict, loadPublications } from "./mock/publications.ts";

export type Opportunity = {
    challengeBudget: number;
    title: string;
    description: string;
    locationName: string;
    cover: File | null;
    coordinatorIds: string[];
    shifts: { startsAt: string; endsAt: string; capacity: number }[];
};

export class PublicationError extends Error {}

function organisationId() {
    const account = currentAccount();
    if (account?.accountType !== "organisation") {
        throw new PublicationError("Doar organizațiile pot publica oportunități.");
    }
    return account.organisationId;
}

// GET /api/org/coordinators/ — the active members of this organisation.
const members: Record<string, string[]> = { "green-streets": ["ioana", "mihai"] };
function roster(orgId: string) {
    return [
        ...(members[orgId] ?? [])
            .filter((id) => !removed(orgId, id))
            .map((id) => ({ ...people[id] })),
        ...acceptedCoordinators(orgId),
    ];
}
export async function getCoordinators() {
    return roster(organisationId());
}

export function validateOpportunity(input: Opportunity, roster: string[], now = Date.now()) {
    if (!input.title.trim() || !input.description.trim() || !input.locationName.trim()) {
        throw new PublicationError("Completează titlul, descrierea și locul de întâlnire.");
    }
    if (!input.coordinatorIds.length) throw new PublicationError("Alege cel puțin un coordonator.");
    if (!input.shifts.length) throw new PublicationError("Adaugă cel puțin o tură.");
    validateSections(input, roster, now);
}

function validateSections(input: Opportunity, roster: string[], now: number, previous?: Draft) {
    if (!input.title.trim()) throw new PublicationError("Adaugă un titlu.");
    if (!Number.isSafeInteger(input.challengeBudget) || input.challengeBudget < 0)
        throw new PublicationError("Bugetul trebuie să fie un număr întreg pozitiv sau zero.");
    if (input.cover && !["image/jpeg", "image/png", "image/webp"].includes(input.cover.type)) {
        throw new PublicationError("Alege o fotografie JPG, PNG sau WebP.");
    }
    if (input.coordinatorIds.some((id) => !roster.includes(id))) {
        throw new PublicationError("Alege coordonatori din organizația ta.");
    }
    input.shifts.forEach((shift, index) => {
        // Old shifts can expire while a draft is closed. Let the editor fix
        // them individually, then validate the entire schedule at publication.
        if (previous?.shifts.includes(shift)) return;
        const start = Date.parse(shift.startsAt);
        const end = Date.parse(shift.endsAt);
        if (!(start > now && end > start)) {
            throw new PublicationError(
                `Tura ${index + 1} trebuie să înceapă în viitor și să se termine după ora de început.`,
            );
        }
        // Calendar days in the editor's local time, including daylight-saving changes.
        const limit = new Date(start);
        limit.setHours(0, 0, 0, 0);
        limit.setDate(limit.getDate() + 2);
        if (end >= limit.getTime()) {
            throw new PublicationError(
                `Tura ${index + 1} trebuie să se termine în aceeași zi sau a doua zi.`,
            );
        }
        if (!Number.isSafeInteger(shift.capacity) || shift.capacity < 1) {
            throw new PublicationError(`Verifică numărul de locuri pentru tura ${index + 1}.`);
        }
    });
}

export type Draft = Opportunity & { id: string; orgId: string; revision: number; updated: number };

export function publicationMessage(error: unknown) {
    if (error instanceof DraftConflict)
        return "Activitatea s-a modificat. Reîncarcă pagina înainte de a continua.";
    if (error instanceof PublicationError) return error.message;
    return "Nu am putut salva modificările. Verifică spațiul disponibil și încearcă din nou.";
}

export async function listActivities() {
    const orgId = organisationId();
    const [drafts] = await Promise.all([readDrafts(orgId), loadPublications()]);
    const published = Object.values(activities)
        .filter((a) => a.orgId === orgId)
        .map((a) => {
            const rows = shifts.filter((s) => s.activityId === a.id);
            return {
                id: a.id,
                title: a.title,
                draft: false,
                count: rows.length,
                start: Math.min(...rows.map((s) => s.startsAt.getTime())),
            };
        });
    return [
        ...drafts
            .sort((a, b) => b.updated - a.updated)
            .map((d) => ({
                id: d.id,
                title: d.title,
                draft: true,
                count: d.shifts.length,
                start: Math.min(...d.shifts.map((s) => Date.parse(s.startsAt))),
            })),
        ...published.sort((a, b) => a.start - b.start),
    ];
}

export async function getDraft(id: string) {
    const drafts = await readDrafts(organisationId());
    const draft = drafts.find((d) => d.id === id);
    if (draft) {
        const active = roster(draft.orgId);
        draft.coordinatorIds = draft.coordinatorIds.filter((id) =>
            active.some((person) => person.id === id),
        );
    }
    return draft;
}

export async function createDraft(title: string) {
    const orgId = organisationId();
    if (!title.trim()) throw new PublicationError("Adaugă un titlu.");
    const draft: Draft = {
        orgId,
        id: crypto.randomUUID(),
        title: title.trim(),
        description: "",
        locationName: "",
        cover: null,
        challengeBudget: 0,
        coordinatorIds: [],
        shifts: [],
        updated: Date.now(),
        revision: 1,
    };
    await writeDraft(draft);
    return draft.id;
}

export async function updateDraft(draft: Draft, changes: Partial<Opportunity>) {
    const orgId = organisationId();
    if (draft.orgId !== orgId) throw new PublicationError("Nu ai acces la această activitate.");
    const updated = {
        ...draft,
        ...changes,
        id: draft.id,
        orgId,
        updated: Date.now(),
        revision: draft.revision + 1,
    };
    validateSections(
        updated,
        roster(orgId).map((person) => person.id),
        Date.now(),
        draft,
    );
    await writeDraft(updated);
    return updated;
}

export async function publishDraft(id: string, revision: number) {
    const input = await getDraft(id);
    if (!input || input.revision !== revision) throw new DraftConflict();
    const { orgId } = input;
    validateOpportunity(
        input,
        roster(orgId).map((person) => person.id),
    );
    await writeDraft(input, {
        activity: {
            id,
            orgId,
            title: input.title.trim(),
            description: input.description.trim(),
            locationName: input.locationName.trim(),
            distanceKm: null,
            challengeBudget: input.challengeBudget,
            coordinatorIds: [...new Set(input.coordinatorIds)],
        },
        cover: input.cover,
        shifts: input.shifts.map((shift, index) => ({
            id: `${id}-${index + 1}`,
            activityId: id,
            startsAt: new Date(shift.startsAt),
            endsAt: new Date(shift.endsAt),
            capacity: shift.capacity,
            confirmedCount: 0,
            waitlistCount: 0,
        })),
    });
    return id;
}

export async function deleteDraft(draft: Draft) {
    if (draft.orgId !== organisationId())
        throw new PublicationError("Nu ai acces la această activitate.");
    await writeDraft(draft, "delete");
}

export async function removeCoordinator(id: string) {
    const orgId = organisationId();
    await loadPublications();
    if (!roster(orgId).some((person) => person.id === id))
        throw new PublicationError("Coordonatorul nu mai face parte din organizație.");
    const assignments = Object.values(activities).filter(
        (a) => a.orgId === orgId && assignedIds(a).includes(id),
    );
    const uncovered = assignments.find(
        (a) =>
            assignedIds(a).length === 1 &&
            shifts.some((s) => s.activityId === a.id && s.endsAt.getTime() > Date.now()),
    );
    if (uncovered)
        throw new PublicationError(
            `„${uncovered.title}” are ture viitoare sau active și ar rămâne fără coordonator.`,
        );
    forgetMember(
        orgId,
        id,
        assignments.map((a) => a.id),
    );
}
