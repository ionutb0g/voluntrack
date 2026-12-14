// The volunteer's own shifts and clock-ins. Mocked; endpoint noted per function.
import { loadPublications } from "./mock/publications.ts";
import { activeApplication } from "./conflicts.ts";
import { recordAttendance } from "./attendance.ts";
import type { Attendance, MyShift, MyShifts } from "#lib/types.ts";
import { toShift } from "./activities.ts";
import {
    activities,
    myApplications,
    organisations,
    shifts,
    unreadUpdates,
    type ShiftRow,
} from "./mock/db.ts";

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function toMyShift(s: ShiftRow): MyShift {
    const a = activities[s.activityId];
    const org = organisations[a.orgId];
    return {
        shift: toShift(s),
        activity: {
            id: a.id,
            title: a.title,
            imageUrl: a.imageUrl,
            locationName: a.locationName,
            organisationName: org.name,
        },
        unreadUpdates: unreadUpdates[a.id] ?? 0,
    };
}

/** Upcoming or in-progress shifts with an active application, in date order. */
function myUpcoming(): MyShift[] {
    const now = Date.now();
    return shifts
        .filter((s) => s.endsAt.getTime() > now)
        .filter((s) => activeApplication(myApplications.get(s.id)?.status))
        .sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime())
        .map(toMyShift);
}

const isNextCandidate = (m: MyShift) =>
    m.shift.myApplication?.status === "confirmed" && !m.shift.attendance?.clockedOutAt;

/** GET /api/me/shifts/?upcoming=1 */
export async function getMyShifts(): Promise<MyShifts> {
    await Promise.all([delay(), loadPublications()]);
    const mine = myUpcoming();
    const nextIndex = mine.findIndex(isNextCandidate);
    if (nextIndex === -1) return { nextUp: null, upcoming: mine };
    const next = mine[nextIndex];
    const upcoming = mine.filter((_, i) => i !== nextIndex);
    return {
        nextUp: {
            ...next,
            otherShiftsInActivity: upcoming.filter((m) => m.activity.id === next.activity.id)
                .length,
        },
        upcoming,
    };
}

/** GET /api/me/shifts/next/ — the confirmed shift the clock-in button is for. */
export async function getNextShift(): Promise<MyShift | null> {
    await delay(50);
    return myUpcoming().find(isNextCandidate) ?? null;
}

/**
 * POST /api/shifts/:id/clock-in/  { lat, lng, accuracy }
 * The real server also checks the geofence; the mock only checks the time window.
 */
export async function clockIn(shiftId: string): Promise<Attendance> {
    return recordAttendance(shiftId, { kind: "request" });
}

export async function clockOut(shiftId: string): Promise<Attendance> {
    return recordAttendance(shiftId, { kind: "finish" });
}
