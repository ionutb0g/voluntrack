// Seed data for the mock API. Volunteer applications persist per account.
// Seed dates are relative to the first visit so attendance survives reloads.
import { currentAccount } from "../auth.ts";
import type { ApplicationStatus, Organisation, Person } from "#lib/types.ts";

export type ShiftRow = {
    id: string;
    activityId: string;
    startsAt: Date;
    endsAt: Date;
    capacity: number;
    confirmedCount: number;
    waitlistCount: number;
};

export type ActivityRow = {
    challengeBudget?: number;
    id: string;
    orgId: string;
    title: string;
    description: string;
    imageUrl: string;
    locationName: string;
    distanceKm: number | null;
    coordinatorIds: string[];
};

export type ApplicationRow = {
    status: ApplicationStatus;
    waitlistPosition: number | null;
};

/** Placeholder photo, stable per seed. */
const photo = (seed: string) => `https://picsum.photos/seed/${seed}/800/400`;

// --- Organisations ----------------------------------------------------------

export const organisations: Record<string, Organisation> = {
    "green-streets": {
        id: "green-streets",
        name: "Green Streets",
        get logoUrl() {
            return globalThis.localStorage?.getItem("voluntrack.logo." + this.id) ?? "https://github.com/shadcn.png";
        },
    },
    speranta: {
        id: "speranta",
        name: "Adăpostul Speranța",
        logoUrl: null,
    },
    "masa-comuna": {
        id: "masa-comuna",
        name: "Masa Comună",
        logoUrl: null,
    },
    ludoteca: {
        id: "ludoteca",
        name: "Ludoteca Veselă",
        logoUrl: null,
    },
    "cartea-deschisa": {
        id: "cartea-deschisa",
        name: "Cartea Deschisă",
        logoUrl: null,
    },
    "pasi-impreuna": {
        id: "pasi-impreuna",
        name: "Pași Împreună",
        logoUrl: null,
    },
};

/** Extra fields only needed by the organisation preview and the Explore cards. */
export const organisationProfiles: Record<
    string,
    {
        about: string;
        city: string;
        foundedYear: number;
        likes: number;
        volunteerCount: number;
    }
> = {
    "green-streets": {
        about: "Grup de voluntari care curăță parcuri, maluri de râu și spații verzi din București. Lucrăm în ture scurte, cu echipament asigurat.",
        city: "București",
        foundedYear: 2016,
        likes: 457,
        volunteerCount: 1240,
    },
    speranta: {
        about: "Adăpost pentru câini și pisici abandonate. Voluntarii ne ajută cu plimbări, socializare, curățenie și evenimente de adopție.",
        city: "București",
        foundedYear: 2011,
        likes: 892,
        volunteerCount: 310,
    },
    "masa-comuna": {
        about: "Colectăm alimente și gătim zilnic pentru persoane fără adăpost și familii cu venituri mici. Avem nevoie de mâini la sortat, gătit și servit.",
        city: "București",
        foundedYear: 2014,
        likes: 1310,
        volunteerCount: 870,
    },
    ludoteca: {
        about: "Jocuri, ateliere și tabere pentru copiii din cartierele defavorizate. Credem că joaca e cel mai bun mod de a învăța.",
        city: "București",
        foundedYear: 2018,
        likes: 640,
        volunteerCount: 205,
    },
    "cartea-deschisa": {
        about: "Bibliotecă de cartier și program de lectură pentru copii. Voluntarii citesc cu cei mici și îi ajută la teme.",
        city: "București",
        foundedYear: 2019,
        likes: 388,
        volunteerCount: 140,
    },
    "pasi-impreuna": {
        about: "Vizite, plimbări și activități pentru vârstnicii singuri din București. O oră de companie schimbă o săptămână.",
        city: "București",
        foundedYear: 2015,
        likes: 925,
        volunteerCount: 460,
    },
};

// --- Coordinators -----------------------------------------------------------

export const people: Record<string, Person> = {
    ana: { id: "ana", name: "Ana Popescu", avatarUrl: null },
    mihai: { id: "mihai", name: "Mihai Ionescu", avatarUrl: null },
    ioana: { id: "ioana", name: "Ioana Dumitru", avatarUrl: null },
    radu: { id: "radu", name: "Radu Stan", avatarUrl: null },
    elena: { id: "elena", name: "Elena Marin", avatarUrl: null },
    andrei: { id: "andrei", name: "Andrei Toma", avatarUrl: null },
    sofia: { id: "sofia", name: "Sofia Georgescu", avatarUrl: null },
};

