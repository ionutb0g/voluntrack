// Shapes the frontend expects from the API (JSON → dates are ISO strings).

export type ApplicationStatus = "pending" | "confirmed" | "waitlisted" | "declined" | "withdrawn";

export type Organisation = {
    id: string;
    name: string;
    logoUrl: string | null;
};

export type Person = {
    id: string;
    name: string;
    avatarUrl: string | null;
};

/** The current volunteer's application for one shift. */
export type MyApplication = {
    status: ApplicationStatus;
    waitlistPosition: number | null;
};

export type Shift = {
    id: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    spotsLeft: number;
    /** Gems for the full planned length (rounded up per ten minutes). */
    gems: number;
    myApplication: MyApplication | null;
    conflict: { title: string; startsAt: string; endsAt: string } | null;
    /** The volunteer's clock-in / clock-out for this shift, if any. */
    attendance: Attendance | null;
};

export type ActivityDetail = {
    challengeBudget: number;
    challenges: {
        id: string;
        title: string;
        description: string;
        gems: number;
        completed: boolean;
    }[];
    id: string;
    title: string;
    description: string;
    imageUrl: string;
    locationName: string;
    /** Distance from the volunteer, computed server-side; null without location. */
    distanceKm: number | null;
    organisation: Organisation;
    isCoordinator: boolean;
    coordinators: Person[];
    shifts: Shift[];
    /** Unread announcements, for the current volunteer. */
    unreadUpdates: number;
};

/** Organisation preview (drawer opened from an activity). */
export type OrganisationProfile = Organisation & {
    about: string;
    city: string;
    foundedYear: number;
    likes: number;
    volunteerCount: number;
    upcomingActivities: { id: string; title: string; startsAt: string }[];
};

/** Coordinator preview (drawer opened from an activity). */
export type CoordinatorProfile = Person & {
    bio: string;
    joinedYear: number;
    activitiesCoordinated: number;
    volunteersGuided: number;
};

/** One of the volunteer's shifts, with just enough of its activity to list it. */
export type MyShift = {
    shift: Shift;
    activity: {
        id: string;
        title: string;
        imageUrl: string;
        locationName: string;
        organisationName: string;
    };
    /** Unread announcements in the activity. */
    unreadUpdates: number;
};

export type FeedbackVote = "positive" | "negative";

export type Attendance = {
    feedback?: { vote: FeedbackVote; coordinatorId: string; createdAt: string; gems: number };
    requestedAt: string;
    rejected: boolean;
    clockedInAt: string | null;
    clockedOutAt: string | null;
};

/** The "My shifts" tab: nearest confirmed shift, then everything else upcoming. */
export type MyShifts = {
    nextUp: (MyShift & { otherShiftsInActivity: number }) | null;
    upcoming: MyShift[];
};

/** One card in the Explore feed. */
export type ActivityCard = {
    id: string;
    title: string;
    description: string;
    imageUrl: string;
    distanceKm: number | null;
    organisation: Pick<Organisation, "id" | "name" | "logoUrl">;
    likes: number;
    /** Start of the first shift / end of the last one. */
    startsAt: string;
    endsAt: string;
    shiftsCount: number;
    /** Gems for doing every shift. */
    maxGems: number;
};
