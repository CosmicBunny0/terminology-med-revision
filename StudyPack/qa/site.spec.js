// Acceptance tests for StudyPack/site/index.html (build it first: node ../site/build.js)
const { test, expect } = require("@playwright/test");
const path = require("path");
const fs = require("fs");

// BASE_URL=https://terminology-med-revision.vercel.app npx playwright test  -> run against the live site
const URL = process.env.BASE_URL || "file:///" + path.resolve(__dirname, "..", "site", "index.html").replace(/\\/g, "/");
const SHOTS = path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
const CONTENT = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "content", "content.json"), "utf8"));
const LECS = (CONTENT.meta.lectures || []).map(l => l.n);   // the lecture list the site reads (meta.lectures)
// every test that loops over LECS fails first if the list is empty or lost one of L1–L5
const expectLecs = () => expect(LECS, "meta.lectures must hold L1–L5").toEqual(expect.arrayContaining([1, 2, 3, 4, 5]));

function watchErrors(page) {
  const errs = [];
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", e => errs.push(String(e)));
  return errs;
}
async function noOverflow(page, where) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(o.sw, `horizontal overflow on ${where}`).toBe(o.cw);
}

/* ---------- layout: viewports x themes ---------- */
const VIEWPORTS = [[360, 740], [390, 844], [400, 850], [1280, 800]];
for (const scheme of ["light", "dark"]) {
  for (const [w, h] of VIEWPORTS) {
    test(`layout ${w}x${h} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width: w, height: h });
      const errs = watchErrors(page);
      await page.goto(URL + "#home");
      await page.waitForLoadState("networkidle");
      const tag = `${w}x${h}-${scheme}`;
      await noOverflow(page, "home"); await page.screenshot({ path: path.join(SHOTS, `home-${tag}.png`), fullPage: true });

      await page.click('.tab[data-tab="study"]');
      await page.click('button[data-lec="3"]');
      await page.check("#hideM");
      await page.evaluate(() => document.querySelectorAll("details.sec").forEach((d, i) => { if (i < 2) d.open = true; }));
      await page.locator("details.sec .m").first().click();
      await noOverflow(page, "study"); await page.screenshot({ path: path.join(SHOTS, `study-${tag}.png`) });
      await page.evaluate(() => document.querySelectorAll("details.sec").forEach(d => d.open = true));
      await noOverflow(page, "study (all open)");
      await page.click('button[data-lec="2"]');
      await page.evaluate(() => document.querySelectorAll("details.sec").forEach(d => d.open = true));
      await noOverflow(page, "study L2");
      for (const sub of ["look", "trap"]) { await page.click(`button[data-sub="${sub}"]`); await noOverflow(page, "study " + sub); }

      await page.click('.tab[data-tab="cards"]');
      await noOverflow(page, "cards picker"); await page.screenshot({ path: path.join(SHOTS, `cards-pick-${tag}.png`) });
      await page.click("#fcStart");
      await page.keyboard.press("Space");
      await page.waitForTimeout(600);
      await noOverflow(page, "card"); await page.screenshot({ path: path.join(SHOTS, `card-${tag}.png`) });

      await page.click('.tab[data-tab="practice"]');
      if (await page.locator('[data-a="quit"]').count()) { await page.click('[data-a="quit"]'); await page.click('[data-a="again"]').catch(() => {}); }
      await page.click('button[data-mode="spell"]');
      await page.click('[data-a="start"]');
      await page.fill("#tin", "hemorhage");
      await page.press("#tin", "Enter");
      await noOverflow(page, "practice"); await page.screenshot({ path: path.join(SHOTS, `practice-${tag}.png`) });

      await page.click('.tab[data-tab="about"]');
      await page.waitForTimeout(800);
      await noOverflow(page, "about"); await page.screenshot({ path: path.join(SHOTS, `about-${tag}.png`) });
      expect(errs, errs.join("\n")).toEqual([]);
    });
  }
}

/* ---------- flashcards ---------- */
test("flashcards: flip, keys, swipe, again reappears, summary, reload", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  const errs = watchErrors(page);
  await page.goto(URL + "#cards");
  await page.uncheck("#fcShuf");
  await page.click("#fcStart");
  const flip = page.locator("#flip");
  const first = await flip.getAttribute("data-id");
  await page.keyboard.press("Space");
  await expect(flip).toHaveClass(/flipped/);
  await page.keyboard.press("1"); // Again -> 3 cards later
  const seen = [];
  for (let i = 0; i < 3; i++) {
    seen.push(await flip.getAttribute("data-id"));
    await page.keyboard.press("Space");
    if (i === 0) { // swipe right on touch = Got it
      await expect(flip).toHaveClass(/flipped/);
      const b = await page.locator("#flip").boundingBox();
      await page.mouse.move(b.x + 60, b.y + 150); await page.mouse.down();
      await page.mouse.move(b.x + 160, b.y + 150, { steps: 5 }); await page.mouse.move(b.x + 260, b.y + 150, { steps: 5 }); await page.mouse.up();
    } else await page.keyboard.press("3");
  }
  expect(seen).not.toContain(first);
  expect(await flip.getAttribute("data-id")).toBe(first); // the Again card came back
  // swipe left = Again
  await page.keyboard.press("Space");
  await expect(flip).toHaveClass(/flipped/);
  const b = await page.locator("#flip").boundingBox();
  await page.mouse.move(b.x + 300, b.y + 150); await page.mouse.down();
  await page.mouse.move(b.x + 200, b.y + 150, { steps: 5 }); await page.mouse.move(b.x + 80, b.y + 150, { steps: 5 }); await page.mouse.up();
  const st = await page.evaluate(() => window.MT.FC.s.stats);
  expect(st).toEqual({ got: 3, hard: 0, again: 2 });

  // progress survives reload
  const boxesBefore = await page.evaluate(() => window.MT.store.get("boxes", {}));
  expect(boxesBefore[first].b).toBe(1);
  await page.reload();
  const boxesAfter = await page.evaluate(() => window.MT.store.get("boxes", {}));
  expect(boxesAfter).toEqual(boxesBefore);
  await expect(page.locator('[data-a="resume"]')).toBeVisible();
  await expect(page.locator("button[data-weak]")).toContainText("(1)");

  // summary on a small deck: a Again, b Got, c Got, a Got (Hard checked with key 2 once)
  await page.evaluate(() => { const ids = window.MT.CARDS.slice(0, 3).map(c => c.id); window.MT.FC.cfg.shuffle = false; window.MT.FC.begin(ids, "test"); });
  const seq = ["1", "2", "3", "3", "3"]; // a again; b hard (8 later -> end); c got; a got; b got
  for (const k of seq) { await page.keyboard.press("Space"); await page.keyboard.press(k); }
  await expect(page.locator("#sumStats [data-k=got]")).toHaveText("3");
  await expect(page.locator("#sumStats [data-k=hard]")).toHaveText("1");
  await expect(page.locator("#sumStats [data-k=again]")).toHaveText("1");
  await expect(page.locator('[data-a="drill"]')).toContainText("Drill these 2");
  await page.screenshot({ path: path.join(SHOTS, "cards-summary-400.png") });
  expect(errs, errs.join("\n")).toEqual([]);
});

test("works with localStorage throwing", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  const errs = watchErrors(page);
  await page.goto(URL + "#home");
  await expect(page.locator(".hero .word")).toBeVisible();
  await page.click('[data-act="cards"]');
  await page.click("#fcStart");
  await page.keyboard.press("Space"); await page.keyboard.press("3");
  await page.click('.tab[data-tab="practice"]');
  await page.click('[data-a="start"]');
  await expect(page.locator("#qnum")).toContainText("1 /");
  await page.click('.tab[data-tab="study"]');
  expect(await page.locator("tr[data-row]").count()).toBeGreaterThan(0);
  expect(errs, errs.join("\n")).toEqual([]);
});

/* ---------- practice ---------- */
test("practice: 30 quizzes x all modes, MCQs valid; typed answers", async ({ page }) => {
  const errs = watchErrors(page);
  expectLecs();
  await page.goto(URL + "#practice");
  const r = await page.evaluate(LECS => {
    const { makeQuiz, overlap, retryForm } = window.MT, bad = [];
    let mcqs = 0;
    const checkMcq = (q, where) => {
      mcqs++;
      const o = q.options;
      if (o.length !== 4) bad.push(`${where} ${q.id} has ${o.length} options`);
      if (new Set(o.map(x => x.toLowerCase())).size !== o.length) bad.push(`${where} ${q.id} duplicate options`);
      if (o.filter(x => x === q.answer).length !== 1) bad.push(`${where} ${q.id} answer count`);
      if (/^The (prefix|root|suffix) “/.test(q.q)) { const c = o.filter(x => overlap(x, q.answer)).length; if (c !== 1) bad.push(`${where} ${q.id} ${c} options overlap the answer: ${o.join(" | ")}`); }
      const m = /^Which (prefix|root|suffix) means “(.+)”?$/.exec(q.q);
      if (m) { const c = o.filter(p => window.MT.meaningOfPart(p, m[1]) && overlap(window.MT.meaningOfPart(p, m[1]), m[2])).length; if (c !== 1) bad.push(`${where} ${q.id} ${c} parts share the meaning: ${o.join(" | ")}`); }
    };
    for (const mode of ["mixed", "spell", "mcq", "analyze"]) for (let i = 0; i < 30; i++) {
      const qs = makeQuiz(mode, LECS, 40);
      qs.forEach(q => { if (q.type === "mcq") checkMcq(q, mode); const rf = retryForm(q); if (rf.type === "mcq") checkMcq(rf, "retry"); });
    }
    return { bad, mcqs };
  }, LECS);
  expect(r.bad, r.bad.slice(0, 10).join("\n")).toEqual([]);
  expect(r.mcqs).toBeGreaterThan(500);

  const t = await page.evaluate(() => {
    const { QS, checkTyped, firstDiff, genPartQ, CARD } = window.MT;
    const olig = QS.find(q => (q.type === "spell" || q.type === "build") && q.answer.includes("oliguria"));
    const hem = QS.find(q => (q.type === "spell" || q.type === "build") && q.answer[0] === "hemorrhage");
    const one = genPartQ(CARD["r:num:mon/o"]);
    return { o1: checkTyped(olig, "Oligouria"), o2: checkTyped(olig, "oliguria"), o3: checkTyped(olig, " Olig-uria "),
      h: checkTyped(hem, "hemorhage"), hd: firstDiff("hemorrhage", "hemorhage"),
      uni: checkTyped(one, "uni"), mono: checkTyped(one, "mon/o"), mono2: checkTyped(one, "mono"), di: checkTyped(one, "di") };
  });
  expect(t).toEqual({ o1: true, o2: true, o3: true, h: false, hd: 4, uni: true, mono: true, mono2: true, di: false });

  // same through the UI
  await page.evaluate(() => {
    const { QS, PR, genPartQ, CARD } = window.MT;
    PR.begin([QS.find(q => q.answer && q.answer[0] === "hemorrhage"), genPartQ(CARD["r:num:mon/o"])], "ui");
  });
  await page.fill("#tin", "hemorhage"); await page.press("#tin", "Enter");
  await expect(page.locator(".fb.no")).toBeVisible();
  await expect(page.locator(".diff")).toHaveAttribute("data-diff", "4");
  await expect(page.locator(".diff mark")).toHaveText("r");
  await page.click("#next");
  await page.fill("#tin", "uni"); await page.press("#tin", "Enter");
  await expect(page.locator(".fb.ok")).toBeVisible();
  await page.click("#next");
  await expect(page.locator("h2")).toContainText("Score: 1 / 2");
  await page.click('[data-a="retry"]');
  await expect(page.locator("#qnum")).toContainText("1 / 1");
  // analyse mode: reveal + self grade, missed term comes back
  await page.evaluate(() => window.MT.PR.start({ mode: "analyze", lecs: [4], n: 3 }));
  await page.click('[data-a="reveal"]');
  await expect(page.locator(".ptable")).toBeVisible();
  await page.click('[data-self="0"]');
  await expect(page.locator("#qnum")).toContainText("/ 4");
  expect(errs, errs.join("\n")).toEqual([]);
});

/* ---------- study completeness ---------- */
test("every content.json row appears in Study", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#study");
  let total = 0;
  for (const l of LECS) {
    await page.click(`button[data-lec="${l}"]`);
    for (const s of CONTENT.sections.filter(x => x.lec === l)) {
      const n = await page.locator(`tr[data-row="${s.id}"]`).count();
      expect(n, `section ${s.id}`).toBe(s.rows.length);
      total += n;
    }
    if (l === 2) {
      expect(await page.locator("tr[data-pron]").count()).toBe(CONTENT.pronunciation.length);
      expect(await page.locator("tr[data-plural]").count()).toBe(CONTENT.plurals.length);
    }
  }
  expect(total).toBe(CONTENT.sections.reduce((a, s) => a + s.rows.length, 0));
});

/* ---------- regressions (bugs fixed 2026-10-24) ---------- */
const KIND_OF = {};
CONTENT.sections.forEach(s => s.rows.forEach(r => [r.part, ...r.alts].forEach(f => { KIND_OF[f.toLowerCase()] = KIND_OF[f.toLowerCase()] || s.kind; })));

test("look-alikes: every part has the colour of its own table (prefixes were green)", async ({ page }) => {
  await page.goto(URL + "#study");
  await page.click('button[data-sub="look"]');
  const cells = await page.$$eval("td.c-part", tds => tds.map(td => ({ text: td.innerText.replace(/\s+/g, ""), cls: [...td.querySelectorAll(".hl")].map(e => e.className) })));
  const rows = CONTENT.lookalikes.flatMap(g => g.rows);
  expect(cells.length).toBe(rows.length);
  const bad = [];
  rows.forEach((r, i) => {
    const want = KIND_OF[r.part.split(/,\s*/)[0].toLowerCase()];
    if (want && cells[i].cls.some(c => !c.includes("k-vowel") && !c.includes("k-" + want))) bad.push(`${r.part}: want ${want}, got ${cells[i].cls}`);
  });
  expect(bad, bad.join("\n")).toEqual([]);
  // spot checks that were wrong before
  for (const p of ["dia", "hyper-", "mon/o", "pre-"]) expect(KIND_OF[p]).toBe("prefix");
});

test("practice: lengths 15/25/40/60; exact count, or a clear message when fewer exist", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#practice");
  await expect(page.locator("button[data-n]")).toHaveText(["15", "25", "40", "60"]);
  const pick = async (lec, n) => {
    await page.evaluate(() => { window.MT.PR.run = null; }); await page.click('.tab[data-tab="home"]'); await page.click('.tab[data-tab="practice"]');
    await page.click('button[data-mode="mixed"]');
    await page.click(`button[data-n="${n}"]`);   // before the lectures: a length larger than the narrowed pool is disabled
    for (const x of LECS) { const on = await page.getAttribute(`#v-practice button[data-lec="${x}"]`, "aria-pressed") === "true"; if (on !== (x === lec)) await page.click(`#v-practice button[data-lec="${x}"]`); }
    await page.click('[data-a="start"]');
  };
  await pick(3, 15);
  await expect(page.locator("#qnum")).toHaveText("1 / 15");
  await expect(page.locator("#shortMsg")).toHaveCount(0);
  await pick(1, 60); // L1 has fewer than 60
  // "Mixed" is now All levels · All types (the bank); every question it has for L1, nothing from other lectures
  const have = await page.evaluate(() => window.MT.PR.run.qs.length);
  expect(have).toBeLessThan(60);
  expect(have).toBeLessThanOrEqual(await page.evaluate(() => window.MT.prCount("all", "all", [1])));
  expect(await page.evaluate(() => window.MT.PR.run.qs.every(q => q.lec === 1))).toBe(true);
  await expect(page.locator("#qnum")).toHaveText(`1 / ${have}`);
  await expect(page.locator("#shortMsg")).toContainText(`Only ${have} questions`);
  // an old saved length (10) maps to a valid option
  await page.evaluate(() => localStorage.setItem("mt:prCfg", JSON.stringify({ mode: "mixed", lecs: [3], n: 10 })));
  await page.reload();
  await expect(page.locator('button[data-n="15"]')).toHaveAttribute("aria-pressed", "true");
});