/** Extra fields only needed by the coordinator preview. */
export const coordinatorProfiles: Record<
    string,
    {
        bio: string;
        joinedYear: number;
        activitiesCoordinated: number;
        volunteersGuided: number;
    }
> = {
    ana: {
        bio: "Medic veterinar și voluntar din 2019. Se ocupă de noii voluntari și de programul de socializare al câinilor.",
        joinedYear: 2021,
        activitiesCoordinated: 14,
        volunteersGuided: 163,
    },
    mihai: {
        bio: "Organizează colecte și evenimente de weekend. Îl găsești mereu la punctul de întâlnire cu 15 minute înainte.",
        joinedYear: 2022,
        activitiesCoordinated: 9,
        volunteersGuided: 87,
    },
    ioana: {
        bio: "Pasionată de natură, coordonează acțiunile de ecologizare de pe malul Dâmboviței.",
        joinedYear: 2020,
        activitiesCoordinated: 21,
        volunteersGuided: 412,
    },
    radu: {
        bio: "Bucătar de meserie. Conduce echipa de la cantina socială și îi învață pe voluntari cum se gătește pentru 200 de oameni.",
        joinedYear: 2019,
        activitiesCoordinated: 32,
        volunteersGuided: 540,
    },
    elena: {
        bio: "Educatoare. Pregătește jocurile și atelierele pentru copii și are grijă ca fiecare voluntar să știe ce are de făcut.",
        joinedYear: 2021,
        activitiesCoordinated: 11,
        volunteersGuided: 120,
    },
    andrei: {
        bio: "Student la Litere. Coordonează cluburile de lectură și alege cărțile pentru fiecare grupă de vârstă.",
        joinedYear: 2023,
        activitiesCoordinated: 6,
        volunteersGuided: 45,
    },
    sofia: {
        bio: "Asistent social. Face legătura dintre voluntari și vârstnicii pe care îi vizităm.",
        joinedYear: 2020,
        activitiesCoordinated: 18,
        volunteersGuided: 230,
    },
};

// --- Activities -------------------------------------------------------------

