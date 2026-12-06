import { useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, Star } from "lucide-react";
import { DAYS, formatTime } from "../../utils/scheduleEngine";

const Check = ({ checked, onChange, children }) => (
  <label className="flex items-center gap-2 rounded-xl border border-line bg-cream-50 px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer hover:border-amber-300">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-amber-500 w-4 h-4" />
    {children}
  </label>
);

function TimeRange({ start, end, onChange }) {
  const min = 7 * 60;
  const max = 22 * 60;
  return (
    <div dir="ltr">
      <div className="flex justify-between text-[11px] font-bold text-gray-500 mb-2">
        <span>{formatTime(start)}</span>
        <span>{formatTime(end)}</span>
      </div>
      <div className="grid gap-2">
        <input
          type="range" min={min} max={max} step={30} value={start}
          onChange={(e) => onChange(Math.min(Number(e.target.value), end - 60), end)}
          className="w-full accent-amber-500" aria-label="أبكر وقت"
        />
        <input
          type="range" min={min} max={max} step={30} value={end}
          onChange={(e) => onChange(start, Math.max(Number(e.target.value), start + 60))}
          className="w-full accent-amber-500" aria-label="آخر وقت"
        />
      </div>
    </div>
  );
}

function RatingBadge({ rating }) {
  if (!rating) return <span className="text-[10px] text-gray-400">بدون تقييم</span>;
  const tone = rating.score >= 70 ? "text-emerald-700 bg-emerald-50" : rating.score >= 50 ? "text-amber-700 bg-amber-50" : "text-red-700 bg-red-50";
  return (
    <span className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${tone}`} title={`${rating.count} تقييم`}>
      <Star className="w-3 h-3" /> {rating.score}%
    </span>
  );
}

export default function FiltersPanel({ filters, onChange, onReset, courses, colors, ratings }) {
  const [open, setOpen] = useState({ options: true });
  const set = (patch) => onChange({ ...filters, ...patch });
  const toggleDay = (day, on) =>
    set({ daysOff: on ? [...filters.daysOff, day] : filters.daysOff.filter((d) => d !== day) });

  const toggleInstructor = (code, name, include) => {
    const current = filters.excludedInstructors[code] || [];
    const next = include ? current.filter((n) => n !== name) : [...current, name];
    set({ excludedInstructors: { ...filters.excludedInstructors, [code]: next } });
  };

  return (
    <aside className="space-y-4">
      <button
        onClick={onReset}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-line bg-white py-3 text-sm font-extrabold text-gray-700 hover:bg-cream-50"
      >
        <RotateCcw className="w-4 h-4" /> إعادة ضبط الفلاتر
      </button>

      <section className="rounded-2xl border border-line bg-white">
        <button onClick={() => setOpen({ ...open, options: !open.options })} className="w-full flex items-center justify-between p-4 font-extrabold text-gray-800">
          خيارات {open.options ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {open.options && (
          <div className="border-t border-line-soft p-4 space-y-5">
            <div className="grid grid-cols-2 gap-2">
              {DAYS.map((day) => (
                <Check key={day.id} checked={filters.daysOff.includes(day.id)} onChange={(on) => toggleDay(day.id, on)}>
                  اوف {day.label}
                </Check>
              ))}
              <Check checked={filters.openOnly} onChange={(on) => set({ openOnly: on })}>الشعب المفتوحة فقط</Check>
              <Check checked={filters.hideReserved} onChange={(on) => set({ hideReserved: on })}>إخفاء الشعب المحجوزة</Check>
              <Check checked={filters.noGaps} onChange={(on) => set({ noGaps: on })}>بدون بريكات</Check>
            </div>

            <div>
              <p className="text-sm font-extrabold text-gray-800 mb-2">أقصى بداية ونهاية للجدول</p>
              <TimeRange start={filters.start} end={filters.end} onChange={(start, end) => set({ start, end })} />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm font-extrabold text-gray-800">أدنى تقييم للمحاضرين</p>
                <span className="text-xs font-bold text-amber-700">{filters.minRating}%</span>
              </div>
              <input
                dir="ltr"
                type="range" min={0} max={100} step={5} value={filters.minRating}
                onChange={(e) => set({ minRating: Number(e.target.value) })}
                className="w-full accent-amber-500" aria-label="أدنى تقييم للمحاضرين"
              />
              <p className="text-[11px] text-gray-400 mt-1">من تقييمات صفحة التقييم. المحاضرون بدون تقييم لا يُستبعدون.</p>
            </div>
          </div>
        )}
      </section>

      {courses.map((course) => {
        const instructors = new Map();
        for (const group of course.groups) {
          const name = group.instructor || "";
          instructors.set(name, (instructors.get(name) || 0) + 1);
        }
        const excluded = filters.excludedInstructors[course.code] || [];
        const isOpen = open[course.code];
        return (
          <section key={course.code} className="rounded-2xl overflow-hidden" style={{ background: colors[course.code] }}>
            <button
              onClick={() => setOpen({ ...open, [course.code]: !isOpen })}
              className="w-full flex items-center justify-between gap-2 p-4 text-right text-[#1f2937]"
            >
              <span>
                <span className="font-extrabold">{course.code}</span>
                <span className="text-xs font-bold opacity-80"> • {course.name}</span>
              </span>
              {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
            </button>
            {isOpen && (
              <div className="mx-3 mb-3 rounded-xl divide-y divide-black/10" style={{ background: "rgba(255,255,255,0.85)" }}>
                {[...instructors.entries()].map(([name, count]) => (
                  <label key={name || "none"} className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-[#1f2937] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="w-4 h-4 accent-blue-600"
                        checked={!excluded.includes(name)}
                        onChange={(e) => toggleInstructor(course.code, name, e.target.checked)}
                      />
                      {name || "لم يحدد من الكلية"}
                      <span className="font-medium text-[10px] text-[#6b7280]">({count})</span>
                    </span>
                    {name && <RatingBadge rating={ratings[name]} />}
                  </label>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </aside>
  );
}