test("flashcards: a swipe right after flipping (mid-animation) still grades", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL + "#cards");
  await page.click("#fcStart");
  const flip = page.locator("#flip");
  for (let i = 0; i < 5; i++) {
    const before = await page.evaluate(() => ({ ...window.MT.FC.s.stats }));
    await page.keyboard.press("Space");
    const b = await flip.boundingBox(); // no wait for the 0.45 s rotation
    await page.mouse.move(b.x + b.width - 40, b.y + 120); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + 120, { steps: 4 }); await page.mouse.move(b.x + 30, b.y + 120, { steps: 4 }); await page.mouse.up();
    await expect.poll(() => page.evaluate(() => window.MT.FC.s.stats.again)).toBe(before.again + 1);
  }
});

test("share: live SITE_URL, no placeholder, link is a 44px tap target", async ({ page }) => {
  await page.goto(URL + "#about");
  await page.click('.tab[data-tab="about"]');
  expect(await page.content()).not.toContain("example.com");
  await expect(page.locator("#siteLink")).toHaveAttribute("href", "https://terminology-med-revision.vercel.app");
  const b = await page.locator("#siteLink").boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(44);
});

test("no failed network requests (favicon.ico was a 404 on Vercel)", async ({ page }) => {
  const bad = [];
  page.on("response", r => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  page.on("requestfailed", r => { if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) bad.push("failed " + r.url()); }); // font CDN timeouts = local network, not the site
  await page.goto(URL + "#home", { waitUntil: "networkidle" });
  for (const tab of ["study", "cards", "practice", "about"]) await page.click(`.tab[data-tab="${tab}"]`);
  await page.waitForLoadState("networkidle");
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
  expect(bad, bad.join("\n")).toEqual([]);
});

