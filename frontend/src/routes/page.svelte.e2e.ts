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

test("an organisation publishes two shifts to volunteer and coordinator tabs", async ({
    page,
    context,
}) => {
    await signIn(page, "office@example.test");
    await page.getByRole("link", { name: "Oportunitate nouă" }).click();
    const volunteer = await context.newPage();
    await signIn(volunteer, "alex@example.test");
    await expect(volunteer.getByRole("heading", { name: "Oportunități" })).toBeVisible();
    const coordinator = await context.newPage();
    await signIn(coordinator, "ioana@example.test");
    await expect(coordinator).toHaveURL("/");
    await coordinator.goto("/coordinator/green-streets");
    await expect(coordinator.getByRole("article")).toHaveCount(2);

    const title = "Grădina comunitară";
    await page.getByLabel("Titlu").fill(title);
    await page.getByLabel("Descriere").fill("Pregătim grădina pentru primăvară.");
    await page.getByLabel("Loc de întâlnire").fill("Intrarea dinspre lac");
    await page.locator("#cover").setInputFiles("static/favicon-96x96.png");
    await expect(page.getByAltText("Previzualizarea copertei")).toBeVisible();
    const add = page.getByRole("button", { name: "Adaugă o tură" });
    await add.click();
    await page.getByRole("button", { name: "Elimină tura 2" }).click();
    await add.click();
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    for (const i of [0, 1]) {
        await page
            .getByLabel("Început", { exact: true })
            .nth(i)
            .fill(date + (i ? "T13:00" : "T09:00"));
        await page
            .getByLabel("Sfârșit", { exact: true })
            .nth(i)
            .fill(date + (i ? "T12:00" : "T10:35"));
        await page.getByLabel("Locuri disponibile").nth(i).fill("7");
    }
    await expect(page.getByText("10 diamante pentru tura completă")).toBeVisible();
    const publish = page.getByRole("button", { name: "Publică oportunitatea" });
    await publish.click();
    await expect(page.getByRole("alert")).toContainText("coordonator");
    await page.getByRole("checkbox", { name: "Ioana Dumitru" }).click();
    await publish.click();
    await expect(page.getByRole("alert")).toContainText("Tura 2");
    await page
        .getByLabel("Sfârșit", { exact: true })
        .nth(1)
        .fill(date + "T14:00");
    await publish.click();
    await expect(page).toHaveURL("/org");
    await expect(page.getByRole("article").filter({ hasText: title })).toContainText("2 ture");
    await expect(coordinator.getByText(title)).toBeVisible();
    await volunteer.getByRole("link", { name: title }).click();
    await expect(volunteer.getByText("Intrarea dinspre lac")).toBeVisible();
    await volunteer.reload();
    await expect(volunteer.getByRole("heading", { name: title })).toBeVisible();
    await expect(volunteer.locator("img[src^='blob:']").first()).toBeVisible();
    await expect(volunteer.locator("button:has(time)")).toHaveCount(2);
    await volunteer.locator("button:has(time)").first().click();
    await volunteer.getByRole("button", { name: "Aplică", exact: true }).click();
    await expect(volunteer.getByText("Ai aplicat la tură")).toBeVisible();
    await volunteer.goto("/org/activities/new");
    await expect(volunteer).toHaveURL("/");
});
