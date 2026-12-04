"use client";
import { useEffect, useState } from "react";

const KEY = "astitva.saved";
function read(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]; } catch { return []; }
}

/** Save (§5B.6): 20 px outline bookmark that fills --wine when saved; 44 px target; aria-pressed. */
export function SaveButton({ slug, title }: { slug: string; title: string }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => setSaved(read().includes(slug)), [slug]);
  return (
    <button
      type="button"
      className="cat-save"
      aria-pressed={saved}
      aria-label={`Save ${title}`}
      onClick={() => {
        const cur = read();
        const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug];
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
        setSaved(next.includes(slug));
      }}
    >
      <svg viewBox="0 0 20 20" width={20} height={20} aria-hidden="true">
        <path d="M5 2.5h10v15l-5-3.6-5 3.6z" fill={saved ? "var(--wine)" : "none"} stroke="currentColor" strokeWidth="1.25" />
      </svg>
    </button>
  );
}
