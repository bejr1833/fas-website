import { test, expect } from "@playwright/test";

const post = {
  id: 1, slug: "reader-test", title: "Reader Test", date: "2026-12-15", release_time: null, author: "FAS",
  scripture_reference: "Ephesians 4:13", scripture_text: "A sample passage about redemption and grace.",
  scripture_reference_telugu: "", scripture_text_telugu: "", impact_line: "We grow in grace.",
  reflection: "A friend said, \"I'm fine.\"\n\n1. Growing Together\n\nA.W. Tozer wrote, \"The body becomes stronger as its members become healthier.\"\n\nThink about it! This redemption is ours, and redemption is a gift.",
  prayer: "Lord, teach us.\n\nIn Jesus' name, Amen!", application: "Serve one person.\n\nPray today.",
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes("/devotionals/reader-test")) return route.fulfill({ json: post });
    if (path.includes("/devotionals")) return route.fulfill({ json: [post] });
    return route.fulfill({ json: [] });
  });
  await page.goto("/devotionals/reader-test");
  await expect(page.locator(".devotionalBody")).toBeVisible();
});

test("a listed word opens its meaning and returns focus when closed", async ({ page }) => {
  const words = page.locator('.devotionalBody [data-reader-word="redemption"]');
  await expect(words).toHaveCount(1); // Only the first use is marked.
  await words.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Redemption" })).toContainText("a price was paid");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(words).toBeFocused();
});

test("any other selected word can be looked up, and a failure can be retried", async ({ page }) => {
  let calls = 0;
  await page.route("https://api.dictionaryapi.dev/**", (route) => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 503, body: "" });
    return route.fulfill({ json: [{ meanings: [{ partOfSpeech: "adjective", definitions: [{ definition: "More well." }] }] }] });
  });
  await page.evaluate(() => {
    const node = [...document.querySelectorAll(".devotionalBody em")].at(-1);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let text;
    while ((text = walker.nextNode())) {
      const start = text.data.indexOf("healthier");
      if (start < 0) continue;
      const range = document.createRange();
      range.setStart(text, start);
      range.setEnd(text, start + 9);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
  });
  await page.getByRole("button", { name: /Meaning of .healthier/ }).click();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("dialog", { name: "Healthier" })).toContainText("More well.");
});

test("quotations become italic and points become headings", async ({ page }) => {
  const quotes = page.locator(".devotionalBody em.readerQuote");
  await expect(quotes).toHaveText(["“I'm fine.”", "“The body becomes stronger as its members become healthier.”"]);
  await expect(quotes.first()).toHaveCSS("font-style", "italic");
  await expect(page.getByRole("heading", { name: /Growing Together/ })).toBeVisible();
  await expect(page.locator(".readerThink")).toHaveCount(1);
});

test("notes and text size are remembered on the device", async ({ page }) => {
  const paragraph = page.locator(".devotionalBody > p").first();
  const before = await paragraph.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  await page.getByRole("button", { name: "Larger text" }).click();
  await page.getByRole("textbox", { name: "My notes" }).fill("Call my friend");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "My notes" })).toHaveValue("Call my friend");
  expect(await paragraph.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(before);
});

test("the verse picture is created at full size", async ({ page }) => {
  await page.getByRole("button", { name: "Verse picture" }).click();
  const picture = page.getByRole("img", { name: /Verse picture/ });
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((node) => node.naturalWidth)).toBe(1080);
  await expect(page.getByRole("link", { name: "Save picture" })).toHaveAttribute("download", "reader-test-verse.png");
});

test("listening reads in order, pauses, and continues from the same place", async ({ page }) => {
  await page.evaluate(() => {
    window.spoken = [];
    let current = null;
    window.finishSentence = () => current?.onend?.();
    window.speechSynthesis.speak = (speech) => { window.spoken.push(speech.text); current = speech; };
    window.speechSynthesis.cancel = () => {};
  });
  const spoken = () => page.evaluate(() => window.spoken);
  await page.getByRole("button", { name: "Listen" }).click();
  await page.evaluate(() => window.finishSentence());
  expect(await spoken()).toEqual(["Reader Test", post.scripture_text]);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator(".readerSpeaking")).toHaveCount(0);
  await page.getByRole("button", { name: "Listen" }).click();
  expect((await spoken()).at(-1)).toBe(post.scripture_text);
  for (let i = 0; i < 6; i += 1) await page.evaluate(() => window.finishSentence());
  expect((await spoken()).join(" | ")).toContain("A.W. Tozer wrote,"); // Initials stay in one sentence.
});
