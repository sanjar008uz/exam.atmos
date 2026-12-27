import { test, expect } from "@playwright/test";
for (const width of [1280, 375]) {
  test("student " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    await page.getByText("DEMO sifatida kirish").click();
    for (const value of [
      "University Session Exam",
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
});
