import { useEffect } from "react";

/** next/script: adds the script once, after the page has loaded. */
export default function Script({ src, id, children }: { src?: string; id?: string; strategy?: string; children?: string }) {
  useEffect(() => {
    const key = id || src;
    if (key && document.querySelector(`script[data-key="${CSS.escape(key)}"]`)) return;
    const el = document.createElement("script");
    if (key) el.dataset.key = key;
    if (src) {
      el.src = src;
      el.async = true;
    } else if (children) {
      el.text = children;
    }
    document.body.appendChild(el);
  }, [src, id, children]);
  return null;
}
