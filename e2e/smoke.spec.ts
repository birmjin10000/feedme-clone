import { expect, test } from "@playwright/test";

test("첫 화면이 열리고 URL 입력란이 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Feedme/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Markdown");
  await expect(page.getByRole("textbox", { name: "웹 페이지 URL" })).toBeVisible();
});
