"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { CloseIcon, WhatsAppIcon, PhoneIcon, CheckIcon, ShieldIcon } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { imageUrl } from "@/lib/format";
import { submitEnquiry } from "@/app/actions/enquiry";

type ModalCar = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  images?: { file: string }[];
};

export function QuoteModal({
  car,
  mode,
  whatsapp = "918378070386",
  onClose,
}: {
  car: ModalCar;
  mode: "quote" | "buy";
  whatsapp?: string;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [offerPrice, setOfferPrice] = useState(
    mode === "quote" ? String(Math.round(car.price * 0.95)) : String(car.price)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const carTitle = `${car.year} ${car.brand} ${car.model}${car.variant ? ` ${car.variant}` : ""}`;
  const img = car.images?.[0];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const waNumber = whatsapp.replace(/\D/g, "");
  const waQuoteText = `Hi Cars By Rajat, I am interested in ${carTitle} (Listed: ${formatPrice(car.price)}). My offer quote is ${formatPrice(Number(offerPrice) || car.price)}. Please share availability and details.`;
  const waBuyText = `Hi Cars By Rajat, I want to book / buy the ${carTitle} (Listed: ${formatPrice(car.price)}). Please share the booking and test drive details.`;
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(mode === "quote" ? waQuoteText : waBuyText)}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      setError("Please enter a valid 10-digit mobile number");
      return;
    }

    setIsSubmitting(true);
    const fd = new FormData();
    fd.append("name", name.trim());
    fd.append("phone", cleanPhone);
    fd.append("carId", car.id);
    fd.append("type", "BUY");
    fd.append(
      "message",
      mode === "quote"
        ? `Offer Quote: ${formatPrice(Number(offerPrice) || car.price)} for ${carTitle}`
        : `Direct Buy Request for ${carTitle} (${formatPrice(car.price)})`
    );

    try {
      const res = await submitEnquiry(null, fd);
      if (res.ok) {
        setSubmitted(true);
      } else {
        setError(res.message || "Failed to submit. Please try WhatsApp.");
      }
    } catch {
      setError("Something went wrong. Please connect via WhatsApp.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl transition-all"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/70">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              {mode === "quote" ? "Quote Price / Make an Offer" : "Instant Buy / Book Car"}
            </h3>
            <p className="text-xs text-slate-500">Fast response within 15 minutes · Nagpur</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
            aria-label="Close"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        {/* Car summary card snippet */}
        <div className="flex items-center gap-4 border-b border-slate-100 bg-slate-50/30 p-4 sm:px-6">
          <div className="relative h-16 w-24 flex-shrink-0 overflow-hidden rounded-xl bg-slate-200">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(img.file, 480)}
                alt={carTitle}
                className="h-full w-full object-cover"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="truncate font-display text-sm font-bold text-slate-900">{carTitle}</h4>
            <p className="text-xs text-slate-500">
              {car.fuel} · {car.transmission}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-blue-600">
              Listed: {formatPrice(car.price)}
            </p>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-6"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckIcon size={28} />
              </div>
              <h4 className="mt-4 font-display text-lg font-bold text-slate-900">
                Request Received!
              </h4>
              <p className="mt-1 text-sm text-slate-600">
                Our sales team will contact you shortly regarding the {carTitle}.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition"
                >
                  <WhatsAppIcon size={18} /> Chat Directly on WhatsApp
                </a>
                <button
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close Window
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 border border-rose-200">
                  {error}
                </div>
              )}

              {mode === "quote" && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Your Target Offer Price (₹)
                    </label>
                    <span className="text-[11px] font-semibold text-blue-600">
                      Listed: {formatPrice(car.price)}
                    </span>
                  </div>
                  <div className="relative mt-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      placeholder="e.g. 620000"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-8 pr-4 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  {/* Preset quick discount adjustment chips with spring bounce */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {[
                      { label: "Listed Price", val: car.price },
                      { label: "-₹10K", val: Math.max(10000, car.price - 10000) },
                      { label: "-₹25K", val: Math.max(10000, car.price - 25000) },
                      { label: "-₹50K", val: Math.max(10000, car.price - 50000) },
                    ].map((chip) => (
                      <motion.button
                        key={chip.label}
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setOfferPrice(String(chip.val))}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                          offerPrice === String(chip.val)
                            ? "bg-blue-50 text-blue-700 border-blue-300 shadow-2xs"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {chip.label}
                      </motion.button>
                    ))}
                  </div>

                  <p className="mt-1 text-[11px] text-slate-500">
                    Enter fair quote. We match or negotiate with the owner.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit number"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isSubmitting}
                  className={`btn-shimmer w-full rounded-xl py-3 text-sm font-bold text-white transition shadow-sm ${
                    mode === "quote"
                      ? "bg-blue-600 hover:bg-blue-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  } disabled:opacity-50`}
                >
                  {isSubmitting
                    ? "Submitting..."
                    : mode === "quote"
                    ? "Submit Quote Offer"
                    : "Confirm & Request Callback"}
                </motion.button>
              </div>

              <div className="relative my-3 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <span className="relative bg-white px-3 text-xs text-slate-500 font-medium">
                  or connect instantly
                </span>
              </div>

              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-100 transition"
              >
                <WhatsAppIcon size={18} /> Chat with Rajat on WhatsApp
              </a>

              <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-slate-400">
                <ShieldIcon size={14} className="text-emerald-500" /> Inspected car · Verified documents · Instant response
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
