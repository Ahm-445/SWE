import { ExternalLink, Target } from "lucide-react";
import { getAbsenceStats } from "../../utils/absence";

const ABSENCE_STYLES = {
  safe: { bar: "bg-emerald-500", text: "text-emerald-700" },
  warning: { bar: "bg-amber-500", text: "text-amber-700" },
  denied: { bar: "bg-red-500", text: "text-red-600" },
};

// Fills toward the 25% denial limit, so a full bar means the student is at the limit.
function AbsenceBar({ entry }) {
  const { percentage, absentHours, maxAllowedAbsenceHours, status } = getAbsenceStats(entry);
  const style = ABSENCE_STYLES[status];
  const fill = maxAllowedAbsenceHours > 0
    ? Math.min(100, (absentHours / maxAllowedAbsenceHours) * 100)
    : 0;

  return (
    <div className="mt-2 w-full max-w-[220px]" title={`${absentHours} من ${maxAllowedAbsenceHours} ساعة مسموحة`}>
      <div className="flex justify-between text-[11px] mb-1">
        <span className="text-gray-400">الغياب</span>
        <span className={`font-bold ${style.text}`}>
          {percentage.toFixed(1)}% <span className="text-gray-400 font-medium">/ 25%</span>
        </span>
      </div>
      <div className="h-1.5 bg-line-soft rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
          style={{ width: `${fill}%` }}
        />
      </div>
    </div>
  );
}

export default function CourseCard({ course, progress, absence, onOpen }) {
  return (
    <div className="rounded-3xl border border-line bg-cream-25 overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 shrink-0 rounded-2xl bg-gray-900 text-white flex items-center justify-center font-extrabold text-xs">
              {course.code.split(" ")[0]}
            </div>

            <div>
              <p className="text-xs font-bold text-amber-600">{course.code}</p>

              <h3 className="font-extrabold text-gray-800 mt-1">
                {course.name}
              </h3>

              <p className="text-xs text-gray-400 mt-1">
                {course.department} • {course.hours} ساعات
              </p>

              {absence && <AbsenceBar entry={absence} />}
            </div>
          </div>

          <span className="text-sm font-extrabold text-gray-700">{progress}%</span>
        </div>

        <div className="mt-5">
          <div className="flex justify-between text-xs mb-2">
            <span className="text-gray-400">تقدم المذاكرة</span>
            <span className="font-bold text-gray-600">{progress}%</span>
          </div>

          <div className="h-2.5 bg-line-soft rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          <button
            onClick={onOpen}
            className="w-full mt-4 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 transition"
          >
            دخول للمادة
          </button>

          {course.telegramUrl && (
            <a
              href={course.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-line bg-white text-gray-700 text-xs font-bold hover:bg-cream-50 transition"
            >
              <ExternalLink className="w-4 h-4" />
              المصادر
            </a>
          )}
        </div>
      </div>

      <div className="border-t border-line-soft bg-cream-50 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-gray-800">تقدم المادة</p>
            <p className="text-xs text-gray-400 mt-1">
              النسبة تُحسب تلقائيًا من المحاضرات المكتملة داخل المادة.
            </p>
          </div>

          <Target className="w-5 h-5 text-amber-500" />
        </div>

        <div className="mt-4 h-2.5 bg-white rounded-full overflow-hidden border border-line-soft">
          <div
            className="h-full bg-amber-500 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

  
      </div>
    </div>
  );
}
