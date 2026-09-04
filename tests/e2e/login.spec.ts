import { expect, test } from "@playwright/test";

test("login page remains usable on desktop and mobile", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "进入私人空间" })).toBeVisible();
  await expect(page.getByLabel("邮箱地址")).toBeVisible();
  await expect(page.getByLabel("密码", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "进入私人空间" })).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);

  const themeBefore = await page.locator("html").getAttribute("data-theme");
  await page.getByRole("button", { name: "切换明暗模式" }).click();
  const themeAfter = await page.locator("html").getAttribute("data-theme");
  expect(themeAfter).not.toBe(themeBefore);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeAfter ?? "light");
});
