import { expect, it } from "vite-plus/test";
import { createDraft, validateOpportunity, type Opportunity } from "./publishing.ts";

const shift = { startsAt: "2027-04-15T06:00:00Z", endsAt: "2027-04-15T07:35:00Z", capacity: 7 };
const activity: Opportunity = {
    title: "Grădina comunitară",
    description: "Plantăm flori.",
    locationName: "Parcul Central",
    cover: null,
    challengeBudget: 0,
    coordinatorIds: ["ioana"],
    shifts: [shift],
};

it("checks organisation access before writing", async () => {
    await expect(createDraft(activity.title)).rejects.toThrow("Doar organizațiile");
});

it("requires a coordinator from the active roster", () => {
    expect(() => validateOpportunity(activity, ["ana"], 0)).toThrow("coordonator");
});

it("rejects a shift that already started", () => {
    expect(() => validateOpportunity(activity, ["ioana"], Date.parse(shift.startsAt))).toThrow(
        "Tura 1",
    );
});

it.each([0, -1, 1.5])("rejects invalid capacity %i even on a later shift", (capacity) => {
    const input = { ...activity, shifts: [shift, { ...shift, capacity }] };
    expect(() => validateOpportunity(input, ["ioana"], 0)).toThrow("tura 2");
});

it("allows the following calendar day across a month boundary but rejects later dates", () => {
    const startsAt = new Date(2027, 0, 31, 22).toISOString();
    function validate(end: Date) {
        const shifts = [{ ...shift, startsAt, endsAt: end.toISOString() }];
        validateOpportunity({ ...activity, shifts }, ["ioana"], 0);
    }
    expect(() => validate(new Date(2027, 1, 1, 23, 59))).not.toThrow();
    expect(() => validate(new Date(2027, 1, 2, 0))).toThrow("a doua zi");
});

it.each([-1, 1.5, NaN])("rejects invalid per-volunteer budget %i", (challengeBudget) => {
    expect(() => validateOpportunity({ ...activity, challengeBudget }, ["ioana"], 0)).toThrow(
        "Bugetul",
    );
});
