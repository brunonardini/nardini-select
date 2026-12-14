import { test as base, type Page } from '@playwright/test';

/**
 * Waits until streamed content replaced its placeholder and faded in.
 * Before that, the page may hold a hidden copy of it, which CSS, text and
 * label locators also find, and raw pointer input misses the fading content.
 */
async function contentLoaded(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      !document.querySelector(
        '[aria-busy="true"] > .sr-only, div[hidden][id^="S:"]',
      ) &&
      !document
        .getAnimations()
        .some(
          ({ effect }) =>
            effect instanceof KeyframeEffect &&
            effect.pseudoElement?.startsWith('::view-transition'),
        ),
  );
}

/** Playwright's test, where loading a document also waits for its content. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await contentLoaded(page);
      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);
      await contentLoaded(page);
      return response;
    };
    await provide(page);
  },
});
