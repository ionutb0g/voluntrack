/** "Ana Popescu" → "AP" (avatar fallbacks). */
export function initials(name: string) {
    return name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const timeFmt = new Intl.DateTimeFormat("ro", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("ro", { weekday: "short", day: "numeric", month: "short" });
const relDayFmt = new Intl.RelativeTimeFormat("ro", { numeric: "auto" });
const hoursFmt = new Intl.NumberFormat("ro", { maximumFractionDigits: 1 });
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Azi, 09:00" / "Mâine, 09:00" / "Poimâine, 09:00", else "Joi, 17 dec., 09:00". */
export function startLabel(iso: string) {
    const start = new Date(iso);
    const days = Math.round((startOfDay(start) - startOfDay(new Date())) / 864e5);
    const day = days >= 0 && days <= 2 ? relDayFmt.format(days, "day") : dayFmt.format(start);
    return `${capitalize(day)}, ${timeFmt.format(start)}`;
}

/** "09:00–12:00" */
export const intervalLabel = (startIso: string, endIso: string) =>
    `${timeFmt.format(new Date(startIso))}–${timeFmt.format(new Date(endIso))}`;

/** "1 oră", "3 ore", "1,5 ore" */
export function durationLabel(startIso: string, endIso: string) {
    const hours = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 36e5;
    return `${hoursFmt.format(hours)} ${hours === 1 ? "oră" : "ore"}`;
}

/** 754_000 → "12:34", 3_754_000 → "1:02:34" */
export function clockLabel(ms: number) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
