import { currentAccount } from "./auth.ts";
import { people } from "./mock/db.ts";
import { savePublication } from "./mock/publications.ts";

export type Opportunity = {
    title: string;
    description: string;
    locationName: string;
    cover?: File;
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
export async function getCoordinators() {
    return (members[organisationId()] ?? []).map((id) => ({ ...people[id] }));
}

export function validateOpportunity(input: Opportunity, roster: string[], now = Date.now()) {
    if (!input.title.trim() || !input.description.trim() || !input.locationName.trim()) {
        throw new PublicationError("Completează titlul, descrierea și locul de întâlnire.");
    }
    if (input.cover && !["image/jpeg", "image/png", "image/webp"].includes(input.cover.type)) {
        throw new PublicationError("Alege o fotografie JPG, PNG sau WebP.");
    }
    if (!input.coordinatorIds.length || input.coordinatorIds.some((id) => !roster.includes(id))) {
        throw new PublicationError("Alege cel puțin un coordonator al organizației.");
    }
    if (!input.shifts.length) throw new PublicationError("Adaugă cel puțin o tură.");
    input.shifts.forEach((shift, index) => {
        const start = Date.parse(shift.startsAt);
        const end = Date.parse(shift.endsAt);
        if (!(start > now && end > start)) {
            throw new PublicationError(
                `Tura ${index + 1} trebuie să înceapă în viitor și să se termine după ora de început.`,
            );
        }
        if (!Number.isSafeInteger(shift.capacity) || shift.capacity < 1) {
            throw new PublicationError(`Verifică numărul de locuri pentru tura ${index + 1}.`);
        }
    });
}

// POST /api/org/activities/ — ownership always comes from the signed-in account.
export async function publishOpportunity(input: Opportunity) {
    const orgId = organisationId();
    validateOpportunity(input, members[orgId] ?? []);
    const id = crypto.randomUUID();
    await savePublication({
        activity: {
            id,
            orgId,
            title: input.title.trim(),
            description: input.description.trim(),
            locationName: input.locationName.trim(),
            distanceKm: null,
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
