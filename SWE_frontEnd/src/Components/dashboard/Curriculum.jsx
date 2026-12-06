import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Map,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { allCourses, coursesFor, levelHours, planRules } from "../../utils/plan";

function LevelMessage({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">{message.title}</p>
            <ul className="mt-1 space-y-1 text-xs font-medium">
              {message.items.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-red-100" title="إغلاق">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function AddCoursePicker({ plan, level, busy, onAdd, onClose }) {
  const [query, setQuery] = useState("");

  const candidates = useMemo(() => {
    const planned = planRules.plannedCodes(plan);
    const text = query.trim();
    return allCourses
      .filter((course) => !planned.has(course.code))
      .filter((course) => !text || course.code.includes(text) || course.name.includes(text))
      .map((course) => ({
        course,
        errors: planRules.newErrors(plan, planRules.addCourse(plan, level, course.code)),
      }))
      .sort((a, b) => (a.errors.length > 0) - (b.errors.length > 0));
  }, [plan, level, query]);

  return (
    <div className="mt-4 rounded-2xl border border-line bg-white p-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم المادة أو رمزها"
            className="w-full px-4 py-2.5 pr-10 rounded-xl border border-gray-200 bg-cream-100 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
        </div>
        <button onClick={onClose} className="p-2.5 rounded-xl text-gray-500 hover:bg-cream-50" title="إغلاق">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 max-h-72 overflow-y-auto divide-y divide-line-soft">
        {candidates.length === 0 && (
          <p className="p-4 text-center text-xs text-gray-400">لا توجد مواد مطابقة.</p>
        )}
        {candidates.map(({ course, errors }) => {
          const blocked = errors.length > 0;
          return (
            <div key={course.code} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className={`text-sm font-bold ${blocked ? "text-gray-400" : "text-gray-800"}`}>
                  {course.code} — {course.name}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {course.department} • {course.hours} ساعات
                  {course.prerequisite ? ` • المتطلب: ${course.prerequisite}` : ""}
                </p>
                {blocked && (
                  <p className="text-[11px] text-red-600 font-bold mt-1">{errors[0].message}</p>
                )}
              </div>
              <button
                onClick={() => onAdd(course.code)}
                disabled={blocked || busy}
                className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 hover:bg-amber-200 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Curriculum({ levels, plan, currentLevel, onSave, onReset }) {
  const [showCurriculum, setShowCurriculum] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingTo, setAddingTo] = useState(null);
  const [messages, setMessages] = useState({});
  const [busy, setBusy] = useState(false);

  const setMessage = (level, message) => setMessages((prev) => ({ ...prev, [level]: message }));

  const commit = async (level, proposed, failTitle) => {
    setBusy(true);
    try {
      await onSave(proposed);
      setMessage(level, null);
      return true;
    } catch (error) {
      const items = error.details?.length ? error.details.map((e) => e.message) : [error.message];
      setMessage(level, { title: failTitle, items });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Check step: a change is only saved if it breaks no rule the plan didn't already break.
  const handleRemove = (level, code) => {
    const proposed = planRules.removeCourse(plan.levels, level, code);
    const errors = planRules.newErrors(plan.levels, proposed);
    if (errors.length) {
      setMessage(level, {
        title: `لا يمكن حذف ${code} لأن مواد أخرى في خطتك تعتمد عليها`,
        items: errors.map((error) => error.message),
      });
      return;
    }
    commit(level, proposed, `تعذر حذف ${code}`);
  };

  const handleAdd = async (level, code) => {
    const proposed = planRules.addCourse(plan.levels, level, code);
    const errors = planRules.newErrors(plan.levels, proposed);
    if (errors.length) {
      setMessage(level, { title: `لا يمكن إضافة ${code}`, items: errors.map((error) => error.message) });
      return;
    }
    if (await commit(level, proposed, `تعذر إضافة ${code}`)) setAddingTo(null);
  };

  const handleReset = async () => {
    if (!window.confirm("ستعود الخطة إلى الخطة الافتراضية وتُحذف كل تعديلاتك. هل تريد المتابعة؟")) return;
    setBusy(true);
    try {
      await onReset();
      setMessages({});
    } catch (error) {
      window.alert(error.message);
    } finally {
      setBusy(false);
    }
  };

  const finishEditing = () => {
    setEditing(false);
    setAddingTo(null);
    setMessages({});
  };

  return (
    <section className=" bg-white rounded-[2rem] border border-line shadow-sm overflow-hidden">
      <button
        onClick={() => setShowCurriculum(!showCurriculum)}
        className="w-full p-6 md:p-7 flex items-center justify-between text-right hover:bg-cream-25 transition"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 flex items-center justify-center">
            <Map className="w-5 h-5 text-blue-600" />
          </div>

          <div>
            <h2 className="text-xl md:text-2xl font-extrabold text-gray-800">
              الخطة الدراسية
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              {plan.isCustom ? "خطتك المعدّلة" : "استكشف مقررات هندسة البرمجيات حسب المستوى"}
            </p>
          </div>
        </div>

        {showCurriculum ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>

      {showCurriculum && (
        <div className="border-t border-line-soft p-5 md:p-7 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
            <p className="text-xs text-gray-500">
              {editing
                ? "أضف موادك الاختيارية أو احذف مادة. تُفحص المتطلبات السابقة قبل حفظ أي تعديل."
                : "يمكنك تعديل خطتك لإضافة المواد الاختيارية."}
            </p>

            <div className="flex items-center gap-2">
              {busy && <Loader2 className="w-4 h-4 text-amber-600 animate-spin" />}
              {editing && plan.isCustom && (
                <button
                  onClick={handleReset}
                  disabled={busy}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  استعادة الخطة الافتراضية
                </button>
              )}
              <button
                onClick={() => (editing ? finishEditing() : setEditing(true))}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gray-900 text-white hover:bg-gray-800"
              >
                {editing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                {editing ? "تم" : "تعديل الخطة"}
              </button>
            </div>
          </div>

          {levels.map((item) => {
            const courses = coursesFor(plan.levels, item.key);
            const isCurrent = item.key === currentLevel;

            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-4 transition ${
                  isCurrent
                    ? "border-amber-300 bg-amber-50/50"
                    : "border-line bg-cream-25"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-gray-800">
                        {item.label}
                      </h3>

                      {isCurrent && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-700 text-[10px] font-extrabold">
                          مستواك الحالي
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-gray-400 mt-1">
                      {item.description}
                    </p>
                  </div>

                  <span className="text-xs font-bold text-gray-500">
                    {courses.length} مقررات • {levelHours(plan.levels, item.key)} ساعة
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 mt-4">
                  {courses.map((course) => (
                    <span
                      key={course.code}
                      title={course.name}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${
                        isCurrent
                          ? "bg-white border border-amber-200 text-gray-700"
                          : "bg-cream-50 border border-line text-gray-600"
                      }`}
                    >
                      {course.code}
                      {editing && (
                        <button
                          onClick={() => handleRemove(item.key, course.code)}
                          disabled={busy}
                          className="-ml-1 p-0.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40"
                          title={`حذف ${course.code}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </span>
                  ))}

                  {editing && addingTo !== item.key && (
                    <button
                      onClick={() => {
                        setAddingTo(item.key);
                        setMessage(item.key, null);
                      }}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-dashed border-amber-400 text-amber-700 hover:bg-amber-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة مادة
                    </button>
                  )}
                </div>

                <LevelMessage message={messages[item.key]} onClose={() => setMessage(item.key, null)} />

                {editing && addingTo === item.key && (
                  <AddCoursePicker
                    plan={plan.levels}
                    level={item.key}
                    busy={busy}
                    onAdd={(code) => handleAdd(item.key, code)}
                    onClose={() => setAddingTo(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
