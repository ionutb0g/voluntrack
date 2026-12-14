import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

async function signIn(page: Page, email: string) {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Parolă", { exact: true }).fill("voluntrack");
    await expect(page.getByText("Versiune demo", { exact: false })).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: /Voluntar|Coordonator|Organizație/ }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Intră în cont" }).click();
}

test("volunteer and organisation sessions stay separate across tabs", async ({ page, context }) => {
    await signIn(page, "alex@example.test");
    await expect(page.getByRole("heading", { name: "Oportunități" })).toBeVisible();
    const org = await context.newPage();
    await signIn(org, "office@example.test");
    await expect(org).toHaveURL("/org");
    await expect(org.getByRole("article")).toHaveCount(3);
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

test("coordinators only manage assigned activities and can still volunteer elsewhere", async ({
    page,
}) => {
    await signIn(page, "ioana@example.test");
    await page.getByRole("link", { name: "Profil" }).click();
    await page.getByRole("link", { name: "Green Streets" }).click();
    await expect(page).toHaveURL("/coordinator/green-streets");
    await expect(page.getByRole("article")).toHaveCount(2);
    await expect(page.getByText("Plantăm copaci în Parcul Titan")).toBeVisible();
    await page.getByRole("link", { name: "Profil de voluntar" }).click();
    await expect(page).toHaveURL("/profile");
    await page.goto("/coordinator/speranta");
    await expect(page).toHaveURL("/profile");
    await page.goto("/activities/2");
    await expect(page.getByText("Coordonezi această activitate", { exact: false })).toBeVisible();
    await page.locator("button:has(time)").first().click();
    await expect(page.getByRole("dialog")).toContainText("Coordonezi această activitate");
    await expect(page.getByRole("button", { name: /Aplică|Intră pe lista/ })).toHaveCount(0);
    await page.goto("/activities/10");
    await page.locator("button:has(time)").first().click();
    await page.getByRole("button", { name: "Intră pe lista de așteptare" }).click();
    await expect(
        page.getByText(/Ești pe locul|Ai intrat pe lista|Pe lista de așteptare/i).first(),
    ).toBeVisible();
});

for (const path of ["/login", "/register"]) {
    test(`${path} fields stay anchored when the mobile viewport shrinks`, async ({ page }) => {
        await page.goto(path);
        const email = page.getByLabel("E-mail");
        await email.focus();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        // Allow browser scrolling to reveal the focused input, but catch re-centering.
        const position = () =>
            email.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
        const initial = await position();
        await page.setViewportSize({ width: 390, height: 480 });
        expect(await position()).toBeCloseTo(initial, 0);
        await expect(email).toBeInViewport();
    });
}
