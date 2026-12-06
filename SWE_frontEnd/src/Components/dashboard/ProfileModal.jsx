import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, Monitor, Moon, Sun, X } from "lucide-react";
import { LEVELS } from "../../data/plan";
import { apiRequest } from "../../utils/api";
import { useTheme } from "../../utils/theme";

const THEME_OPTIONS = [
  { value: "light", label: "فاتح", icon: Sun },
  { value: "dark", label: "ليلي", icon: Moon },
  { value: "system", label: "تلقائي", icon: Monitor },
];

// The backend stores names HTML-escaped; show the readable form in the input.
function decodeEntities(text = "") {
  const element = document.createElement("textarea");
  element.innerHTML = text;
  return element.value;
}

export default function ProfileModal({ user, onClose, onSaved }) {
  const [name, setName] = useState(() => decodeEntities(user?.name || ""));
  const [level, setLevel] = useState(user?.term_level || "third");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { preference, setPreference } = useTheme();

  const levelChanged = level !== user?.term_level;

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError("اكتب اسماً من حرفين على الأقل.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await apiRequest("/auth/me", {
        method: "PATCH",
        body: { name: cleanName, term_level: level },
      });
      onSaved(result);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Portal to <body>: the page wrapper's fade-in transform would otherwise trap position: fixed.
  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        dir="rtl"
        className="w-full max-w-md bg-white rounded-[2rem] border border-line shadow-xl p-6 font-custom"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-extrabold text-gray-800">الملف الشخصي</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:bg-cream-50" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="block text-xs font-bold text-gray-500 mb-2" htmlFor="profile-name">
          الاسم
        </label>
        <input
          id="profile-name"
          value={name}
          maxLength={60}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-cream-100 text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />

        <label className="block text-xs font-bold text-gray-500 mt-5 mb-2" htmlFor="profile-level">
          المستوى
        </label>
        <select
          id="profile-level"
          value={level}
          onChange={(event) => setLevel(event.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-cream-100 text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          {LEVELS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>

        {levelChanged && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            تغيير المستوى سيعيد خطتك الدراسية إلى الخطة الافتراضية وتُحذف تعديلاتك عليها.
          </div>
        )}

        <p className="text-xs font-bold text-gray-500 mt-5 mb-2">المظهر</p>
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPreference(value)}
                aria-pressed={active}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? "bg-amber-500 border-amber-500 text-gray-900 dark:text-cream-page"
                    : "border-line text-gray-500 hover:bg-cream-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-bold text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-6 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          حفظ
        </button>
      </form>
    </div>,
    document.body
  );
}
