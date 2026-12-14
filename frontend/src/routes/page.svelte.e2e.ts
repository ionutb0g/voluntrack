import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

async function demo(page: Page, role: string) {
    await page.goto("/login");
    await page.getByRole("button", { name: role, exact: true }).click();
    await page.getByRole("button", { name: "Intră în cont" }).click();
}

test("volunteer and organisation sessions stay separate across tabs", async ({ page, context }) => {
    await demo(page, "Voluntar");
    await expect(page.getByRole("heading", { name: "Oportunități" })).toBeVisible();
    const org = await context.newPage();
    await demo(org, "Organizație");
    await expect(org).toHaveURL("/org");
    await org.goto("/profile");
    await expect(org.getByText("office@example.test")).toBeVisible();
    await page.goto("/shifts");
    await expect(page.getByText("Seară de jocuri cu vârstnicii").first()).toBeVisible();
    await page.goto("/org");
    await expect(page).toHaveURL("/");
});

test("registration, logout, duplicate email and sign-in", async ({ page }) => {
    await page.goto("/shifts");
    await expect(page).toHaveURL("/login");
    await page.getByText("Înregistrează-te").click();
    const submit = page.getByRole("button", { name: "Creează contul" });
    const fill = async () => {
        await page.getByLabel("Nume și prenume").fill("Test Popescu");
        await page.getByLabel("E-mail").fill("TEST@example.test");
        await page.getByLabel("Parolă", { exact: true }).fill("example123");
        await page.getByLabel("Confirmă parola").fill("example123");
    };
    await fill();
    await page.getByLabel("Confirmă parola").fill("different");
    await submit.click();
    await expect(page.getByRole("alert")).toHaveText("Parolele nu coincid.");
    await page.getByLabel("Confirmă parola").fill("example123");
    await submit.click();
    await expect(page).toHaveURL("/");
    await page.goto("/shifts");
    await expect(page.getByText("Nu ai nicio tură")).toBeVisible();
    await page.getByRole("link", { name: "Profil" }).click();
    await expect(page.getByText("Test Popescu")).toBeVisible();
    await page.getByText("Deconectează-te").click();
    await expect(page).toHaveURL("/login");
    await page.goto("/register");
    await fill();
    await submit.click();
    await expect(page.getByRole("alert")).toContainText("Există deja");
    await page.getByRole("link", { name: "Intră în cont" }).click();
    await expect(page.getByRole("heading", { name: "Bine ai revenit!" })).toBeVisible();
    await page.getByLabel("E-mail").fill("test@example.test");
    await page.getByLabel("Parolă", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: "Intră în cont" }).click();
    await expect(page.getByRole("alert")).toContainText("incorectă");
    await page.getByLabel("Parolă", { exact: true }).fill("example123");
    await page.getByRole("button", { name: "Intră în cont" }).click();
    await expect(page).toHaveURL("/");
});