/* ---------- Phase 3: exam levels at phone width ---------- */
for (const level of ["easy", "medium", "hard", "max", "mix"]) {
  test(`level ${level}: runs end to end at 390px, ramp easy→hard, no overflow`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errs = watchErrors(page);
    await page.goto(URL + "#practice");
    await page.click(`button[data-mode="${level}"]`);
    await page.click('button[data-n="25"]');
    await page.click('[data-a="start"]');
    const diffs = await page.evaluate(() => window.MT.PR.run.qs.map(q => q.difficulty));
    expect(diffs.length).toBeGreaterThanOrEqual(level === "max" ? 20 : 25);
    const order = ["easy", "medium", "hard", "max"];
    for (let i = 1; i < diffs.length; i++) expect(order.indexOf(diffs[i])).toBeGreaterThanOrEqual(order.indexOf(diffs[i - 1]));
    if (level !== "mix") expect(new Set(diffs)).toEqual(new Set([level]));
    for (let i = 0; i < diffs.length; i++) {
      await expect(page.locator("#qnum")).toContainText(`${i + 1} /`);
      if (await page.locator(".opt").count()) await page.locator(".opt").first().click();
      else { await page.locator("#tform input").first().fill("test"); await page.locator("#tform button").click(); }
      await expect(page.locator("#fbox .fb")).toBeVisible();
      await noOverflow(page, `${level} q${i + 1}`);
      if (i === 2) await page.screenshot({ path: path.join(SHOTS, `level-${level}-390.png`), fullPage: true });
      await page.click("#next");
    }
    await expect(page.locator("h2")).toContainText("Score:");
    await noOverflow(page, `${level} results`);
    expect(errs, errs.join("\n")).toEqual([]);
  });
}

