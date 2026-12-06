/* eslint-disable react-hooks/set-state-in-effect -- loading sections intentionally updates request state. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Heart, Info, Loader2, Share2, X } from "lucide-react";
import { courses as catalog } from "../data/courses";
import { getStoredUser } from "../utils/api";
import { fetchPlan, getCachedPlan } from "../utils/plan";
import { DEFAULT_FILTERS, buildSchedules, codeKey, colorFor, selectionProblems, untimedChoices } from "../utils/scheduleEngine";
import {
  addFavorite,
  isFavorite,
  loadFavorites,
  loadInputs,
  loadSections,
  removeFavorite,
  saveInputs,
  shareAsPng,
} from "../utils/scheduleStore";
import CoursePicker from "../Components/schedule/CoursePicker";
import WeekGrid from "../Components/schedule/WeekGrid";
import FiltersPanel from "../Components/schedule/FiltersPanel";
import DetailsModal from "../Components/schedule/DetailsModal";

const scoreTone = (score) => (score >= 75 ? "#86efac" : score >= 50 ? "#fcd34d" : "#fca5a5");

export default function Schedule() {
  const saved = useMemo(() => loadInputs(), []);
  const [gender, setGender] = useState(saved?.gender || "male");
  const [selected, setSelected] = useState(saved?.selected || []);
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...(saved?.filters || {}) });
  const [pins, setPins] = useState({});
  const [view, setView] = useState("pick");
  const [page, setPage] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [problems, setProblems] = useState([]);
  const [notice, setNotice] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [sharing, setSharing] = useState(false);
  const [jumpTo, setJumpTo] = useState(null);
  const exportRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    loadSections(gender)
      .then((data) => !cancelled && setSnapshot(data))
      .catch((error) => !cancelled && setLoadError(error.message || "تعذر تحميل الشعب."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [gender]);

  useEffect(() => saveInputs({ gender, selected, filters }), [gender, selected, filters]);

  const colors = useMemo(() => Object.fromEntries(selected.map((code, i) => [code, colorFor(i)])), [selected]);
  const ratings = useMemo(() => snapshot?.ratings || {}, [snapshot]);

  // Selected catalogue codes -> synced course data (same order as chosen).
  const courseData = useMemo(() => {
    const byKey = new Map((snapshot?.courses || []).map((course) => [codeKey(course.code), course]));
    return selected.map((code) => byKey.get(codeKey(code))).filter(Boolean);
  }, [snapshot, selected]);

  const result = useMemo(
    () => (view === "results" && courseData.length ? buildSchedules(courseData, { filters, pins, ratings }) : null),
    [view, courseData, filters, pins, ratings]
  );
  const schedules = useMemo(() => result?.schedules || [], [result]);
  const current = schedules[Math.min(page, Math.max(schedules.length - 1, 0))];

  // Section choices for courses without class times (project, training...), shown under the grid.
  const choices = useMemo(() => {
    if (!current) return {};
    return Object.fromEntries(
      current.options
        .filter((option) => option.slots.length === 0)
        .map((option) => [option.course.code, untimedChoices(option.course, option, { filters, ratings })])
    );
  }, [current, filters, ratings]);

  // Picking an untimed section pins it; the rest of the schedule stays as it is.
  const chooseUntimed = (code, optionId) => {
    const keep = Object.fromEntries(current.options.map((option) => [option.course.code, option.id]));
    setPins((p) => ({ ...p, [code]: optionId }));
    setJumpTo({ ...keep, [code]: optionId });
  };

  // After the list is rebuilt, return to the same arrangement of classes.
  useEffect(() => {
    if (!jumpTo) return;
    const index = schedules.findIndex((s) => s.options.every((option) => jumpTo[option.course.code] === option.id));
    setPage(index >= 0 ? index : 0);
    setJumpTo(null);
  }, [jumpTo, schedules]);

  const flash = (text) => {
    setNotice(text);
    setTimeout(() => setNotice(""), 3500);
  };

  const addCourse = (code) => {
    const found = selectionProblems(code, selected, catalog);
    if (found.length) {
      setProblems(found);
      return false;
    }
    setProblems([]);
    setSelected((list) => [...list, code]);
    setPins({});
    return true;
  };

  const removeCourse = (code) => {
    setSelected((list) => list.filter((c) => c !== code));
    setPins((p) => Object.fromEntries(Object.entries(p).filter(([c]) => c !== code)));
    setProblems([]);
  };

  const importFromPlan = async () => {
    const user = getStoredUser();
    let plan = getCachedPlan(user?.id);
    try {
      plan = await fetchPlan(user?.id);
    } catch {
      // Use the cached plan when offline.
    }
    const codes = plan.levels[user?.term_level || "third"] || [];
    const offered = new Set((snapshot?.courses || []).map((c) => codeKey(c.code)));
    const next = [...selected];
    const skipped = [];
    for (const code of codes) {
      if (next.some((c) => codeKey(c) === codeKey(code))) continue;
      if (!offered.has(codeKey(code))) {
        skipped.push(`${code} غير مطروحة هذا الترم.`);
        continue;
      }
      const issues = selectionProblems(code, next, catalog);
      if (issues.length) skipped.push(...issues);
      else next.push(code);
    }
    setSelected(next);
    setPins({});
    setProblems(skipped);
    flash(`تمت إضافة ${next.length - selected.length} مواد من خطتك.`);
  };

  const create = () => {
    setPins({});
    setPage(0);
    setView("results");
  };

  const togglePin = (option) => {
    setPins((p) => {
      const next = { ...p };
      if (next[option.course.code] === option.id) delete next[option.course.code];
      else next[option.course.code] = option.id;
      return next;
    });
    setPage(0);
  };

  const saveFavorite = () => {
    if (!current) return;
    addFavorite({ gender, selected, filters, schedule: current, term: snapshot?.term });
    setFavorites(loadFavorites());
    flash("تم حفظ الجدول في المفضلة.");
  };

  const openFavorite = (fav) => {
    setGender(fav.gender);
    setSelected(fav.selected);
    setFilters({ ...DEFAULT_FILTERS, ...fav.filters });
    setPins(fav.pins);
    setPage(0);
    setView("results");
  };

  const share = async () => {
    setSharing(true);
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const outcome = await shareAsPng(exportRef.current, `swe-schedule-${page + 1}.png`);
      if (outcome === "downloaded") flash("تم تنزيل صورة الجدول.");
    } catch (error) {
      flash(error.message || "تعذر إنشاء الصورة.");
    } finally {
      setSharing(false);
    }
  };

  if (view === "pick") {
    return (
      <div dir="rtl" className="min-h-screen bg-cream-page font-custom px-4 py-8 md:px-8 pb-24">
        <CoursePicker
          catalog={catalog}
          snapshot={snapshot}
          loading={loading}
          loadError={loadError}
          gender={gender}
          onGender={(g) => {
            setGender(g);
            setPins({});
          }}
          selected={selected}
          onAdd={addCourse}
          onRemove={removeCourse}
          onImport={importFromPlan}
          problems={problems}
          onDismissProblems={() => setProblems([])}
          onCreate={create}
          favorites={favorites}
          onOpenFavorite={openFavorite}
          onDeleteFavorite={(id) => {
            removeFavorite(id);
            setFavorites(loadFavorites());
          }}
          colors={colors}
        />
        {notice && <Toast text={notice} />}
      </div>
    );
  }

  const notOffered = selected.filter((code) => !courseData.some((c) => codeKey(c.code) === codeKey(code)));

  return (
    <div dir="rtl" className="min-h-screen bg-cream-page font-custom px-3 py-6 md:px-6 pb-24">
      <div className="max-w-7xl mx-auto">
        <button onClick={() => setView("pick")} className="mb-4 flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-gray-900">
          <ArrowRight className="w-4 h-4" /> تعديل المواد
        </button>

        {notOffered.length > 0 && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">
            تم استبعاد مواد غير مطروحة هذا الترم: {notOffered.join("، ")}
          </div>
        )}

        <div className="flex flex-col xl:flex-row gap-6 items-start">
          <div className="flex-1 w-full min-w-0">
            {current ? (
              <div className="rounded-[2rem] border border-line bg-white p-3 md:p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-bold text-gray-700">
                    <span>الساعات: {current.stats.hours}</span>
                    <span>الساعات الفعلية: {current.stats.contact}</span>
                    <span>أيام الدوام: {current.stats.days}</span>
                    <span className="flex items-center gap-2">
                      تقييم الجدول:
                      <span className="w-3.5 h-3.5 rounded-full" style={{ background: scoreTone(current.stats.score) }} title={`${current.stats.score}/100`} />
                    </span>
                  </div>

                  <div className="flex items-center gap-2" dir="ltr">
                    <IconButton label="السابق" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="bg-blue-600 text-white"><ChevronLeft className="w-5 h-5" /></IconButton>
                    <input
                      type="number"
                      min={1}
                      max={schedules.length}
                      value={page + 1}
                      onChange={(e) => setPage(Math.min(Math.max(Number(e.target.value) - 1 || 0, 0), schedules.length - 1))}
                      className="w-14 rounded-xl border border-line bg-cream-100 py-2 text-center font-bold text-gray-800"
                      aria-label="رقم الجدول"
                    />
                    <span className="font-bold text-gray-600">/ {schedules.length}{result.truncated ? "+" : ""}</span>
                    <IconButton label="التالي" onClick={() => setPage((p) => Math.min(schedules.length - 1, p + 1))} disabled={page >= schedules.length - 1} className="bg-blue-600 text-white"><ChevronRight className="w-5 h-5" /></IconButton>
                  </div>
                </div>

                <WeekGrid schedule={current} colors={colors} pins={pins} onTogglePin={togglePin} choices={choices} onChoose={chooseUntimed} />

                <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
                  <div className="flex items-center gap-2">
                    <IconButton label="تفاصيل الجدول" onClick={() => setShowDetails(true)} className="bg-blue-600 text-white"><Info className="w-5 h-5" /></IconButton>
                    <IconButton label="حفظ في المفضلة" onClick={saveFavorite} className="bg-red-600 text-white">
                      <Heart className={`w-5 h-5 ${isFavorite(current) ? "fill-current" : ""}`} />
                    </IconButton>
                    <button onClick={share} disabled={sharing} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                      {sharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />} مشاركة
                    </button>
                  </div>

                </div>
                {result.truncated && (
                  <p className="mt-3 text-xs text-gray-400">يوجد أكثر من {schedules.length} جدول؛ نعرض الأفضل منها. استخدم الفلاتر أو ثبّت شعبة لتضييق النتائج.</p>
                )}
              </div>
            ) : (
              <div className="rounded-[2rem] border border-red-200 bg-white p-8 text-center">
                <X className="w-10 h-10 mx-auto text-red-400 mb-3" />
                <h2 className="text-xl font-extrabold text-gray-800 mb-3">لا يوجد جدول مناسب</h2>
                <ul className="space-y-2 text-sm font-bold text-red-600">
                  {(result?.problems?.length ? result.problems : ["اختر مادة واحدة على الأقل مطروحة هذا الترم."]).map((p) => <li key={p}>{p}</li>)}
                </ul>
                {Object.keys(pins).length > 0 && (
                  <button onClick={() => setPins({})} className="mt-5 rounded-xl border border-line px-4 py-2 text-sm font-bold text-gray-700 hover:bg-cream-50">إلغاء كل التثبيتات</button>
                )}
              </div>
            )}
          </div>

          <div className="w-full xl:w-[340px] shrink-0">
            <FiltersPanel
              filters={filters}
              onChange={(next) => {
                setFilters(next);
                setPage(0);
              }}
              onReset={() => {
                setFilters(DEFAULT_FILTERS);
                setPins({});
                setPage(0);
              }}
              courses={courseData}
              colors={colors}
              ratings={ratings}
            />
          </div>
        </div>
      </div>

      {showDetails && current && <DetailsModal schedule={current} colors={colors} ratings={ratings} onClose={() => setShowDetails(false)} />}

      {/* Off-screen copy used to render the PNG. */}
      {sharing && current && (
        <div className="fixed top-0 -left-[12000px]" aria-hidden="true">
          <div ref={exportRef} dir="rtl" className="font-custom bg-cream-page p-8 w-[1064px]">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-2xl font-extrabold text-gray-800">جدولي الدراسي</p>
                <p className="text-sm text-gray-500 mt-1">{snapshot?.term} • {current.stats.hours} ساعة • {current.options.map((o) => o.course.code).join("، ")}</p>
              </div>
              <div className="flex items-center gap-2">
                <img src="/Logo.png" alt="" className="w-12 h-12 object-contain" />
                <p className="font-extrabold text-gray-800">هندسة البرمجيات</p>
              </div>
            </div>
            <WeekGrid schedule={current} colors={colors} exportMode />
            <p className="text-center text-xs text-gray-400 mt-4">sweksu.fyi</p>
          </div>
        </div>
      )}

      {notice && <Toast text={notice} />}
    </div>
  );
}

function IconButton({ label, className = "", children, ...props }) {
  return (
    <button aria-label={label} title={label} className={`w-11 h-11 rounded-xl flex items-center justify-center disabled:opacity-40 ${className}`} {...props}>
      {children}
    </button>
  );
}

// Portal: the page wrapper's fade-in transform would otherwise trap position: fixed.
function Toast({ text }) {
  return createPortal(
    <div dir="rtl" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-gray-900 px-5 py-3 text-sm font-bold text-white shadow-xl font-custom">
      {text}
    </div>,
    document.body
  );
}
