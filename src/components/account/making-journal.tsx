import { Plate } from "@/components/system/plate";
import { cn } from "@/lib/cn";
import { formatDate, type JournalEntry } from "./demo-data";

/** An image shown beside a stage, with a description of what it actually shows (used as alt and caption). */
export type JournalPhoto = { src: string; description: string };

/**
 * The Making Journal (§3.24.1): a vertical thread of the stages, the newest finished stage marked
 * "Now", workshop photographs beside each note. Static, so reduced motion and Calm need nothing extra.
 *
 * Stages with a photograph show, in a 3:2 Plate, one of the images the page passes in (`photos`, used in
 * turn so no two stages repeat an image). Alt and caption say what that image actually shows, such as
 * "Demonstration render of the finished piece, in detail"; never an empty plate, never a promise.
 */
export function MakingJournal({ entries, photos }: { entries: JournalEntry[]; photos: readonly JournalPhoto[] }) {
  const current = entries.filter((e) => e.done).at(-1)?.id;
  const done = entries.filter((e) => e.done).length;
  // The nth entry with a photograph shows the nth render, in turn.
  const photoFor = new Map(
    entries
      .filter((e) => e.photo)
      .map((e, i) => [e.id, photos.length ? photos[i % photos.length] : undefined]),
  );
  return (
    <div className="grid gap-8">
      <p className="type-small text-text-muted">
        <span className="type-numerals">{done}</span> of{" "}
        <span className="type-numerals">{entries.length}</span> stages recorded
      </p>
      <ol className="relative grid gap-12 border-l border-line pl-8 lg:pl-12" data-testid="making-journal">
        {entries.map((entry) => {
          const photo = photoFor.get(entry.id);
          const isCurrent = entry.id === current;
          return (
            <li
              key={entry.id}
              className="account-journal-entry relative"
              data-photo={photo ? "" : undefined}
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-1.5 -left-[calc(2rem+5px)] size-[9px] rounded-full border lg:-left-[calc(3rem+5px)]",
                  entry.done ? "border-marker bg-marker" : "border-line-strong bg-surface",
                  isCurrent && "outline outline-1 outline-offset-4 outline-marker",
                )}
              />
              <div>
                <p className="type-label text-text-muted">
                  {entry.done ? <time dateTime={entry.date}>{formatDate(entry.date)}</time> : "Still to come"}
                  {isCurrent ? <span className="ml-3 text-link">Now</span> : null}
                </p>
                <h3 className={cn("mt-1 type-h4", entry.done ? "text-text" : "text-text-muted")}>
                  {entry.stage}
                </h3>
                <p className={cn("mt-2 max-w-[52ch] type-body", !entry.done && "text-text-muted")}>
                  {entry.note}
                </p>
              </div>
              {photo && entry.photo ? (
                <div className="max-w-[24rem]">
                  <Plate src={photo.src} alt={photo.description} aspect="3:2" caption={photo.description} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
