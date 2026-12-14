import type { Draft } from "../publishing.ts";
import { activities, restoreApplications, shifts, type ActivityRow, type ShiftRow } from "./db.ts";

// The activity, its photo and all shifts are committed as one IndexedDB record.
// Dates and files survive structured cloning. Blob URLs belong to this page only.
type Publication = {
    activity: Omit<ActivityRow, "imageUrl">;
    cover?: File | null;
    photos?: File[]; // Legacy gallery records use the first image as the cover.
    shifts: ShiftRow[];
};

function database() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("voluntrack.publications", 2);
        request.onupgradeneeded = ({ oldVersion }) => {
            if (oldVersion < 1) request.result.createObjectStore("activities");
            request.result
                .createObjectStore("drafts", { keyPath: "id" })
                .createIndex("orgId", "orgId");
        };
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            resolve(db);
        };
        request.onerror = () => reject(request.error);
    });
}

function include({ activity, cover, photos, shifts: rows }: Publication) {
    if (activities[activity.id]) return;
    const file = cover ?? photos?.[0];
    activities[activity.id] = { ...activity, imageUrl: file ? URL.createObjectURL(file) : "" };
    shifts.push(...rows);
    restoreApplications();
}

async function restore(id?: string) {
    const db = await database();
    try {
        await new Promise<void>((resolve, reject) => {
            const request = db.transaction("activities").objectStore("activities").getAll(id);
            request.onsuccess = () => {
                request.result.forEach(include);
                resolve();
            };
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
}

let ready: Promise<void> | undefined;
export function loadPublications() {
    return (ready ??= restore());
}

const channelName = "voluntrack.published";
export function onPublication(refresh: () => void) {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(channelName);
    channel.onmessage = async ({ data }) => {
        await restore(data);
        refresh();
    };
    return () => channel.close();
}

export async function readDrafts(orgId: string): Promise<Draft[]> {
    const db = await database();
    try {
        return await new Promise<Draft[]>((resolve, reject) => {
            const request = db
                .transaction("drafts")
                .objectStore("drafts")
                .index("orgId")
                .getAll(orgId);
            request.onsuccess = () =>
                resolve(
                    request.result.map(({ photos, ...draft }: Draft & { photos?: File[] }) => ({
                        ...draft,
                        challengeBudget: draft.challengeBudget ?? 0,
                        cover: draft.cover ?? photos?.[0] ?? null,
                    })),
                );
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
}

export class DraftConflict extends Error {}

// Check the revision and change both stores in one transaction. A stale editor
// cannot overwrite newer changes or recreate a draft after it was published.
export async function writeDraft(draft: Draft, publication?: Publication | "delete") {
    const db = await database();
    try {
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(["drafts", "activities"], "readwrite");
            const store = tx.objectStore("drafts");
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error ?? new DraftConflict());
            if (draft.revision === 1 && !publication) {
                store.add(draft);
                return;
            }
            const request = store.get(draft.id);
            request.onsuccess = () => {
                const current: Draft | undefined = request.result;
                const expected = publication ? draft.revision : draft.revision - 1;
                if (!current || current.orgId !== draft.orgId || current.revision !== expected) {
                    tx.abort();
                    return;
                }
                if (publication) {
                    if (publication !== "delete")
                        tx.objectStore("activities").add(publication, draft.id);
                    store.delete(draft.id);
                } else store.put(draft);
            };
        });
    } finally {
        db.close();
    }
    if (!publication || publication === "delete") return;
    include(publication);
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(channelName);
    channel.postMessage(draft.id);
    channel.close();
}
