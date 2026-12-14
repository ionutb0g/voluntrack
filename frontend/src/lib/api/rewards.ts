import { currentAccount } from "./auth.ts";
import { activities, organisations, shifts } from "./mock/db.ts";
import { loadPublications } from "./mock/publications.ts";
import { readAttendance } from "./attendance.ts";
import { challengesFor } from "./challenges.ts";
import { earnedGems } from "#lib/attendance.ts";

export type Entry = { title: string; at: string } & (
    | { kind: "shift"; attendance: number; feedback: number }
    | { kind: "challenge"; challenge: string; gems: number }
);

export async function balances() {
    await loadPublications();
    const account = currentAccount();
    if (account?.accountType !== "volunteer") return [];
    const totals = new Map<string, { id: string; name: string; gems: number; entries: Entry[] }>();
    function add(id: string, entry: Entry) {
        const balance = totals.get(id) ?? {
            id,
            name: organisations[id].name,
            gems: 0,
            entries: [] as Entry[],
        };
        balance.gems += entry.kind === "shift" ? entry.attendance + entry.feedback : entry.gems;
        balance.entries.push(entry);
        totals.set(id, balance);
    }
    for (const shift of shifts) {
        const record = readAttendance(shift.id, account.id);
        if (!record?.clockedOutAt) continue;
        const attendance = earnedGems(record);
        if (!attendance) continue;
        const { orgId, title } = activities[shift.activityId];
        add(orgId, {
            kind: "shift",
            title,
            at: record.clockedOutAt,
            attendance,
            feedback: record.feedback?.gems ?? 0,
        });
    }
    for (const activity of Object.values(activities)) {
        for (const challenge of challengesFor(activity.id)) {
            const award = challenge.awards.find((a) => a.userId === account.id);
            if (award)
                add(activity.orgId, {
                    kind: "challenge",
                    title: activity.title,
                    at: award.at,
                    challenge: challenge.title,
                    gems: challenge.gems,
                });
        }
    }
    for (const balance of totals.values()) balance.entries.sort((a, b) => b.at.localeCompare(a.at));
    return [...totals.values()];
}
