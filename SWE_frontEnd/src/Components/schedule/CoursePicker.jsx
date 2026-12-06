import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CalendarPlus, Download, Heart, Info, Search, Trash2, X } from "lucide-react";
import { codeKey } from "../../utils/scheduleEngine";

export default function CoursePicker({
  catalog,
  snapshot,
  loading,
  loadError,
  gender,
  onGender,
  selected,
  onAdd,
  onRemove,
  onImport,
  problems,
  onDismissProblems,
  onCreate,
  favorites,
  onOpenFavorite,
  onDeleteFavorite,
  colors,
}) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const boxRef = useRef(null);

  const offered = useMemo(
    () => new Map((snapshot?.courses || []).map((course) => [codeKey(course.code), course])),
    [snapshot]
  );

  const matches = useMemo(() => {
    const text = query.trim();
    const chosen = new Set(selected.map(codeKey));
    return catalog
      .filter((course) => !chosen.has(codeKey(course.code)))
      .filter((course) => !text || course.code.includes(text) || course.name.includes(text) || codeKey(course.code).includes(text))
      .map((course) => ({ course, available: offered.has(codeKey(course.code)) }))
      .sort((a, b) => Number(b.available) - Number(a.available))
      .slice(0, 30);
  }, [catalog, query, selected, offered]);

  const hours = selected.reduce((sum, code) => sum + (catalog.find((c) => c.code === code)?.hours || 0), 0);
  const synced = snapshot?.syncedAt ? new Date(snapshot.syncedAt).toLocaleString("ar-SA", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <section className="max-w-3xl mx-auto bg-white rounded-[2rem] border border-line shadow-sm p-6 md:p-8">
      <div className="text-center mb-6">
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-800">إنشاء جدول</h1>
        <p className="text-gray-500 mt-2">حدد موادك لإنشاء كل الجداول الممكنة بدون تعارض.</p>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-100/40 p-4 mb-6 text-sm text-blue-600">
        <Info className="w-5 h-5 shrink-0" />
        {loading
          ? "جاري تحميل الشعب..."
          : loadError
          ? <span className="text-red-600 font-bold">{loadError}</span>
          : <span>شعب {snapshot?.term || "الترم الحالي"} من البوابة الأكاديمية{synced ? ` — آخر تحديث ${synced}` : ""}.</span>}
      </div>

      <p className="font-extrabold text-gray-800 mb-3">الجنس</p>
      <div className="flex gap-6 mb-6">
        {[["male", "ذكر"], ["female", "أنثى"]].map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
            <input type="radio" name="gender" checked={gender === value} onChange={() => onGender(value)} className="accent-blue-600 w-4 h-4" />
            {label}
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between mb-3">
        <p className="font-extrabold text-gray-800">المواد</p>
        <button onClick={onImport} className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline">
          <Download className="w-4 h-4" /> استيراد مواد مستواي من الخطة
        </button>
      </div>

      <div className="relative" ref={boxRef}>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-cream-100 p-2 min-h-[56px] focus-within:ring-2 focus-within:ring-amber-500">
          {selected.map((code) => (
            <span key={code} className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-extrabold text-[#1f2937]" style={{ background: colors[code] }}>
              {code}
              <button onClick={() => onRemove(code)} aria-label={`حذف ${code}`} className="opacity-70 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
            </span>
          ))}
          <div className="relative flex-1 min-w-[160px]">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              placeholder={selected.length ? "أضف مادة" : "ابحث باسم المادة أو رمزها، مثال: هاب 321"}
              className="w-full bg-transparent px-2 py-2 pr-8 text-sm text-gray-800 outline-none"
            />
            <Search className="w-4 h-4 text-gray-400 absolute right-1 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {focused && (
          <div className="absolute z-30 mt-2 w-full max-h-72 overflow-y-auto rounded-2xl border border-line bg-white shadow-xl">
            {matches.length === 0 && <p className="p-4 text-center text-sm text-gray-400">لا توجد مواد مطابقة.</p>}
            {matches.map(({ course, available }) => (
              <button
                key={course.code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (!available) return;
                  onAdd(course.code);
                  setQuery("");
                }}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-right border-b border-line-soft last:border-none ${available ? "hover:bg-amber-50" : "opacity-50 cursor-not-allowed"}`}
              >
                <span>
                  <span className="font-extrabold text-gray-800 text-sm">{course.code}</span>
                  <span className="text-xs text-gray-500"> — {course.name}</span>
                </span>
                <span className="text-[11px] font-bold text-gray-400 shrink-0">
                  {available ? `${course.hours} ساعات` : "غير مطروحة"}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {selected.length > 0 && <p className="text-xs font-bold text-blue-600 mt-2">{hours} ساعة</p>}

      {problems.length > 0 && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <ul className="space-y-1 text-sm font-bold">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
            <button onClick={onDismissProblems} aria-label="إغلاق" className="p-1 rounded-lg hover:bg-red-100"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      <button
        onClick={onCreate}
        disabled={!selected.length || loading || Boolean(loadError)}
        className="mt-6 w-full flex items-center justify-center gap-2 rounded-2xl bg-gray-900 py-3.5 text-white font-extrabold hover:bg-gray-800 disabled:opacity-40"
      >
        <CalendarPlus className="w-5 h-5" /> إنشاء الجداول
      </button>

      {favorites.length > 0 && (
        <div className="mt-8">
          <p className="flex items-center gap-2 font-extrabold text-gray-800 mb-3"><Heart className="w-4 h-4 text-red-500" /> جداولي المفضلة</p>
          <ul className="space-y-2">
            {favorites.map((fav) => (
              <li key={fav.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-cream-50 px-4 py-2.5">
                <button onClick={() => onOpenFavorite(fav)} className="text-right text-sm font-bold text-gray-700 hover:text-amber-700">
                  {fav.label}
                  <span className="block text-[11px] font-medium text-gray-400">
                    {fav.gender === "female" ? "طالبات" : "طلاب"} • {new Date(fav.savedAt).toLocaleDateString("ar-SA")}
                  </span>
                </button>
                <button onClick={() => onDeleteFavorite(fav.id)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50" aria-label="حذف من المفضلة">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
