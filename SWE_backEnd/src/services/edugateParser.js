// Parsers for KSU Edugate's guest timetable ("المقررات المطروحة").
// Kept free of Node-only APIs so the same functions can be tested against saved responses.

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

const toWesternDigits = (text = "") =>
  String(text).replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));

const toArabicDigits = (text = "") =>
  String(text).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);

// "482 هاب", "هاب ٤٨٢" and "هاب 482" all become "هاب 482".
function courseKey(code) {
  const western = toWesternDigits(code);
  const number = (western.match(/\d+/) || [""])[0];
  const prefix = western.replace(/\d+/g, "").replace(/\s+/g, " ").trim();
  return `${prefix} ${number}`.trim();
}

const decodeEntities = (text = "") =>
  text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const clean = (text = "") => decodeEntities(String(text).replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
const isBlank = (text) => !text || /^-+$/.test(text.trim());

// "08:00 ص" -> 480, "01:00 م" -> 780, "12:30 م" -> 750. Returns null if unreadable.
function parseClock(text) {
  const match = String(text).trim().match(/^(\d{1,2}):(\d{2})\s*([صم])?/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3];
  if (period === "م" && hours < 12) hours += 12;
  if (period === "ص" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

// "08:00 ص - 11:00 ص" -> { start: 480, end: 660 }
function parseRange(text) {
  if (isBlank(text)) return null;
  const [from, to] = String(text).split(/\s+-\s+/);
  const start = parseClock(from || "");
  const end = parseClock(to || "");
  return start === null || end === null ? null : { start, end };
}

// " 1 3 5 @t 08:00 ص - 08:50 ص @r 0160 31 1 A 048 @n  2 @t ..." -> meetings
function parseMeetings(text) {
  if (!text || !text.trim()) return [];
  return text
    .split("@n")
    .map((part) => {
      const [dayTime, room = ""] = part.split("@r");
      const [daysText = "", timeText = ""] = dayTime.split("@t");
      const days = daysText.trim().split(/\s+/).map(Number).filter((day) => day >= 1 && day <= 7);
      const range = parseRange(timeText);
      if (!days.length || !range) return null;
      return { days, start: range.start, end: range.end, room: room.trim() || null };
    })
    .filter(Boolean);
}

// The colleges/departments table: one row per <tbody>, three <NOBR> cells.
function parseReservations(html) {
  const rows = [];
  const bodyPattern = /<tbody>([\s\S]*?)<\/tbody>/gi;
  let body;
  while ((body = bodyPattern.exec(html || ""))) {
    const cells = [...body[1].matchAll(/<NOBR>([\s\S]*?)<\/NOBR>/gi)].map((cell) => clean(cell[1]));
    if (cells.length < 3) continue;
    const [college, department, percentText] = cells;
    if (isBlank(college)) continue;
    const percent = (percentText.match(/(\d+(?:\.\d+)?)/) || [])[1];
    rows.push({
      college,
      department: isBlank(department) ? null : department,
      percent: percent ? Number(percent) : null,
    });
  }
  return rows;
}

const UNASSIGNED = /لم يحدد/;

// Response of /ksu/ajaxGetSectionAllocationsServlet, decoded as windows-1256:
// reservations #__# instructor #__# exam day #__# exam time #__# exam date #__# meetings
function parseSectionDetails(raw) {
  const parts = String(raw || "").split("#__#");
  if (parts.length < 6) throw new Error("Unexpected section details format");
  const [reservationHtml, instructorText, examDayText, examTimeText, examDateText, meetingText] = parts;

  const instructor = clean(instructorText);
  const examDay = Number(clean(examDayText));
  const examTime = parseRange(clean(examTimeText));
  const examDate = clean(examDateText);

  return {
    instructor: isBlank(instructor) || UNASSIGNED.test(instructor) ? null : instructor,
    exam:
      examTime && /^\d{4}-\d{2}-\d{2}$/.test(examDate)
        ? { day: Number.isFinite(examDay) ? examDay : null, start: examTime.start, end: examTime.end, date: examDate }
        : null,
    meetings: parseMeetings(meetingText),
    reservations: parseReservations(reservationHtml),
  };
}

// Rows of the search results table (#myForm:timetable) on scheduleCoursesIndex.faces.
function parseSectionRows(html) {
  const table = (String(html).match(/<table id="myForm:timetable"[\s\S]*?<\/table>/) || [""])[0];
  const rows = [];
  const rowPattern = /<tr class="ROW\d">([\s\S]*?)<\/tr>/g;
  let row;
  while ((row = rowPattern.exec(table))) {
    const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => cell[1]);
    if (cells.length < 8) continue;
    const index = rows.length;
    const campus = (cells[7].match(/campusDet"[^>]*value="([^"]*)"/) || [])[1] || "";
    rows.push({
      index,
      code: clean(cells[0]),
      name: clean(cells[1]),
      section: clean(cells[2]),
      activity: clean(cells[3]),
      hours: Number(clean(cells[4])) || 0,
      gender: clean(cells[5]),
      status: clean(cells[6]),
      campus,
    });
  }
  return rows;
}

// Edugate lists a course's sections in number order with each activity (تمارين/عملي) right
// after the lecture it belongs to. A section with credit hours starts a new group.
function groupLinkedSections(rows) {
  const groups = [];
  let current = null;
  let currentKey = null;
  for (const row of rows) {
    const key = courseKey(row.code);
    const startsGroup = row.activity === "محاضرة" || row.hours > 0 || !current || key !== currentKey;
    if (startsGroup) {
      current = { lead: row, linked: [] };
      currentKey = key;
      groups.push(current);
    } else {
      current.linked.push(row);
    }
  }
  return groups;
}

module.exports = {
  courseKey,
  toWesternDigits,
  toArabicDigits,
  parseClock,
  parseRange,
  parseMeetings,
  parseReservations,
  parseSectionDetails,
  parseSectionRows,
  groupLinkedSections,
};
