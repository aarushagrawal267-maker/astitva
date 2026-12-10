"use client";
import { toggleSaved, useSavedSlugs } from "./saved-store";

/** Save (§5B.6): 20 px outline bookmark on the light piece plate that fills with --plate-text when saved; 44 px target; aria-pressed. */
export function SaveButton({ slug, title }: { slug: string; title: string }) {
  const saved = useSavedSlugs()?.includes(slug) ?? false;
  return (
    <button
      type="button"
      className="cat-save"
      aria-pressed={saved}
      aria-label={`Save ${title}`}
      onClick={() => toggleSaved(slug)}
    >
      <svg viewBox="0 0 20 20" width={20} height={20} aria-hidden="true">
        <path d="M5 2.5h10v15l-5-3.6-5 3.6z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.25" />
      </svg>
    </button>
  );
}
