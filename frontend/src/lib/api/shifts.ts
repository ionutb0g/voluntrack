// The volunteer's own shifts and clock-ins. Mocked; endpoint noted per function.
import { loadPublications } from "./mock/publications.ts";
import { activeApplication } from "./conflicts.ts";
import { CLOCK_IN_OPENS_BEFORE_MS } from "#lib/clock-in.ts";
import type { Attendance, MyShift, MyShifts } from "#lib/types.ts";
import { toAttendance, toShift } from "./activities.ts";
import {
    activities,
    attendances,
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
    await delay(400);
    const s = shifts.find((x) => x.id === shiftId);
    if (!s || myApplications.get(shiftId)?.status !== "confirmed") {
        throw new Error("Not a confirmed shift");
    }
    const now = Date.now();
    if (now < s.startsAt.getTime() - CLOCK_IN_OPENS_BEFORE_MS || now >= s.endsAt.getTime()) {
        throw new Error("Outside the clock-in window");
    }
    if (!attendances.has(shiftId)) {
        attendances.set(shiftId, { clockedInAt: new Date(now), clockedOutAt: null });
    }
    return toAttendance(shiftId)!;
}

/** POST /api/shifts/:id/clock-out/  { lat, lng, accuracy } */
export async function clockOut(shiftId: string): Promise<Attendance> {
    await delay(400);
    const a = attendances.get(shiftId);
    if (!a) throw new Error("Not clocked in");
    a.clockedOutAt ??= new Date();
    return toAttendance(shiftId)!;
}
