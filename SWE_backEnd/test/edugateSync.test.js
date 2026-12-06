// Exercises the whole Edugate conversation against a fake server that checks each request.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const { syncFromEdugate } = require("../src/services/edugateSync");

const details = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "details.json"), "utf8"));
const results = fs.readFileSync(path.join(__dirname, "fixtures", "search-results.html"), "utf8");

// Minimal windows-1256 encoder for the Arabic letters our fixtures use.
const decoder = new TextDecoder("windows-1256");
const table = new Map();
for (let byte = 0; byte < 256; byte += 1) table.set(decoder.decode(Uint8Array.of(byte)), byte);
const encode1256 = (text) => Uint8Array.from([...text].map((ch) => table.get(ch) ?? 63));

function fakeEdugate({ detailsAnswer } = {}) {
  const calls = [];
  const attempts = new Map();
  const page = (action, body, state) =>
    `<html><form id="myForm" name="myForm" method="post" action="${action}">${body}` +
    `<input type="hidden" name="javax.faces.ViewState" id="j_id1:javax.faces.ViewState:0" value="${state}" autocomplete="off" /></form></html>`;

  const fetch = async (url, options = {}) => {
    const { pathname, searchParams } = new URL(url);
    const form = Object.fromEntries(new URLSearchParams(options.body || ""));
    calls.push({ pathname, method: options.method, form, cookie: options.headers.Cookie });
    const reply = (body, extra = {}) =>
      new Response(body, { status: 200, headers: { "Content-Type": "text/html;charset=UTF-8", ...extra } });

    if (pathname.endsWith("mainScheduleTreeCoursesIndex.faces") && options.method === "GET") {
      return reply(page("/ksu/ui/guest/timetable/index/mainScheduleTreeCoursesIndex.faces", "", "VS1"), {
        "Set-Cookie": "JSESSIONID=abc123; Path=/ksu; HttpOnly",
      });
    }
    assert.match(options.headers.Cookie || "", /JSESSIONID=abc123/, "session cookie is sent back");

    if (pathname.endsWith("mainScheduleTreeCoursesIndex.faces")) {
      assert.equal(form["javax.faces.ViewState"], "VS1");
      assert.equal(form["myForm:timetableTreeId"], "myForm:timetableTreeId");
      return reply(page("/ksu/ui/guest/timetable/index/scheduleTreeCoursesIndex.faces",
        "<span>الفصل الثاني  1448/1449</span><select id=\"myForm:select2\"></select>", "VS2"));
    }
    if (pathname.endsWith("scheduleTreeCoursesIndex.faces") && !form["myForm:commandLink"]) {
      assert.equal(form["javax.faces.ViewState"], "VS2");
      const index = form["myForm:select2"] === "11" ? "12_3_0" : "14_3_0";
      return reply(page("/ksu/ui/guest/timetable/index/scheduleTreeCoursesIndex.faces",
        `tree.add(287, 174, 'SWEN-هندسة البرمجيات', "javascript:setIndex('${index}');");`, "VS3"));
    }
    if (pathname.endsWith("scheduleTreeCoursesIndex.faces")) {
      assert.equal(form["myForm:indexs"], form["myForm:select2"] === "11" ? "12_3_0" : "14_3_0");
      return reply(page("/ksu/ui/guest/timetable/index/scheduleCoursesIndex.faces", "<input id=\"myForm:courseCodeId\">", "VS4"));
    }
    if (pathname.endsWith("scheduleCoursesIndex.faces")) {
      assert.equal(form["myForm:searchTimeCmd"], "myForm:searchTimeCmd");
      assert.equal(form["myForm:courseCodeId"], "");
      return reply(page("/ksu/ui/guest/timetable/index/scheduleCoursesIndex.faces", results, "VS5"));
    }
    if (pathname === "/ksu/ajaxGetSectionAllocationsServlet") {
      const index = searchParams.get("courseIndex");
      attempts.set(index, (attempts.get(index) || 0) + 1);
      const raw = index === "0" ? details.swePriority : details.tutorial;
      const answer = detailsAnswer ? detailsAnswer(index, attempts.get(index), raw) : raw;
      return new Response(encode1256(answer), { status: 200, headers: { "Content-Type": "text/html" } });
    }
    throw new Error(`Unexpected request ${pathname}`);
  };
  return { fetch, calls };
}

test("syncFromEdugate walks the site and builds a snapshot per campus", async () => {
  const fake = fakeEdugate();
  const realFetch = global.fetch;
  global.fetch = fake.fetch;
  try {
    const snapshots = await syncFromEdugate({
      pauseMs: 0,
      retryDelayMs: 0,
      catalog: [{ code: "هاب ٤٨٢", name: "تفاعلية بين الانسان والحاسب", hours: 3 }],
    });
    assert.equal(snapshots.length, 2);
    const [male, female] = snapshots;
    assert.equal(male.gender, "male");
    assert.equal(female.gender, "female");
    assert.equal(male.term, "الفصل الثاني 1448/1449");

    const group = male.courses[0].groups[0];
    assert.equal(group.section, "73341");
    assert.equal(group.instructor, "عبدالعزيز صالح على المصلوخ", "Arabic decoded from windows-1256");
    assert.equal(group.components[0].options[0].section, "73342");
    assert.equal(group.exam.date, "1449-01-05");

    const campusPosts = fake.calls.filter((call) => call.form["myForm:select2"]);
    assert.ok(campusPosts.some((call) => call.form["myForm:select2"] === "11"), "female campus requested");
  } finally {
    global.fetch = realFetch;
  }
});

const catalog482 = [{ code: "هاب ٤٨٢", name: "تفاعلية بين الانسان والحاسب", hours: 3 }];

test("a garbled details answer is retried", async () => {
  const fake = fakeEdugate({ detailsAnswer: (index, attempt, raw) => (index === "1" && attempt === 1 ? "<html>error</html>" : raw) });
  const realFetch = global.fetch;
  global.fetch = fake.fetch;
  try {
    const [male] = await syncFromEdugate({ pauseMs: 0, retryDelayMs: 0, catalog: catalog482, genders: ["male"] });
    assert.equal(male.stats.failed, 0);
    assert.equal(male.courses[0].groups[0].components[0].options[0].section, "73342");
  } finally {
    global.fetch = realFetch;
  }
});

test("sync stops instead of saving mostly-broken data", async () => {
  const fake = fakeEdugate({ detailsAnswer: (index, attempt, raw) => (index === "1" ? "busy" : raw) });
  const realFetch = global.fetch;
  global.fetch = fake.fetch;
  const lines = [];
  try {
    await assert.rejects(
      syncFromEdugate({ pauseMs: 0, retryDelayMs: 0, catalog: catalog482, genders: ["male"], debug: true, log: (line) => lines.push(line) }),
      /keeping the previous data/
    );
    assert.ok(lines.some((line) => line.includes("server busy")), "debug output shows the cause");
  } finally {
    global.fetch = realFetch;
  }
});
