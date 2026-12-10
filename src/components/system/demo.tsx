/**
 * Demonstration labelling: one rule for the whole site (RESTRUCTURE_PLAN §2).
 *
 * 1. One site-wide notice, a slim line under the header on every page: <PreviewNotice />. The site
 *    chrome renders it; pages never add their own ribbon.
 * 2. No DEMO pill in menus, lists, filters, craft indexes, cards or footers. Shared components do not
 *    label individual items.
 * 3. On a piece page and a maker page only: one small <DemoLabel /> next to the title.
 * 4. Image plates: a tiny "Demonstration render" caption under the image (<Plate demo />), never a pill
 *    on top of the image.
 *
 * Everything here is quiet type: Small or Caption size, --text-muted, no fill, no border.
 */
import { cn } from "@/lib/cn";

export const PREVIEW_NOTICE = "Preview site · pieces marked Demonstration are illustrations; prices are provisional";
/** The footer base line and the mobile menu note. */
export const PREVIEW_SHORT = "Preview site · some pieces are demonstrations; prices are provisional";
export const DEMO_RENDER_CAPTION = "Demonstration render";

/**
 * The site-wide line under the header. Rendered once by the site chrome, as a labelled complementary
 * landmark so the line sits inside a landmark like the rest of the page (axe "region").
 */
export function PreviewNotice({ className }: { className?: string }) {
  return (
    <aside className={cn("sys-preview", className)} aria-label="Preview notice" data-preview-notice="">
      <p className="sys-page">{PREVIEW_NOTICE}</p>
    </aside>
  );
}

/** The single label beside a piece or maker title. Nowhere else. */
export function DemoLabel({ className }: { className?: string }) {
  return (
    <span className={cn("sys-demo-label", className)} data-demo-label="">
      Demonstration
    </span>
  );
}
