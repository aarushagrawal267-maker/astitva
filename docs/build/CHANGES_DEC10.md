# ASTITVA — founder changes (10 Dec 2026)

Approved by the founder. Frontend-only build (see docs/build/BUILD_BRIEF.md FRONTEND-ONLY MODE and docs/build/RESTRUCTURE_PLAN.md).
Every agent reads this file first and keeps to its own files.

## 1. Theme: burgundy, premium
- Page background everywhere: **#390C22** (deep burgundy). Raised surfaces a touch lighter (e.g. #45122B), deeper bands darker (e.g. #2A0818).
- Text: warm cream/ivory (e.g. #F3E9DA body, #FBF5EA headings); secondary text muted cream (e.g. #D9C6B0). Accent: antique gold from the logo (e.g. #C9A24A, hover #D8B565). Hairlines: gold at low opacity.
- Buttons: primary = gold fill with burgundy text (like the founder's Collaborations screenshot); secondary = gold outline.
- Form fields: darker burgundy fill (#2A0818), cream text, gold focus ring. Every text/background pair must meet WCAG 2.2 AA.
- Product image plates stay light (paper/ivory) so pieces read clearly, framed on the burgundy page.

## 2. Logo
Files in `public/brand/`: `astitva-logo-512.webp`, `astitva-logo-160.webp`, `icon-32/180/192/512.png`. The 1024 px source PNG is kept at `scripts/brand/astitva-logo-source.png` (not shipped).
Header: round logo (about 56 px desktop, 44 px mobile) beside the ASTITVA wordmark; footer: larger logo; browser tab/app icons from the icon files.

## 3. Navigation
Top menu: **Home · Collections · Makers · 3D Viewing Room · Collaborations · About Us · Contact Us**. The Crafts tab is removed.
Collections dropdown: All pieces, Home Décor, Artisan Art, Luxury Gifting, Limited Edition, then "Browse by craft".

## 4. Collections = 4 categories
`Piece.category`: `"home-decor" | "artisan-art" | "luxury-gifting" | "limited-edition"`. Routes: `/collections` (overview of the 4 categories + browse by craft), `/collections/<category>` for each, `/collections/all`.
Craft information lives inside Collections: a "Browse by craft" section on `/collections`, linking to craft pages (the existing `/crafts/<slug>` pages may stay as deep pages but are not in the menu; breadcrumbs say Collections).

Assignments:
- Home Décor: terracotta-lotus-tile, blue-pottery-bowl, kalamkari-wall-hanging, longpi-kettle
- Artisan Art: saraswati-wood-carving, pattachitra-panel, dhokra-horse, bankura-horse
- Luxury Gifting: dhokra-tribal-couple, dhokra-lamp, channapatna-spinning-top
- Limited Edition: standing-bronze-figure, bidri-vase

## 5. Remove Kansa Lota everywhere
Delete the `bell-metal-lota` piece, the Kansa bell metal craft (`bell-metal`) and its demo maker, their images/models/3D room placement, demo certificates/orders that reference it (re-point them to another piece), and every mention in copy, search, Home and tests.

## 6. The founder's 4 pieces (real ASTITVA pieces, the founder's own photos)
Photos: `public/products/<slug>/original.jpg`. They are NOT demonstration renders: no DEMO label on these images. Prices are placeholders until the founder sends real ones (label "Price on request" is NOT wanted; show a price, mark it in content as `priceConfirmed: false` and show nothing extra to visitors).
| slug | title | category | craft | notes |
|---|---|---|---|---|
| saraswati-wood-carving | Saraswati, carved in wood | artisan-art | Wood carving | seated on a lotus with veena; sacred figure (isSacredFigure: true) |
| terracotta-lotus-tile | Lotus and bird, terracotta wall tile | home-decor | Terracotta | square relief tile |
| standing-bronze-figure | Standing figure in bronze | limited-edition | Bronze casting (lost-wax) | tall standing figure on a round base; treat as sacred figure |
| dhokra-tribal-couple | Dhokra tribal couple | luxury-gifting | Dhokra | pair of figures on one base |
Maker for these: "the house's [craft] workshop" (no invented names). Region: "to be confirmed" unless obvious (Dhokra: Bastar/Odisha region family; keep "region to be confirmed").
Images: `hero.webp` (cleaned crop, 4:5), `detail-1.webp`, `detail-2.webp` (tighter crops), and `cutout.webp` (transparent background, for the 3D room) — produced by the media agent into the same folder.
3D/360: no real model exists (one photo each). Piece page shows Photos tab with a subtle depth/parallax effect; no 3D/360 tabs for these four. In the Viewing Room they stand as cut-outs on plinths.

## 7. Collaborations tab (new page `/collaborations`)
Burgundy page as in the founder's screenshot: heading "Let's build something the world remembers.", intro "Tell us who you are. Our team reviews every submission and replies within 5 working days."
Three tabs: **I am an artisan or group** · **I am a buyer** · **I represent an organisation**.
- Artisan/group: Full name or group name; Craft or art form; Village, district, state; Years of practice or number of artisans; Monthly production capacity; Phone or WhatsApp; Email; About your work and your goals (textarea). Note: "After you send this, please share photos of your products by WhatsApp or email." Button: "Register to collaborate".
- Buyer: Full name; Company (optional); Country; Phone or WhatsApp; Email; What you are looking for (categories, quantities, timelines). Button "Send buyer enquiry".
- Organisation: Organisation name; Your name and role; Type (NGO, government, corporate, institution, other); Country; Phone; Email; How you would like to work together. Button "Send proposal".
All submit through `submitToHouse` (src/lib/forms/submit.ts, form name "collaboration") to astitva.india23@gmail.com, with the same success/error states as the other forms.

## 8. Footer
Remove: legal entity, registered address, GSTIN, seller blocks, the separate grievance officer block. Keep one block **Customer care & grievance officer**: phone **+91 74898 32460** (display "7489 832 460" is also fine; tel: link +917489832460), email astitva.india23@gmail.com, hours.
Contact Us page uses the same phone number (replace any placeholder numbers).

## 9. Publish
When done: `pnpm build:pages` and publish `out/` to the `gh-pages` branch (see HANDOFF.md).

## 10. 3D impressions of the founder's 4 pieces (founder request, 10 Dec, after §1–9)
The founder has no time to photograph each piece all round and asked for 3D and 360° to be made by assumption.
- Build each model from the founder's own photo only (never other people's models or photos): estimate depth from the photo (monocular depth model, e.g. Depth Anything V2 via huggingface.co), make a relief mesh for the front textured with the photo, and an assumed back and sides (mirrored relief, darker, consistent material), on the piece's base. Real-world heights: Saraswati ~45 cm, lotus tile ~30 × 30 × 3 cm, bronze figure ~60 cm, Dhokra couple ~40 cm.
- Outputs per piece: `model.glb` (piece page and room), `room.glb` (lightweight), `spin/00–35.webp` (360°), `poster.webp`.
- Label everywhere these appear: "3D impression from photograph — not a scan of the piece".
- These replace the cut-outs in the Viewing Room and enable the 3D and 360° tabs on these four piece pages.
- Restore point before this step: see docs/build/REWIND.md.
