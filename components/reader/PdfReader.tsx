"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ReaderPage = {
  id: number;
  number: number;
};

type PdfReaderProps = {
  bookId: number;
  title: string;
  pages: ReaderPage[];
  processingStatus:
    | "QUEUED"
    | "PROCESSING"
    | "COMPLETED"
    | "FAILED"
    | null;
};

type FitMode = "page" | "width";

type PdfResponse = {
  success: boolean;
  data?: {
    url: string;
    title: string;
  };
  error?: string;
};

export default function PdfReader({
  bookId,
  title,
  pages,
  processingStatus,
}: PdfReaderProps) {
  const readerRef = useRef<HTMLElement>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [fitMode, setFitMode] = useState<FitMode>("page");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOpeningPdf, setIsOpeningPdf] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [pageInput, setPageInput] = useState("1");
  const [pageInputError, setPageInputError] = useState("");

  const totalPages = pages.length;
  const currentPage = pages[currentIndex];

  const goToPage = useCallback((index: number) => {
    const safeIndex = Math.max(0, Math.min(totalPages - 1, index));
    setCurrentIndex(safeIndex);
    setPageInput(String(pages[safeIndex]?.number ?? safeIndex + 1));
    setPageInputError("");

    if (continuousMode) {
      document.getElementById(`reader-page-${pages[safeIndex]?.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [continuousMode, pages, totalPages]);

  const previousPage = useCallback(() => goToPage(currentIndex - 1), [currentIndex, goToPage]);
  const nextPage = useCallback(() => goToPage(currentIndex + 1), [currentIndex, goToPage]);

  const jumpToPage = useCallback((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const requested = Number(pageInput);
    const index = pages.findIndex((page) => page.number === requested);

    if (!Number.isInteger(requested) || index < 0) {
      setPageInputError(`Enter a page number from ${pages[0]?.number ?? 1} to ${pages[totalPages - 1]?.number ?? totalPages}.`);
      return;
    }

    goToPage(index);
  }, [goToPage, pageInput, pages, totalPages]);

  // Update the active page indicator while scrolling.
  useEffect(() => {
    if (!continuousMode || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (!visible) return;
      const index = Number((visible.target as HTMLElement).dataset.pageIndex);

      if (Number.isInteger(index) && pages[index]) {
        setCurrentIndex(index);
        setPageInput(String(pages[index].number));
        setPageInputError("");
      }
    }, {
      rootMargin: "-15% 0px -60% 0px",
      threshold: [0, 0.1, 0.25, 0.5, 0.75],
    });

    pages.forEach((page) => {
      const element = document.getElementById(`reader-page-${page.id}`);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [continuousMode, pages]);

  const zoomIn = useCallback(() => {
    setZoom((value) => Math.min(250, value + 10));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((value) => Math.max(50, value - 10));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(100);
  }, []);

  // Keep React state synchronized with the browser fullscreen state.
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(
        document.fullscreenElement === readerRef.current
      );
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const reader = readerRef.current;
    if (!reader) return;

    try {
      if (document.fullscreenElement === reader) {
        await document.exitFullscreen();
      } else {
        await reader.requestFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen operation failed:", error);
    }
  }, []);

  // Open a blank tab synchronously to avoid popup blockers.
  const openOriginalPdf = useCallback(async () => {
    const newTab = window.open("about:blank", "_blank");

    if (!newTab) {
      window.alert("Please allow pop-ups to open the original PDF.");
      return;
    }

    setIsOpeningPdf(true);

    try {
      const response = await fetch(`/api/books/${bookId}/pdf-url`, {
        method: "GET",
        cache: "no-store",
      });

      const result: PdfResponse = await response.json();

      if (!response.ok || !result.success || !result.data?.url) {
        throw new Error(result.error || "Unable to open the original PDF.");
      }

      newTab.location.href = result.data.url;
    } catch (error) {
      newTab.close();

      window.alert(
        error instanceof Error
          ? error.message
          : "Failed to open the original PDF."
      );
    } finally {
      setIsOpeningPdf(false);
    }
  }, [bookId]);

  // Keyboard shortcuts.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }

      if (event.altKey || event.ctrlKey || event.metaKey) return;

      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          previousPage();
          break;
        case "ArrowRight":
          event.preventDefault();
          nextPage();
          break;
        case "+":
        case "=":
          event.preventDefault();
          zoomIn();
          break;
        case "-":
        case "_":
          event.preventDefault();
          zoomOut();
          break;
        case "0":
          event.preventDefault();
          resetZoom();
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previousPage, nextPage, zoomIn, zoomOut, resetZoom]);

  if (totalPages === 0) {
    const isProcessing =
      processingStatus === "QUEUED" ||
      processingStatus === "PROCESSING";

    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
        <div className="w-full max-w-md rounded-xl border bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900">{title}</h1>

          <p className="mt-3 text-sm text-gray-600">
            {isProcessing
              ? "Your PDF is being processed. Please check again shortly."
              : processingStatus === "FAILED"
                ? "PDF processing failed. Please contact an administrator."
                : "No processed pages are available for this book yet."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      ref={readerRef}
      className={`flex min-h-screen flex-col bg-gray-100 ${
        isFullscreen ? "overflow-y-auto" : ""
      }`}
    >
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3 shadow-sm">
        <div className="min-w-0">
          <h1 className="truncate font-semibold text-gray-900">{title}</h1>
          <p className="text-xs text-gray-500">Book ID: {bookId}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="whitespace-nowrap text-sm text-gray-600">
            Page {currentIndex + 1} of {totalPages}
          </span>

          <button
            type="button"
            onClick={openOriginalPdf}
            disabled={isOpeningPdf}
            className="rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          >
            {isOpeningPdf ? "Opening..." : "Original PDF"}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
          >
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>
        </div>
      </header>

      <section className="flex flex-1 flex-col items-center px-4 py-6">
        <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={previousPage}
            disabled={currentIndex === 0}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm font-medium text-gray-600">Page</span>
            <form onSubmit={jumpToPage} className="flex items-center gap-2">
              <input
                type="number"
                min={pages[0]?.number ?? 1}
                max={pages[totalPages - 1]?.number ?? totalPages}
                step={1}
                value={pageInput}
                onChange={(event) => {
                  setPageInput(event.target.value);
                  setPageInputError("");
                }}
                aria-label="Page number"
                aria-invalid={Boolean(pageInputError)}
                className="w-20 rounded-lg border bg-white px-3 py-2 text-center text-sm"
              />
              <button type="submit" className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-gray-50">
                Go
              </button>
            </form>
            <span className="text-sm text-gray-500">of {totalPages}</span>
          </div>

          <button
            type="button"
            onClick={nextPage}
            disabled={currentIndex === totalPages - 1}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>

        {pageInputError && (
          <p role="alert" className="mt-2 text-xs text-red-600">{pageInputError}</p>
        )}

        {/* Reader toolbar */}
        <div className="mt-5 flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= 50}
              aria-label="Zoom out"
              title="Zoom out (-)"
              className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg text-gray-700 hover:bg-gray-100 disabled:opacity-40"
            >
              −
            </button>

            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom (0)"
              className="min-w-16 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              {zoom}%
            </button>

            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= 250}
              aria-label="Zoom in"
              title="Zoom in (+)"
              className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg text-gray-700 hover:bg-gray-100 disabled:opacity-40"
            >
              +
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFitMode("width")}
              aria-pressed={fitMode === "width"}
              className={`rounded-lg border px-3 py-2 text-sm ${
                fitMode === "width"
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              Fit Width
            </button>

            <button
              type="button"
              onClick={() => setFitMode("page")}
              aria-pressed={fitMode === "page"}
              className={`rounded-lg border px-3 py-2 text-sm ${
                fitMode === "page"
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              Fit Page
            </button>

            <button
              type="button"
              onClick={() => setContinuousMode((value) => !value)}
              aria-pressed={continuousMode}
              className={`rounded-lg border px-3 py-2 text-sm ${
                continuousMode
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {continuousMode ? "Single Page" : "Continuous Scroll"}
            </button>
          </div>
        </div>

        {/* Lazy-loaded continuous pages or the active page only */}
        {continuousMode ? (
          <div className="mt-5 flex w-full max-w-5xl flex-col items-center gap-5">
            {pages.map((page, index) => (
              <article
                key={page.id}
                id={`reader-page-${page.id}`}
                data-page-index={index}
                className="scroll-mt-28 w-full overflow-auto rounded-xl border bg-white p-3 shadow-sm"
              >
                <p className="mb-2 text-center text-xs font-medium text-gray-500">
                  Page {page.number}
                </p>
                <img
                  src={`/api/pages/${page.id}/image`}
                  alt={`${title} - Page ${page.number}`}
                  loading={Math.abs(index - currentIndex) <= 1 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  className="mx-auto h-auto shrink-0"
                  style={{
                    width: `${zoom}%`,
                    maxWidth: fitMode === "page" ? "100%" : "none",
                    maxHeight: fitMode === "page" ? `${75 * (zoom / 100)}vh` : "none",
                    objectFit: "contain",
                  }}
                />
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5 flex min-h-[65vh] w-full max-w-5xl items-start justify-center overflow-auto rounded-xl border bg-white p-3 shadow-sm">
            <img
              key={currentPage.id}
              src={`/api/pages/${currentPage.id}/image`}
              alt={`${title} - Page ${currentPage.number}`}
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-auto shrink-0"
              style={{
                width: `${zoom}%`,
                maxWidth: fitMode === "page" ? "100%" : "none",
                maxHeight: fitMode === "page" ? `${75 * (zoom / 100)}vh` : "none",
                objectFit: "contain",
              }}
            />
          </div>
        )}

        {/* Page thumbnails */}
        <div className="mt-6 w-full max-w-5xl">
          <p className="mb-3 text-sm font-medium text-gray-700">
            All Pages ({totalPages})
          </p>

          <div className="flex gap-3 overflow-x-auto pb-3">
            {pages.map((page, index) => (
              <button
                key={page.id}
                type="button"
                onClick={() => goToPage(index)}
                aria-label={`Go to page ${page.number}`}
                aria-current={index === currentIndex ? "page" : undefined}
                className={`shrink-0 rounded-lg border-2 p-2 text-sm transition ${
                  index === currentIndex
                    ? "border-gray-900 bg-gray-900 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                }`}
              >
                {page.number}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-2 text-center text-xs text-gray-500">
          Shortcuts: ← Previous · → Next · + Zoom In · - Zoom Out · 0 Reset · Esc Exit Fullscreen
        </p>
      </section>
    </main>
  );
}
