import type { Opportunity, Draft } from "./publishing.ts";
export class PublicationError extends Error {}

export function validateOpportunity(input: Opportunity, roster: string[], now = Date.now()) {
    if (!input.title.trim() || !input.description.trim() || !input.locationName.trim()) {
        throw new PublicationError("Completează titlul, descrierea și locul de întâlnire.");
    }
    if (!input.coordinatorIds.length) throw new PublicationError("Alege cel puțin un coordonator.");
    if (!input.shifts.length) throw new PublicationError("Adaugă cel puțin o tură.");
    validateSections(input, roster, now);
}

export function validateSections(
    input: Opportunity,
    roster: string[],
    now: number,
    previous?: Draft,
) {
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
