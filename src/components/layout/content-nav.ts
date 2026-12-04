/**
 * Navigation built from the demo content layer: the Collection dropdown lists "All pieces" then each
 * collection by name; the Crafts dropdown lists each craft with its region on one line, then
 * "All crafts". Plain data, no images and no badges (RESTRUCTURE_PLAN §1, §2).
 */
import { getCollections, getCrafts } from "@/content";
import { defaultNavigation } from "@/messages/en/navigation";
import type { NavItem, SiteNavigation } from "./types";

export function contentNavigation(): SiteNavigation {
  const base = defaultNavigation();
  const crafts = getCrafts();
  const collections = getCollections();

  const primary: NavItem[] = base.primary.map((item) => {
    if (item.kind !== "menu") return item;
    if (item.id === "collection") {
      return {
        ...item,
        links: [
          { label: "All pieces", href: "/collections" },
          ...collections.map((c) => ({ label: c.title, href: `/collections/${c.slug}` })),
        ],
      };
    }
    if (item.id === "crafts") {
      return {
        ...item,
        links: [
          ...crafts.map((c) => ({ label: c.name, href: `/crafts/${c.slug}`, meta: c.region })),
          { label: "All crafts", href: "/crafts" },
        ],
      };
    }
    return item;
  });
  return { ...base, primary };
}
