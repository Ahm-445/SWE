import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { DAYS, formatTime } from "../../utils/scheduleEngine";

const TABS = [
  { id: "sections", label: "الشعب" },
  { id: "exams", label: "الاختبارات" },
  { id: "rooms", label: "القاعات" },
  { id: "reservations", label: "نسب الحجز" },
  { id: "ratings", label: "التقييمات" },
];

const range = (start, end) => <span dir="ltr">{formatTime(start)} - {formatTime(end)}</span>;
const dayName = (id) => DAYS.find((day) => day.id === id)?.label || id;

function Table({ head, rows, colors }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-right text-gray-500 border-b border-line">
          {head.map((h) => <th key={h} className="py-2 px-2 font-extrabold">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, code, cells }) => (
          <tr key={key} className="border-b border-line-soft last:border-none">
            <td className="py-2.5 px-2 font-extrabold text-gray-800 border-r-4" style={{ borderRightColor: colors[code] }}>{code}</td>
            {cells.map((cell, i) => <td key={i} className="py-2.5 px-2 text-gray-700">{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DetailsModal({ schedule, colors, ratings, onClose }) {
  const [tab, setTab] = useState("sections");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async (section) => {
    try {
      await navigator.clipboard.writeText(section);
      setCopied(section);
      setTimeout(() => setCopied(""), 1200);
    } catch {
      // Clipboard blocked: the number is still visible to copy by hand.
    }
  };

  const options = schedule.options;
  let content;
  if (tab === "sections") {
    content = (
      <>
        <Table
          colors={colors}
          head={["المادة", "النشاط", "الشعبة", "المحاضر", "الحالة"]}
          rows={options.flatMap((o) => o.parts.map((part) => ({
            key: `${o.id}-${part.section}`,
            code: o.course.code,
            cells: [
              part.activity,
              <button key="s" onClick={() => copy(part.section)} className="font-extrabold text-blue-600 hover:underline" title="نسخ رقم الشعبة">
                {copied === part.section ? "نُسخ ✓" : part.section}
              </button>,
              part.instructor || "لم يحدد",
              <span key="st" className={`font-bold ${part.status === "open" ? "text-emerald-700" : "text-red-600"}`}>
                {part.status === "open" ? "مفتوحة" : "مغلقة"}
              </span>,
            ],
          })))}
        />
        <p className="text-center text-xs text-gray-400 mt-4">اضغط على رقم الشعبة لنسخه.</p>
      </>
    );
  } else if (tab === "exams") {
    content = (
      <Table
        colors={colors}
        head={["المادة", "التاريخ", "اليوم", "الوقت"]}
        rows={[...options]
          .sort((a, b) => (a.exam?.date || "9").localeCompare(b.exam?.date || "9"))
          .map((o) => ({
            key: o.id,
            code: o.course.code,
            cells: o.exam
              ? [o.exam.date, dayName(o.exam.day), range(o.exam.start, o.exam.end)]
              : ["لم يحدد", "—", "—"],
          }))}
      />
    );
  } else if (tab === "rooms") {
    content = (
      <Table
        colors={colors}
        head={["المادة", "الشعبة", "اليوم", "الوقت", "القاعة"]}
        rows={options.flatMap((o) =>
          o.slots.map((slot) => ({
            key: `${o.id}-${slot.part.section}-${slot.day}-${slot.start}`,
            code: o.course.code,
            cells: [slot.part.section, dayName(slot.day), range(slot.start, slot.end), <span key="r" dir="ltr">{slot.room || "لم تحدد"}</span>],
          }))
        )}
      />
    );
  } else if (tab === "reservations") {
    content = (
      <Table
        colors={colors}
        head={["المادة", "الشعبة", "الكلية", "القسم", "النسبة"]}
        rows={options.flatMap((o) =>
          o.group.reservations.length
            ? o.group.reservations.map((r, i) => ({
                key: `${o.id}-${i}`,
                code: o.course.code,
                cells: [o.group.section, r.college, r.department || "كل الأقسام", r.percent != null ? `${r.percent}%` : "—"],
              }))
            : [{ key: o.id, code: o.course.code, cells: [o.group.section, "غير محجوزة", "—", "—"] }]
        )}
      />
    );
  } else {
    const names = [...new Set(options.flatMap((o) => o.parts.map((p) => p.instructor)).filter(Boolean))];
    content = names.length ? (
      <ul className="divide-y divide-line-soft">
        {names.map((name) => {
          const rating = ratings[name];
          return (
            <li key={name} className="flex items-center justify-between py-3 text-sm">
              <span className="font-bold text-gray-800">{name}</span>
              <span className="text-gray-500 text-xs">
                {rating ? <><b className="text-gray-800 text-sm">{rating.score}%</b> من {rating.count} تقييم</> : "لا توجد تقييمات بعد"}
              </span>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="text-center text-sm text-gray-400 py-8">لم تحدد الكلية محاضري هذه الشعب بعد.</p>
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div dir="rtl" className="w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-white rounded-[2rem] border border-line shadow-xl p-6 font-custom">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-2xl font-extrabold text-gray-800">تفاصيل الجدول</h2>
            <p className="text-sm text-gray-500 mt-1">معلومات عن الجدول الحالي</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:bg-cream-50" aria-label="إغلاق"><X className="w-5 h-5" /></button>
        </div>
        <div className="flex flex-wrap gap-2 mb-5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition ${tab === t.id ? "border-amber-400 bg-amber-50 text-amber-800" : "border-line text-gray-500 hover:bg-cream-50"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {content}
      </div>
    </div>,
    document.body
  );
}
