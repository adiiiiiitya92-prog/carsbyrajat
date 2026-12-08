"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckIcon,
  CloseIcon,
  DocIcon,
  DownloadIcon,
  ShareIcon,
  TrashIcon,
  WhatsAppIcon,
} from "@/components/icons";
import {
  generateMultiCarPdfBrochure,
  type PdfCarData,
  type PdfDealerInfo,
} from "@/lib/carPdf";
import { imageUrl } from "@/lib/format";
import { carTitle, formatPrice } from "@/lib/format";

export type SelectedPdfCar = {
  id?: string;
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  bodyType?: string | null;
  owners: number;
  status: string;
  regState: string | null;
  images: { file: string; width?: number; height?: number }[];
};

type PdfSelectionContextValue = {
  selectedCars: SelectedPdfCar[];
  selectionMode: boolean;
  isSelected: (slug: string) => boolean;
  toggleCar: (car: SelectedPdfCar) => void;
  removeCar: (slug: string) => void;
  clearSelection: () => void;
  maxCars: number;
};

const MAX_PDF_CARS = 15;
const STORAGE_KEY = "cbr_pdf_selection";

const PdfSelectionContext = createContext<PdfSelectionContextValue>({
  selectedCars: [],
  selectionMode: false,
  isSelected: () => false,
  toggleCar: () => {},
  removeCar: () => {},
  clearSelection: () => {},
  maxCars: MAX_PDF_CARS,
});

export function usePdfSelection() {
  return useContext(PdfSelectionContext);
}

type GeneratedBundle = {
  signature: string;
  file: File;
  blobUrl: string;
  pageCount: number;
  imageCount: number;
  carCount: number;
};

