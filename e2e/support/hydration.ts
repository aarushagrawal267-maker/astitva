import { expect, type Locator } from "@playwright/test";

/**
 * Waits until React has hydrated the element: React attaches its props to each hydrated DOM node
 * (`__reactProps$…`). Server-rendered controls are visible before that, and a click or key press that
 * lands before hydration is dropped, so tests that interact with an island wait on this condition
 * instead of on time.
 */
export async function waitForHydration(locator: Locator): Promise<void> {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))), {
      message: "element is hydrated by React",
    })
    .toBe(true);
}
