import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Calculator,
  UserX,
  User,
  Star,
  Newspaper,
  Menu,
  X,
  Mail,
  ShieldCheck,
  Moon,
  Sun,
} from "lucide-react";
import { useTheme } from "../utils/theme";

function getStoredUser() {
  const token = localStorage.getItem("token");
  const storedUser = localStorage.getItem("user");

  if (!token || !storedUser) return null;

  try {
    return JSON.parse(storedUser);
  } catch {
    return null;
  }
}

export default function Navbar() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const [user, setUser] = useState(getStoredUser);
  const { resolved: theme, setPreference: setTheme } = useTheme();
  const isDark = theme === "dark";
  const toggleTheme = () => setTheme(isDark ? "light" : "dark");
  const ThemeIcon = isDark ? Sun : Moon;
  const themeLabel = isDark ? "الوضع الفاتح" : "الوضع الليلي";

  useEffect(() => {
    // لو صار Login / Logout في صفحة ثانية
    const handleStorageChange = () => {
      setUser(getStoredUser());
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const handleNavigate = (path) => {
    navigate(path);
    setIsOpen(false);
  };

  const isLoggedIn = !!user;
  const isAdmin = user?.role === "admin";

  // العناصر العامة
  const publicItems = [
    {
      title: "أخبار",
      icon: Newspaper,
      path: "/news",
    },
    {
      title: "تواصل",
      icon: Mail,
      path: "/contact",
    },
    {
      title: "الطالب",
      icon: User,
      path: "/student"
    },
  ];

  // العناصر التي تظهر فقط بعد تسجيل الدخول
  const authenticatedItems = [
    {
      title: "أخبار",
      icon: Newspaper,
      path: "/news",
    },
    {
      title: "تواصل",
      icon: Mail,
      path: "/contact",
    },
    {
      title: "الجدول",
      icon: Calendar,
      path: "/schedule",
    },
    {
      title: "المعدل",
      icon: Calculator,
      path: "/gpa",
    },
    {
      title: "الغياب",
      icon: UserX,
      path: "/absence",
    },
    {
      title: "التقييم",
      icon: Star,
      path: "/evaluation",
    },
    {
      title: "لوحة التحكم",
      icon: User,
      path: "/dashboard",
    },
  ];

  // لوحة الأدمن
  const adminItems = [
    {
      title: "لوحة التحكم",
      icon: ShieldCheck,
      path: "/admin",
    },
  ];

  let navItems = [...publicItems];

  if (isLoggedIn) {
    navItems = [...authenticatedItems];
  }

  if (isAdmin) {
    navItems = [...adminItems];
  }

  return (
    <nav
      dir="rtl"
      className="font-custom bg-cream-page w-full sticky top-0 z-50 border-b border-line"
    >
      <div className="flex items-center justify-between px-4 py-2 max-w-7xl mx-auto">

        {/* Logo */}
        <div
          onClick={() => handleNavigate("/")}
          className="flex items-center gap-2 cursor-pointer group"
        >
          <img
            className="lg:w-[90px] lg:h-[90px] w-[60px] h-[60px] object-contain transition-transform group-hover:scale-105"
            src="/Logo.png"
            alt="Logo"
          />

          <p className="text-shadow-xs lg:text-2xl font-bold text-gray-800">
            هندسة البرمجيات
          </p>
        </div>

        {/* Desktop Navbar */}
        <div className="hidden md:flex items-center gap-6 text-[0.9em] lg:text-[1em] text-gray-700 font-semibold">

          {navItems.map((item, index) => (
            <p
              key={index}
              onClick={() => handleNavigate(item.path)}
              className="cursor-pointer hover:text-gray-900 hover:scale-105 duration-300 ease-in hover:text-shadow-lg"
            >
              {item.title}
            </p>
          ))}

        </div>

        <div className="flex items-center gap-2">
          {/* Night mode toggle */}
          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-2xl bg-white text-gray-700 hover:text-amber-600 active:scale-90 transition-all shadow-sm border border-line"
            aria-label={themeLabel}
            title={themeLabel}
          >
            <ThemeIcon className="w-5 h-5" />
          </button>

          {/* Mobile Button */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden p-2.5 rounded-2xl bg-cream-300b text-gray-800 active:scale-90 transition-all shadow-sm border border-line"
            aria-label="القائمة"
          >
            {isOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden fixed inset-0 top-[75px] bg-cream-page/95 backdrop-blur-md z-40 p-6 flex flex-col justify-between animate-in fade-in slide-in-from-top-4 duration-300 overflow-y-auto">

          <div>

            <p className="text-xs font-bold text-gray-400 mb-4 text-right">
              القائمة السريعة
            </p>

            <div className="grid grid-cols-2 gap-4">

              {navItems.map((item, index) => {
                const IconComponent = item.icon;

                return (
                  <div
                    key={index}
                    onClick={() => handleNavigate(item.path)}
                    className="flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-br border border-line shadow-sm hover:shadow-md active:scale-95 transition-all cursor-pointer group"
                  >
                    <div className="p-3 rounded-2xl bg-white/80 shadow-inner mb-3 group-hover:scale-110 transition-transform">
                      <IconComponent className="w-6 h-6 text-gray-800" />
                    </div>

                    <span className="font-bold text-gray-800 text-base">
                      {item.title}
                    </span>
                  </div>
                );
              })}

            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-line text-center">
            <p className="text-xs text-gray-500">
              مجتمع طلاب هندسة البرمجيات — KSU
            </p>
          </div>

        </div>
      )}
    </nav>
  );
}
