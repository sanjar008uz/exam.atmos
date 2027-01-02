import { test, expect } from "@playwright/test";
for (const width of [1280, 375]) {
  test("student " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    await page.getByText("DEMO sifatida kirish").click();
    await page.getByRole("link", {name:"Imtihonlar", exact:true}).click();
    for (const value of [
      "Sessiya imtihoni",
      "TATU",
      "AKT sohasi",
      "Amaliy matematika",
    ]) {
      await page
        .locator("button.line")
        .filter({ hasText: value })
        .first()
        .click();
    }
    await page.getByLabel("Savollar soni").fill("2");
    await page.locator("input[name=coursework]").fill("35");
    await page.getByRole("button", { name: "Boshlash" }).click();
    await expect(page.getByText("Saqlandi", { exact: true })).toBeVisible();
    await page.context().setOffline(true);
    await page.locator("button.line").first().press("Enter");
    await expect(page.getByText(/Saqlanmadi/)).toBeVisible();
    await page.context().setOffline(false);
    await expect(page.getByText("Saqlandi", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator("button.line").first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    page.once("dialog", (d) => d.accept());
    await page.getByText("Yakunlash", { exact: true }).click();
    await expect(page.getByText(/Javobsiz 1/)).toBeVisible();
    await page.getByLabel("Profil").click();
    await expect(page.getByText("Imtihonlar tarixi")).toBeVisible();
  });
}
test("admin can preview malformed import without committing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Demo admin").click();
  await page.getByRole("link", { name: "Admin", exact: true }).click();
  await page
    .getByRole("button", { name: "Kontent boshqaruvi", exact: true })
    .click();
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("textarea[name=text]").fill("[{}]");
  await page.getByText("Tekshirish", { exact: true }).click();
  await expect(page.getByText(/1: subject/)).toBeVisible();
  await expect(page.getByText("Qoralamaga import qilish")).toHaveCount(0);
  await page.locator("textarea[name=text]").fill("[null]");
  await page.getByText("Tekshirish", { exact: true }).click();
  await expect(page.getByText("1: Qator formati xato")).toBeVisible();
  await page.locator(".language select").selectOption("ru");
  await expect(page.getByText("1: Неверный формат строки")).toBeVisible();
});

