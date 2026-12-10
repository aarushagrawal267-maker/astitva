/**
 * The site navigation for the shell. The menus are static labels (founder changes 10 Dec, §3): the
 * Collections dropdown is the four fixed categories plus "Browse by craft", so nothing here reads the
 * content layer.
 */
import { defaultNavigation } from "@/messages/en/navigation";
import type { SiteNavigation } from "./types";

export function contentNavigation(): SiteNavigation {
  return defaultNavigation();
}