test("partial marks: analysis + two blanks, Arabic feedback RTL with hyphen runs isolated", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errs = watchErrors(page);
  await page.goto(URL + "#practice");
  await page.evaluate(() => {
    const { BANK, PR } = window.MT;
    const an = BANK.Q.find(q => q.kind === "analyze" && q.fields.filter(f => "accept_part" in f).length >= 2);
    const t2 = BANK.Q.find(q => q.kind === "typed2");
    PR.begin([an, t2].map(q => ({ ...q, bank: true })), "partial");
  });
  // analysis: first part right, everything else wrong
  const an = await page.evaluate(() => window.MT.PR.run.qs[0]);
  let done = false;
  for (let i = 0; i < an.fields.length; i++) {
    const f = an.fields[i];
    if (!("accept_part" in f) || done) continue;
    await page.fill(`#f${i}p`, f.accept_part[0]); await page.fill(`#f${i}m`, f.accept_meaning[0] || ""); done = true;
  }
  await page.locator("#tform button").click();
  await expect(page.locator(".fb.half .marks")).toContainText(`/ ${an.fields.length} marks`);
  await expect(page.locator(".fb .verdict")).toContainText("Partly right");
  await expect(page.locator(".fieldres tr")).toHaveCount(an.fields.length);
  const ar = page.locator(".fb .ar[dir=rtl]").first();
  await expect(ar).toBeVisible();
  await noOverflow(page, "analysis feedback");
  await page.screenshot({ path: path.join(SHOTS, "partial-analysis-390.png"), fullPage: true });
  await page.click("#next");
  // two blanks: first right, second wrong
  const t2 = await page.evaluate(() => window.MT.PR.run.qs[1]);
  await page.fill("#b0", t2.blanks[0].answer); await page.fill("#b1", "pain");
  await page.locator("#tform button").click();
  await expect(page.locator(".fb .marks")).toContainText("1 / 2 marks");
  await page.screenshot({ path: path.join(SHOTS, "partial-typed2-390.png"), fullPage: true });
  await page.click("#next");
  await expect(page.locator("h2")).toContainText(/Score: \d+ \/ \d+/);
  // bidi: a leading/trailing hyphen stays inside the LTR run
  const b = await page.evaluate(() => [window.MT.bidi("-ist في الآخر = شخص"), window.MT.bidi("hypo- يعني تحت"), window.MT.bidi('"a&b"')]);
  expect(b[0]).toContain('<bdi dir="ltr">-ist</bdi>');
  expect(b[1]).toContain('<bdi dir="ltr">hypo-</bdi>');
  expect(b[2]).toContain("&amp;");
  expect(errs, errs.join("\n")).toEqual([]);
});

/* ---------- saved progress survives new lectures ---------- */
// fixtures/saved-progress-v1.json = localStorage in the format of main @ 2475c88; "expected" was recorded on that build
test("saved progress (current format) loads unchanged: card ids, L1–L5 mastery, weak cards, resume", async ({ page }) => {
  const errs = watchErrors(page);
  const FX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "saved-progress-v1.json"), "utf8"));
  await page.goto(URL + "#home");
  await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem("mt:" + k, JSON.stringify(v)); }, FX.state);
  await page.reload();
  const got = await page.evaluate(ids => {
    const bx = window.MT.store.get("boxes", {});
    return {
      missing: ids.filter(id => !window.MT.CARD[id]),
      mastery: Object.fromEntries([...document.querySelectorAll('[role="meter"]')].map(m => [m.getAttribute("aria-label"), +m.getAttribute("aria-valuenow")])),
      resume: document.querySelector('[data-act="resume"]')?.textContent.trim() ?? null,
      weak: Object.keys(bx).filter(id => window.MT.CARD[id] && bx[id].b <= 2).length,
    };
  }, [...Object.keys(FX.state.boxes), ...FX.state.session.ids]);
  expect(got.missing, "saved card ids that no longer exist").toEqual([]);
  for (const [label, v] of Object.entries(FX.expected.mastery)) expect(got.mastery[label], label).toBe(v);
  expect(got.resume).toBe(FX.expected.resume);
  expect(got.weak).toBe(FX.expected.weak);
  await page.click('[data-act="resume"]');
  await expect(page.locator("#flip")).toBeVisible();
  expect(errs, errs.join("\n")).toEqual([]);
});

/* ---------- L06+ specialty tables (Specialty | Scope of practice | Specialist) ---------- */
test("specialties: every row in Study, flashcards both ways, Arabic feedback RTL at 375px", async ({ page }) => {
  const SP = CONTENT.specialties || [];
  expect(SP.length, "content.json must hold the L06 specialty rows").toBeGreaterThan(0);
  await page.setViewportSize({ width: 375, height: 812 });
  const errs = watchErrors(page);
  await page.goto(URL + "#study");
  for (const l of [...new Set(SP.map(s => s.lec))]) {
    await page.click(`button[data-lec="${l}"]`);
    await page.click('details[data-sec="specialties"] summary');
    await expect(page.locator("tr[data-sp]")).toHaveCount(SP.filter(s => s.lec === l).length);
    await noOverflow(page, `L${l} specialty table`);
  }
  await page.screenshot({ path: path.join(SHOTS, "specialties-375.png"), fullPage: false });
  // flashcards: specialty -> scope + specialist, and scope -> specialty
  const sp = SP[0];
  for (const dir of ["p2m", "m2p"]) {
    await page.goto(URL + "#cards");
    await page.evaluate(([id, dir]) => { const { FC } = window.MT; FC.cfg = { ...FC.cfg, dir, shuffle: false }; FC.begin([id], "sp"); }, [sp.id, dir]);
    await expect(page.locator("#flip .front")).toContainText(dir === "p2m" ? sp.specialty : sp.scope);
    await page.click("#flip");
    await expect(page.locator("#flip .back")).toContainText(sp.specialist);
    await noOverflow(page, `specialty card ${dir}`);
  }
  // a wrong specialist typed in: Arabic feedback is RTL and the English names sit in LTR isolates
  await page.goto(URL + "#practice");
  const q = await page.evaluate(() => { const { BANK, PR } = window.MT; const q = BANK.Q.find(x => x.kind === "typed" && x.tests.some(t => t.startsWith("sp:")) && x.pattern === "P6");
    PR.begin([{ ...q, bank: true }], "sp"); return q; });
  await page.fill("#tin", Object.keys(q.errorMap)[0]);
  await page.locator("#tform button").click();
  const ar = page.locator(".fb .ar[dir=rtl]").first();
  await expect(ar).toBeVisible();
  expect(await ar.locator("bdi[dir=ltr]").count()).toBeGreaterThan(1);
  await noOverflow(page, "specialty feedback");
  await page.screenshot({ path: path.join(SHOTS, "specialty-feedback-375.png"), fullPage: false });
  expect(errs, errs.join("\n")).toEqual([]);
});