test("public landing and guidance on a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route("**/api/mode", (route) =>
    route.fulfill({ json: { local: false } }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Google orqali kirish" }),
  ).toHaveAttribute("href", "/api/auth/google/start");
  await expect(page.getByText("Demo admin")).toHaveCount(0);
  for (const name of ["Qanday ishlaydi?"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.getByRole("button", { name: "Yopish" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("responsive public page in all languages and persisted choice", async ({
  page,
}) => {
  await page.route("**/api/mode", (route) =>
    route.fulfill({ json: { local: false } }),
  );
  await page.goto("/");
  for (const [lang, label] of [
    ["uz", "Google orqali kirish"],
    ["ru", "Войти через Google"],
    ["en", "Sign in with Google"],
  ]) {
    await page.locator(".language select").selectOption(lang);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator(".signin")).toHaveText(label);
    await expect(page.locator("body")).not.toContainText(
      /TATU|Sessiya imtihonlari/i,
    );
    await expect(page.locator(".logo img")).toHaveAttribute(
      "alt",
      "Exam Atmos",
    );
    await expect(page.locator(".logo img")).toHaveAttribute(
      "src",
      "/exam-atmos-round-v23.webp",
    );
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      "href",
      "/exam-atmos-favicon-v23.png",
    );

    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (img) => img.decode()));
    });
    for (const width of [320, 375, 768, 820, 1024, 1366, 1920]) {
      await page.setViewportSize({ width, height: 768 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const logo = await page.locator(".logo img").boundingBox();
      expect(Math.abs(logo!.width - logo!.height)).toBeLessThan(1);
      await expect(page.locator(".logo img")).toHaveCSS("border-radius", "50%");
      const pic = await page.locator(".exam-photo").boundingBox();
      const text = await page.locator(".intro").boundingBox();
      if (width > 800) expect(pic!.x).toBeGreaterThan(text!.x + text!.width);
      else expect(pic!.y).toBeGreaterThan(text!.y + text!.height);
    }
  }
  await page.reload();
  await expect(page.locator(".signin")).toHaveText("Sign in with Google");
});
test("switch languages without losing the exam or the answer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.goto("/");
  const language = page.locator(".language select");
  await language.selectOption("ru");
  await page.getByText("Войти в деморежим").click();
  await page.getByRole("link", {name:"Экзамены", exact:true}).click();
  for (const label of [
    "Сессионный экзамен",
    "ТУИТ",
    "Экономика",
    "Прикладная математика",
  ]) {
    await page.locator("button.line").filter({ hasText: label }).click();
  }
  await page.getByLabel("Количество вопросов").fill("2");
  await page.locator("input[name=coursework]").fill("35");
  await language.selectOption("en");
  await expect(page.getByLabel("Number of questions")).toHaveValue("2");
  await page.getByRole("button", { name: "Start" }).click();
  const answer = page.locator(".option").first();
  await answer.click();
  await page.locator(".flag").click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  const path = page.url();
  const before = await page.locator(".timer").innerText();
  await language.selectOption("ru");
  await expect(page.getByRole("status")).toHaveText("Сохранено");
  expect(page.url()).toBe(path);
  await expect(answer).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".flag")).toHaveText("Отмечено");
  await expect(page.locator(".timer")).not.toHaveText(before);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Завершить", { exact: true }).click();
  await expect(page.getByText("Без ответа 1")).toBeVisible();
  await language.selectOption("en");
  await expect(page.getByText("Answer review")).toBeVisible();
  await page.getByLabel("Profile").click();
  await expect(page.getByText("Exam history")).toBeVisible();
});
test("untimed practice and profile settings at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("link", { name: "Maxfiylik siyosati" }).click();
  await expect(
    page.getByRole("heading", { name: "Maxfiylik siyosati" }),
  ).toBeVisible();
  await page.locator(".logo").click();
  await page.getByText("DEMO sifatida kirish").click();
  await page.getByRole("link", {name:"Imtihonlar", exact:true}).click();
  for (const v of [
    "Sessiya imtihoni",
    "TATU",
    "AKT sohasi",
    "Amaliy matematika",
  ])
    await page.locator("button.line").filter({ hasText: v }).first().click();
  await page.getByRole("button", { name: "Erkin mashq" }).click();
  await page.getByRole("button", { name: "Boshlash" }).click();
  await expect(page.getByText("Vaqt cheklanmagan")).toBeVisible();
  await page.locator(".option").first().click();
  await expect(page.locator(".feedback")).toBeVisible();
  await page.reload();
  await expect(page.locator(".feedback")).toBeVisible();
  await expect(page.locator(".option").last()).toBeDisabled();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Yakunlash", { exact: true }).click();
  await expect(page.locator(".gauge")).toContainText("%");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Natijani yuklash" }).click();
  expect((await download).suggestedFilename()).toBe("Exam-Atmos.png");
  await page.getByLabel("Profil").click();
  await page.locator(".moreSettings").click();
  await page.getByLabel("Ism va familiya").fill("Demo Example");
  await page.getByRole("button", { name: "Tungi" }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.locator(".studio-greeting")).toContainText("Demo Example");
  await expect(page.locator("html")).toHaveAttribute("data-dark", "");
  await page.reload();
  await expect(page.locator(".studio-greeting")).toContainText("Demo Example");
  await expect(page.locator("html")).toHaveAttribute("data-dark", "");
});

test("personal greeting and avatar remain visible at every width in three languages and themes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("DEMO sifatida kirish").click();
  await page.getByLabel("Profil").click();
  await expect(
    page.locator(".studio-profile-head .personal-avatar"),
  ).toBeVisible();
  await page.locator(".moreSettings").click();
  await page.getByLabel("Ism va familiya").fill("Sanjar Example");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/exam-atmos-round-v23.webp");
  await expect(page.locator(".identity .personal-avatar img")).toHaveAttribute(
    "src",
    /^data:image\/jpeg;base64,/,
  );
  await expect(page.locator(".identity .personal-avatar")).toBeVisible();
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.locator(".studio-greeting h1")).toContainText("Sanjar Example");
  for (const [lang, greeting] of [
    ["uz", "Salom"],
    ["ru", "Здравствуйте"],
    ["en", "Hello"],
  ]) {
    await page.locator(".language select").selectOption(lang);
    await expect(page.locator(".studio-greeting h1")).toHaveText(
      greeting + ", Sanjar Example!",
    );
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewportSize({ width, height: 820 });
      await expect(page.locator(".studio-profile-head .personal-avatar")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(
        await page
          .locator(".studio-profile-head")
          .evaluate((e) => getComputedStyle(e, "::before").backgroundImage),
      ).toBe("none");
    }
  }
});

