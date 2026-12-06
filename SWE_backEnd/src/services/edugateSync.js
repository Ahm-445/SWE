// Downloads offered sections for the SWE major from KSU Edugate's public timetable.
// Flow (same as clicking through the site): main page -> courses tree -> campus -> SWEN
// -> empty search (lists every section offered to the major) -> one details request per section.
const { parseSectionRows } = require("./edugateParser");
const { buildSnapshot } = require("./sectionSnapshot");

const BASE = "https://edugate.ksu.edu.sa";
const ENTRY = "/ksu/ui/guest/timetable/index/mainScheduleTreeCoursesIndex.faces";
const DETAILS = "/ksu/ajaxGetSectionAllocationsServlet";
const BACHELOR = "4";
const MAJOR_PREFIX = "SWEN-";
const CAMPUSES = { male: "1", female: "11" }; // "الرياض- طلاب" / "الرياض- طالبات"

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

class EdugateSession {
  constructor({ timeoutMs = 30000 } = {}) {
    this.cookies = new Map();
    this.timeoutMs = timeoutMs;
  }

  storeCookies(response) {
    const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    for (const cookie of list) {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      if (at > 0) this.cookies.set(pair.slice(0, at).trim(), pair.slice(at + 1).trim());
    }
  }

  async request(path, { method = "GET", form, body } = {}) {
    let url = new URL(path, BASE).toString();
    let options = {
      method,
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "ar,en;q=0.8",
        ...(form || body !== undefined ? { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" } : {}),
      },
      body: form ? new URLSearchParams(form).toString() : body,
      redirect: "manual",
    };

    for (let hop = 0; hop < 5; hop += 1) {
      options.headers.Cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
      let response;
      try {
        response = await fetch(url, { ...options, signal: AbortSignal.timeout(this.timeoutMs) });
      } catch (error) {
        // Node only says "fetch failed"; the real reason (timeout, refused, DNS, TLS) is in error.cause.
        const cause = error.cause ? ` (${error.cause.code || error.cause.name || ""} ${error.cause.message || ""})`.replace(/\s+\)/, ")") : "";
        throw new Error(`${error.message}${cause} for ${path}`);
      }
      this.storeCookies(response);
      if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
        url = new URL(response.headers.get("location"), url).toString();
        options = { ...options, method: "GET", body: undefined };
        continue;
      }
      if (!response.ok) throw new Error(`Edugate answered ${response.status} for ${path}`);
      return response;
    }
    throw new Error(`Too many redirects for ${path}`);
  }

  async page(path, form) {
    const response = await this.request(path, form ? { method: "POST", form } : {});
    return response.text();
  }
}

const viewState = (html) =>
  (html.match(/name="javax\.faces\.ViewState"[^>]*value="([^"]+)"/) ||
    html.match(/value="([^"]+)"[^>]*name="javax\.faces\.ViewState"/) ||
    [])[1];

const formAction = (html) => (html.match(/<form id="myForm"[^>]*action="([^"]+)"/) || [])[1];

function requireValue(value, what) {
  if (!value) throw new Error(`Edugate page changed: could not find ${what}`);
  return value;
}

const termOf = (html) => {
  const match = html.match(/(الفصل[^<\d]{0,30}\d{4}\/\d{4})/);
  return match ? match[1].replace(/\s+/g, " ").trim() : null;
};

function majorIndex(html, prefix = MAJOR_PREFIX) {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`'${escaped}[^']*',\\s*"javascript:setIndex\\('([^']+)'\\)`));
  return match ? match[1] : null;
}

// Runs async tasks with a fixed number in flight.
async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const at = next++;
      results[at] = await task(items[at], at);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// Details are fetched one at a time on purpose: when requests overlap in one session, Edugate