export function PdfSelectionProvider({
  children,
  dealer,
}: {
  children: ReactNode;
  dealer: PdfDealerInfo;
}) {
  const [selectedCars, setSelectedCars] = useState<SelectedPdfCar[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [listExpanded, setListExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bundle, setBundle] = useState<GeneratedBundle | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Hydrate from sessionStorage
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSelectedCars(parsed.slice(0, MAX_PDF_CARS));
        }
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist to sessionStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selectedCars));
    } catch {
      // ignore
    }
  }, [selectedCars, hydrated]);

  // Revoke object URL on cleanup / bundle change
  useEffect(() => {
    return () => {
      if (bundle?.blobUrl) {
        URL.revokeObjectURL(bundle.blobUrl);
      }
    };
  }, [bundle]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const isSelected = useCallback(
    (slug: string) => selectedCars.some((c) => c.slug === slug),
    [selectedCars]
  );

  const toggleCar = useCallback((car: SelectedPdfCar) => {
    setSelectedCars((prev) => {
      const exists = prev.some((c) => c.slug === car.slug);
      if (exists) {
        return prev.filter((c) => c.slug !== car.slug);
      }
      if (prev.length >= MAX_PDF_CARS) {
        setToast(`Maximum ${MAX_PDF_CARS} cars can be added to one PDF.`);
        return prev;
      }
      return [...prev, car];
    });
  }, []);

  const removeCar = useCallback((slug: string) => {
    setSelectedCars((prev) => prev.filter((c) => c.slug !== slug));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCars([]);
    setListExpanded(false);
  }, []);

  const triggerDownload = (b: GeneratedBundle) => {
    const a = document.createElement("a");
    a.href = b.blobUrl;
    a.download = b.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShareCombinedPdf = async () => {
    if (selectedCars.length === 0 || loading) return;
    setLoading(true);
    try {
      const signature = selectedCars.map((c) => c.slug).join("|");
      let nextBundle = bundle?.signature === signature ? bundle : null;

      if (!nextBundle) {
        // Fetch full specs, descriptions, features, and all images for the selected slugs
        let fullCars: PdfCarData[] = [];
        try {
          const resp = await fetch("/api/cars/pdf-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slugs: selectedCars.map((c) => c.slug) }),
          });
          if (resp.ok) {
            const json = await resp.json();
            if (Array.isArray(json.cars) && json.cars.length > 0) {
              fullCars = json.cars;
            }
          }
        } catch {
          // fallback to card data below
        }

        if (fullCars.length === 0) {
          fullCars = selectedCars.map((c) => ({
            id: c.id || c.slug,
            slug: c.slug,
            brand: c.brand,
            model: c.model,
            variant: c.variant,
            year: c.year,
            price: c.price,
            kmDriven: c.kmDriven,
            fuel: c.fuel,
            transmission: c.transmission,
            bodyType: c.bodyType ?? null,
            owners: c.owners,
            color: null,
            regState: c.regState,
            insurance: null,
            description: null,
            features: null,
            status: c.status,
            images: c.images,
          }));
        }

        const res = await generateMultiCarPdfBrochure(fullCars, dealer);
        const blobUrl = URL.createObjectURL(res.blob);
        nextBundle = {
          signature,
          file: res.file,
          blobUrl,
          pageCount: res.pageCount,
          imageCount: res.imageCount,
          carCount: fullCars.length,
        };
        setBundle(nextBundle);
      }

      const supportsFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [nextBundle.file] });

      setCanNativeShare(Boolean(supportsFiles));

      const shareTitle = `${nextBundle.carCount} Cars Catalogue - Cars By Rajat`;
      const shareSummary = selectedCars
        .map((c, idx) => `${idx + 1}. ${carTitle(c)} (${formatPrice(c.price)})`)
        .join("\n");
      const shareText = `Shortlisted Cars from Cars By Rajat, Nagpur:\n${shareSummary}\n\nExplore more: ${dealer.pageUrl}`;

      if (supportsFiles) {
        try {
          await navigator.share({
            files: [nextBundle.file],
            title: shareTitle,
            text: shareText,
          });
          setToast("Multi-car PDF shared!");
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            return;
          }
        }
      }

      if (!supportsFiles) {
        triggerDownload(nextBundle);
      }
      setModalOpen(true);
    } catch {
      setToast("Failed to create PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleInstantNativeShare = async () => {
    if (!bundle) return;
    const shareTitle = `${bundle.carCount} Cars Catalogue - Cars By Rajat`;
    const shareSummary = selectedCars
      .map((c, idx) => `${idx + 1}. ${carTitle(c)} (${formatPrice(c.price)})`)
      .join("\n");
    const shareText = `Shortlisted Cars from Cars By Rajat, Nagpur:\n${shareSummary}\n\nExplore more: ${dealer.pageUrl}`;

    try {
      await navigator.share({
        files: [bundle.file],
        title: shareTitle,
        text: shareText,
      });
      setModalOpen(false);
      setToast("Multi-car PDF shared!");
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        triggerDownload(bundle);
      }
    }
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Shortlisted Cars from Cars By Rajat, Nagpur:\n${selectedCars
      .map(
        (c, i) =>
          `${i + 1}. ${carTitle(c)} - ${formatPrice(c.price)} (${c.fuel}, ${c.transmission})`
      )
      .join("\n")}\n\nView all cars: ${dealer.pageUrl}`
  )}`;

  return (
    <PdfSelectionContext.Provider
      value={{
        selectedCars,
        selectionMode: selectedCars.length > 0,
        isSelected,
        toggleCar,
        removeCar,
        clearSelection,
        maxCars: MAX_PDF_CARS,
      }}
    >
      {children}

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-36 lg:bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Multi-Car PDF Action Bar */}
      <AnimatePresence>
        {selectedCars.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="fixed bottom-[72px] lg:bottom-6 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2"
          >
            {/* Expandable Selected Cars List */}
            <AnimatePresence>
              {listExpanded && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="mb-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
                >
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Selected for PDF ({selectedCars.length}/{MAX_PDF_CARS})
                    </span>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      <TrashIcon size={12} /> Clear all
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {selectedCars.map((c) => (
                      <div
                        key={c.slug}
                        className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2"
                      >
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                          {c.images[0] && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imageUrl(c.images[0].file, 480)}
                              alt={carTitle(c)}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {carTitle(c)}
                          </p>
                          <p className="text-[11px] font-semibold text-blue-600">
                            {formatPrice(c.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCar(c.slug)}
                          aria-label={`Remove ${carTitle(c)}`}
                          className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        >
                          <CloseIcon size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Floating Dock */}
            <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-800/80 bg-ink-950/95 px-3.5 py-2.5 text-white shadow-[0_18px_45px_-12px_rgba(11,13,18,0.65)] backdrop-blur-xl sm:px-4 sm:py-3">
              <button
                type="button"
                onClick={() => setListExpanded((v) => !v)}
                className="flex min-w-0 items-center gap-2.5 text-left"
              >
                {/* Stacked mini photo thumbnails */}
                <div className="hidden sm:flex -space-x-2">
                  {selectedCars.slice(0, 3).map((c) => (
                    <span
                      key={c.slug}
                      className="inline-block h-8 w-8 overflow-hidden rounded-full border-2 border-ink-950 bg-slate-700"
                    >
                      {c.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl(c.images[0].file, 480)}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                    </span>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold leading-tight flex items-center gap-1.5">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-extrabold text-ink-950">
                      {selectedCars.length}
                    </span>
                    <span className="truncate">
                      {selectedCars.length === 1 ? "Car selected" : "Cars selected"}
                    </span>
                    <span className="text-[11px] font-semibold text-brand-300 underline-offset-2 hover:underline">
                      {listExpanded ? "Hide" : "View"}
                    </span>
                  </p>
                  <p className="hidden sm:block text-[11px] text-slate-400">
                    Share all details &amp; photos together as one PDF
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={clearSelection}
                  title="Clear selection"
                  aria-label="Clear selected cars"
                  className="rounded-xl border border-white/15 px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  Clear
                </button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={loading}
                  onClick={handleShareCombinedPdf}
                  className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3.5 py-2 text-xs sm:text-sm font-extrabold text-ink-950 shadow-md transition disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-950 border-t-transparent" />
                      <span>Building PDF...</span>
                    </>
                  ) : (
                    <>
                      <ShareIcon size={15} />
                      <span>
                        Share PDF ({selectedCars.length})
                      </span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Multi-Car PDF Ready Modal */}
      <AnimatePresence>
        {modalOpen && bundle && (
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                    <DocIcon size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Multi-Car PDF Ready
                    </h3>
                    <p className="text-xs text-slate-500">
                      {bundle.carCount} cars · {bundle.pageCount} pages · {bundle.imageCount} photos
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Close"
                >
                  <CloseIcon size={20} />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs font-medium text-emerald-800">
                  <CheckIcon size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span>
                    Combined catalogue PDF with comparison table, specs, and photos for{" "}
                    <strong>{bundle.carCount} cars</strong> is ready to share.
                  </span>
                </div>

                {canNativeShare && (
                  <button
                    type="button"
                    onClick={handleInstantNativeShare}
                    className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
                  >
                    <ShareIcon size={18} />
                    <span>Share Combined PDF File Now</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => triggerDownload(bundle)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <DownloadIcon size={18} />
                  <span>Download Combined PDF</span>
                </button>

                <a
                  href={waShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <WhatsAppIcon size={18} />
                  <span>Share Summary on WhatsApp</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PdfSelectionContext.Provider>
  );
}
