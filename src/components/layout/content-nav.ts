/**
 * Navigation built from the demo content layer (§4.2.1, frontend-only mode). Server-only data shaping:
 * crafts grouped by region into family columns, collections with piece counts, one plate per folio.
 * Every entity is demonstration content, so every link carries the DEMO badge.
 */
import { getCollections, getCrafts, getMaker, getPieces } from "@/content";
import { defaultNavigation } from "@/messages/en/navigation";
import type { NavGroup, NavItem, NavMenu, SiteNavigation } from "./types";

export function contentNavigation(options: { viewingRoomOpen?: boolean } = {}): SiteNavigation {
  const base = defaultNavigation(options);
  const crafts = getCrafts();
  const collections = getCollections();
  const pieces = getPieces();

  const byRegion = new Map<string, NavGroup>();
  for (const c of crafts) {
    const g = byRegion.get(c.region) ?? { heading: c.region, links: [] };
    g.links.push({ label: c.name, href: `/crafts/${c.slug}`, meta: c.state, isDemo: true });
    byRegion.set(c.region, g);
  }
  const lead = pieces[0];
  const leadMaker = lead ? getMaker(lead.makerSlug) : undefined;
  const leadCraft = lead ? crafts.find((c) => c.slug === lead.craftSlug) : undefined;

  const primary: NavItem[] = base.primary.map((item) => {
    if (item.kind !== "menu") return item;
    if (item.id === "crafts" && crafts.length) {
      const first = crafts[0]!;
      const { emptyText: _unused, ...rest } = item;
      void _unused;
      const menu: NavMenu = {
        ...rest,
        groups: [...byRegion.values()],
        plate: {
          src: first.image,
          alt: `${first.name}, ${first.region}`,
          width: 800,
          height: 1000,
          caption: `${first.family} · ${first.name} · ${first.state}`,
          isDemo: true,
          honestyLabel: "Representative image — your piece will differ",
        },
      };
      return menu;
    }
    if (item.id === "pieces") {
      const menu: NavMenu = {
        ...item,
        groups: item.groups.map((g, i) =>
          i === 0 && collections.length
            ? {
                heading: g.heading,
                links: collections.map((c) => ({
                  label: c.title,
                  href: `/collections/${c.slug}`,
                  meta: `${c.pieceSlugs.length} ${c.pieceSlugs.length === 1 ? "piece" : "pieces"}`,
                  isDemo: true,
                })),
              }
            : g,
        ),
        plate: (lead
          ? {
              src: lead.images.hero,
              alt: lead.title,
              width: 800,
              height: 1000,
              caption: [leadMaker?.label, leadCraft?.name, leadMaker ? `${leadMaker.district}, ${leadMaker.state}` : null]
                .filter(Boolean)
                .join(" · "),
              isDemo: true,
              ...(lead.model ? { honestyLabel: "3D render" } : {}),
            }
          : undefined) as NavMenu["plate"] & object,
      };
      if (!menu.plate) delete menu.plate;
      return menu;
    }
    return item;
  });
  return { ...base, primary };
}
