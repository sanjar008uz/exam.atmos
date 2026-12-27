import { test, expect } from "@playwright/test";
for (const width of [1280, 375]) {
  test("student " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    await page.getByText("DEMO sifatida kirish").click();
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
    await page.getByText("Tekshirish", { exact: true }).click();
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
  for (const name of ["Qanday ishlaydi?", "Maxfiylik va foydalanish"]) {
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
      /TATU|DATA TEEM|Sessiya imtihonlari/i,
    );
    await expect(page.locator(".logo img")).toHaveAttribute(
      "alt",
      "Exam Atmos",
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
  for (const label of [
    "Сессионный экзамен",
    "ТУИТ",
    "Экономика",
    "Прикладная математика",
  ]) {
    await page.locator("button.line").filter({ hasText: label }).click();
  }
  await page.getByLabel("Количество вопросов").fill("2");
  await language.selectOption("en");
  await expect(page.getByLabel("Number of questions")).toHaveValue("2");
  await page.getByRole("button", { name: "Review" }).click();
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
