/* eslint-disable react-hooks/set-state-in-effect -- progress loading intentionally updates request state. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import UpcomingExams from "../Components/dashboard/UpcomingExams";
import DashboardHero from "../Components/dashboard/DashboardHero";
import StatsSection from "../Components/dashboard/StatsSection";
import CoursesSection from "../Components/dashboard/CoursesSection";
import StudyIdea from "../Components/dashboard/StudyIdea";
import Curriculum from "../Components/dashboard/Curriculum";
import ProfileModal from "../Components/dashboard/ProfileModal";
import Zkr from "../Components/dashboard/Zkr"
import { loadAbsenceCourses } from "../utils/absence";
import { API_BASE, getStoredUser } from "../utils/api";
import { LEVELS, LEVEL_NAMES } from "../data/plan";
import { coursesFor, fetchPlan, getCachedPlan, resetPlan, savePlan } from "../utils/plan";

export default function Dashboard() {
  const [progress, setProgress] = useState({});
  const [isProgressLoading, setIsProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState("");
  const [user, setUser] = useState(getStoredUser);
  const [plan, setPlan] = useState(() => getCachedPlan(getStoredUser()?.id));
  const [showProfile, setShowProfile] = useState(false);

  const navigate = useNavigate();
  const userId = user?.id;

  useEffect(() => {
    let cancelled = false;
    fetchPlan(userId)
      .then((saved) => !cancelled && setPlan(saved))
      .catch((error) => console.error("Dashboard plan:", error));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const currentLevel = user?.term_level || "third";
  const currentCourses = useMemo(
    () => coursesFor(plan.levels, currentLevel),
    [plan, currentLevel]
  );
  // Absence entries are saved by the Absence page in localStorage, keyed by course code.
  const absencesByCode = useMemo(
    () =>
      Object.fromEntries(
        loadAbsenceCourses({ id: userId }).map((entry) => [entry.code, entry])
      ),
    [userId]
  );
  const currentLevelName = LEVEL_NAMES[currentLevel] || "المستوى الدراسي";

  const handleSavePlan = async (levels) => setPlan(await savePlan(userId, levels));
  const handleResetPlan = async () => setPlan(await resetPlan(userId));

  const handleProfileSaved = ({ user: updatedUser, planReset }) => {
    localStorage.setItem("user", JSON.stringify(updatedUser));
    setUser(updatedUser);
    if (planReset || updatedUser.term_level !== user?.term_level) {
      fetchPlan(updatedUser.id).then(setPlan).catch(() => {});
    }
  };

  const totalHours = useMemo(
    () => currentCourses.reduce((sum, course) => sum + course.hours, 0),
    [currentCourses]
  );

  const loadProgress = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token || !currentCourses.length) {
      setProgress({});
      setIsProgressLoading(false);
      return;
    }

    try {
      setIsProgressLoading(true);
      setProgressError("");

      const results = await Promise.all(
        currentCourses.map(async (course) => {
          const courseId = encodeURIComponent(course.id);

          const [contentResponse, progressResponse] = await Promise.all([
            fetch(`${API_BASE}/courses/${courseId}/content`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch(`${API_BASE}/courses/${courseId}/progress`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

          const contentData = await contentResponse.json();
          const progressData = await progressResponse.json();

          if (!contentResponse.ok || !progressResponse.ok) {
            throw new Error(
              contentData.error ||
                progressData.error ||
                "تعذر تحميل تقدم المواد."
            );
          }

          const allContent = [
            ...(contentData.defaultContent || []),
            ...(contentData.userContent || []),
          ];

          const lectures = allContent.filter((item) => item.type === "lecture");

          const completedIds = new Set(
            (progressData || [])
              .filter((item) => item.completed)
              .map((item) => Number(item.content_id))
          );

          const value =
            lectures.length > 0
              ? Math.round(
                  (lectures.filter((lecture) =>
                    completedIds.has(Number(lecture.id))
                  ).length /
                    lectures.length) *
                    100
                )
              : 0;

          return [course.id, value];
        })
      );

      setProgress(Object.fromEntries(results));
    } catch (error) {
      console.error("Dashboard progress:", error);
      setProgressError(error.message || "تعذر تحميل تقدم المواد.");
    } finally {
      setIsProgressLoading(false);
    }
  }, [currentCourses]);

  useEffect(() => {
    loadProgress();

    const handleFocus = () => loadProgress();
    window.addEventListener("focus", handleFocus);

    return () => window.removeEventListener("focus", handleFocus);
  }, [loadProgress]);

  const completedCourses = currentCourses.filter(
    (course) => (progress[course.id] || 0) >= 100
  ).length;

  const overallProgress =
    currentCourses.length > 0
      ? Math.round(
          currentCourses.reduce(
            (sum, course) => sum + (progress[course.id] || 0),
            0
          ) / currentCourses.length
        )
      : 0;

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/student", { replace: true });
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-cream-page font-custom px-4 py-6 md:px-8 md:py-10 pb-20"
    >
      <div className="max-w-7xl mx-auto">
        <DashboardHero
          user={user}
          overallProgress={overallProgress}
          completedCourses={completedCourses}
          totalCourses={currentCourses.length}
          onLogout={handleLogout}
          onEditProfile={() => setShowProfile(true)}
        />

        <StatsSection
          totalCourses={currentCourses.length}
          totalHours={totalHours}
          completedCourses={completedCourses}
          overallProgress={overallProgress}
        />


        <div className=" flex flex-col xl:flex-row gap-6 items-start ">
          <div className=" flex-1 w-full ">
            <CoursesSection
              courses={currentCourses}
              progress={progress}
              absences={absencesByCode}
              loading={isProgressLoading}
              error={progressError}
              currentLevelName={currentLevelName}
              onOpenCourse={(id) => navigate(`/course/${id}`)}
            />
          </div>

        <div className=" w-full xl:w-[330px] flex-col space-y-6 shrink-0 ">
          <UpcomingExams courses={currentCourses} />
          <StudyIdea />
          <Zkr/>
        </div>

        </div>

        <div className="mt-8 md:mt-10">
          <Curriculum
            levels={LEVELS}
            plan={plan}
            currentLevel={currentLevel}
            onSave={handleSavePlan}
            onReset={handleResetPlan}
          />
        </div>
        
      </div>

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onSaved={handleProfileSaved}
        />
      )}
    </div>
  );
}
