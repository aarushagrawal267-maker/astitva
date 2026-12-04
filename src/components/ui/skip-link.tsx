/** "Skip to content": the first focusable element on every page (§4.9, §5.12). Hidden until focused. */
export function SkipLink({ href = "#main", children = "Skip to content" }: { href?: string; children?: string }) {
  return (
    <a href={href} className="skip-link">
      {children}
    </a>
  );
}
