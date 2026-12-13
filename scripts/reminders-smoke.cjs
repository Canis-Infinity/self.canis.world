const assert = require("node:assert/strict");
const puppeteer = require("../../backend/node_modules/puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.setViewport({ width: 390, height: 844 });
    const reminders = new Set(),
      entries = [];
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (!url.pathname.startsWith("/api/self/")) return r.continue();
      const respond = (body) =>
        r.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(body),
        });
      if (url.pathname.endsWith("/auth/me"))
        return respond({
          user: {
            name: "測試",
            email: "test@example.test",
            reminders: [...reminders],
          },
        });
      if (url.pathname.endsWith("/settings/reminders")) {
        const { key, enabled } = JSON.parse(r.postData());
        if (enabled) reminders.add(key);
        else reminders.delete(key);
        return respond({ reminders: [...reminders] });
      }
      if (r.method() === "POST") {
        const entry = JSON.parse(r.postData());
        entries.push(entry);
        return respond({ entry });
      }
      return respond({ entries, pages: 1 });
    });
    const open = () =>
      page.goto("http://127.0.0.1:17347/settings", {
        waitUntil: "networkidle0",
      });
    const click = async (text) =>
      page
        .locator("[data-slot=dialog-content] ::-p-text(" + text + ")")
        .click();
    await open();
    assert.equal(
      await page.$$eval(
        "[role=switch][aria-checked=false]",
        (els) => els.length,
      ),
      9,
    );
    for (const label of [
      "早上用藥",
      "中午用藥",
      "晚上用藥",
      "睡前用藥",
      "飲食紀錄",
      "情緒日誌",
    ]) {
      const selector = '[role=switch][aria-label="' + label + '"]';
      await page.click(selector);
      await page.waitForSelector(selector + "[aria-checked=true]");
    }
    assert.equal(await page.$("[data-slot=dialog-content]"), null);
    await open();
    await click("請確認");
    await page.waitForSelector('[aria-label="用藥時段"] [aria-checked=true]');
    await page.click("label[for=statusskipped]");
    await page.waitForSelector('[aria-label="是否服用"] [aria-checked=true]');
    await click("儲存紀錄");
    await page.waitForFunction(() =>
      document
        .querySelector("[data-slot=dialog-content]")
        ?.textContent.includes("日常提醒"),
    );
    assert.equal(entries[0].data.status, "skipped");
    assert.doesNotMatch(
      await page.$eval("[data-slot=dialog-content]", (el) => el.textContent),
      /請確認/,
    );
    await click("飲食紀錄");
    await page.waitForSelector("#meallateNight");
    await click("取消");
    await click("飲食紀錄");
    await click("宵夜");
    await page.type("[data-slot=dialog-content] textarea", "粥");
    await click("儲存紀錄");
    await page.waitForFunction(() =>
      document
        .querySelector("[data-slot=dialog-content]")
        ?.textContent.includes("日常提醒"),
    );
    assert.equal(entries[1].data.meal, "lateNight");
    await click("稍後再說");
    await open();
    const dialog = await page.$eval(
      "[data-slot=dialog-content]",
      (el) => el.textContent,
    );
    assert.match(dialog, /飲食紀錄/);
    assert.match(dialog, /情緒日誌/);
    assert.doesNotMatch(dialog, /請確認/);
    console.log("Reminder dialog checks passed");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
