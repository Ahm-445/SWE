/* eslint-disable react-hooks/set-state-in-effect -- results reload whenever the submitted search changes. */
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, DownloadCloud, EyeOff, Loader2, MessageSquareWarning, RotateCcw, Search, Trash2 } from "lucide-react";
import { apiRequest } from "../../utils/api";

const REASONS = { vulgar: "ألفاظ خادشة", insult: "إساءة", threat: "تهديد", advert: "إعلان/تواصل" };
const EMPTY_FILTERS = { q: "", from: "", to: "", status: "all", type: "", source: "" };

const dateOf = (review) => new Date(review.postedAt || review.createdAt);
const formatDate = (value) => (value ? new Date(value).toLocaleDateString("ar-SA", { year: "numeric", month: "short", day: "numeric" }) : "—");

function hiddenLabel(reason) {
  if (!reason) return null;
  if (reason === "admin") return "حذفها المشرف";
  if (reason.startsWith("auto:")) {
    return `مخفي تلقائياً: ${reason.slice(5).split(",").map((r) => REASONS[r] || r).join("، ")}`;
  }
  return reason;
}

// unimake import status + button.
function RatingsImport() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;
    apiRequest("/evaluations/admin/ratings-sync")
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setError("");
        if (data.job.running) timer = setTimeout(() => setTick((t) => t + 1), 4000);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tick]);

  const start = async () => {
    try {
      await apiRequest("/evaluations/admin/ratings-sync", { method: "POST" });
    } catch (err) {
      setError(err.message);
    }
    setTick((t) => t + 1);
  };

  const job = status?.job;
  const last = status?.runs?.find((run) => run.finishedAt);
  return (
    <div className="rounded-2xl bg-cream-50 border border-line p-4 mb-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="text-sm text-gray-600">
          <p className="font-bold text-gray-800">الاستيراد الأسبوعي من unimake</p>
          <p className="mt-1">
            {last
              ? `آخر استيراد: ${new Date(last.finishedAt).toLocaleString("ar-SA")} — ${last.ok ? `أُضيف ${last.summary?.added ?? 0} تقييم، أُخفي منها ${last.summary?.filtered ?? 0}` : `فشل: ${last.error || ""}`}`
              : "لم يتم أي استيراد بعد."}
          </p>
        </div>
        <button
          onClick={start}
          disabled={job?.running}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 disabled:opacity-60 shrink-0"
        >
          {job?.running ? <Loader2 className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
          {job?.running ? "جاري الاستيراد..." : "استيراد الآن"}
        </button>
      </div>
      {job?.running && (
        <div className="mt-3 text-xs text-gray-500 space-y-0.5" dir="ltr">
          {job.log.slice(-4).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      )}
      {error && <p className="mt-2 text-sm font-bold text-red-600">{error}</p>}
    </div>
  );
}

// Search reviews by doctor/course name or text and by date; hide or restore them.
export default function AdminReviews() {
  const [form, setForm] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page) });
    for (const [key, value] of Object.entries(filters)) if (value && value !== "all") params.set(key, value);
    setLoading(true);
    apiRequest(`/evaluations/admin/reviews?${params}`)
      .then((data) => !cancelled && (setResult(data), setError("")))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filters, page, reload]);

  const submit = (event) => {
    event.preventDefault();
    setPage(1);
    setFilters(form);
  };

  const clear = () => {
    setForm(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const act = async (review, action) => {
    setBusyId(review.id);
    try {
      if (action === "hide") await apiRequest(`/evaluations/admin/reviews/${review.id}`, { method: "DELETE" });
      else await apiRequest(`/evaluations/admin/reviews/${review.id}/restore`, { method: "POST" });
      setReload((n) => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const field = "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-400";
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <section className="bg-white rounded-3xl border border-line shadow-sm p-5 md:p-7 mb-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-2xl bg-amber-100 flex items-center justify-center">
          <MessageSquareWarning className="w-5 h-5 text-amber-700" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-gray-800">إدارة التقييمات</h2>
          <p className="text-sm text-gray-500 mt-1">ابحث باسم الدكتور أو المقرر أو نص التعليق، وبالتاريخ، ثم احذف أو استعد.</p>
        </div>
      </div>

      <RatingsImport />

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-6 gap-3 mb-5">
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-gray-500 mb-1">الاسم أو النص</label>
          <input value={form.q} onChange={set("q")} placeholder="مثال: الدنقير، عال 212" className={field} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">من تاريخ</label>
          <input type="date" value={form.from} onChange={set("from")} className={field} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">إلى تاريخ</label>
          <input type="date" value={form.to} onChange={set("to")} className={field} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">الحالة</label>
          <select value={form.status} onChange={set("status")} className={field}>
            <option value="all">الكل</option>
            <option value="visible">ظاهرة</option>
            <option value="hidden">مخفية</option>
            <option value="auto">أخفاها الفلتر</option>
            <option value="admin">حذفها المشرف</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">النوع والمصدر</label>
          <div className="flex gap-2">
            <select value={form.type} onChange={set("type")} className={field}>
              <option value="">الكل</option>
              <option value="doctor">دكاترة</option>
              <option value="subject">مقررات</option>
            </select>
            <select value={form.source} onChange={set("source")} className={field}>
              <option value="">الكل</option>
              <option value="site">الموقع</option>
              <option value="unimake">unimake</option>
            </select>
          </div>
        </div>
        <div className="md:col-span-6 flex gap-2">
          <button type="submit" className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold">
            <Search className="w-4 h-4" /> بحث
          </button>
          <button type="button" onClick={clear} className="px-4 py-2.5 rounded-xl border border-line text-sm font-bold text-gray-600 hover:bg-cream-50">
            مسح
          </button>
        </div>
      </form>

      {error && <p className="mb-3 text-sm font-bold text-red-600">{error}</p>}

      <div className="flex items-center justify-between mb-3 text-sm text-gray-500">
        <span>{result ? `${result.total} تقييم` : ""}</span>
        {result && result.pages > 1 && (
          <div className="flex items-center gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg border border-line disabled:opacity-40" aria-label="السابق">
              <ChevronRight className="w-4 h-4" />
            </button>
            <span>{page} / {result.pages}</span>
            <button onClick={() => setPage((p) => Math.min(result.pages, p + 1))} disabled={page >= result.pages} className="p-1.5 rounded-lg border border-line disabled:opacity-40" aria-label="التالي">
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {loading && !result ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-amber-600" /></div>
      ) : result?.reviews.length === 0 ? (
        <p className="text-center py-10 text-gray-400">لا توجد تقييمات مطابقة.</p>
      ) : (
        <div className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
          {result?.reviews.map((review) => {
            const hidden = hiddenLabel(review.hiddenReason);
            return (
              <div key={review.id} className={`rounded-2xl border p-4 ${review.hidden ? "border-red-200 bg-red-50/60" : "border-line bg-cream-25c"}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-extrabold text-gray-800 text-sm">{review.Target?.name || "—"}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 font-bold">{review.Target?.type === "subject" ? "مقرر" : "دكتور"}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 font-bold">{review.source === "unimake" ? "unimake" : "الموقع"}</span>
                  <span className="text-gray-400">{formatDate(dateOf(review))}</span>
                  {hidden && (
                    <span className="px-2 py-0.5 rounded-lg bg-red-100 text-red-700 font-bold flex items-center gap-1">
                      <EyeOff className="w-3 h-3" /> {hidden}
                    </span>
                  )}
                  <span className="flex-1" />
                  {review.hidden ? (
                    <button onClick={() => act(review, "restore")} disabled={busyId === review.id} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50">
                      <RotateCcw className="w-3.5 h-3.5" /> استعادة
                    </button>
                  ) : (
                    <button onClick={() => act(review, "hide")} disabled={busyId === review.id} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold disabled:opacity-50">
                      <Trash2 className="w-3.5 h-3.5" /> حذف
                    </button>
                  )}
                </div>
                {(review.difficulty || review.grade || review.instructor || review.subjectName) && (
                  <p className="mt-2 text-xs text-gray-500">
                    {[review.subjectName, review.difficulty, review.grade && `القريد: ${review.grade}`, review.instructor && `درست عند: ${review.instructor}`].filter(Boolean).join(" • ")}
                  </p>
                )}
                <p className="mt-2 text-sm text-gray-700 whitespace-pre-line line-clamp-4">{review.comment || <span className="text-gray-400">بدون تعليق</span>}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
