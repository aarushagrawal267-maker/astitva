import { Plate, type PlateProps } from "@/components/system/plate";
import { cn } from "@/lib/cn";
import { formatDate, type JournalEntry } from "./demo-data";

/**
 * The Making Journal (§3.24.1): a vertical thread of the stages, newest finished stage marked,
 * workshop photographs beside each note. Static, so reduced motion and Calm need nothing extra.
 *
 * Until the workshop photographs arrive, each photograph sits in a 3:2 Plate showing the piece's
 * demonstration render (`plate`), captioned with what the photograph will show; never an empty plate.
 */
export function MakingJournal({ entries, plate }: { entries: JournalEntry[]; plate: Pick<PlateProps, "src" | "fallbackSrc" | "alt"> }) {
  const current = entries.filter((e) => e.done).at(-1)?.id;
  return (
    <ol className="relative grid gap-12 border-l border-line pl-8 lg:pl-12" data-testid="making-journal">
      {entries.map((entry) => (
        <li key={entry.id} className="relative" aria-current={entry.id === current ? "step" : undefined}>
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-2 -left-[calc(2rem+5px)] size-[9px] rounded-full border lg:-left-[calc(3rem+5px)]",
              entry.done ? "border-wine bg-wine" : "border-line-strong bg-paper",
              entry.id === current && "outline outline-1 outline-offset-4 outline-wine",
            )}
          />
          <p className="type-label text-text-muted">
            {entry.done ? <time dateTime={entry.date}>{formatDate(entry.date)}</time> : "Still to come"}
            {entry.id === current ? <span className="ml-3 text-wine">Now</span> : null}
          </p>
          <h3 className={cn("mt-1 type-h4", entry.done ? "text-ink" : "text-text-muted")}>{entry.stage}</h3>
          <p className="mt-2 max-w-[56ch] type-body">{entry.note}</p>
          {entry.photo ? (
            <div className="mt-6 max-w-[34rem]">
              <Plate {...plate} aspect="3:2" caption={`${entry.photo.alt}. Workshop photograph to come.`} demo />
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
