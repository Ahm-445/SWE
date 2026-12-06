   export default function Content({
      contentTree,
      completedItems,
      expandedChapters,
      toggleChapter,
      openAddContent,
      renderLecture,
    }) {
      return (
   <section className="mb-8 font-custom">

          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <h2 className="text-2xl font-black text-ink">
                محتوى المادة
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                الفصول والمحاضرات الخاصة بالمادة
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                openAddContent(
                  null,
                  "chapter"
                )
              }
              className="rounded-xl bg-brand px-5 py-3 font-bold text-white transition hover:opacity-90"
            >
              + إضافة فصل
            </button>
          </div>

          {contentTree.length === 0 ? (
            <div className="rounded-3xl border border-line-2 bg-white p-10 text-center shadow-sm">

              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-tint text-3xl">
                📖
              </div>

              <h3 className="text-lg font-black text-ink">
                لا يوجد محتوى حتى الآن
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                أضف أول فصل للمادة للبدء.
              </p>

              <button
                type="button"
                onClick={() =>
                  openAddContent(
                    null,
                    "chapter"
                  )
                }
                className="mt-5 rounded-xl bg-ink px-5 py-3 font-bold text-white"
              >
                إضافة فصل
              </button>
            </div>
          ) : (
            <div
              dir="rtl"
              className="space-y-4"
            >
              {contentTree.map(
                (chapter, chapterIndex) => {

                  const isExpanded =
                    expandedChapters[
                      chapter.id
                    ] ?? true;

                  const chapterLectures =
                    chapter.children || [];

                  const chapterCompleted =
                    chapterLectures.filter(
                      (lecture) =>
                        completedItems[
                          lecture.id
                        ]
                    ).length;

                  return (
                    <div
                      key={chapter.id}
                      className="overflow-hidden rounded-3xl border border-line-2 bg-white shadow-sm"
                    >

                      {/* Chapter header */}

                      <div
                        dir="rtl"
                        className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
                      >

                        <button
                          type="button"
                          onClick={() =>
                            toggleChapter(
                              chapter.id
                            )
                          }
                          className="flex min-w-0 items-center gap-4 text-right"
                        >

                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint font-black text-brand">
                            {chapterIndex + 1}
                          </div>

                          <div className="min-w-0">

                            <h3 className="truncate text-lg font-black text-ink">
                              {chapter.title}
                            </h3>

                            <p className="mt-1 text-sm text-gray-500">
                              {chapterCompleted} من{" "}
                              {
                                chapterLectures.length
                              }{" "}
                              مكتملة
                            </p>
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">

                          <button
                            type="button"
                            onClick={() =>
                              openAddContent(
                                chapter.id,
                                "lecture"
                              )
                            }
                            className="rounded-xl border border-line-2 bg-cream-page-alt px-4 py-2 text-sm font-bold text-ink transition hover:border-brand"
                          >
                            + إضافة محاضرة
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              toggleChapter(
                                chapter.id
                              )
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream-page-alt text-ink"
                          >
                            {isExpanded
                              ? "⌃"
                              : "⌄"}
                          </button>
                        </div>
                      </div>

                      {/* Description */}

                      {chapter.description && (
                        <div className="border-t border-line-2 px-5 py-4 text-sm leading-7 text-gray-500">
                          {chapter.description}
                        </div>
                      )}

                      {/* Lectures */}

                      {isExpanded && (
                        <div className="border-t border-line-2 bg-cream-page-alt p-4">

                          {chapterLectures.length ===
                          0 ? (
                            <div className="rounded-2xl border border-dashed border-line-strong bg-white p-6 text-center">

                              <p className="text-sm text-gray-500">
                                لا توجد محاضرات في هذا
                                الفصل.
                              </p>

                              <button
                                type="button"
                                onClick={() =>
                                  openAddContent(
                                    chapter.id,
                                    "lecture"
                                  )
                                }
                                className="mt-3 text-sm font-bold text-brand"
                              >
                                + إضافة محاضرة
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {chapterLectures.map(
                                renderLecture
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>
      );
    }