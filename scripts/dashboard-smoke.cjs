const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const puppeteer = require("../../backend/node_modules/puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 1100 });
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
    ]);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let mode = "normal",
      requests = 0;
    const entries = [];
    let id = 0;
    const add = (kind, data, d, h = 12) =>
      entries.push({
        id: String(++id),
        version: 1,
        kind,
        data,
        occurredAt: new Date(
          new Date().getFullYear(),
          new Date().getMonth(),
          new Date().getDate() - d,
          h,
        ).toISOString(),
        title: "測試紀錄",
        note: "",
        images: [],
      });
    for (let d = 25; d >= 0; d--) {
      if (d === 7) continue;
      add(
        "mood",
        {
          score: 3 + (d % 7),
          scale: 10,
          selfHarmUrge: d === 4 ? 9 : d % 3,
          suicideUrge: d % 4,
          selfHarmed: d === 4,
          emotions: "平靜",
          trigger: "",
        },
        d,
      );
      add(
        "mood",
        {
          score: 8,
          scale: 10,
          selfHarmUrge: 0,
          suicideUrge: 0,
          emotions: "",
          trigger: "",
        },
        d,
        21,
      );
      add("diet", { meal: "lunch", appetite: 4 + (d % 6), food: "午餐" }, d);
      const wake = new Date();
      wake.setDate(wake.getDate() - d);
      wake.setHours(7, 0, 0, 0);
      const bed = new Date(wake.getTime() - (5 + (d % 5)) * 3600000);
      add(
        "sleep",
        {
          bedtime: bed.toISOString(),
          wakeAt: wake.toISOString(),
          quality: 3 + (d % 3),
        },
        d,
      );
      add(
        "medication",
        {
          period: "morning",
          status: d % 3 ? "taken" : "skipped",
          reaction: "",
        },
        d,
      );
      add("body", { metric: "weight", value: 60 + d / 10, unit: "kg" }, d);
    }
    const bedtime = new Date();
    bedtime.setDate(bedtime.getDate() - 1);
    bedtime.setHours(2, 0, 0, 0);
    const lateAt = new Date(bedtime.getTime() - 3600000);
    const nightDate = new Date(bedtime);
    nightDate.setDate(nightDate.getDate() - 1);
    const nightKey = `${nightDate.getFullYear()}-${String(nightDate.getMonth() + 1).padStart(2, "0")}-${String(nightDate.getDate()).padStart(2, "0")}`;
    entries.push({
      id: "late-med",
      version: 1,
      kind: "medication",
      occurredAt: lateAt.toISOString(),
      title: "測試紀錄",
      note: "",
      images: [],
      data: { period: "bedtime", status: "taken", reaction: "" },
    });
    const nightSleep = {
      id: "night-sleep",
      version: 1,
      kind: "sleep",
      occurredAt: bedtime.toISOString(),
      title: "測試紀錄",
      note: "",
      images: [],
      data: {
        bedtime: bedtime.toISOString(),
        wakeAt: new Date(bedtime.getTime() + 8 * 3600000).toISOString(),
        quality: 3,
      },
    };
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (!u.pathname.startsWith("/api/self/")) return r.continue();
      if (u.pathname.endsWith("/auth/me"))
        return r.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            user: { name: "測試使用者", email: "test@example.test" },
          }),
        });
      if (u.pathname.endsWith("/entries")) {
        requests++;
        const limit = Number(u.searchParams.get("limit")),
          p = Number(u.searchParams.get("page"));
        let rows = mode === "empty" ? [] : entries;
        if (u.searchParams.get("kind") === "sleep")
          rows = mode === "empty" ? [] : [nightSleep];
        else if (mode === "sparse")
          rows = [
            entries.find((e) => e.kind === "mood"),
            entries.find((e) => e.id === "late-med"),
          ];
        const from = u.searchParams.get("from"),
          to = u.searchParams.get("to");
        rows = rows.filter(
          (e) => (!from || e.occurredAt >= from) && (!to || e.occurredAt <= to),
        );
        return r.respond({
          status: mode === "error" && limit === 100 ? 500 : 200,
          contentType: "application/json",
          body: JSON.stringify({
            entries: rows.slice((p - 1) * limit, p * limit),
            total: rows.length,
            page: p,
            pages: Math.ceil(rows.length / limit),
            stats: {
              days: 25,
              nextVisit: null,
              moodAverage: 6,
              moodCount: 50,
              sleepAverage: 7,
              sleepCount: 25,
              appetiteAverage: 6.5,
              appetiteCount: 25,
            },
          }),
        });
      }
      return r.respond({
        status: 200,
        contentType: "application/json",
        body: "{}",
      });
    });
    await page.goto("http://127.0.0.1:17347/", { waitUntil: "networkidle0" });
    await page.waitForFunction(() =>
      document.body.innerText.includes("心情趨勢"),
    );
    assert.ok(requests >= 3, "loads more than 100 records across pages");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const out = path.join(os.tmpdir(), "self-dashboard-qa");
    fs.mkdirSync(out, { recursive: true });
    await page.waitForFunction(
      () =>
        document.querySelectorAll("[data-slot=chart] .recharts-surface")
          .length >= 7,
    );
    assert.equal(
      await page.$$eval(".recharts-reference-dot", (els) => els.length),
      0,
      "no detached extrema dots",
    );
    assert.equal(
      await page.$$eval(
        '[aria-label="心情趨勢圖"] .recharts-area',
        (els) => els.length,
      ),
      1,
      "mood shows a min/max band",
    );
    assert.equal(
      await page.$$eval(
        '[aria-label="睡眠時長趨勢圖"] .recharts-area',
        (els) => els.length,
      ),
      0,
      "sleep bars have no background band",
    );
    assert.deepEqual(
      await page.$$eval(
        'section[aria-label="狀態統計與圖表"] [data-slot="card-title"]',
        (els) => els.slice(0, 7).map((e) => e.textContent),
      ),
      [
        "心情趨勢",
        "自傷傾向",
        "自殺傾向",
        "睡眠時長",
        "食慾趨勢",
        "睡眠品質趨勢",
        "用藥紀錄",
      ],
      "requested chart order",
    );
    for (const label of ["自傷傾向趨勢圖", "自殺傾向趨勢圖"]) {
      assert.equal(
        await page.$$eval(
          `[aria-label="${label}"] .recharts-area`,
          (els) => els.length,
        ),
        1,
        "each urge has its own range band",
      );
      assert.equal(
        await page.$$eval(
          `[aria-label="${label}"] .recharts-line`,
          (els) => els.length,
        ),
        1,
        "each urge has one average line",
      );
    }
    const headings = await page.$$eval('[data-slot="card-title"]', (els) =>
      els.map((e) => e.textContent),
    );
    for (const removed of ["分數分布", "心情與食慾波動", "入睡與起床時間"])
      assert.ok(!headings.includes(removed));
    const dot = await page.$(
      '[aria-label="心情趨勢圖"] .recharts-line-dots .recharts-dot',
    );
    const dotBox = await dot.boundingBox();
    await page.mouse.move(
      dotBox.x + dotBox.width / 2,
      dotBox.y + dotBox.height / 2,
    );
    await page.waitForSelector('[data-testid="metric-tooltip-values"]', {
      visible: true,
    });
    assert.deepEqual(
      await page.$$eval('[data-testid="metric-tooltip-values"] dt', (els) =>
        els.map((e) => e.textContent),
      ),
      ["平均", "最低", "最高", "紀錄"],
    );
    await page.mouse.move(0, 0);
    const medicationNav = 'nav[aria-label="用藥紀錄分頁"]';
    await page.waitForSelector(medicationNav);
    assert.equal(
      await page.$eval(medicationNav, (e) => e.getAttribute("data-slot")),
      "pagination",
    );
    const initialUrl = page.url();
    await page.evaluate(() => {
      window.paginationProgress = new MutationObserver((records) => {
        for (const record of records) {
          if ([...record.addedNodes].some((node) => node.id === "nprogress")) {
            window.paginationStartedLoader = true;
          }
        }
      });
      window.paginationProgress.observe(document.body, {
        childList: true,
        subtree: true,
      });
    });
    const active = await page.$eval(
      `${medicationNav} [aria-current="page"]`,
      (e) => e.textContent,
    );
    await page.click(`${medicationNav} [aria-label="上一頁"]`);
    await page.waitForFunction(
      (nav, old) =>
        document.querySelector(`${nav} [aria-current="page"]`)?.textContent !==
        old,
      {},
      medicationNav,
      active,
    );
    await page.click(`${medicationNav} [aria-label="下一頁"]`);
    await page.waitForFunction(
      (nav, expected) =>
        document.querySelector(`${nav} [aria-current="page"]`)?.textContent ===
        expected,
      {},
      medicationNav,
      active,
    );
    await page.click(`${medicationNav} [aria-label="第 1 頁"]`);
    assert.equal(
      await page.$eval(`${medicationNav} [aria-label="上一頁"]`, (e) =>
        e.matches("button:disabled"),
      ),
      true,
    );
    await page.click(`${medicationNav} [aria-label="第 ${active} 頁"]`);
    assert.equal(page.url(), initialUrl);
    assert.equal(
      await page.evaluate(() => {
        window.paginationProgress.disconnect();
        return Boolean(window.paginationStartedLoader);
      }),
      false,
      "pagination must not start nextjs-toploader",
    );
    const qualityPath = await page.$eval(
      '[aria-label="睡眠品質趨勢圖"] .recharts-line-curve',
      (e) => e.getAttribute("d"),
    );
    assert.equal(
      (qualityPath.match(/M/g) || []).length,
      1,
      "sleep quality has no artificial gaps for unlogged dates",
    );
    await page.screenshot({
      path: path.join(out, "desktop.png"),
      fullPage: true,
    });
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent.startsWith("最高"))
        ?.click(),
    );
    await page.waitForSelector('[role="dialog"]');
    assert.match(
      await page.$eval('[role="dialog"]', (e) => e.textContent),
      /對應紀錄/,
    );
    await page.keyboard.press("Escape");
    const before = requests;
    await page.evaluate(() =>
      [...document.querySelectorAll('[role="tab"]')]
        .find((b) => b.textContent === "週")
        ?.click(),
    );
    await page.waitForFunction(() =>
      document.body.innerText.includes("每週（日開始）"),
    );
    assert.equal(requests, before, "aggregation does not reload data");
    await page.setViewport({ width: 390, height: 844 });
    await page.waitForFunction(() =>
      [...document.querySelectorAll("[data-slot=chart]")].every(
        (e) => e.clientWidth < 390,
      ),
    );
    await page.screenshot({
      path: path.join(out, "mobile.png"),
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      "no mobile page overflow",
    );
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.screenshot({ path: path.join(out, "dark.png"), fullPage: true });
    mode = "sparse";
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForFunction(() =>
      document.querySelector('section[aria-label="狀態統計與圖表"] table'),
    );
    const chartTitles = await page.$$eval(
      'section[aria-label="狀態統計與圖表"] [data-slot="card-title"]',
      (els) => els.map((e) => e.textContent),
    );
    assert.ok(
      !chartTitles.includes("身體數據") &&
        !chartTitles.includes("睡眠時長") &&
        !chartTitles.includes("食慾趨勢"),
      "empty charts are hidden",
    );
    const medCell = await page.$(`button[aria-label^="${nightKey} 睡前 "]`);
    assert.ok(
      medCell,
      "sleep evidence from separate context associates late medication with previous night",
    );
    assert.match(
      await medCell.evaluate((e) => e.textContent),
      /翌日 01:00/,
      "actual next-day time is explicitly visible",
    );
    await medCell.click();
    await page.waitForSelector('[role="dialog"]');
    assert.match(
      await page.$eval('[role="dialog"]', (e) => e.textContent),
      /對應睡眠/,
    );
    await page.keyboard.press("Escape");
    mode = "empty";
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForFunction(
      () =>
        !document.querySelector('section[aria-label="狀態統計與圖表"]') &&
        document.body.innerText.includes("這段時間還沒有紀錄"),
    );
    mode = "error";
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForFunction(() =>
      document.body.innerText.includes("暫時無法讀取圖表"),
    );
    mode = "normal";
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent === "重新載入")
        ?.click(),
    );
    await page.waitForFunction(() =>
      document.body.innerText.includes("心情趨勢"),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Dashboard smoke passed: full pagination, desktop/mobile, dialog, period, empty, error/retry, no runtime errors. Screenshots:",
      out,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
