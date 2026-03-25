// @ts-check
const { test, expect } = require("@playwright/test");

test.describe("public UI smoke", () => {
  test("home loads and tournament empty state appears with mocked API", async ({
    page,
  }) => {
    await page.route("**/api/tournaments", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
      });
    });

    await page.goto("/");

    await expect(page.locator("#app-title")).toContainText("LeagueMgr");
    await expect(page.getByText("No tournaments today")).toBeVisible();
  });

  test("login modal opens from header control", async ({ page }) => {
    await page.route("**/api/tournaments", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
      })
    );

    await page.goto("/");
    await page.locator("#loginBtn").click();

    await expect(page.locator("#login-modal")).toBeVisible();
    await expect(page.locator("#uName")).toBeVisible();
    await expect(page.locator("#pWord")).toBeVisible();
  });

  test("login shows alert on invalid credentials (mocked API)", async ({
    page,
  }) => {
    await page.route("**/api/tournaments", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
      })
    );

    await page.route("**/api/login", async (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Invalid credentials" }),
      })
    );

    await page.goto("/");
    await page.locator("#loginBtn").click();
    await page.locator("#uName").fill("nope");
    await page.locator("#pWord").fill("bad");

    page.once("dialog", (dialog) => {
      expect(dialog.message()).toContain("Invalid credentials");
      void dialog.accept();
    });

    await page.getByRole("button", { name: "Sign In" }).click();
  });
});
