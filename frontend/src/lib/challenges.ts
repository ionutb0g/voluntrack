export type ChallengeInput = { title: string; description: string; gems: number };
export type Challenge = ChallengeInput & {
    id: string;
    revision: number;
    awards: { userId: string; coordinatorId: string; at: string }[];
};
export type ChallengeChange =
    | { kind: "create"; input: ChallengeInput }
    | { kind: "edit"; id: string; revision: number; input: ChallengeInput }
    | { kind: "delete"; id: string; revision: number }
    | { kind: "award"; id: string; revision: number; userIds: string[] };

export function allocated(items: { gems: number }[]) {
    return items.reduce((total, item) => total + item.gems, 0);
}

export function changeChallenges(
    items: Challenge[],
    budget: number,
    change: ChallengeChange,
    coordinatorId: string,
    eligible: Set<string>,
): Challenge[] {
    const current = change.kind === "create" ? undefined : items.find((c) => c.id === change.id);
    if (change.kind !== "create" && (!current || current.revision !== change.revision))
        throw new Error("Provocarea s-a modificat. Reîncarcă pagina.");
    if (change.kind === "award") {
        if (!current) throw new Error("Provocarea nu există.");
        const recipients = new Set(change.userIds);
        if (!recipients.size || [...recipients].some((id) => !eligible.has(id)))
            throw new Error("Selectează voluntari cu prezență validată.");
        if (current.awards.some((a) => recipients.has(a.userId)))
            throw new Error("Un voluntar selectat a primit deja diamantele.");
        const at = new Date().toISOString();
        const awards = [
            ...current.awards,
            ...Array.from(recipients, (userId) => ({ userId, coordinatorId, at })),
        ];
        return items.map((c) => (c === current ? { ...c, awards } : c));
    }
    if (current?.awards.length)
        throw new Error("Provocarea a fost deja finalizată și nu mai poate fi modificată.");
    if (change.kind === "delete") return items.filter((c) => c !== current);

    const { title, description, gems } = change.input;
    if (!title.trim() || !description.trim()) throw new Error("Completează titlul și descrierea.");
    if (!Number.isSafeInteger(gems) || gems < 1)
        throw new Error("Alege un număr întreg pozitiv de diamante.");
    if (gems > budget - allocated(items) + (current?.gems ?? 0))
        throw new Error("Recompensa depășește bugetul disponibil.");
    const item = {
        id: current?.id ?? crypto.randomUUID(),
        title: title.trim(),
        description: description.trim(),
        gems,
        revision: (current?.revision ?? 0) + 1,
        awards: [],
    };
    return current ? items.map((c) => (c === current ? item : c)) : [...items, item];
}
