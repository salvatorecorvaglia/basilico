import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Keep the native boundary in the test page, outside the application bundle.
  await page.addInitScript(() => {
    Object.assign(window, {
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        transformCallback: () => 1,
        invoke: async (command: string, args: unknown) => {
          switch (command) {
            case "get_settings":
              return { theme: "sage-green", keyboardShortcuts: {} };
            case "plugin:event|listen":
              return 1;
            case "plugin:event|unlisten":
              return;
            case "plugin:dialog|open":
              return "/tmp/project";
            case "clone_repo":
            case "init_repo":
              sessionStorage.setItem(command, JSON.stringify(args));
              throw new Error("Directory is not writable");
            default:
              throw new Error(`Unexpected IPC command: ${command}`);
          }
        },
      },
    });
  });
  await page.goto("/");
});

test("clone requires a source and destination and keeps input after failure", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Clone Remote Repository/ }).click();
  const clone = page.getByRole("button", { name: "Clone", exact: true });
  const url = "https://example.org/project.git";
  await page.getByLabel("Source URL").fill(url);
  await expect(clone).toBeDisabled();
  await page.getByRole("button", { name: /Browse/ }).click();
  await expect(page.getByLabel("Destination Path")).toHaveValue("/tmp/project");
  await clone.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("clone_repo") ?? "null"),
      ),
    )
    .toEqual({ url, path: "/tmp/project" });
  await expect(clone).toBeEnabled();
  await expect(page.getByLabel("Source URL")).toHaveValue(url);
  await page.keyboard.press("Escape");
  await expect(clone).toBeHidden();
});

test("initialize in compact layout uses the selected directory and allows cancellation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.getByRole("button", { name: /Initialize New Repository/ }).click();
  const init = page.getByRole("button", { name: "Initialize", exact: true });
  await expect(init).toBeDisabled();
  await page.getByRole("button", { name: /Browse/ }).click();
  await expect(init).toBeInViewport();
  await init.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("init_repo") ?? "null"),
      ),
    )
    .toEqual({ path: "/tmp/project" });
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(init).toBeHidden();
});

test("filter recent repositories and persist pinning and removal across reloads", async ({
  page,
}) => {
  await page.evaluate(() => {
    localStorage.setItem(
      "basilico-recent-repos",
      JSON.stringify(
        ["alpha", "beta"].map((name, index) => ({
          name,
          path: `/tmp/${name}`,
          lastOpened: Date.now() - index,
          isPinned: false,
        })),
      ),
    );
  });
  await page.reload();
  const cards = page.getByRole("button", {
    name: /^Open repository (alpha|beta)$/,
  });
  await expect(cards.first()).toHaveAccessibleName("Open repository alpha");
  await page.getByPlaceholder("Filter recent repositories...").fill("BETA");
  await expect(cards).toHaveCount(1);
  await cards.first().hover();
  await cards.getByTitle("Pin repository", { exact: true }).click();
  await page.reload();
  await expect(cards.first()).toHaveAccessibleName("Open repository beta");
  await cards.first().hover();
  await cards.first().getByTitle("Remove from recents").click();
  await expect(cards).toHaveCount(1);
  await page.reload();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAccessibleName("Open repository alpha");
});
