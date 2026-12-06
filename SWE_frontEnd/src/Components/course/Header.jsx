import { useNavigate } from "react-router-dom";

export const CourseHeader = ({ course, progress, completedCount, allLectures, setShowExamModal }) => {
  const navigate = useNavigate();

  return (
    <div className="mb-8 font-custom">

          <button
            type="button"
            onClick={() =>
              navigate("/dashboard")
            }
            className="mb-5 flex items-center gap-2 text-sm font-bold text-gray-500 transition hover:text-ink"
          >
            <span className="text-lg">
              →
            </span>

            العودة للوحة التحكم
          </button>

          <div className="overflow-hidden rounded-3xl border border-line-2 bg-white shadow-sm">
            <div className="p-6 md:p-8">

              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">

                <div className="flex items-center gap-4">

                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-tint text-3xl">
                    📚
                  </div>

                  <div>

                    <p className="mb-1 text-sm font-bold text-brand">
                      {course.code ||
                        course.id}
                    </p>

                    <h1 className="text-2xl font-black text-ink md:text-3xl">
                      {course.name ||
                        course.title ||
                        "المادة"}
                    </h1>

                    {course.description && (
                      <p className="mt-2 text-sm leading-6 text-gray-500">
                        {course.description}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowExamModal(true)
                  }
                  className="rounded-xl bg-ink px-6 py-3 font-bold text-white transition hover:opacity-90"
                >
                  + إضافة اختبار
                </button>
              </div>

              {/* Progress */}

              <div className="mt-8 rounded-2xl bg-cream-page-alt p-5">

                <div className="mb-3 flex items-center justify-between gap-4">

                  <span className="font-bold text-ink">
                    تقدمك في المادة
                  </span>

                  <span className="font-black text-brand">
                    {progress}%
                  </span>
                </div>

                <div
                  dir="ltr"
                  className="h-3 overflow-hidden rounded-full bg-line-2"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-500"
                    style={{
                      width: `${progress}%`,
                    }}
                  />
                </div>

                <p className="mt-3 text-sm text-gray-500">
                  أنجزت{" "}
                  {completedCount} من{" "}
                  {allLectures.length}{" "}
                  محاضرة
                </p>
              </div>
            </div>
          </div>
        </div>
  )}
