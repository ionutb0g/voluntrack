import { earnedGems } from "#lib/attendance.ts";
// Clock-in / clock-out with toasts. `refresh` reloads whatever shows the shift:
// refreshAll() by default (keeps page.state, unlike invalidateAll); the activity
// screen passes its own onchange so an open activity layer updates too.
import { refreshAll } from "$app/navigation";
import { clockIn, clockOut } from "#lib/api/shifts.ts";
import { toast } from "svelte-sonner";

type Refresh = () => Promise<unknown> | void;

export async function clockInWithToast(
    shiftId: string,
    title: string,
    refresh: Refresh = refreshAll,
) {
    try {
        await clockIn(shiftId);
        await refresh();
        toast.success("Pontaj trimis spre validare", { description: title });
    } catch {
        toast.error("Nu am putut face clock in", { description: "Încearcă din nou." });
    }
}

export async function clockOutWithToast(shiftId: string, refresh: Refresh = refreshAll) {
    try {
        const record = await clockOut(shiftId);
        await refresh();
        toast.success("Tura s-a încheiat", {
            description: `Diamante câștigate: ${earnedGems(record)}.`,
        });
    } catch {
        toast.error("Nu am putut face clock out", { description: "Încearcă din nou." });
    }
}
