import { test, expect } from "@playwright/test";
for (const width of [1280, 320]) {
  test("public local account dialog " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route("**/api/mode", route => route.fulfill({ json: { local: false } }));
    await page.goto("/");
    await expect(page.getByRole("link",{ name:"Google orqali kirish"})).toBeVisible();
    await expect(page.locator(".exam-photo")).toBeVisible();
    await page.getByRole("button",{name:"Shaxsiy kabinet"}).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button",{name:"Akkaunt yaratish",exact:true}).click();
    await page.getByLabel("Ism va familiya").fill("Test Student");
    await page.locator("input[name=login]").fill("test_demo");
    await page.locator("input[name=password]").fill("Secure!123456");
    await page.locator("input[name=confirm]").fill("different123");
    await page.getByRole("button",{name:"Akkaunt yaratish",exact:true}).last().click();
    await expect(page.getByRole("alert")).toContainText("Parollar bir xil");
    await page.route("**/api/auth/register", route => route.fulfill({status:201,json:{login:"test_demo",recoveryCode:"abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG"}}));
    await page.locator("input[name=confirm]").fill("Secure!123456");
    await page.getByRole("button",{name:"Akkaunt yaratish",exact:true}).last().click();
    await expect(page.getByRole("heading",{name:"Tiklash kodini saqlang"})).toBeVisible();
    await expect(page.getByRole("button",{name:"Kabinetga o‘tish"})).toBeDisabled();
    await page.getByRole("checkbox").check();
    await expect(page.getByRole("button",{name:"Kabinetga o‘tish"})).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
