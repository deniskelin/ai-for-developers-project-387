import { expect, test } from "@playwright/test";

test("тема переключается и переживает перезагрузку", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: "Тёмная тема" }).click();

  await expect(html).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Светлая тема" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.reload();

  await expect(html).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Светлая тема" }),
  ).toHaveAttribute("aria-pressed", "true");
});
