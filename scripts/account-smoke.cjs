const assert = require("node:assert/strict");
const puppeteer = require("../../backend/node_modules/puppeteer-core");

async function checkVisibility(page, ids) {
  for (const id of ids) {
    const input = "#" + id;
    const toggle = 'button[aria-controls="' + id + '"]';
    await page.waitForSelector(toggle, { visible: true });
    await page.type(input, "example-input");
    for (const expected of ["text", "password"]) {
      await page.click(toggle);
      await page.waitForFunction(
        (selector, type) => document.querySelector(selector)?.type === type,
        {},
        input,
        expected,
      );
      assert.equal(await page.$eval(input, (el) => el.value), "example-input");
      assert.equal(
        await page.$$eval(
          'input[autocomplete$="-password"][type=text]',
          (els) => els.length,
        ),
        expected === "text" ? 1 : 0,
      );
    }
  }
}
(async () => {
  const browser = await puppeteer.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let user = null;
    const writes = [];
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (!url.pathname.startsWith("/api/self/")) return request.continue();
      const respond = (status, body) =>
        request.respond({
          status,
          contentType: "application/json",
          body: JSON.stringify(body),
        });
      if (url.pathname.endsWith("/auth/me"))
        return respond(user ? 200 : 401, { user });
      writes.push(request.method() + " " + url.pathname);
      if (url.pathname.endsWith("/auth/profile"))
        return respond(200, { name: JSON.parse(request.postData()).name });
      if (url.pathname.endsWith("/auth/password"))
        return respond(200, { ok: true });
      return respond(400, {});
    });
    const open = (path) =>
      page.goto("http://127.0.0.1:17347" + path, { waitUntil: "networkidle0" });
    await page.setViewport({ width: 390, height: 844 });
    await open("/login");
    await checkVisibility(page, ["password"]);
    await open("/register");
    await checkVisibility(page, ["password", "confirmPassword"]);
    user = { name: "測試", email: "test@example.test" };
    await open("/settings");
    await page.locator("::-p-text(帳號設定)").click();
    await page.waitForSelector("#name", { visible: true });
    assert.equal(await page.$("#email"), null);
    assert.doesNotMatch(
      await page.$eval("main", (el) => el.innerText),
      /登入信箱/,
    );
    await checkVisibility(page, [
      "currentPassword",
      "newPassword",
      "confirmPassword",
    ]);
    assert.deepEqual(writes, []);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.setViewport({ width: 1440, height: 1000 });
    await page.type("#name", "者");
    await page.locator("::-p-text(儲存名稱)").click();
    await page.waitForFunction(() =>
      document.body.innerText.includes("測試者"),
    );
    await page.type("#newPassword", "-new");
    await page.locator("::-p-text(更新密碼)").click();
    await page.waitForFunction(() =>
      document.body.innerText.includes("兩次密碼不一致"),
    );
    await page.type("#confirmPassword", "-new");
    await page.locator("::-p-text(更新密碼)").click();
    await page.waitForSelector("#password", { visible: true });
    assert.deepEqual(writes, [
      "PATCH /api/self/auth/profile",
      "POST /api/self/auth/password",
    ]);
    assert.deepEqual(errors, []);
    console.log("Account and password checks passed");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