export const activities: Record<string, ActivityRow> = {
    "1": {
        id: "1",
        orgId: "speranta",
        title: "Plimbări cu câinii de la adăpost",
        description:
            "Câinii din adăpost au nevoie de mișcare și socializare. Vei plimba câte un câine pe traseele din jurul adăpostului, sub îndrumarea unui coordonator.\n\nNu ai nevoie de experiență. Adu încălțăminte comodă și haine care se pot murdări.",
        imageUrl:
            "https://humaneloudoun.org/wp-content/uploads/2020/01/AnimalServicesVolunteer.jpg",
        locationName: "Adăpostul Speranța, Str. Fabricii 12",
        distanceKm: 1.2,
        coordinatorIds: ["ana", "mihai"],
    },
    "2": {
        id: "2",
        orgId: "green-streets",
        title: "Curățenie pe malul Dâmboviței",
        description:
            "Strângem deșeurile de pe malul râului, între Podul Izvor și Piața Unirii. Echipamentul (saci, mănuși, clești) este asigurat.",
        imageUrl:
            "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqGhO2lxhXtVsEPotpv15TzkJeuwWLl2lpnUm0-vN46oGHRX-AHjySzlrZ&s=10",
        locationName: "Podul Izvor, București",
        distanceKm: 3.8,
        coordinatorIds: ["ioana"],
    },
    "3": {
        id: "3",
        orgId: "masa-comuna",
        title: "Colectă de alimente",
        description:
            "Stăm la intrarea în supermarketurile partenere, explicăm campania și strângem alimentele donate. La final le sortăm pe categorii.",
        imageUrl: "https://altlig.com/wp-content/uploads/2018/10/volunteer.png",
        locationName: "Mega Image, Bd. Unirii 45",
        distanceKm: 0.6,
        coordinatorIds: ["mihai", "radu"],
    },
    "4": {
        id: "4",
        orgId: "ludoteca",
        title: "Tabără de iarnă pentru copii",
        description:
            "Două zile de jocuri, ateliere de creație și drumeții scurte pentru copiii din comunitate. Căutăm voluntari energici, răbdători și cu chef de joacă.",
        imageUrl:
            "https://www.bristolsouthscouts.org.uk/wp-content/uploads/volunteer-needed.png",
        locationName: "Parcul Tineretului",
        distanceKm: 5.1,
        coordinatorIds: ["elena"],
    },
    "5": {
        id: "5",
        orgId: "green-streets",
        title: "Plantăm copaci în Parcul Titan",
        description:
            "Plantăm 300 de puieți de stejar și tei pe latura de est a parcului. Lucrăm în echipe de câte 4, cu un coordonator la fiecare grup.\n\nUneltele sunt asigurate. Îmbracă-te gros și adu mănuși dacă ai.",
        imageUrl: photo("titan-trees"),
        challengeBudget: 100,
        locationName: "Parcul Titan, intrarea dinspre Liviu Rebreanu",
        distanceKm: 2.4,
        coordinatorIds: ["ioana", "mihai"],
    },
    "6": {
        id: "6",
        orgId: "cartea-deschisa",
        title: "Citim împreună: club de lectură pentru copii",
        description:
            "În fiecare săptămână citim cu copiii de 7–10 ani din cartier, apoi discutăm povestea și facem un desen sau un joc pe baza ei.",
        imageUrl: photo("reading-club"),
        locationName: "Biblioteca de cartier, Str. Matei Basarab 8",
        distanceKm: 1.7,
        coordinatorIds: ["andrei"],
    },
    "7": {
        id: "7",
        orgId: "pasi-impreuna",
        title: "Seară de jocuri cu vârstnicii",
        description:
            "Șah, table, remi și povești. Petrecem o seară cu bunicii de la centrul de zi, care așteaptă mereu cu nerăbdare vizitele voluntarilor.",
        imageUrl: photo("seniors-games"),
        locationName: "Centrul de zi Pași Împreună, Calea Moșilor 112",
        distanceKm: 0.9,
        coordinatorIds: ["sofia"],
    },
    "8": {
        id: "8",
        orgId: "masa-comuna",
        title: "Cantina socială: servim prânzul",
        description:
            "Ajuți la pregătirea porțiilor, servești masa și strângi după. Turele sunt scurte, dar intense: servim în jur de 200 de porții pe zi.",
        imageUrl: photo("soup-kitchen"),
        locationName: "Cantina Masa Comună, Str. Popa Nan 31",
        distanceKm: 2.1,
        coordinatorIds: ["radu"],
    },
    "9": {
        id: "9",
        orgId: "speranta",
        title: "Ziua adopțiilor",
        description:
            "Eveniment de adopție în parc: prezentăm câinii și pisicile, vorbim cu familiile interesate și ajutăm la completarea dosarelor.",
        imageUrl: photo("adoption-day"),
        locationName: "Parcul Herăstrău, zona Arcul de Triumf",
        distanceKm: 6.3,
        coordinatorIds: ["ana"],
    },
    "10": {
        id: "10",
        orgId: "green-streets",
        title: "Atelier de reparat biciclete",
        description:
            "Reparăm biciclete donate, care merg apoi la copiii din programele partenere. Nu trebuie să fii mecanic; învățăm pe loc.",
        imageUrl: photo("bike-repair"),
        locationName: "Atelierul Green Streets, Str. Ion Mincu 4",
        distanceKm: 4.4,
        coordinatorIds: ["mihai"],
    },
};

// --- Shifts -----------------------------------------------------------------

// Keep the same seed schedule across tabs and reloads.
const seedKey = "voluntrack.mock.schedule";
const storedEpoch = typeof window !== "undefined" && localStorage.getItem(seedKey);
const epoch = storedEpoch ? Number(storedEpoch) : Date.now();
if (typeof window !== "undefined" && !storedEpoch) localStorage.setItem(seedKey, String(epoch));
const today = new Date(epoch);
today.setHours(0, 0, 0, 0);

/** Date `dayOffset` days from today at "HH:MM". */
function at(dayOffset: number, time: string) {
    const [h, m] = time.split(":").map(Number);
    const d = new Date(today);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
}

/**
 * Demo helper: a date `minutes` from first visit (seconds dropped), so the
 * clock-in countdown and the active state can be tried without waiting days.
 */
