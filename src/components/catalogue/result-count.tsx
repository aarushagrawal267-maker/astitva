/**
 * "[n] pieces" (§3.3.2): a polite live region, so a change of filters is announced without moving
 * focus away from the control the visitor is using.
 */
export function ResultCount({ shown, total }: { shown: number; total: number }) {
  const text = total === shown ? `${total} ${total === 1 ? "piece" : "pieces"}` : `Showing ${shown} of ${total} pieces`;
  return (
    <p className="cat-count" aria-live="polite" aria-atomic="true" id="result-count">
      {text}
    </p>
  );
}
