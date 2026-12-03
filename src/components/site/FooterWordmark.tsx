"use client";

import { motion } from "framer-motion";

/** Giant "CARS BY RAJAT" wordmark that always fits the footer width exactly (SVG textLength). */
export function FooterWordmark() {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -5% 0px" }}
      transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none select-none"
    >
      <svg viewBox="0 0 1600 260" className="block h-auto w-full" preserveAspectRatio="xMidYMax meet">
        <defs>
          <linearGradient id="wm-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4a4a52" />
            <stop offset="55%" stopColor="#26262c" />
            <stop offset="100%" stopColor="#07080b" />
          </linearGradient>
          <linearGradient id="wm-shine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f98a0c" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffb347" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#f98a0c" stopOpacity="0" />
          </linearGradient>
          <mask id="wm-mask">
            <text x="800" y="238" textAnchor="middle" textLength="1560" lengthAdjust="spacingAndGlyphs" style={{ fontFamily: "var(--font-display), sans-serif" }} fontWeight="800" fontSize="262" fill="#fff">
              CARS BY RAJAT
            </text>
          </mask>
        </defs>
        <text
          x="800"
          y="238"
          textAnchor="middle"
          textLength="1560"
          lengthAdjust="spacingAndGlyphs"
          style={{ fontFamily: "var(--font-display), sans-serif" }}
          fontWeight="800"
          fontSize="262"
          fill="url(#wm-fill)"
        >
          CARS BY RAJAT
        </text>
        {/* slow orange light sweep across the letters */}
        <g mask="url(#wm-mask)">
          <rect x="-400" y="0" width="400" height="260" fill="url(#wm-shine)" className="wm-sweep" />
        </g>
      </svg>
    </motion.div>
  );
}