function soon(minutes: number) {
    const d = new Date(epoch + minutes * 60_000);
    d.setSeconds(0, 0);
    return d;
}

const perActivity = new Map<string, number>();
/** Shift ids are "<activityId>-<n>", numbered per activity in declaration order. */
function shift(
    activityId: string,
    dayOffset: number,
    start: string,
    end: string,
    capacity: number,
    confirmedCount = 0,
    waitlistCount = 0,
): ShiftRow {
    const n = (perActivity.get(activityId) ?? 0) + 1;
    perActivity.set(activityId, n);
    return {
        id: `${activityId}-${n}`,
        activityId,
        startsAt: at(dayOffset, start),
        endsAt: at(dayOffset, end),
        capacity,
        confirmedCount,
        waitlistCount,
    };
}

export const shifts: ShiftRow[] = [
    // 1 · Plimbări cu câinii: three days, morning + afternoon
    shift("1", 17, "09:00", "12:00", 6, 2),
    shift("1", 17, "14:00", "17:00", 6, 5),
    shift("1", 18, "09:00", "12:00", 6, 1),
    shift("1", 18, "14:00", "17:00", 4, 4, 1),
    shift("1", 19, "09:00", "12:00", 6, 0),
    shift("1", 19, "10:00", "14:00", 3, 3, 2),

    // 2 · Curățenie Dâmbovița: a long weekend in two months
    shift("2", 60, "10:00", "13:00", 20, 8),
    shift("2", 61, "10:00", "13:00", 20, 12),
    shift("2", 63, "10:00", "14:00", 15, 15),

    // 3 · Colectă de alimente
    shift("3", 17, "16:00", "20:00", 8, 3),
    shift("3", 18, "16:00", "20:00", 8, 6),

    // 4 · Tabără de iarnă: full days
    shift("4", 17, "08:00", "16:00", 10, 4),
    shift("4", 18, "08:00", "16:00", 10, 9),

    // 5 · Plantăm copaci: tomorrow and next week
    shift("5", 1, "09:00", "13:00", 12, 9),
    shift("5", 1, "13:00", "17:00", 12, 4),
    shift("5", 8, "09:00", "13:00", 12, 2),

    // 6 · Club de lectură: weekly
    shift("6", 3, "17:00", "18:30", 4, 2),
    shift("6", 10, "17:00", "18:30", 4, 1),
    shift("6", 17, "17:00", "18:30", 4, 0),
    shift("6", 24, "17:00", "18:30", 4, 0),

    // 7 · Seară de jocuri: DEMO, starts 6 minutes after page load; then next week
    { ...shift("7", 0, "00:00", "00:00", 6, 4), startsAt: soon(6), endsAt: soon(6 + 120) },
    shift("7", 7, "18:00", "20:00", 6, 1),

    // 8 · Cantina socială: every day this week, lunch
    shift("8", 2, "11:30", "14:30", 5, 5, 1),
    shift("8", 3, "11:30", "14:30", 5, 3),
    shift("8", 4, "11:30", "14:30", 5, 2),
    shift("8", 5, "11:30", "14:30", 5, 4),
    shift("8", 6, "11:30", "14:30", 5, 1),

    // 9 · Ziua adopțiilor
    shift("9", 24, "10:00", "13:00", 8, 6),
    shift("9", 24, "13:00", "16:00", 8, 3),

    // 10 · Atelier biciclete: one full session
    shift("10", 30, "10:00", "15:00", 6, 6, 3),
];

// --- The current volunteer ---------------------------------------------------

/** The current volunteer's applications, keyed by shift id. */
const volunteer = currentAccount();
const demoVolunteer = volunteer?.id === "volunteer";
const alex = new Map<string, ApplicationRow>([
    ["7-1", { status: "confirmed", waitlistPosition: null }], // demo: starts in 6 min
    ["5-1", { status: "confirmed", waitlistPosition: null }], // tomorrow
    ["8-1", { status: "waitlisted", waitlistPosition: 1 }],
    ["6-1", { status: "pending", waitlistPosition: null }],
    ["1-1", { status: "confirmed", waitlistPosition: null }],
    ["1-3", { status: "pending", waitlistPosition: null }],
    ["1-6", { status: "waitlisted", waitlistPosition: 3 }],
    ["3-1", { status: "pending", waitlistPosition: null }],
    ["9-1", { status: "declined", waitlistPosition: null }],
    ["10-1", { status: "withdrawn", waitlistPosition: null }],
    ["2-1", { status: "confirmed", waitlistPosition: null }],
]);