// sometimes answers with the final-exam fields blanked ("---"). Sequential answers are stable.
async function fetchCampusSections(gender, { onlyCodes, concurrency = 1, log = () => {}, debug = false } = {}) {
  const campus = CAMPUSES[gender];
  if (!campus) throw new Error(`Unknown gender: ${gender}`);
  const session = new EdugateSession();

  let html = await session.page(ENTRY);
  html = await session.page(requireValue(formAction(html), "entry form"), {
    myForm: "myForm",
    "myForm:timetableTreeId": "myForm:timetableTreeId",
    "javax.faces.ViewState": requireValue(viewState(html), "view state"),
  });
  const term = termOf(html);

  // Changing the campus re-renders the tree; the major's index differs per campus.
  html = await session.page(requireValue(formAction(html), "tree form"), {
    myForm: "myForm",
    "myForm:indexs": "",
    "myForm:select2": campus,
    "myForm:select1": BACHELOR,
    "javax.faces.ViewState": requireValue(viewState(html), "view state"),
  });
  const index = requireValue(majorIndex(html), "the SWEN major in the courses tree");

  html = await session.page(requireValue(formAction(html), "tree form"), {
    myForm: "myForm",
    "myForm:indexs": index,
    "myForm:select2": campus,
    "myForm:select1": BACHELOR,
    "myForm:commandLink": "myForm:commandLink",
    "javax.faces.ViewState": requireValue(viewState(html), "view state"),
  });

  html = await session.page(requireValue(formAction(html), "search form"), {
    myForm: "myForm",
    "myForm:courseCodeId": "",
    "myForm:courseNameId": "",
    "myForm:tableItem": "0",
    "myForm:sectionTypeItem": "0",
    "myForm:sectionStatusItem": "-1",
    "myForm:searchTimeCmd": "myForm:searchTimeCmd",
    "javax.faces.ViewState": requireValue(viewState(html), "view state"),
  });

  const rows = parseSectionRows(html);
  if (!rows.length) throw new Error("Edugate returned no sections for SWEN");
  log(`${gender}: ${rows.length} sections offered to SWEN (${term || "unknown term"})`);

  const wanted = onlyCodes ? rows.filter((row) => onlyCodes(row.code)) : rows;
  const details = new Map();
  const windows1256 = new TextDecoder("windows-1256");
  const failures = [];

  // One details request; an answer that isn't the expected "a#__#b#__#..." format counts as a failure.
  const fetchDetails = async (row) => {
    const response = await session.request(
      `${DETAILS}?courseIndex=${row.index}&campusCode=${encodeURIComponent(row.campus)}`,
      { method: "POST", body: "" }
    );
    const text = windows1256.decode(await response.arrayBuffer());
    if (text.split("#__#").length < 6) {
      const error = new Error(text.trim() === "busy" ? "server busy" : "unexpected answer");
      error.sample = `HTTP ${response.status} ${response.headers.get("content-type") || ""} :: ${text.slice(0, 200).replace(/\s+/g, " ")}`;
      throw error;
    }
    return text;
  };

  const attempt = async (row, tries) => {
    for (let n = 1; n <= tries; n += 1) {
      try {
        details.set(row.index, await fetchDetails(row));
        return true;
      } catch (error) {
        if (n === tries) {
          failures.push({ row, error });
          return false;
        }
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** n));
      }
    }
    return false;
  };

  await mapLimit(wanted, concurrency, (row) => attempt(row, 3));

  // Second pass, one at a time, for anything that still failed.
  if (failures.length) {
    const retry = failures.splice(0).map((item) => item.row);
    log(`${gender}: retrying ${retry.length} sections one by one`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await mapLimit(retry, 1, (row) => attempt(row, 4));
  }

  for (const { row, error } of failures.slice(0, debug ? 5 : 0)) {
    log(`${gender}: section ${row.section} (${row.code}) failed: ${error.message}${error.sample ? `\n    ${error.sample}` : ""}`);
  }
  log(`${gender}: details for ${details.size}/${wanted.length} catalogue sections`);

  const failedShare = wanted.length ? failures.length / wanted.length : 0;
  if (failedShare > 0.05) {
    throw new Error(
      `${gender}: ${failures.length} of ${wanted.length} section details failed — keeping the previous data. ` +
        `Run with --debug to see what Edugate returned.`
    );
  }

  return { term, rows, details };
}

/** Downloads and builds snapshots for both campuses. */
async function syncFromEdugate({ catalog, genders = ["male", "female"], log = () => {}, debug = false, pauseMs = 15000, retryDelayMs = 30000 }) {
  const { courseKey } = require("./edugateParser");
  const wanted = new Set(catalog.map((course) => courseKey(course.code)));
  const snapshots = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  for (const [index, gender] of genders.entries()) {
    // Edugate sometimes answers 404 to a fresh session right after a long run of requests,
    // so give it a pause between campuses and retry a campus from scratch if it fails.
    if (index > 0) await wait(pauseMs);
    let result;
    for (let attempt = 1; !result; attempt += 1) {
      try {
        result = await fetchCampusSections(gender, {
          onlyCodes: (code) => wanted.has(courseKey(code)),
          log,
          debug,
        });
      } catch (error) {
        if (attempt >= 3) throw error;
        log(`${gender}: ${error.message}, retrying in ${(attempt * retryDelayMs) / 1000}s (try ${attempt + 1}/3)`);
        await wait(attempt * retryDelayMs);
      }
    }
    const { term, rows, details } = result;
    const snapshot = buildSnapshot({ term, gender, rows, details, catalog });
    if (!snapshot.courses.length) throw new Error(`No catalogue courses found for ${gender}`);
    snapshots.push(snapshot);
  }
  return snapshots;
}

module.exports = { syncFromEdugate, fetchCampusSections, viewState, formAction, majorIndex, termOf, CAMPUSES };
