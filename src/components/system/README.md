# Page system

Every page is built from these components (docs/build/RESTRUCTURE_PLAN.md §3). Styles live in
`src/styles/system.css`; margins and gutter come from the grid tokens (24 / 48 / 80 px margins,
24 px gutter, 1440 px max width), so pages, header and footer share one set of edges.

```tsx
import { Page, PageHeader, Section, SectionHeading, Plate, PieceCard, CardGrid, TextCard, Split, TextLink, DemoLabel, Button } from "@/components/system";
```

| Component | Use |
|---|---|
| `Page` | The content wrapper. `grid` lays children on the 12-column grid. |
| `PageHeader` | The only page top (not on Home or the Viewing Room's room view). `breadcrumb` (omit on top-level pages), `label`, `title` (H1), `standfirst` (one paragraph), `plate` (4:5, desktop only), `titleAside`, `actions`. 64/48 px padding on desktop, 40/32 on mobile, hairline below. |
| `Section` | Vertical rhythm: 96 px desktop / 64 px mobile. `tone`: `paper` (default, the burgundy page), `sandstone` (raised burgundy band), `lamp` (deeper burgundy with a warm glow; at most one per page). `heading` is a shorthand for `SectionHeading`. |
| `SectionHeading` | Label, H2, optional intro and an optional right-aligned `action` ("View all →"). |
| `Plate` | Every image, on a light (paper) plate in every light. `aspect` 4:5 (pieces), 3:2 (scenes), 1:1 (thumbnails); `caption`; `demo` adds "Demonstration render"; `fallbackSrc` (the craft's render) so a plate is never empty. |
| `PieceCard` | The one piece card: Plate 4:5, title, craft · region, price. Also exported from `@/components/catalogue`. |
| `CardGrid` | 4 / 3 / 2 / 1 columns at 1280 / 1024 / 640 / below; `kind="pieces"` keeps 2 on mobile; `max` caps columns. Each child becomes an `<li>`. |
| `TextCard` | An imageless card (principles, channels, "read more"): hairline, label, title, text, optional link. |
| `Split` | Aside in columns 1–5, main content in 7–12; stacks below 1024 px. |
| `TextLink` | Every secondary link, with a trailing →. Uses next/link (base path handled). |
| `Button` | Re-exported from `ui`: `primary` (gold fill, burgundy text) or `secondary` (gold outline). At most one primary per screen. |

## Colour (burgundy theme, CHANGES_DEC10 §1)

Use only the semantic tokens (Tailwind `bg-surface`, `text-text`, `text-heading`, `text-text-muted`, `text-accent`,
`border-line`, …), never the daylight materials (`bg-paper`, `text-ink`, `text-teak`, `text-wine`, `text-olive`,
`text-error`) for page text or grounds: those are dark-on-dark on #390C22. Grounds: `surface` (page #390C22),
`surface-raised` / `surface-band` (#45122B), `surface-band-strong` (#2A0818), lamp `surface` (#2A0818) with `glow`.
Text: `text` (cream), `heading`, `text-muted`, `link` / `accent` (gold), `error-text`, `success-text`. Fields:
`field-bg`, `field-text`, `field-placeholder`, `field-border`; `focus` is gold. Buttons: `action-bg` (gold) and
`action-text` (burgundy). Light image plates: `plate` (paper) with `plate-text` (ink). `src/styles/tokens/tokens.test.ts`
checks every text/ground pair against WCAG 2.2 AA.

## Demonstration labelling (one rule)

- The site chrome renders `PreviewNotice` once, under the header. Pages never add ribbons.
- No DEMO pill in menus, lists, filters, indexes, cards or footers.
- Piece and maker pages only: one `<DemoLabel />` on its own small line under the title (`PageHeader titleAside`).
- Images: `<Plate demo />` adds a tiny "Demonstration render" caption; never a pill on the image.

`DemoBadge`, `DemoRibbon` and `PreviewEnvironmentStrip` in `ui` are kept for old imports: the badge is
a quiet word (its overlay form renders nothing) and the ribbons render nothing.

## Example

```tsx
<PageHeader breadcrumb={[{ label: "Crafts", href: "/crafts" }]} label="Metal" title="Dhokra" standfirst="…" plate={{ src: craft.image, alt: "…", demo: true }} />
<Section heading={{ title: "Pieces", action: { label: "View all", href: "/collections" } }}>
  <CardGrid kind="pieces">{pieces.map((p) => <PieceCard key={p.slug} piece={p} />)}</CardGrid>
</Section>
```
