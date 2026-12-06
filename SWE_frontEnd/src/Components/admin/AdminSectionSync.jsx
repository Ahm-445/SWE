import { useEffect, useState } from "react";
import { CalendarSync, Loader2 } from "lucide-react";
import { apiRequest } from "../../utils/api";

const GENDER = { male: "طلاب", female: "طالبات" };

// Shows when sections were last pulled from Edugate and lets the admin start a sync.
export default function AdminSectionSync() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  // Reload the status on every tick; while a sync runs, tick again every 3 seconds.
  useEffect(() => {
    let cancelled = false;
    let timer;
    apiRequest("/schedule/sync")
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setError("");
        if (data.job.running) timer = setTimeout(() => setTick((t) => t + 1), 3000);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tick]);

  const start = async () => {
    try {
      await apiRequest("/schedule/sync", { method: "POST" });
    } catch (err) {
      setError(err.message);
    }
    setTick((t) => t + 1);
  };

  const job = status?.job;
  return (
    <section className="bg-white rounded-3xl border border-line shadow-sm p-5 md:p-7 mb-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 flex items-center justify-center">
            <CalendarSync className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-gray-800">شعب الجدول الدراسي</h2>
            <p className="text-sm text-gray-500 mt-1">
              {status?.snapshots?.length
                ? status.snapshots.map((s) => `${GENDER[s.gender]}: ${new Date(s.syncedAt).toLocaleString("ar-SA")}`).join(" • ")
                : "لم تتم مزامنة الشعب بعد."}
            </p>
          </div>
        </div>
        <button
          onClick={start}
          disabled={job?.running}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 disabled:opacity-60"
        >
          {job?.running ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarSync className="w-4 h-4" />}
          {job?.running ? "جاري التحديث..." : "تحديث الشعب من البوابة"}
        </button>
      </div>
      {(job?.running || job?.error || job?.result) && (
        <div className="mt-4 rounded-2xl bg-cream-50 border border-line p-4 text-xs text-gray-600 space-y-1" dir="ltr">
          {job.log.slice(-6).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      )}
      {error && <p className="mt-3 text-sm font-bold text-red-600">{error}</p>}
    </section>
  );
}