test("admin dashboard, historical users, translations and responsive layout", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Demo admin").click();
  await page.getByRole("link", { name: "Admin", exact: true }).click();
  await expect(page.locator(".admin-kpis")).toBeVisible();
  await page
    .getByRole("button", { name: "Foydalanuvchilar", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Barcha foydalanuvchilar" }),
  ).toBeVisible();
  await expect(page.locator(".admin-table")).toContainText("DEMO admin");
  await page
    .getByRole("textbox", { name: "Qidirish" })
    .fill("nonexistent-12345");
  await page.getByRole("button", { name: "Qidirish", exact: true }).click();
  await expect(page.getByText("Ma’lumot topilmadi.")).toBeVisible();
  await page.locator(".language select").selectOption("en");
  await expect(page.getByRole("heading", { name: "All users" })).toBeVisible();
  await page
    .getByRole("button", { name: "Exams & practice", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "All tests" })).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page.locator(".admin-kpis")).toBeVisible();
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Contact on Instagram/ }),
  ).toHaveAttribute("href", "https://www.instagram.com/data.teem/");
  await expect(
    page.getByRole("link", { name: /Official email/ }),
  ).toHaveAttribute("href", "mailto:examatmos@gmail.com");
  for (const [lang, title, label] of [
    ["uz", "Bog‘lanish", "Rasmiy email"],
    ["ru", "Контакты", "Официальная почта"],
    ["en", "Contact", "Official email"],
  ]) {
    await page.locator(".language select").selectOption(lang);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(
      page.getByRole("link", { name: new RegExp(label) }),
    ).toHaveAttribute("href", "mailto:examatmos@gmail.com");
    await page.setViewportSize({ width: 320, height: 740 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
});

test("search filters universities, faculties and subjects and clears between steps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto("/");
  await page.getByText("DEMO sifatida kirish").click();
  await page.getByRole("link", {name:"Imtihonlar", exact:true}).click();
  await page.getByRole("button", { name: "Sessiya imtihoni" }).click();
  const box = page.getByRole("searchbox");
  await expect(box).toHaveAccessibleName("OTM nomini qidiring");
  await box.fill("notfoundzzzz");
  await expect(page.getByRole("status")).toContainText("Mos natija topilmadi");
  await page.getByRole("button", { name: "Qidiruvni tozalash" }).click();
  await box.fill("TATU");
  await page.locator("button.line").filter({ hasText: "TATU" }).click();
  await expect(box).toHaveAccessibleName("Fakultet nomini qidiring");
  await expect(box).toHaveValue("");
  await box.fill("iqtsodiyot");
  await page.locator("button.line").filter({ hasText: "AKT sohasi" }).click();
  await expect(box).toHaveAccessibleName("Fan nomini qidiring");
  await expect(box).toHaveValue("");
  await box.fill("matmatika");
  await expect(page.locator("button.line")).toHaveCount(1);
  await expect(page.locator("button.line")).toContainText("Amaliy matematika");
  await page.getByRole("button", { name: "Orqaga" }).click();
  await expect(box).toHaveValue("");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});


test("saved academic profile skips institution and faculty on subsequent exam", async ({ page }) => {
 await page.goto("/");
 await page.getByText("DEMO sifatida kirish").click();
 await page.getByLabel("Profil").click();
 await page.locator(".moreSettings").click();
 await page.getByLabel("Universitet",{exact:true}).selectOption({label:"TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti"});
 await page.getByLabel("Fakultet",{exact:true}).selectOption({label:"AKT sohasi Iqtisodiyot va Menejment"});
 await page.getByRole("checkbox",{name:"Amaliy matematika",exact:true}).check();
 await page.getByRole("button",{name:"Saqlash"}).click();
 await page.getByRole("link",{name:"Imtihonlar",exact:true}).click();
 await expect(page.locator(".steps")).not.toContainText("Universitet");
 await page.locator("button.line").filter({hasText:"Sessiya imtihoni"}).click();
 await expect(page.getByRole("heading",{name:"Fanni tanlang"})).toBeVisible();
 await expect(page.locator("button.line").filter({hasText:"Amaliy matematika"})).toBeVisible();
 await page.reload();
 await expect(page.locator(".steps")).not.toContainText("Universitet");
});

test("Studio mobile nav remains fixed and highlights only the current section", async ({page}) => {
  await page.setViewportSize({width:375,height:740});
  await page.goto("/");
  await page.getByText("DEMO sifatida kirish").click();
  const nav = page.locator(".studio-nav");
  const home = nav.getByRole("link",{name:"Bosh sahifa",exact:true});
  const exams = nav.getByRole("link",{name:"Imtihonlar",exact:true});
  await expect(home).toHaveAttribute("aria-current","page");
  await expect(exams).not.toHaveAttribute("aria-current","page");
  const initial = await nav.boundingBox();
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const final = await nav.boundingBox();
  expect(Math.abs(initial!.y-final!.y)).toBeLessThan(1);
  expect(Math.abs(final!.y+final!.height-740)).toBeLessThan(1);
  await exams.click();
  await expect(exams).toHaveAttribute("aria-current","page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await nav.getByRole("link",{name:"Natijalar",exact:true}).click();
  await expect(nav.getByRole("link",{name:"Natijalar",exact:true})).toHaveAttribute("aria-current","page");
});
