import { Eye, Gauge, MessageSquare, Plus, Star, ThumbsUp, Users } from "lucide-react";
import RatingBar from "./RatingBar";

const DIFFICULTY_ORDER = ["سهل جداً", "سهل", "متوسط", "صعب", "صعب جداً"];
const DIFFICULTY_COLORS = {
  "سهل جداً": "bg-emerald-500",
  "سهل": "bg-green-500",
  "متوسط": "bg-amber-500",
  "صعب": "bg-orange-500",
  "صعب جداً": "bg-red-500",
};
const DIFFICULTY_CHIP = {
  "سهل جداً": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "سهل": "bg-green-50 text-green-800 border-green-200",
  "متوسط": "bg-amber-50 text-amber-900 border-amber-200",
  "صعب": "bg-orange-50 text-orange-800 border-orange-200",
  "صعب جداً": "bg-red-50 text-red-700 border-red-200",
};

// Imported reviews only say "3 weeks ago" on unimake, so their date is approximate: show month and year.
function reviewDate(review) {
  const date = new Date(review.postedAt || review.createdAt);
  return review.source === "unimake"
    ? date.toLocaleDateString("ar-SA", { year: "numeric", month: "long" })
    : date.toLocaleDateString("ar-SA");
}

export default function EvaluationResults({ details, onAddReview }) {
  const { target, stats, reviews } = details;
  const averages = stats.averages || {};
  const hasScores = averages.final !== null && averages.final !== undefined;
  const distribution = stats.distribution || {};
  const hasDistribution = DIFFICULTY_ORDER.some((label) => distribution[label] !== undefined);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-line p-6 md:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-gray-100">
          <div className="text-center sm:text-right">
            <h2 className="text-2xl font-black text-gray-800">
              {target.name}
            </h2>

            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 mt-2">
              {target.department}
            </span>

            <div className="flex items-center justify-center sm:justify-start gap-4 mt-3 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-amber-600" />
                {stats.totalRatings} تقييم
              </span>

              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-gray-400" />
                {target.viewsCount} مشاهدة
              </span>
            </div>
          </div>

          {hasScores ? (
            <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white p-5 rounded-3xl shadow-sm text-center min-w-[140px]">
              <div className="flex items-center justify-center gap-1 text-amber-200 mb-1">
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                <span className="text-xs font-bold">التقييم العام</span>
              </div>
              <div className="text-3xl font-extrabold">
                {averages.final}%
              </div>
            </div>
          ) : stats.difficulty ? (
            <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white p-5 rounded-3xl shadow-sm text-center min-w-[140px]">
              <div className="flex items-center justify-center gap-1 text-amber-200 mb-1">
                <Gauge className="w-4 h-4 text-amber-200" />
                <span className="text-xs font-bold">الصعوبة</span>
              </div>
              <div className="text-2xl font-extrabold">{stats.difficulty}</div>
              {stats.averageGrade && (
                <div className="text-xs text-amber-100 mt-1 font-bold">متوسط القريد: {stats.averageGrade}</div>
              )}
            </div>
          ) : null}
        </div>

        {hasScores && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            <RatingBar label="الشرح" value={averages.explanation} color="bg-emerald-500" />
            <RatingBar label="التعامل" value={averages.dealing} color="bg-blue-500" />
            <RatingBar label="الدرجات والتصحيح" value={averages.grading} color="bg-amber-500" />
            <RatingBar label="التحضير والالتزام" value={averages.attendance} color="bg-purple-500" />
          </div>
        )}

        {hasDistribution && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-gray-500">مستوى الصعوبة حسب الطلاب:</p>
              {hasScores && stats.difficulty && (
                <span className="text-xs font-bold text-gray-600">
                  {stats.difficulty}{stats.averageGrade ? ` • متوسط القريد: ${stats.averageGrade}` : ""}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DIFFICULTY_ORDER.map((label) => (
                <RatingBar key={label} label={label} value={distribution[label] || 0} color={DIFFICULTY_COLORS[label]} />
              ))}
            </div>
          </div>
        )}

        {stats.topTags?.length > 0 && (
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-bold text-gray-500 mb-3">
              الإشارات الأكثر تكراراً:
            </p>

            <div className="flex flex-wrap gap-2">
              {stats.topTags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs px-3 py-1.5 bg-cream-50 border border-line text-gray-700 font-semibold rounded-xl"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {stats.source === "unimake" && (
          <p className="mt-5 text-[11px] text-gray-400">
            تشمل الأرقام والتعليقات تقييمات الطلاب على{" "}
            <a href="https://www.unimake.xyz/ratings" target="_blank" rel="noreferrer" className="underline hover:text-gray-600">
              unimake
            </a>
            {target.externalSyncedAt && ` (آخر تحديث ${new Date(target.externalSyncedAt).toLocaleDateString("ar-SA")})`}.
          </p>
        )}

        <button
          onClick={onAddReview}
          className="w-full mt-6 py-3.5 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-sm"
        >
          <Plus className="w-5 h-5" /> إضافة تقييمك لـ {target.name}
        </button>
      </div>

      <div className="space-y-4">
        <h3 className="font-extrabold text-gray-800 text-lg flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-amber-600" />
          تجارب الطلاب ({reviews.length})
        </h3>

        {reviews.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-3xl border border-line text-gray-400">
            كن أول من يضيف تقييماً وتجربة!
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white rounded-2xl p-5 border border-line shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  {rev.difficulty && (
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${DIFFICULTY_CHIP[rev.difficulty] || "bg-gray-100 text-gray-700 border-line"}`}>
                      {rev.difficulty}
                    </span>
                  )}

                  {rev.subjectName && (
                    <span className="text-xs font-bold px-2.5 py-1 bg-amber-50 text-amber-900 rounded-lg border border-amber-200">
                      {rev.subjectName}
                    </span>
                  )}

                  {rev.grade && (
                    <span className="text-xs font-bold px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg">
                      القريد: {rev.grade}
                    </span>
                  )}

                  {rev.instructor && (
                    <span className="text-xs font-semibold px-2.5 py-1 bg-cream-50 text-gray-600 rounded-lg border border-line">
                      درست عند: {rev.instructor}
                    </span>
                  )}
                </div>

                <span className="text-[11px] text-gray-400 shrink-0">
                  {reviewDate(rev)}
                </span>
              </div>

              {rev.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {rev.tags.map((t, i) => (
                    <span
                      key={i}
                      className="text-[11px] bg-cream-50 text-gray-600 px-2 py-0.5 rounded-lg border border-line"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {rev.comment && (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line pt-1">
                  {rev.comment}
                </p>
              )}

              {(rev.source === "unimake" || rev.likes > 0) && (
                <div className="flex items-center justify-end gap-3 text-[11px] text-gray-400">
                  {rev.likes > 0 && (
                    <span className="flex items-center gap-1">
                      <ThumbsUp className="w-3 h-3" /> {rev.likes}
                    </span>
                  )}
                  {rev.source === "unimake" && <span>من unimake</span>}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
