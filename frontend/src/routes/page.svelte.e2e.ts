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
    await org.getByRole("tab", { name: "Ciorne" }).click();
    await expect(org.getByText("Nu ai ciorne")).toBeVisible();
    await org.getByRole("tab", { name: "Toate" }).click();
    await expect(org.getByRole("article")).toHaveCount(3);
    await org.goto("/profile");
    await org.getByRole("button", { name: "Meniu" }).click();
    await expect(org.getByText("office@example.test")).toBeVisible();
    await org.getByRole("link", { name: "Coordonatori" }).click();
    await expect(org.getByText("Ioana Dumitru")).toBeVisible();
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
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Activități" })).toHaveAttribute(
        "aria-current",
        "page",
    );
    await expect(nav.getByRole("link", { name: "Ture" })).toHaveCount(0);
    await page.evaluate(() => {
        document.addEventListener("animationstart", (event) => {
            if (event.animationName === "coordinator-over")
                document.body.dataset.lastSlide = document.documentElement.dataset.detailTransition;
        });
    });
    await page.getByRole("link", { name: /Plantăm copaci/ }).click();
    await expect(nav).toHaveCount(0);
    await expect(page.locator("body")).toHaveAttribute("data-last-slide", "push");
    await expect(page.getByText("Despre activitate")).toBeVisible();
    await page.getByRole("tab", { name: "Anunțuri" }).click();
    await expect(page.getByText(/Aici vor apărea anunțurile/)).toBeVisible();
    await expect(page.getByText("Despre activitate")).toBeHidden();
    await page.getByRole("tab", { name: /Ture/ }).click();
    await page.getByRole("tabpanel").getByRole("link").first().click();
    await expect(page.getByText(/Voluntari confirmați/)).toBeVisible();
    await expect(nav).toHaveCount(0);
    await page.getByRole("link", { name: "Ture", exact: true }).click();
    await expect(page.locator("body")).toHaveAttribute("data-last-slide", "pop");
    await expect(page.getByRole("tab", { name: /Ture/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tabpanel").getByRole("link").first().click();
    const pending = page.locator("section").filter({ hasText: "Cereri în așteptare" });
    await pending.getByRole("button", { name: "Respinge" }).first().click();
    await page.getByRole("button", { name: "Respinge cererea" }).click();
    await expect(page.getByText("Cereri respinse (1)")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Cereri respinse (1)")).toBeVisible();
    await page.getByRole("link", { name: "Ture", exact: true }).click();
    await expect(page.getByRole("tab", { name: /Ture/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("link", { name: "Activități", exact: true }).click();
    await expect(nav).toBeVisible();
    await page.goto("/coordinator/green-streets/activities/10/shifts/10-1");
    await expect(page).toHaveURL("/coordinator/green-streets");
    await nav.getByRole("link", { name: "Profil" }).click();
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
    await page.getByRole("button", { name: "Adaugă activitate" }).click();
    await expect(page.locator('[data-slot="drawer-content"]')).toBeVisible();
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
    await page.getByRole("button", { name: "Creează ciorna" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    const draftUrl = page.url();
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const save = async () => {
        await button("Salvează").click();
        await expect(page.getByRole("dialog")).toHaveCount(0);
    };
    const publish = button("Publică");
    await expect(publish).toBeDisabled();
    await expect(publish).toHaveAccessibleDescription(/descrierea/);
    await button("Detalii").click();
    await page.getByLabel("Descriere").fill("Pregătim grădina pentru primăvară.");
    await page.getByLabel("Loc de întâlnire").fill("Intrarea dinspre lac");
    await expect(page.getByLabel("Buget de provocări per voluntar")).toHaveValue("0");
    await page.getByLabel("Buget de provocări per voluntar").fill("35");
    await save();
    await expect(publish).toBeDisabled();
    await expect(publish).toHaveAccessibleDescription(/coordonator/);
    await button("Adaugă fotografia").click();
    await expect(page.locator("#cover")).toHaveJSProperty("multiple", false);
    await page.locator("#cover").setInputFiles("static/favicon-96x96.png");
    await button("Elimină fotografia").click();
    await expect(page.getByText("Elimini fotografia?")).toBeVisible();
    await button("Elimină").click();
    await expect(page.getByAltText("Copertă")).toHaveCount(0);
    await page.locator("#cover").setInputFiles("static/apple-touch-icon.png");
    await expect(page.getByAltText("Copertă")).toBeVisible();
    await save();
    await button("Alege").click();
    await page.getByRole("checkbox", { name: "Ioana Dumitru" }).click();
    await save();
    await expect(publish).toBeDisabled();
    await expect(publish).toHaveAccessibleDescription(/tură/);
    await page.clock.setFixedTime(new Date("2090-05-10T12:00:00"));
    const day = (n: number) => page.locator(`[data-bits-day][data-value="2090-05-${n}"]`);
    await button("Adaugă o tură").click();
    await button("Data de început").click();
    await expect(page.locator('[data-slot="drawer-content"]')).toHaveCount(2);
    await expect(page.locator('[data-bits-day][data-value="2090-05-08"]')).toHaveAttribute(
        "aria-disabled",
        "true",
    );
    await day(14).click();
    await expect(button("Data de sfârșit")).toContainText("14 mai");
    await expect(page.locator('[data-slot="drawer-content"]')).toHaveCount(1);
    await expect(page.getByLabel("Ora de început")).toHaveAttribute("type", "time");
    await page.getByLabel("Ora de început", { exact: true }).fill("09:00");
    await page.getByLabel("Ora de sfârșit", { exact: true }).fill("10:35");
    await page.getByLabel("Locuri disponibile").fill("7");
    await expect(page.getByRole("dialog").getByText(/diamant/i)).toHaveCount(0);
    await save();
    await expect(publish).toBeEnabled();
    await button("Adaugă o tură").click();
    await button("Data de început").click();
    await day(14).click();
    await page.getByLabel("Ora de început", { exact: true }).fill("10:00");
    await page.getByLabel("Ora de sfârșit", { exact: true }).fill("09:00");
    await page.getByLabel("Locuri disponibile").fill("3");
    await button("Salvează").click();
    await expect(page.getByRole("alert")).toContainText("Tura 2");
    await button("Data de sfârșit").click();
    await expect(day(13)).toHaveAttribute("aria-disabled", "true");
    await expect(day(16)).toHaveAttribute("aria-disabled", "true");
    await day(15).click();
    await expect(button("Data de sfârșit")).toContainText("15 mai");
    await save();
    await page.reload();
    await expect(page.getByText("Intrarea dinspre lac")).toBeVisible();
    await expect(page.getByText("Ioana Dumitru")).toBeVisible();
    await expect(page.getByAltText("Copertă")).toBeVisible();
    await expect(volunteer.getByText(title)).toHaveCount(0);
    await expect(coordinator.getByText(title)).toHaveCount(0);
    await expect(publish).toBeEnabled();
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
    await volunteer.reload();
    await expect(volunteer.getByText("Suprapunere cu altă tură")).toHaveCount(1);
    await volunteer.locator("button:has(time)").nth(1).click();
    await expect(volunteer.getByRole("button", { name: "Aplică", exact: true })).toBeDisabled();
    await coordinator.getByRole("link", { name: new RegExp(title) }).click();
    await coordinator.getByRole("tab", { name: "Provocări" }).click();
    await expect(coordinator.getByText("35 disponibile")).toBeVisible();
    await coordinator.getByRole("tab", { name: /Ture/ }).click();
    await coordinator.getByRole("tabpanel").getByRole("link").first().click();
    await expect(coordinator.getByText("Alex Popa")).toBeVisible();
    await coordinator.getByRole("button", { name: "Confirmă", exact: true }).click();
    await expect(coordinator.getByText("Voluntari confirmați (1)")).toBeVisible();
    await volunteer.reload();
    await expect(volunteer.getByText("Confirmat", { exact: true }).first()).toBeVisible();
    await volunteer.goto(draftUrl);
    await expect(volunteer).toHaveURL("/");
});

test("desktop dialog creates a resumable draft and cancelling discards edits", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "office@example.test");
    await page.getByRole("button", { name: "Adaugă activitate" }).click();
    await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible();
    await page.getByLabel("Titlu").fill("O zi în parc");
    await page.getByRole("button", { name: "Creează ciorna" }).click();
    await page.getByRole("button", { name: "Detalii" }).click();
    await expect(page.locator('[data-slot="sheet-content"][data-side="right"]')).toBeVisible();
    await page.getByLabel("Titlu").fill("Schimbat");
    await page.getByRole("button", { name: "Anulează" }).click();
    await expect(page.getByRole("link", { name: "Ciorne" })).toHaveCount(0);
    await page.getByRole("link", { name: "Activități", exact: true }).first().click();
    await expect(page.getByRole("article")).toHaveCount(4);
    await page.getByRole("tab", { name: "Publicate" }).click();
    await expect(page.getByRole("article")).toHaveCount(3);
    await page.getByRole("tab", { name: "Ciorne" }).click();
    await expect(page).toHaveURL("/org?drafts=1");
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(1);
    await page.getByRole("link", { name: /O zi în parc/ }).click();
    await expect(page.getByRole("heading", { name: "O zi în parc" })).toBeVisible();
    await page.clock.setFixedTime(new Date("2090-05-10T12:00:00"));
    await page.getByRole("button", { name: "Adaugă o tură" }).click();
    const startDate = page.getByRole("button", { name: "Data de început" });
    const endDate = page.getByRole("button", { name: "Data de sfârșit" });
    await startDate.click();
    await expect(page.locator('[data-slot="popover-content"]')).toBeVisible();
    await page.locator('[data-bits-day][data-value="2090-05-14"]').click();
    await expect(page.locator('[data-slot="popover-content"]')).toBeHidden();
    await page.getByLabel("Ora de început", { exact: true }).fill("10:00");
    await page.getByLabel("Ora de sfârșit", { exact: true }).fill("11:00");
    await page.getByLabel("Locuri disponibile").fill("3");
    const startBox = (await startDate.boundingBox())!;
    const endBox = (await endDate.boundingBox())!;
    expect(endBox.y).toBeGreaterThanOrEqual(startBox.y + startBox.height);
    expect(endBox.x).toBe(startBox.x);
    await page.getByRole("button", { name: "Salvează" }).click();
    await page.getByRole("button", { name: "Editează tura 1" }).click();
    await endDate.click();
    await expect(page.locator("[data-bits-day][data-selected]")).toHaveCount(1);
    await expect(page.locator('[data-bits-day][data-value="2090-05-16"]')).toHaveAttribute(
        "aria-disabled",
        "true",
    );
    await page.locator('[data-bits-day][data-value="2090-05-15"]').click();
    await expect(endDate).toContainText("15 mai");
    await page.getByLabel("Locuri disponibile").fill("5");
    await page.getByRole("button", { name: "Salvează" }).click();
    await expect(page.getByText("5 locuri")).toBeVisible();
    await page.clock.setFixedTime(new Date("2090-05-18T12:00:00"));
    await page.getByRole("button", { name: "Detalii" }).click();
    await page.getByLabel("Titlu").fill("O zi în parc, ediția a doua");
    await page.getByRole("button", { name: "Salvează" }).click();
    await expect(page.getByRole("heading", { name: "O zi în parc, ediția a doua" })).toBeVisible();
    await page.getByRole("button", { name: "Elimină tura 1" }).click();
    const confirmation = page.getByRole("alertdialog");
    await confirmation.getByRole("button", { name: "Anulează" }).click();
    await page.getByRole("button", { name: "Elimină tura 1" }).click();
    await confirmation.getByRole("button", { name: "Elimină tura" }).click();
    await expect(page.getByText("Nu ai adăugat nicio tură.")).toBeVisible();
    const discard = page.getByRole("button", { name: "Șterge ciorna" });
    await discard.click();
    await confirmation.getByRole("button", { name: "Anulează" }).click();
    await discard.click();
    await confirmation.getByRole("button", { name: "Șterge" }).click();
    await expect(page).toHaveURL("/org?drafts=1");
    await page.reload();
    await expect(page.getByText("Nu ai ciorne")).toBeVisible();
});

test("conflicts block other activities but allow adjacent shifts", async ({ page }) => {
    await signIn(page, "alex@example.test");
    await expect(page).toHaveURL("/");
    await page.goto("/activities/4");
    await page.locator("button:has(time)").first().click();
    await expect(page.getByRole("dialog")).toContainText("Plimbări cu câinii de la adăpost");
    await expect(page.getByRole("button", { name: "Aplică", exact: true })).toBeDisabled();
    await page.goto("/activities/5");
    await page.locator("button:has(time)").nth(1).click();
    await expect(page.getByRole("button", { name: "Aplică", exact: true })).toBeEnabled();
});

test("coordinator invitation requires volunteer acceptance", async ({ page, context }) => {
    await signIn(page, "office@example.test");
    await page.getByRole("button", { name: "Meniu" }).click();
    await page.getByRole("link", { name: "Coordonatori" }).click();
    const invite = page.getByRole("button", { name: "Invită", exact: true });
    const send = page.getByRole("button", { name: "Trimite invitația" });
    const email = page.getByLabel("E-mail");
    await invite.click();
    await expect(page.locator('[data-slot="drawer-content"] #invite-email')).toBeVisible();
    await email.fill("ioana@example.test");
    await send.click();
    await expect(page.getByText("Acest voluntar este deja coordonator.")).toBeVisible();
    await email.fill("alex@example.test");
    await send.click();
    await page.getByRole("button", { name: "Revocă", exact: true }).click();
    await page.getByRole("button", { name: "Revocă invitația" }).click();
    await expect(page.getByText("Invitații în așteptare")).toHaveCount(0);
    await invite.click();
    await email.fill("Alex@example.test");
    await send.click();
    await expect(page.getByText("alex@example.test")).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await invite.click();
    await expect(page.locator('[data-slot="dialog-content"] #invite-email')).toBeVisible();
    await email.fill("alex@example.test");
    await send.click();
    await expect(page.getByText("Există deja o invitație în așteptare.")).toBeVisible();
    const volunteer = await context.newPage();
    await signIn(volunteer, "alex@example.test");
    await expect(volunteer).toHaveURL("/");
    await volunteer.goto("/coordinator/green-streets");
    await expect(volunteer).toHaveURL("/profile");
    await volunteer.getByRole("button", { name: "Acceptă" }).click();
    await volunteer.getByRole("link", { name: "Green Streets" }).click();
    await expect(volunteer).toHaveURL("/coordinator/green-streets");
    await page.reload();
    await expect(page.getByText("Alex Popa")).toBeVisible();
    await page.getByRole("button", { name: "Elimină Ioana Dumitru" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Elimină" }).click();
    await expect(page.getByText(/ar rămâne fără coordonator/)).toBeVisible();
    await page.getByRole("button", { name: "Elimină Alex Popa" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Elimină" }).click();
    await expect(page.getByText("Alex Popa")).toHaveCount(0);
    await volunteer.reload();
    await expect(volunteer).toHaveURL("/profile");
    await expect(page.getByText("Invitații în așteptare")).toHaveCount(0);
});

test("organisation profile photo persists after saving", async ({ page }) => {
    await signIn(page, "office@example.test");
    await page.getByRole("button", { name: "Meniu" }).click();
    await page.getByRole("link", { name: "Profil" }).click();
    await page.getByRole("button", { name: "Schimbă fotografia" }).click();
    await page.getByLabel("Fotografie de profil").setInputFiles("static/apple-touch-icon.png");
    await expect(page.getByAltText("Previzualizare")).toBeVisible();
    await page.getByRole("button", { name: "Salvează" }).click();
    const logo = page.getByAltText("Fotografia organizației");
    await expect(logo).toHaveAttribute("src", /^data:image/);
    await page.reload();
    await expect(logo).toHaveAttribute("src", /^data:image/);
});

test("coordinator validates a clock-in and volunteer earns gems only for worked time", async ({
    page,
    context,
}) => {
    test.setTimeout(60000);
    await page.clock.setFixedTime(new Date("2031-02-01T10:00:00"));
    await signIn(page, "alex@example.test");
    await expect(page).toHaveURL("/");
    const manager = await context.newPage();
    await signIn(manager, "ioana@example.test");
    await expect(manager).toHaveURL("/");
    await page.clock.setFixedTime(new Date("2031-02-02T08:55:00"));
    await manager.goto("/coordinator/green-streets");
    await page.reload();
    await manager.getByRole("link", { name: "Prezență" }).click();
    const alex = manager.getByRole("listitem").filter({ hasText: "Alex Popa" });
    await expect(alex).toContainText("Nepontat");
    await page.getByRole("button", { name: /Clock in/ }).click();
    await expect(page.getByRole("button", { name: "În validare" })).toBeVisible();
    await alex.getByRole("button", { name: "Respinge" }).click();
    await manager.getByRole("button", { name: "Respinge pontajul" }).click();
    await page.getByRole("button", { name: "Reîncearcă pontarea" }).click();
    await alex.getByRole("button", { name: "Validează" }).click();
    await expect(manager.getByLabel("Ora de început")).toHaveValue("2031-02-02T09:00");
    await manager.getByRole("button", { name: "Salvează" }).click();
    await expect(page.getByRole("button", { name: /În tură/ })).toContainText("00:00");
    await page.clock.setFixedTime(new Date("2031-02-02T10:40:00"));
    await alex.getByRole("button", { name: "Editează ora" }).click();
    await manager.getByLabel("Ora de început").fill("2031-02-02T09:05");
    await manager.getByRole("button", { name: "Salvează" }).click();
    const active = page.getByRole("button", { name: /În tură/ });
    await expect(active).toContainText("1:35:00");
    await active.click();
    await page.getByRole("button", { name: "Clock out" }).click();
    await page.getByRole("button", { name: "Încheie tura" }).click();
    await expect(alex).toContainText("10 diamante");
    await page.goto("/rewards");
    await page.reload();
    await expect(page.getByRole("main")).toContainText("Green Streets");
    await expect(page.getByRole("main")).toContainText("10");
    await manager.reload();
    await expect(alex).toContainText("Finalizat");
    const second = await context.newPage();
    await signIn(second, "mihai@example.test");
    await expect(second).toHaveURL("/");
    await second.goto(manager.url());
    const sameVolunteer = second.getByRole("listitem").filter({ hasText: "Alex Popa" });
    await alex.getByRole("button", { name: "Feedback pozitiv" }).click();
    await sameVolunteer.getByRole("button", { name: "Feedback negativ" }).click();
    const confirm = (tab: Page) => tab.getByRole("button", { name: "Confirmă feedbackul" }).click();
    // Queue both writes before either tab can dismiss the other's confirmation.
    const lockName = "voluntrack.attendance.5-1";
    await page.evaluate(
        (name) =>
            new Promise<void>((ready) => {
                void navigator.locks.request(
                    name,
                    () =>
                        new Promise<void>((release) => {
                            window.addEventListener("release-votes", () => release(), {
                                once: true,
                            });
                            ready();
                        }),
                );
            }),
        lockName,
    );
    const queued = () =>
        page.evaluate(
            async (name) =>
                (await navigator.locks.query()).pending?.filter((l) => l.name === name).length,
            lockName,
        );
    try {
        await confirm(manager);
        await expect.poll(queued).toBe(1);
        await confirm(second);
        await expect.poll(queued).toBe(2);
    } finally {
        await page.evaluate(() => window.dispatchEvent(new Event("release-votes")));
    }
    await expect(
        second.getByText("Un coordonator a oferit deja feedback pentru această tură."),
    ).toBeVisible();
    for (const row of [alex, sameVolunteer]) {
        await expect(row.getByRole("button")).toHaveCount(0);
        await expect(row).toContainText("Feedback pozitiv");
    }
    await page.reload();
    await expect(page.getByRole("button", { name: /Green Streets/ })).toHaveText(
        "Green Streets 20",
    );
});

for (const automatic of [true, false]) {
    test(
        automatic
            ? "automatic checkout caps attendance at shift end and marks absences"
            : "coordinator closes a volunteer's shift early",
        async ({ page, context }) => {
            await page.clock.setFixedTime(new Date("2031-02-01T10:00:00"));
            await signIn(page, "alex@example.test");
            await expect(page).toHaveURL("/");
            const manager = await context.newPage();
            await signIn(manager, "ioana@example.test");
            await expect(manager).toHaveURL("/");
            await page.clock.setFixedTime(new Date("2031-02-02T11:25:00"));
            await manager.goto("/coordinator/green-streets/activities/5/shifts/5-1?tab=attendance");
            await page.reload();
            await page.getByRole("button", { name: /Clock in/ }).click();
            const alex = manager.getByRole("listitem").filter({ hasText: "Alex Popa" });
            await alex.getByRole("button", { name: "Validează" }).click();
            await expect(manager.getByLabel("Ora de început")).toHaveValue("2031-02-02T11:25");
            await manager.getByRole("button", { name: "Salvează" }).click();
            await expect(alex).toContainText("În tură");
            await page.goto("/rewards");
            await expect(page.getByText("Nu ai încă diamante")).toBeVisible();
            if (automatic) {
                await page.clock.setFixedTime(new Date("2031-02-02T13:15:00"));
                await expect(manager.getByText("Absent", { exact: true }).first()).toBeVisible();
            } else {
                await page.clock.setFixedTime(new Date("2031-02-02T11:45:00"));
                await alex.getByRole("button", { name: "Clock out" }).click();
                await manager.getByRole("button", { name: "Încheie tura" }).click();
            }
            await expect(alex).toContainText(automatic ? "10 diamante" : "2 diamante");
            await expect(page.getByRole("main")).toContainText("Green Streets");
            await page.reload();
            await expect(page.getByRole("main")).toContainText(automatic ? "10" : "2");
            await manager.reload();
            await expect(alex).toContainText("Finalizat");
            await expect(alex.getByRole("button", { name: "Clock out" })).toHaveCount(0);
            const vote = automatic ? "Feedback pozitiv" : "Feedback negativ";
            await alex.getByRole("button", { name: vote }).click();
            await manager.getByRole("button", { name: "Anulează" }).click();
            await alex.getByRole("button", { name: vote }).click();
            await manager.getByRole("button", { name: "Confirmă feedbackul" }).click();
            await expect(alex.getByRole("button")).toHaveCount(0);
            const wallet = page.getByRole("button", { name: /Green Streets/ });
            await expect(wallet).toContainText(automatic ? "20" : "0");
            await wallet.click();
            await expect(page.getByText(vote, { exact: false })).toContainText(
                automatic ? "+10" : "-2",
            );
            await manager.reload();
            await expect(alex).toContainText(vote);
            await expect(alex.getByRole("button")).toHaveCount(0);
        },
    );
}

test("activity challenges require attendance and award gems only once", async ({
    page,
    context,
}) => {
    test.setTimeout(60000);
    await page.clock.setFixedTime(new Date("2031-02-01T10:00:00"));
    await signIn(page, "alex@example.test");
    await expect(page).toHaveURL("/");
    const manager = await context.newPage();
    await signIn(manager, "ioana@example.test");
    await expect(manager).toHaveURL("/");
    await page.clock.setFixedTime(new Date("2031-02-02T09:05:00"));
    await page.goto("/activities/5");
    await page.getByRole("tab", { name: "Provocări" }).click();
    await manager.goto("/coordinator/green-streets/activities/5?tab=challenges");
    const button = (name: string) => manager.getByRole("button", { name, exact: true });
    await button("Adaugă provocare").click();
    await manager.getByLabel("Titlu").fill("Sortare");
    await manager.getByLabel("Descriere").fill("Sortează echipamentele");
    await manager.getByLabel("Diamante", { exact: true }).fill("101");
    await expect(button("Salvează")).toBeDisabled();
    await manager.getByLabel("Diamante", { exact: true }).fill("40");
    await button("Salvează").click();
    await expect(manager.getByText("60 disponibile")).toBeVisible();
    await expect(page.getByText("Disponibilă", { exact: true })).toBeVisible();
    await button("Acordă diamante").click();
    await expect(manager.getByText(/Nu există încă voluntari/)).toBeVisible();
    await manager.goto("/coordinator/green-streets/activities/5/shifts/5-1?tab=attendance");
    await page.getByRole("tab", { name: "Activitate", exact: true }).click();
    await page.getByRole("button", { name: "Clock in", exact: true }).click();
    await manager
        .getByRole("listitem")
        .filter({ hasText: "Alex Popa" })
        .getByRole("button", { name: "Validează" })
        .click();
    await button("Salvează").click();
    await expect(manager.getByText("În tură", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Provocări" }).click();
    await manager.goto("/coordinator/green-streets/activities/5?tab=challenges");
    await button("Acordă diamante").click();
    await manager.getByRole("checkbox", { name: "Alex Popa" }).click();
    await button("Confirmă acordarea").click();
    await expect(manager.getByText("Finalizări: 1")).toBeVisible();
    await expect(button("Editează Sortare")).toHaveCount(0);
    await expect(button("Șterge Sortare")).toHaveCount(0);
    await expect(page.getByText("Finalizată", { exact: true })).toBeVisible();
    await button("Acordă diamante").click();
    await expect(manager.getByText(/Toți voluntarii eligibili/)).toBeVisible();
    await page.goto("/rewards");
    await page.reload();
    await page.getByRole("button", { name: /Green Streets.*40/ }).click();
    await expect(page.getByText("Provocare · Sortare")).toBeVisible();
});

test("editing and deleting an unawarded challenge releases its budget", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "ioana@example.test");
    await expect(page).toHaveURL("/");
    await page.goto("/coordinator/green-streets/activities/5?tab=challenges");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("Adaugă provocare").click();
    await expect(page.locator('[data-slot="sheet-content"][data-side="right"]')).toBeVisible();
    await page.getByLabel("Titlu").fill("Curățenie");
    await page.getByLabel("Descriere").fill("Strânge echipamentul.");
    await page.getByLabel("Diamante", { exact: true }).fill("100");
    await button("Salvează").click();
    await expect(button("Adaugă provocare")).toBeDisabled();
    await button("Editează Curățenie").click();
    await page.getByLabel("Diamante", { exact: true }).fill("25");
    await button("Salvează").click();
    await expect(page.getByText("75 disponibile")).toBeVisible();
    await button("Șterge Curățenie").click();
    await button("Anulează").click();
    await button("Șterge Curățenie").click();
    await button("Șterge").click();
    await expect(page.getByText("100 disponibile")).toBeVisible();
    await page.reload();
    await expect(page.getByText("100 disponibile")).toBeVisible();
});

test.describe("mobile shift calendar", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });

    test("taps select the displayed start and end dates", async ({ page }) => {
        await signIn(page, "office@example.test");
        const button = (name: string) => page.getByRole("button", { name, exact: true });
        await button("Adaugă activitate").tap();
        await page.getByLabel("Titlu").fill("Ziua parcului");
        await button("Creează ciorna").tap();
        await page.clock.setFixedTime(new Date("2090-05-10T12:00:00"));
        await button("Adaugă o tură").tap();
        for (const [label, day] of [
            ["Data de început", 14],
            ["Data de început", 27],
            ["Data de sfârșit", 28],
        ] as const) {
            await button(label).tap();
            const cell = page.locator(`[data-bits-day][data-value="2090-05-${day}"]`);
            await cell.tap();
            await expect(button(label)).toContainText(`${day} mai`);
            await expect(cell).toBeHidden();
        }

        await button("Data de început").tap();
        const next = page.locator("[data-calendar-next-button]");
        await next.tap();
        const june = (await next.boundingBox())!;
        await next.tap();
        await expect(page.locator('[data-bits-day][data-value="2090-07-14"]')).toBeVisible();
        expect((await next.boundingBox())!.y).toBeCloseTo(june.y, 0);
    });
});

test("installed app keeps the header and bottom tabs in place on short and long pages", async ({
    page,
}) => {
    // Playwright opens a browser tab. Activate the installed-app media rule
    // and simulate a notch and home indicator in the compiled stylesheet.
    await page.route("**/*.css", async (route) => {
        const response = await route.fetch();
        const body = (await response.text())
            .replace(/\(display-mode:\s*standalone\)/g, "all")
            .replace(/env\(safe-area-inset-top[^)]*\)/g, "47px")
            .replace(/env\(safe-area-inset-bottom[^)]*\)/g, "34px");
        await route.fulfill({ response, body });
    });
    await signIn(page, "alex@example.test");
    const nav = page.getByRole("navigation", { name: "Navigare principală" });
    const main = page.getByRole("main");
    const header = page.getByRole("banner");
    await expect(nav).toHaveCSS("padding-bottom", "34px");
    await expect(header).toHaveCSS("padding-top", "47px");
    async function checkBars() {
        await expect(header).toHaveCSS("position", "fixed");
        await expect(nav).toHaveCSS("position", "fixed");
        await expect(page.locator("body")).toHaveCSS("overflow-y", "hidden");
        await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
        await page.evaluate(() => window.scrollTo(0, 100));
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const content = (await main.boundingBox())!;
        const top = (await header.boundingBox())!;
        const bottom = (await nav.boundingBox())!;
        expect(top.y).toBe(0);
        expect(content.y).toBeCloseTo(top.height, 0);
        expect(content.y + content.height).toBeCloseTo(bottom.y, 0);
        expect(bottom.y + bottom.height).toBeCloseTo(page.viewportSize()!.height, 0);
        await expect(main).toHaveCSS("overflow-y", "auto");
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(
            page.viewportSize()!.height,
        );
    }
    await checkBars();
    await main.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
    });
    expect(await main.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await checkBars();
    await nav.getByRole("link", { name: "Recompense" }).click();
    await expect(header).toHaveText("Recompense");
    await expect(page.locator("html[data-tab-transition]")).toHaveCount(0);
    await checkBars();
    await page.setViewportSize({ width: 390, height: 900 });
    await checkBars();
});
