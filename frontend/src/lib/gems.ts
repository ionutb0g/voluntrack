/** One gem per started ten minutes. Round each shift separately. */
export function shiftGems(durationMs: number) {
    return Math.max(0, Math.ceil(durationMs / 600_000));
}
