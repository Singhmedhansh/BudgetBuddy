import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test.use({ locale: "en-US", timezoneId: "America/Phoenix", trace: "off", storageState: { cookies: [], origins: [] } });

test("redeems signup confirmation and reaches a USD dashboard", async ({ page }) => {
  const serviceKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY;
  test.skip(!serviceKey, "A non-production service-role key is needed to generate signup confirmation without sending email.");
  const admin = createClient(process.env.E2E_SUPABASE_URL!, serviceKey!, { auth: { persistSession: false } });
  const id = randomUUID();
  const credentials = { email: `fintrack-qa-${id}@example.com`, password: `Qa!${id}` };
  const { data, error } = await admin.auth.admin.generateLink({
    type: "signup",
    ...credentials,
    options: { data: { display_name: "FinTrack US QA" } },
  });
  if (error || !data.user || !data.properties) throw new Error("Could not create a disposable signup fixture.");
  const userId = data.user.id;
  try {
    const confirm = new URLSearchParams({ token_hash: data.properties.hashed_token, type: "signup", next: "/app" });
    await page.goto(`/auth/confirm?${confirm}`);
    await expect(page.getByRole("heading", { name: "Welcome to FinTrack" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Country" })).toContainText("United States");
    await expect(page.getByRole("combobox", { name: "Currency" })).toContainText("US dollar (USD)");
    await expect(page.getByRole("combobox", { name: "Timezone" })).toContainText("America/Phoenix");
    await page.getByRole("radio", { name: /Working professional/ }).check();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Add your first account" })).toBeVisible();
    await page.getByLabel("Account name").fill("QA Everyday Checking");
    await page.getByLabel("Current balance (USD)", { exact: true }).fill("123456.78");
    await page.getByRole("button", { name: "Add account", exact: true }).click();
    await page.getByRole("button", { name: "Go to my dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Accounts", exact: true }).click();
    await expect(page.getByText("$123,456.78", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "Import and export", exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Dates in the file are written as" })).toContainText("Month first");
    await page.getByRole("link", { name: "Forecast", exact: true }).click();
    await expect(page.getByRole("region", { name: "Forecasting is part of FinTrack One" })).toContainText("$2.99 a month");
  } finally {
    // The app creates a space with a foreign key to this user. Remove user-owned data first.
    const user = createClient(process.env.E2E_SUPABASE_URL!, process.env.E2E_SUPABASE_KEY!, {
      db: { schema: "budgetbuddy" },
      auth: { persistSession: false },
    });
    const { error: signInError } = await user.auth.signInWithPassword(credentials);
    if (!signInError) {
      const { error: deleteDataError } = await user.rpc("delete_my_data");
      if (deleteDataError) throw new Error("Could not remove the disposable US user's app data.");
    }
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    if (cleanupError) throw new Error(`Could not remove the disposable US user: ${cleanupError.message}`);
  }
});
