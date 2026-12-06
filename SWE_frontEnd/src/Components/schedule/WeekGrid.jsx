import { Pin, PinOff } from "lucide-react";
import { DAYS, formatTime } from "../../utils/scheduleEngine";

const HOUR_HEIGHT = 64;

const shortName = (name) => {
  if (!name) return "لم يحدد";
  const words = name.split(" ");
  return words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : name;
};

export default function WeekGrid({ schedule, colors, pins = {}, onTogglePin, choices = {}, onChoose, exportMode = false }) {
  const slots = schedule.options.flatMap((option) =>
    option.slots.map((slot) => ({ ...slot, option }))
  );
  const first = Math.min(8 * 60, ...slots.map((s) => s.start));
  const last = Math.max(17 * 60, ...slots.map((s) => s.end));
  const startHour = Math.floor(first / 60);
  const endHour = Math.ceil(last / 60);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const height = hours.length * HOUR_HEIGHT;
  const unscheduled = schedule.options.filter((option) => option.slots.length === 0);

  return (
    <div className={exportMode ? "" : "overflow-x-auto"}>
      <div className={exportMode ? "w-[1000px]" : "min-w-[720px]"}>
        <div className="grid grid-cols-[72px_repeat(5,minmax(0,1fr))] bg-gray-900 text-white rounded-t-2xl">
          <div className="py-3 text-center text-sm font-extrabold">الوقت</div>
          {DAYS.map((day) => (
            <div key={day.id} className="py-3 text-center text-sm font-extrabold">{day.label}</div>
          ))}
        </div>

        <div className="grid grid-cols-[72px_repeat(5,minmax(0,1fr))] border border-t-0 border-line rounded-b-2xl overflow-hidden bg-white">
          <div className="bg-blue-600/80 dark:bg-blue-600/30" style={{ height }}>
            {hours.map((hour) => (
              <div key={hour} className="text-center text-xs font-bold text-white pt-2" style={{ height: HOUR_HEIGHT }}>
                {`${hour}:00`}
              </div>
            ))}
          </div>

          {DAYS.map((day) => (
            <div key={day.id} className="relative border-r border-line-soft" style={{ height }}>
              {hours.map((hour) => (
                <div key={hour} className="border-b border-line-soft" style={{ height: HOUR_HEIGHT }} />
              ))}

              {slots
                .filter((slot) => slot.day === day.id)
                .map((slot) => {
                  const { option, part } = slot;
                  const top = ((slot.start - startHour * 60) / 60) * HOUR_HEIGHT;
                  const blockHeight = Math.max(((slot.end - slot.start) / 60) * HOUR_HEIGHT, 36);
                  const pinned = pins[option.course.code] === option.id;
                  const roomy = blockHeight >= 90;
                  return (
                    <div
                      key={`${option.id}-${part.section}-${slot.start}`}
                      className="absolute inset-x-1 rounded-xl px-2 py-1.5 shadow-sm overflow-hidden text-[#1f2937]"
                      style={{ top: top + 2, height: blockHeight - 4, background: colors[option.course.code] }}
                      title={`${option.course.code} • ${part.activity} ${part.section}\n${formatTime(slot.start)} - ${formatTime(slot.end)}${slot.room ? `\n${slot.room}` : ""}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-[11px] font-extrabold leading-tight truncate">{shortName(part.instructor)}</p>
                        {!exportMode && onTogglePin && (
                          <button
                            onClick={() => onTogglePin(option)}
                            className="shrink-0 opacity-70 hover:opacity-100"
                            aria-label={pinned ? "إلغاء التثبيت" : "تثبيت الشعبة"}
                            title={pinned ? "إلغاء التثبيت" : "تثبيت هذه الشعبة في كل الجداول"}
                          >
                            {pinned ? <Pin className="w-3.5 h-3.5 fill-current" /> : <PinOff className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] font-bold leading-tight">{option.course.code}</p>
                      {roomy && (
                        <p dir="ltr" className="mt-1 inline-block rounded-md bg-white/35 px-1.5 py-0.5 text-[10px] font-bold">
                          {formatTime(slot.start)} - {formatTime(slot.end)}
                        </p>
                      )}
                      <p className="text-[11px] font-bold leading-tight mt-0.5">
                        {part.activity} {part.section}
                      </p>
                    </div>
                  );
                })}
            </div>
          ))}
        </div>

        {unscheduled.length > 0 && (
          <div className="mt-3 rounded-2xl border border-line bg-white p-3">
            <p className="text-xs font-extrabold text-gray-500 mb-2">بدون وقت محدد (مشروع، تدريب، أو بدون محاضرات أسبوعية)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {unscheduled.map((option) => {
                const list = choices[option.course.code] || [];
                const pinned = pins[option.course.code] === option.id;
                return (
                  <div key={option.course.code} className="rounded-xl px-3 py-2 text-[#1f2937]" style={{ background: colors[option.course.code] }}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-extrabold">{option.course.code} <span className="text-[11px] font-bold opacity-80">{option.course.name}</span></p>
                      {!exportMode && onTogglePin && (
                        <button onClick={() => onTogglePin(option)} className="shrink-0 opacity-70 hover:opacity-100" aria-label={pinned ? "إلغاء التثبيت" : "تثبيت الشعبة"}>
                          {pinned ? <Pin className="w-3.5 h-3.5 fill-current" /> : <PinOff className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                    {!exportMode && list.length > 1 && onChoose ? (
                      <select
                        value={option.id}
                        onChange={(e) => onChoose(option.course.code, e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-black/10 px-2 py-1 text-xs font-bold text-[#1f2937]"
                        style={{ background: "rgba(255,255,255,0.7)" }}
                        aria-label={`شعبة ${option.course.code}`}
                      >
                        {list.map((choice) => (
                          <option key={choice.id} value={choice.id}>
                            {choice.parts[0].activity} {choice.parts[0].section} — {choice.instructor || "لم يحدد"}{choice.open ? "" : " (مغلقة)"}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-[11px] font-bold mt-1">
                        {option.parts[0].activity} {option.parts[0].section} — {shortName(option.instructor)}
                      </p>
                    )}
                    {option.exam && (
                      <p className="text-[11px] font-bold mt-1">
                        الاختبار: {option.exam.date} <span dir="ltr">{formatTime(option.exam.start)} - {formatTime(option.exam.end)}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
