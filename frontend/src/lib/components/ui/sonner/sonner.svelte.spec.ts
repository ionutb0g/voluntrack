import { expect, it } from "vite-plus/test";
import { render } from "vitest-browser-svelte";
import { toast } from "svelte-sonner";
import Toaster from "./sonner.svelte";
import "../../../../routes/layout.css";

it("keeps toast titles and descriptions readable in both app themes", async () => {
    render(Toaster, { theme: "dark" });
    const id = toast.success("Pontaj trimis", { description: "Activitate" });
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    try {
        await expect.poll(() => document.querySelector("[data-description]")).toBeTruthy();
        const card = document.querySelector("[data-sonner-toast]")!;
        for (const dark of [false, true]) {
            root.classList.toggle("dark", dark);
            const theme = getComputedStyle(root);
            expect(getComputedStyle(card).backgroundColor).toBe(
                theme.getPropertyValue("--popover").trim(),
            );
            for (const selector of ["[data-title]", "[data-description]"]) {
                expect(getComputedStyle(card.querySelector(selector)!).color).toBe(
                    theme.getPropertyValue("--popover-foreground").trim(),
                );
            }
        }
    } finally {
        root.classList.toggle("dark", wasDark);
        toast.dismiss(id);
    }
});
