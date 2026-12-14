import { expect, it } from "vite-plus/test";
import { shiftGems } from "./gems.ts";

it.each([
    [0, 0],
    [1, 1],
    [10, 1],
    [11, 2],
    [95, 10],
])("awards gems for %i minutes", (minutes, gems) => {
    expect(shiftGems(minutes * 60_000)).toBe(gems);
});