const prefix = "voluntrack.applications.";
const seeds = new Map([["volunteer", alex]]);
const names = new Map([["volunteer", "Alex Popa"], ["ioana", "Ioana Dumitru"], ["mihai", "Mihai Ionescu"]]);

// Expand the mock headcounts into individual applications, including Alex's.
const firstNames = ["Daria", "Victor", "Elena", "Tudor", "Iulia", "Paul", "Mara", "David", "Ana", "Radu"];
const surnames = ["Stan", "Marin", "Luca", "Ionescu", "Dobre", "Pop", "Matei"];
for (const row of shifts) {
    const existing = alex.get(row.id);
    const pending = row.id === "5-1" ? 2 : 0;
    for (let i = 0; i < row.confirmedCount + row.waitlistCount + pending; i++) {
        const position = i - row.confirmedCount + 1;
        const status = position <= 0 ? "confirmed" : position <= row.waitlistCount ? "waitlisted" : "pending";
        if (existing?.status === status && (status === "confirmed" ? i === 0 : existing.waitlistPosition === position)) continue;
        const id = "seed-" + row.id + "-" + i;
        names.set(id, firstNames[i % firstNames.length] + " " + surnames[i % surnames.length]);
        seeds.set(id, new Map([[row.id, {status, waitlistPosition: status === "waitlisted" ? position : null}]]));
    }
}

export const myApplications = new Map<string, ApplicationRow>();
let records = new Map<string, Map<string, ApplicationRow>>();

export function restoreApplications() {
    records = new Map(seeds);
    if (typeof localStorage !== "undefined") {
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith(prefix)) continue;
            const id = key.slice(prefix.length);
            records.set(id, new Map(JSON.parse(localStorage.getItem(key) ?? "[]")));
        }
    }
    const rows = new Map(shifts.map(row => [row.id, row]));
    for (const row of shifts) row.confirmedCount = row.waitlistCount = 0;
    for (const applications of records.values()) {
        for (const [id, app] of applications) {
            const row = rows.get(id);
            if (!row) continue;
            if (app.status === "confirmed") row.confirmedCount++;
            if (app.status === "waitlisted") row.waitlistCount++;
        }
    }
    myApplications.clear();
    for (const [id, app] of records.get(volunteer?.id ?? "") ?? []) myApplications.set(id, app);
}
restoreApplications();

export function applicantsFor(shiftId: string) {
    return Array.from(records, ([id, apps]) => {
        const app = apps.get(shiftId);
        if (!app || app.status === "withdrawn") return null;
        return {id, name: names.get(id) ?? localStorage.getItem("voluntrack.applicant." + id) ?? "Voluntar", ...app};
    }).filter(app => app !== null);
}

export function onApplicationsChanged(refresh: () => void) {
    function sync(event: StorageEvent) {
        if (!event.key?.startsWith(prefix)) return;
        restoreApplications();
        refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
}

// Coordinator decisions and volunteer changes share one lock across tabs.
export async function writeApplication(userId: string, shiftId: string, change: (apps: ReadonlyMap<string,ApplicationRow>) => ApplicationRow) {
    function write() {
        restoreApplications();
        const next = new Map(records.get(userId));
        const app = change(next);
        next.set(shiftId, app);
        localStorage.setItem(prefix + userId, JSON.stringify([...next]));
        restoreApplications();
        return app;
    }
    return navigator.locks ? navigator.locks.request(prefix, write) : write();
}

export function changeApplication(id: string, change: () => ApplicationRow) {
    if (volunteer?.accountType !== "volunteer") throw new Error("Ai nevoie de un cont de voluntar.");
    localStorage.setItem("voluntrack.applicant." + volunteer.id, volunteer.name);
    return writeApplication(volunteer.id,id,change);
}

/** Unread announcements per activity, for the current volunteer. */
export const unreadUpdates: Record<string, number> = demoVolunteer ? {
    "1": 2,
    "3": 1,
    "5": 3,
    "7": 1,
} : {};
