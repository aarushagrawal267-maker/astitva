# ASTITVA — Site restructure plan (founder feedback, 4 Dec 2026)

Founder feedback: the site is unsystematic and does not look like a world-class house. The top navigation must have clear,
distinct pages: **Home, the 3D Viewing Room, About Us, Contact Us** and the other main sections. Every page must follow
one system. This document is the single source of truth for the restructure. Follow it exactly.

## 1. Top navigation (desktop and mobile)

Header row 1: wordmark **ASTITVA** (links to Home) on the left; utilities on the right: Search · Account · Bag (n).
Header row 2 (primary navigation, left-aligned under the wordmark on desktop, or one row with the wordmark if it fits at 1280px):

| Order | Label | Route | Notes |
|---|---|---|---|
| 1 | Home | `/` | Always present; active state on `/` |
| 2 | Collection | `/collections` | All pieces; simple dropdown: All pieces, then each collection by name |
| 3 | Crafts | `/crafts` | Simple dropdown: list of crafts (name + region, one line each), "All crafts" |
| 4 | Makers | `/artisans` | No dropdown |
| 5 | 3D Viewing Room | `/viewing-room` | No dropdown; visually distinguished with a small "3D" mark |
| 6 | About Us | `/about` | Dropdown: Our story (`/about`), How we work (`/house/model`), Maker Charter (`/house/charter`), Authenticity (`/authenticity`), Impact (`/impact`), Journal (`/journal`) |
| 7 | Contact Us | `/contact` | Dropdown: Contact (`/contact`), Bespoke commissions (`/bespoke`), Gifting (`/gifting`), Trade & interiors (`/trade`), Verify a piece (`/verify`) |

- Dropdowns are **simple, aligned text lists** (one column, or two at most), with no images, no per-item DEMO badges and no long descriptions.
- The ship-to/currency selector moves to the footer.
- Active page is shown with a 1px underline in `--wine`.
- **Mobile:** the header shows wordmark + Search + Bag + a "Menu" button. The menu is a full-height sheet listing the same 7 items in the same order, with About Us and Contact Us expandable, followed by Account and Verify a piece.
- The "Preview environment" bar is removed. One slim, quiet line in the footer and one small note in the header utilities area say "Preview — demonstration content".

## 2. Demonstration labelling (one rule)

- One site-wide notice: a slim line under the header on every page: "Preview site · all pieces, makers and prices are demonstrations". It uses Small type, `--teak` text and a hairline below.
- **No DEMO pill** in menus, lists, filters, craft indexes or footers.
- On a piece page and a maker page: one small "Demonstration" label next to the title.
- Image plates: a tiny caption under the image, "Demonstration render". No pill on top of the image.

## 3. Page system (every page uses these, no exceptions)

Shared components in `src/components/system/` (create them; reuse the design tokens in `src/styles`):

- `Page`: the content wrapper. Max width 1440px, side margins 24px (mobile) / 48px (tablet) / 80px (desktop), 12-column grid with a 24px gutter.
- `PageHeader`: the only allowed page top, used by every page except Home and the Viewing Room room view. It has:
  - breadcrumb (Small, `--teak`), except on top-level pages;
  - Label (craft/section) and H1 (serif, H1 scale);
  - an optional one-paragraph standfirst (Body L, max 60ch);
  - an optional right-aligned image plate (4:5) on desktop.
  - Fixed spacing: 64px top and 48px bottom on desktop; 40/32 on mobile.
  - A hairline rule below.
- `Section`: vertical rhythm of 96px desktop / 64px mobile between sections. It has an optional `SectionHeading` (H2 + optional "View all →" link aligned right) and an optional tone: `paper` (default), `sandstone` or `lamp`. At most one `lamp` section per page.
- `Plate`: every image sits in a Plate. It has:
  - a fixed aspect (4:5 for pieces, 3:2 for scenes, 1:1 for thumbnails);
  - a `--paper` ground and no border;
  - a caption below in Caption type.
  - Never a giant crop, and never an empty plate. If there's no image, show the craft's render.
- `PieceCard`: Plate 4:5, then the title (Card title), then craft · region (Small), then the price (tabular). One style everywhere.
- `TextLink` with a trailing →, used for every secondary link. `Button`: primary (`--wine` solid) or secondary (outlined). Use at most one primary per screen.
- `CardGrid`: 4 columns at 1280+, 3 at 1024, 2 at 640, 1 below (2 for pieces on mobile).
- Footer: four columns (Shop, About Us, Client care, Legal), then ship-to, newsletter and seller details.

## 4. Pages and their single purpose

| Page | Purpose | Structure |
|---|---|---|
| Home `/` | First impression and the way in | Full-width hero (one piece, H1, two buttons); "The house" intro (3 lines, link to About Us); Featured pieces (4 cards); 3D Viewing Room feature band (lamp tone, big image of the room, "Enter the 3D Viewing Room" button); Crafts (6 crafts as image tiles); How a piece is made (4 steps); Provenance / Verify a piece (short band); Journal (3 items); Contact band ("Speak with the house": appointment, email, WhatsApp placeholder) |
| Collection `/collections` + `/collections/[slug]` | Browse and buy | PageHeader; filter bar (craft, price, availability); CardGrid; one collection intro |
| Piece `/piece/[slug]` | Decide and commission | Gallery left (Photos / 3D / 360 tabs) and sticky purchase column right; then Story, Provenance, Where the price goes, Details, Shipping |
| Crafts `/crafts` + `/crafts/[slug]` | Learn the crafts | Index: PageHeader + grid of craft tiles (image, name, region). Detail: PageHeader with image, process steps, makers, pieces |
| Makers `/artisans` + `/artisans/[slug]` | Meet the makers | Index grid; detail as the Maker's Folio |
| 3D Viewing Room `/viewing-room` | Signature experience | Full-screen threshold (lamp), "Enter the room", "View as list"; the room itself; the list view |
| About Us `/about` (new) | Who ASTITVA is | PageHeader; brand story (tagline, idea, philosophy, promise from §1); "What makes a piece ASTITVA" (Signed · Numbered · Traceable · Fairly paid); links to How we work, Maker Charter, Authenticity, Impact, Journal. `/house` redirects to `/about` (or renders the same content) |
| Contact Us `/contact` | Talk to the house | PageHeader "Contact Us"; three channel cards (Client care email, Appointment / private viewing, Bespoke and trade); enquiry form (name, email, country, topic, message); studio address placeholder; response time; FAQ link |
| Bespoke / Gifting / Trade | Service detail | Same PageHeader + Section pattern; each ends in the same enquiry form component |
| Bag / Checkout / Account / Verify / Journal / Legal / FAQ / Care | Utility | PageHeader + Sections; no custom page tops |

## 5. Quality bar

- Every page at 1440 and 390 px looks like part of one house: the same header, page top, margins, spacing and cards.
- No empty plates, no giant crops, no cluttered badge pills, no orphaned single words in headings.
- Typecheck, lint and tests pass; `pnpm build` and `pnpm build:pages` pass. The static site is published to the `gh-pages` branch (see docs/build/HANDOFF.md).
