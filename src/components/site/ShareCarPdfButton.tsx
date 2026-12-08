"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckIcon,
  CloseIcon,
  DocIcon,
  DownloadIcon,
  ShareIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { generateCarPdfBrochure, type PdfCarData, type PdfDealerInfo } from "@/lib/carPdf";
import { carTitle, formatPrice } from "@/lib/format";
import { usePdfSelection } from "./PdfSelectionProvider";

type GeneratedPdf = {
  file: File;
  blobUrl: string;
  pageCount: number;
  imageCount: number;
};

export function ShareCarPdfButton({
  car,
  dealer,
  variant = "full",
}: {
  car: PdfCarData;
  dealer: PdfDealerInfo;
  variant?: "full" | "compact" | "icon";
}) {
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState<GeneratedPdf | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [canNativeFileShare, setCanNativeFileShare] = useState(false);

  const { isSelected, toggleCar, selectedCars } = usePdfSelection();
  const inBundle = isSelected(car.slug);

  const title = carTitle(car);
  const shareText = `${title} (${formatPrice(car.price)}) - Full details & photos from Cars By Rajat, Nagpur: ${dealer.pageUrl}`;

  useEffect(() => {
    return () => {
      if (generated?.blobUrl) {
        URL.revokeObjectURL(generated.blobUrl);
      }
    };
  }, [generated]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const triggerDownload = (pdf: GeneratedPdf) => {
    const a = document.createElement("a");
    a.href = pdf.blobUrl;
    a.download = pdf.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const buildPdfIfNeeded = async (): Promise<GeneratedPdf> => {
    if (generated) return generated;
    const res = await generateCarPdfBrochure(car, dealer);
    const blobUrl = URL.createObjectURL(res.blob);
    const next: GeneratedPdf = {
      file: res.file,
      blobUrl,
      pageCount: res.pageCount,
      imageCount: res.imageCount,
    };
    setGenerated(next);
    return next;
  };

  const handleSharePdfClick = async () => {
    if (loading) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const pdf = await buildPdfIfNeeded();
      const supportsFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdf.file] });

      setCanNativeFileShare(Boolean(supportsFiles));

      if (supportsFiles) {
        try {
          await navigator.share({
            files: [pdf.file],
            title: `${title} - Cars By Rajat`,
            text: shareText,
          });
          setStatusMsg("PDF shared successfully!");
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            // User dismissed the share sheet intentionally
            return;
          }
          // Transient user activation expired after async image load; open modal for instant 1-tap share/download
        }
      }

      // Open interactive Share & Download modal (and auto-download on desktop browsers without native file share)
      if (!supportsFiles) {
        triggerDownload(pdf);
      }
      setModalOpen(true);
    } catch {
      setStatusMsg("Could not generate PDF. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleInstantNativeShare = async () => {
    if (!generated) return;
    try {
      await navigator.share({
        files: [generated.file],
        title: `${title} - Cars By Rajat`,
        text: shareText,
      });
      setModalOpen(false);
      setStatusMsg("PDF shared successfully!");
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        triggerDownload(generated);
      }
    }
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={handleSharePdfClick}
          disabled={loading}
          aria-label="Share car details as PDF"
          title="Share car details as PDF"
          className="flex items-center justify-center rounded-full border border-ink-200 bg-white px-3.5 text-ink-800 transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 active:scale-95 disabled:opacity-60"
        >
          {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /> : <ShareIcon size={18} />}
        </button>
      ) : variant === "compact" ? (
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={handleSharePdfClick}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-800 shadow-xs transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60"
        >
          <ShareIcon size={15} className="text-brand-600" />
          <span>{loading ? "Preparing PDF..." : "Share PDF"}</span>
        </motion.button>
      ) : (
        <div className="mt-3 space-y-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleSharePdfClick}
            disabled={loading}
            className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-full border border-ink-200 bg-ink-50 px-5 py-3 text-sm font-bold text-ink-900 transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                <span>Generating PDF with Photos...</span>
              </>
            ) : (
              <>
                <ShareIcon size={17} className="text-brand-600" />
                <span>Share Car Details as PDF</span>
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => toggleCar(car)}
            className={`flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold transition ${
              inBundle
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700"
            }`}
          >
            {inBundle ? (
              <>
                <CheckIcon size={14} className="text-brand-600" />
                <span>Added to Multi-Car PDF ({selectedCars.length} selected)</span>
              </>
            ) : (
              <>
                <DocIcon size={14} />
                <span>+ Add to Multi-Car PDF Shortlist</span>
              </>
            )}
          </motion.button>

          {statusMsg && (
            <p className="mt-1 text-center text-xs font-semibold text-emerald-700">
              {statusMsg}
            </p>
          )}
        </div>
      )}

      {/* Fallback / Share Options Modal */}
      <AnimatePresence>
        {modalOpen && generated && (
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
                      Car Brochure PDF Ready
                    </h3>
                    <p className="text-xs text-slate-500">
                      {generated.pageCount} {generated.pageCount === 1 ? "page" : "pages"} ·{" "}
                      {generated.imageCount} photos included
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
                    Complete profile PDF for <strong>{title}</strong> with all specs, features, and{" "}
                    {generated.imageCount} photos is ready to share.
                  </span>
                </div>

                {canNativeFileShare && (
                  <button
                    type="button"
                    onClick={handleInstantNativeShare}
                    className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
                  >
                    <ShareIcon size={18} />
                    <span>Share PDF File Now</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => triggerDownload(generated)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <DownloadIcon size={18} />
                  <span>Download PDF Brochure</span>
                </button>

                <a
                  href={waShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <WhatsAppIcon size={18} />
                  <span>Share Car Link on WhatsApp</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