test("glossary: every L07 row in Study, flashcards both ways, other-row answer named, ';' meaning in one LTR run at 375px", async ({ page }) => {
  const GL = CONTENT.glossary || [];
  expect(GL.length, "content.json must hold the L07 glossary rows").toBeGreaterThan(0);
  await page.setViewportSize({ width: 375, height: 812 });
  const errs = watchErrors(page);
  await page.goto(URL + "#study");
  for (const l of [...new Set(GL.map(g => g.lec))]) {
    await page.click(`button[data-lec="${l}"]`);
    for (const t of [...new Set(GL.filter(g => g.lec === l).map(g => g.table))]) {
      await page.click(`details[data-sec="gl-${t}"] summary`);
      await expect(page.locator(`tr[data-gl="${t}"]`)).toHaveCount(GL.filter(g => g.lec === l && g.table === t).length);
      await noOverflow(page, `L${l} ${t} table`);
      if (t !== "idiom") await page.click(`details[data-sec="gl-${t}"] summary`);   // collapse, so the next summary is not under the sticky header
    }
  }
  await page.screenshot({ path: path.join(SHOTS, "glossary-375.png"), fullPage: false });
  // flashcards: one row of each table, term -> meaning and meaning -> term
  for (const g of [...new Map(GL.map(g => [g.table, g])).values()]) {
    for (const dir of ["p2m", "m2p"]) {
      await page.goto(URL + "#cards");
      await page.evaluate(([id, dir]) => { const { FC } = window.MT; FC.cfg = { ...FC.cfg, dir, shuffle: false }; FC.begin([id], "gl"); }, [g.id, dir]);
      await expect(page.locator("#flip .front")).toContainText(dir === "p2m" ? g.term : g.meaning);
      await page.click("#flip");
      await expect(page.locator("#flip .back")).toContainText(dir === "p2m" ? g.meaning : g.term);
      await noOverflow(page, `${g.table} card ${dir}`);
    }
  }
  // a different row's term typed in: the feedback names that row, and a meaning with ";" stays one LTR run
  await page.goto(URL + "#practice");
  const q = await page.evaluate(() => { const { BANK, PR } = window.MT; const q = BANK.Q.find(x => x.kind === "typed" && x.tpl === "GLd:0" && x.term === "Acute");
    PR.begin([{ ...q, bank: true }], "gl"); return q; });
  await page.fill("#tin", "sign");
  await page.locator("#tform button").click();
  const ar = page.locator(".fb .ar[dir=rtl]").first();
  await expect(page.locator(".fb .ecode")).toContainText("E1 · لخبطة مع صف تاني في الجدول");
  await expect(ar).toContainText("Sign");
  await expect(ar).toContainText("Acute");
  const runs = await ar.locator("bdi[dir=ltr]").allTextContents();
  expect(runs.some(r => r.includes("A mark; objective evidence")), runs.join(" | ")).toBe(true);
  await noOverflow(page, "glossary feedback");
  await page.screenshot({ path: path.join(SHOTS, "glossary-feedback-375.png"), fullPage: false });
  expect(errs, errs.join("\n")).toEqual([]);
});

/* ---------- lecture range label + stable PDF name ---------- */
test("title and header show the lecture range from meta.lectures; PDF link is the stable name", async ({ page }) => {
  expectLecs();
  const range = `L${Math.min(...LECS)}–L${Math.max(...LECS)}`;
  await page.goto(URL + "#about");
  await expect(page).toHaveTitle(`MedTerm ${range}`);
  await expect(page.locator(".brand")).toHaveText(`MedTerm ${range}`);
  await expect(page.locator('a[href="./MedTerm-Study-Pack.pdf"]')).toHaveCount(1);
  expect(await page.content()).not.toContain("L1–L5");
  // the old file name stays as an identical copy for links students already saved
  const site = path.join(__dirname, "..", "site");
  const cur = fs.readFileSync(path.join(site, "MedTerm-Study-Pack.pdf"));
  expect(cur.equals(fs.readFileSync(path.join(site, "MedTerm_L1-L5_StudyPack.pdf"))), "legacy PDF copy differs").toBe(true);
  expect(cur.equals(fs.readFileSync(path.join(__dirname, "..", "pdf", "MedTerm-Study-Pack.pdf"))), "site PDF differs from pdf/").toBe(true);
});

/* ---------- 12-lecture pickers, motion, saved settings (feat/ui-refresh) ---------- */
const MAXL = Math.max(...LECS);
const pressedLecs = (page, v) => page.evaluate(v => [...document.querySelectorAll(`${v} .lgrid [aria-pressed="true"]`)].map(b => +b.dataset.lec), v);
const startVisible = (page, sel) => page.evaluate(s => {
  const b = document.querySelector(s).getBoundingClientRect(), bar = document.querySelector(".tabs").getBoundingClientRect();
  return scrollY === 0 && b.top >= 0 && b.bottom <= bar.top;
}, sel);
async function answerFirstMcq(page, right) {
  await page.evaluate(() => { let q; do { window.MT.PR.start({ mode: "easy", lecs: [1, 2, 3], n: 15 }); q = window.MT.PR.run.qs[0]; } while (q.kind !== "mcq"); });
  const k = await page.evaluate(r => { const q = window.MT.PR.run.qs[0]; return q.options.findIndex(o => (o === q.key) === r); }, right);
  await page.click(`.opt[data-o="${k}"]`);
}

test("lectures: numeric order and range labels (L1–L5, L7) in selections, summaries and quiz labels", async ({ page }) => {
  expect(LECS, "these checks use L1–L12").toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
  const errs = watchErrors(page);
  await page.goto(URL + "#practice");
  expect(await page.evaluate(() => [[1, 2, 3, 4, 5, 7], [4, 3], [10, 2, 1, 11, 12], [9], []].map(window.MT.lecRange)))
    .toEqual(["L1–L5, L7", "L3, L4", "L1, L2, L10–L12", "L9", ""]);
  await page.click('#v-practice [data-preset="clear"]');
  for (const l of [10, 2, 7, 1, 12, 3, 5, 4, 11]) await page.click(`#v-practice [data-lec="${l}"]`);
  expect(await page.evaluate(() => window.MT.PR.cfg.lecs)).toEqual([1, 2, 3, 4, 5, 7, 10, 11, 12]);
  expect(await pressedLecs(page, "#v-practice")).toEqual([1, 2, 3, 4, 5, 7, 10, 11, 12]);
  await expect(page.locator("#v-practice .startbar .sum")).toContainText("L1–L5, L7, L10–L12");
  await page.click('#v-practice [data-a="start"]');
  await expect(page.locator("#v-practice .row .muted").first()).toContainText("L1–L5, L7, L10–L12");
  await page.click('.tab[data-tab="cards"]');
  await page.click('#v-cards [data-preset="clear"]');
  for (const l of [11, 2, 1]) await page.click(`#v-cards [data-lec="${l}"]`);
  expect(await page.evaluate(() => window.MT.FC.cfg.lecs)).toEqual([1, 2, 11]);
  await page.click("#fcStart");
  await expect(page.locator("#v-cards .row .muted").first()).toContainText("L1, L2, L11");
  expect(errs, errs.join("\n")).toEqual([]);
});

