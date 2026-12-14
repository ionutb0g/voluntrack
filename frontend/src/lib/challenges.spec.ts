import { expect, it } from "vite-plus/test";
import { allocated, changeChallenges, type Challenge, type ChallengeChange } from "./challenges.ts";

const input = { title: "Plantare", description: "Plantează un copac", gems: 30 };
const item: Challenge = { ...input, id: "tree", revision: 1, awards: [] };
const update = (change: ChallengeChange, items = [item]) =>
    changeChallenges(items, 50, change, "ioana", new Set(["a", "b"]));
const award = { kind: "award", id: item.id, revision: 1, userIds: ["a"] } as const;

it("checks budget on creation and edit, freeing the previous allocation", () => {
    expect(() => update({ kind: "create", input })).toThrow("bugetul");
    const edited = update({
        kind: "edit",
        id: item.id,
        revision: 1,
        input: { ...input, gems: 50 },
    });
    expect(allocated(edited)).toBe(50);
    expect(() => update({ kind: "delete", id: item.id, revision: 1 }, edited)).toThrow("modificat");
    expect(update({ kind: "delete", id: item.id, revision: 2 }, edited)).toHaveLength(0);
});
it.each([0, -1, 1.1, NaN])("rejects invalid award %i", (gems) => {
    expect(() => update({ kind: "create", input: { ...input, gems } })).toThrow("întreg");
});
it("requires validated attendance, deduplicates members and keeps the budget per participant", () => {
    expect(() => update({ ...award, userIds: ["a", "c"] })).toThrow("validată");
    const result = update({ ...award, userIds: ["a", "a", "b"] });
    expect(result[0].awards.map((a) => a.userId)).toEqual(["a", "b"]);
    expect(allocated(result)).toBe(30);
    expect(() => update({ ...award, userIds: ["b"] }, result)).toThrow("deja");
    expect(() => update({ kind: "edit", id: item.id, revision: 1, input }, result)).toThrow(
        "finalizată",
    );
    expect(() => update({ kind: "delete", id: item.id, revision: 1 }, result)).toThrow(
        "finalizată",
    );
});
