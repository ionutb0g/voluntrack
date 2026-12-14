import { activities, shifts, type ActivityRow, type ShiftRow } from "./db.ts";

// The activity, its photo and all shifts are committed as one IndexedDB record.
// Dates and files survive structured cloning. Blob URLs belong to this page only.
type Publication = {
    activity: Omit<ActivityRow, "imageUrl">;
    cover?: File;
    shifts: ShiftRow[];
};

function database() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("voluntrack.publications", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("activities");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function include({ activity, cover, shifts: rows }: Publication) {
    if (activities[activity.id]) return;
    activities[activity.id] = { ...activity, imageUrl: cover ? URL.createObjectURL(cover) : "" };
    shifts.push(...rows);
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

export async function savePublication(record: Publication) {
    const db = await database();
    try {
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction("activities", "readwrite");
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error);
            tx.objectStore("activities").add(record, record.activity.id);
        });
    } finally {
        db.close();
    }
    include(record);
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(channelName);
    channel.postMessage(record.activity.id);
    channel.close();
}