test("quick picks select exactly their lectures; a tile tap toggles only that lecture", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#practice");
  // fresh student: Practice starts on All, so "all except L7" is one tap
  await page.click('#v-practice [data-lec="7"]');
  expect(await pressedLecs(page, "#v-practice")).toEqual(LECS.filter(l => l !== 7));
  const picks = [["all", LECS], ["early", LECS.filter(l => l <= 5)], ["late", LECS.filter(l => l > 5)], ["clear", []]];
  for (const v of ["#v-practice", "#v-cards"]) {
    await page.click(`.tab[data-tab="${v.slice(3)}"]`);
    await expect(page.locator(`${v} .presets .chip`)).toHaveText(["All", "L1–L5", `L6–L${MAXL}`, "Clear"]);
    for (const [k, want] of picks) {
      await page.click(`${v} [data-preset="${k}"]`);
      expect(await pressedLecs(page, v), `${v} ${k}`).toEqual(want);
      if (k !== "clear") await expect(page.locator(`${v} [data-preset="${k}"]`)).toHaveAttribute("aria-pressed", "true");
    }
    await expect(page.locator(`${v} [data-preset="clear"]`)).toBeDisabled();
    await expect(page.locator(`${v} [data-a="start"]`)).toBeDisabled();
    await page.click(`${v} [data-preset="all"]`);
    await page.click(`${v} [data-lec="3"]`); await page.click(`${v} [data-lec="3"]`);   // off, then on again
    expect(await pressedLecs(page, v)).toEqual(LECS);
    await page.click(`${v} [data-lec="7"]`);
    expect(await pressedLecs(page, v)).toEqual(LECS.filter(l => l !== 7));
    await expect(page.locator(`${v} [data-preset="all"]`)).toHaveAttribute("aria-pressed", "false");
  }
});

test("360x740: Start visible without scrolling on both setup screens; L9-only practice in 4 taps", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL + "#home");
  await page.click('.tab[data-tab="cards"]');
  expect(await startVisible(page, "#fcStart"), "flashcards Start").toBe(true);
  await page.click('.tab[data-tab="practice"]');                                   // tap 1
  expect(await startVisible(page, '#v-practice [data-a="start"]'), "practice Start").toBe(true);
  await page.click('#v-practice [data-preset="clear"]');                          // tap 2
  await page.click('#v-practice [data-lec="9"]');                                 // tap 3
  expect(await startVisible(page, '#v-practice [data-a="start"]'), "Start after picking L9").toBe(true);
  await page.click('#v-practice [data-a="start"]');                               // tap 4
  expect(await page.evaluate(() => [window.MT.PR.cfg.lecs, window.MT.PR.run.qs.every(q => q.lec === 9)])).toEqual([[9], true]);
});

test("a11y: labelled toggle tiles keep keyboard focus; Study prev/next; mastery tiles; verdict is an SVG icon + word", async ({ page }) => {
  expectLecs();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL + "#practice");
  await expect(page.locator("#v-practice .lgrid")).toHaveAttribute("aria-label", "Lectures");
  await expect(page.locator("#v-practice .presets")).toHaveAttribute("aria-label", "Quick picks");
  const t9 = page.locator('#v-practice [data-lec="9"]');
  await expect(t9).toHaveAttribute("aria-label", /^Lecture 9: \S/);
  await expect(t9).toHaveAttribute("aria-pressed", "true");
  await t9.focus(); await page.keyboard.press("Space");
  await expect(t9).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(":focus")).toHaveAttribute("data-lec", "9");          // focus survived the re-render
  await page.keyboard.press("Enter");
  await expect(t9).toHaveAttribute("aria-pressed", "true");
  await page.click('.tab[data-tab="study"]');
  await page.click('#v-study [data-lec="5"]');
  await expect(page.locator('#v-study [data-lec="5"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#v-study [data-step="-1"]')).toHaveAttribute("aria-label", "Previous lecture");
  await page.focus('#v-study [data-step="1"]'); await page.keyboard.press("Enter");
  await expect(page.locator("#v-study .lecnav b")).toHaveText("L6");
  await expect(page.locator(":focus")).toHaveAttribute("data-step", "1");
  await page.click(`#v-study [data-lec="${MAXL}"]`);
  await expect(page.locator('#v-study [data-step="1"]')).toBeDisabled();
  await page.click('.tab[data-tab="home"]');
  await expect(page.locator('#v-home [data-study="4"]')).toHaveAttribute("aria-label", /^Lecture 4: \d+% mastery/);
  await page.click('#v-home [data-study="4"]');
  await expect(page.locator("#v-study .lecnav b")).toHaveText("L4");
  await page.click('.tab[data-tab="practice"]');
  await answerFirstMcq(page, false);
  await expect(page.locator(".fb .verdict")).toHaveText("Not quite");
  await expect(page.locator(".fb .verdict svg")).toHaveAttribute("aria-hidden", "true");
  expect(await page.locator(".fb").textContent()).not.toMatch(/[✅❌◐✓✗]/u);
});

test("reduced motion: no animation or transition runs (and motion does run without it)", async ({ browser }) => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const ctx = await browser.newContext({ reducedMotion, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const running = () => page.evaluate(() => document.getAnimations().length);
    await page.goto(URL + "#home");
    const home = await running();
    if (reducedMotion === "no-preference") {   // control: the same elements do carry motion without the preference (computed style: no timing race)
      expect(await page.evaluate(() => getComputedStyle(document.querySelector(".hero.enter .word .hl")).animationName), "Home entrance").toBe("rise");
      await page.click('.tab[data-tab="cards"]'); await page.click("#fcStart");
      expect(await page.evaluate(() => getComputedStyle(document.querySelector(".flip-in")).transitionDuration), "card flip").toBe("0.28s");
      await ctx.close(); continue;
    }
    expect(home, "Home").toBe(0);
    await page.click('.tab[data-tab="cards"]'); await page.click("#fcStart");
    await page.click("#flip");
    expect(await running(), "flip / progress").toBe(0);
    expect(await page.evaluate(() => [".flip-in", ".btn", ".prog i"].map(s => getComputedStyle(document.querySelector(s)).transitionDuration))).toEqual(["0s", "0s", "0s"]);
    await page.click('.tab[data-tab="practice"]');
    await answerFirstMcq(page, false);
    expect(await running(), "answer feedback").toBe(0);
    await ctx.close();
  }
});

test("saved fcCfg, prCfg and studyLec still load and win over the new defaults", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#home");
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("mt:fcCfg", JSON.stringify({ lecs: [3, 4, 5], kinds: ["prefix", "root", "suffix"], weak: false, dir: "m2p", shuffle: false }));
    localStorage.setItem("mt:prCfg", JSON.stringify({ mode: "spell", lecs: [2, 10], n: 20 }));
    localStorage.setItem("mt:studyLec", "3");
  });
  await page.reload();
  await page.click('.tab[data-tab="study"]');
  await expect(page.locator("#v-study .lecnav b")).toHaveText("L3");
  await page.click('.tab[data-tab="cards"]');
  expect(await pressedLecs(page, "#v-cards")).toEqual([3, 4, 5]);
  expect(await page.$$eval('#v-cards [data-kind][aria-pressed="true"]', bs => bs.map(b => b.dataset.kind))).toEqual(["prefix", "root", "suffix"]);
  await expect(page.locator('#v-cards [data-dir="m2p"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#fcShuf")).not.toBeChecked();
  await expect(page.locator("#v-cards .startbar .sum")).toContainText("L3–L5");
  await page.click('.tab[data-tab="practice"]');
  expect(await pressedLecs(page, "#v-practice")).toEqual([2, 10]);
  await expect(page.locator('#v-practice [data-mode="spell"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#v-practice [data-n="25"]')).toHaveAttribute("aria-pressed", "true");   // old 20 maps up, as before
  await expect(page.locator("#v-practice .startbar .sum")).toContainText("L2, L10");
  // a fresh student gets the new defaults
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.click('.tab[data-tab="study"]');
  await expect(page.locator("#v-study .lecnav b")).toHaveText(`L${MAXL}`);
  await page.click('.tab[data-tab="cards"]');
  expect(await pressedLecs(page, "#v-cards")).toEqual(LECS.filter(l => l > 5));
  await page.click('.tab[data-tab="practice"]');
  expect(await pressedLecs(page, "#v-practice")).toEqual(LECS);
});

test("offline: no requests beyond fonts + QR script, and the site works with every request blocked", async ({ page }) => {
  test.skip(!!process.env.BASE_URL, "file:// only");
  const hosts = new Set(), errs = [];
  await page.route(/^https?:/, r => { hosts.add(r.request().url().split("/")[2]); return r.abort(); });
  page.on("pageerror", e => errs.push(String(e)));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL + "#home");
  await page.click('.tab[data-tab="practice"]');
  await page.click('#v-practice [data-preset="clear"]'); await page.click('#v-practice [data-lec="9"]'); await page.click('#v-practice [data-a="start"]');
  await expect(page.locator("#qnum")).toBeVisible();
  await page.click('.tab[data-tab="cards"]'); await page.click("#fcStart"); await page.click("#flip"); await page.click('[data-g="got"]');
  await page.click('.tab[data-tab="study"]'); await page.click('#v-study [data-step="-1"]');
  await page.click('.tab[data-tab="about"]');
  await expect(page.locator("#qr")).toHaveText("QR needs internet");
  expect([...hosts].filter(h => !["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com"].includes(h)), "new hosts").toEqual([]);
  expect(errs, errs.join("\n")).toEqual([]);
});

test("360x740: no setup control hides under the pinned Start bar; scrolled down, every control clears it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL + "#home");
  const layout = () => page.evaluate(() => {
    const v = document.querySelector(".view.on"), bar = v.querySelector(".startbar").getBoundingClientRect(), tabs = document.querySelector(".tabs").getBoundingClientRect();
    const ctl = [...v.querySelectorAll("button, input, label.toggle")].filter(e => !e.closest(".startbar") && e.getClientRects().length)
      .map(e => { const r = e.getBoundingClientRect(); return { name: (e.textContent || e.id).trim().slice(0, 20), top: r.top, bottom: r.bottom }; });
    return { barTop: bar.top, barBottom: bar.bottom, tabsTop: tabs.top, ctl, scrollable: document.documentElement.scrollHeight > innerHeight };
  });
  for (const view of ["practice", "cards"]) {
    await page.click(`.tab[data-tab="${view}"]`);
    let L = await layout();
    expect(L.barBottom, `${view}: bar sits on the tab bar`).toBeLessThanOrEqual(L.tabsTop + 0.5);
    // at the top: nothing is cut in half by the bar's edge
    expect(L.ctl.filter(c => c.top < L.barTop && c.bottom > L.barTop).map(c => c.name), `${view}: controls cut by the bar`).toEqual([]);
    if (view === "practice") expect(L.ctl.filter(c => c.bottom > L.barTop).map(c => c.name), "practice: every control visible without scrolling").toEqual([]);
    else if (L.ctl.some(c => c.bottom > L.barTop)) expect(L.scrollable, `${view}: hidden controls must be reachable by scrolling`).toBe(true);
    // scrolled to the end: the last control fully clears the bar
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    L = await layout();
    expect(L.ctl.filter(c => c.bottom > L.barTop).map(c => c.name), `${view}: controls still under the bar at the bottom`).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});

/* ---------- Practice: level × question type (feat/level-type) ---------- */
const PL = ["all", "easy", "medium", "hard", "max"], PT = ["all", "spell", "mcq", "analyze"];
const BANK_KIND = { spell: ["typed"], mcq: ["mcq"], analyze: ["analyze", "typed2"] };
const DRILL_TYPE = { spell: ["spell", "build", "part"], mcq: ["mcq"], analyze: ["self"] };
const pickPractice = async (page, lecs) => {
  await page.click('.tab[data-tab="practice"]');
  await page.click('#v-practice [data-preset="clear"]');
  for (const l of lecs) await page.click(`#v-practice [data-lec="${l}"]`);
};

test("level × type: every combination gives only that level and type from the chosen lectures, never padded", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#practice");
  const bad = await page.evaluate(([PL, PT, BANK_KIND, DRILL_TYPE]) => {
    const out = [];
    for (const lecs of [[9, 11], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]) for (const level of PL) for (const qtype of PT) {
      const n = window.MT.prCount(level, qtype, lecs);
      window.MT.PR.start({ level, qtype, lecs, n: 60 });
      const qs = window.MT.PR.run.qs, tag = `${level}+${qtype} L${lecs.join(",")}`;
      if (qs.length > Math.min(60, n)) out.push(`${tag}: ${qs.length} questions from a pool of ${n}`);
      if (n && !qs.length) out.push(`${tag}: pool of ${n} but no questions`);
      for (const q of qs) {
        if (!lecs.includes(q.lec)) out.push(`${tag}: ${q.id} is from L${q.lec}`);
        if (level !== "all" && q.difficulty !== level) out.push(`${tag}: ${q.id} is ${q.difficulty}`);
        if (qtype !== "all" && (q.bank ? !BANK_KIND[qtype].includes(q.kind) : !DRILL_TYPE[qtype].includes(q.type))) out.push(`${tag}: ${q.id} is ${q.kind || q.type}`);
      }
      if (level === "all" && qtype === "all") { const o = ["easy", "medium", "hard", "max"], d = qs.map(q => o.indexOf(q.difficulty)); if (d.some((x, i) => i && x < d[i - 1])) out.push(`${tag}: not ordered easy → hard`); }
    }
    return out;
  }, [PL, PT, BANK_KIND, DRILL_TYPE]);
  expect(bad, bad.slice(0, 20).join("\n")).toEqual([]);
});

test("level × type: counts on every option; a 0-count option is disabled and says why", async ({ page }) => {
  expectLecs();
  await page.goto(URL + "#practice");
  await page.click('#v-practice [data-preset="all"]');
  const counts = () => page.$$eval("#v-practice .seg.cnts button", bs => bs.map(b => [b.dataset.mode, +b.querySelector(".cnt").textContent, b.disabled, b.getAttribute("aria-label")]));
  await page.click('[data-mode="max"]');
  let c = await counts();
  const mcq = c.find(x => x[0] === "mcq");
  expect(mcq[1], "no Max MCQ in the bank").toBe(0);
  expect(mcq[2]).toBe(true);
  expect(mcq[3]).toMatch(/^MCQ: no questions for Max · MCQ in L1–L12$/);
  for (const [m, n, dis] of c) expect(dis, `${m} disabled iff 0`).toBe(n === 0);
  // the numbers are the real pool sizes
  for (const [m, n] of c) {
    const want = await page.evaluate(m => { const lv = ["mix", "easy", "medium", "hard", "max"].includes(m); const k = m === "mix" || m === "mixed" ? "all" : m; return lv ? window.MT.prCount(k, "all", window.MT.PR.cfg.lecs) : window.MT.prCount("max", k, window.MT.PR.cfg.lecs); }, m);
    expect(n, m).toBe(want);
  }
  await page.click('[data-mode="mix"]'); await page.click('[data-mode="analyze"]');
  c = await counts();
  for (const lv of ["easy", "medium"]) { const x = c.find(y => y[0] === lv); expect(x[2], `${lv} + Analyse`).toBe(true); expect(x[3]).toContain("no questions for"); }
  await expect(page.locator('#v-practice [data-mode="hard"]')).toBeEnabled();
});

test("level × type: a short pool uses all it has, says 'only N available', and longer lengths are unavailable", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL + "#home");
  await pickPractice(page, [9, 11]);
  await page.click('[data-mode="max"]'); await page.click('[data-mode="spell"]');
  const n = await page.evaluate(() => window.MT.prCount("max", "spell", [9, 11]));
  expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(15);
  for (const len of [15, 25, 40, 60]) await expect(page.locator(`#v-practice [data-n="${len}"]`)).toBeDisabled();
  await expect(page.locator("#v-practice .startbar .sum")).toHaveText(`Max · Spelling · L9, L11 · only ${n} available`);
  expect(await startVisible(page, '#v-practice [data-a="start"]'), "Start with Max + Spelling").toBe(true);
  await page.click('#v-practice [data-a="start"]');
  const qs = await page.evaluate(() => window.MT.PR.run.qs.map(q => [q.lec, q.difficulty, q.kind]));
  expect(qs.length).toBe(n);
  for (const [lec, d, k] of qs) { expect([9, 11]).toContain(lec); expect(d).toBe("max"); expect(k).toBe("typed"); }
  await expect(page.locator("#shortMsg")).toContainText(`Only ${n} question`);
  await expect(page.locator("#shortMsg")).toContainText("Nothing was added from other levels or types");
});

test("level × type: an old saved prCfg (a level, a drill, mixed) and an old 'last' still load", async ({ page }) => {
  await page.goto(URL + "#home");
  const pressed = () => page.$$eval('#v-practice .seg.cnts [aria-pressed="true"]', bs => bs.map(b => b.dataset.mode));
  for (const [saved, want] of [[{ mode: "max", lecs: [9], n: 20 }, ["max", "mixed"]], [{ mode: "mcq", lecs: [2], n: 40 }, ["mix", "mcq"]], [{ mode: "mixed", lecs: [3], n: 10 }, ["mix", "mixed"]], [{ mode: "analyze", lecs: [4], n: 15 }, ["mix", "analyze"]]]) {
    await page.evaluate(s => { localStorage.clear(); localStorage.setItem("mt:prCfg", JSON.stringify(s)); }, saved);
    await page.reload(); await page.click('.tab[data-tab="practice"]');
    expect(await pressed(), saved.mode).toEqual(want);
    expect(await pressedLecs(page, "#v-practice")).toEqual(saved.lecs);
    // saving keeps the old field next to the new ones
    await page.click(`#v-practice .seg.cnts [data-mode="${want[0]}"]`);   // re-pick the same level: saves, changes nothing
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem("mt:prCfg")));
    expect(st.mode, "old field kept").toBe(saved.mode === "mixed" ? "mix" : saved.mode);
    expect([st.level, st.qtype]).toEqual([want[0] === "mix" ? "all" : want[0], want[1] === "mixed" ? "all" : want[1]]);
  }
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem("mt:last", JSON.stringify({ type: "practice", mode: "spell", lecs: [3], n: 25, label: "Spelling, L3, 25" })); });
  await page.goto(URL + "#home"); await page.reload();
  await expect(page.locator('[data-act="relast"]')).toContainText("Spelling, L3, 25");
  await page.click('[data-act="relast"]');
  await expect(page.locator("#v-practice .row .muted").first()).toHaveText("All levels · Spelling, L3, 25");
});

test("level × type: quiz label, results and 'Practice again' show both choices", async ({ page }) => {
  await page.goto(URL + "#home");
  await pickPractice(page, [9, 11]);
  await page.click('[data-mode="hard"]'); await page.click('[data-mode="spell"]'); await page.click('#v-practice [data-n="15"]');
  await page.click('#v-practice [data-a="start"]');
  const label = "Hard · Spelling, L9, L11, 15";
  await expect(page.locator("#v-practice .row .muted").first()).toHaveText(label);
  await page.locator("#tform input").first().fill("x"); await page.locator("#tform button").click();   // results need one answer
  await page.click('[data-a="quit"]');
  await expect(page.locator("#v-practice p.muted").first()).toHaveText(label);
  await page.click('.tab[data-tab="home"]');
  await expect(page.locator('[data-act="relast"]')).toHaveText(`Practice again: ${label}`);
});
