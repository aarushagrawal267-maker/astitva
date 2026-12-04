/**
 * Home view model (RESTRUCTURE_PLAN §4). Built at render time from the static demo content layer
 * (frontend-only mode). Every record here is demonstration content; the site-wide preview notice says
 * so once, so nothing on Home carries a per-item pill. No figure is typed into copy: the room size is
 * computed from the model manifests.
 */
import { getCrafts, getJournal, getPieces } from "@/content";
import type { Craft, JournalPost, Piece } from "@/content/types";

export interface HomeModel {
  /** The hero piece: the first fully documented, editioned demo piece. */
  hero: { piece: Piece; craft: Craft } | null;
  /** Four pieces from four crafts and four makers, never the hero. */
  pieces: Piece[];
  /** Six crafts, each with an image on disk. */
  crafts: Craft[];
  journal: JournalPost[];
  roomPoster: string | null;
  roomSizeMB: number | null;
}

/** The four steps of a commission (formerly the "Commission a master" chapter). */
export const MAKING_STEPS = [
  { title: "Choose a piece or describe one", body: "Start from a piece of the house, or tell us what you have in mind." },
  { title: "The maker accepts", body: "Your commission goes to the workshop. The maker confirms the timing before work begins." },
  { title: "Follow the making", body: "Dated notes from the workshop appear in your Making Journal as the piece takes shape." },
  { title: "Signed, numbered, delivered", body: "The piece leaves with its serial and certificate, insured to your door." },
] as const;

/** Crafts whose own render is on disk; others borrow the first piece of that craft. */
const CRAFT_RENDERS = new Set(["dhokra", "bell-metal", "bidriware", "blue-pottery", "longpi", "channapatna", "pattachitra", "kalamkari"]);

function craftImage(c: Craft, pieces: Piece[]): string {
  if (CRAFT_RENDERS.has(c.slug)) return c.image;
  return pieces.find((p) => p.craftSlug === c.slug)?.images.hero ?? c.image;
}

export function loadHome(): HomeModel {
  const pieces = getPieces();
  const crafts = getCrafts();
  const journal = getJournal();
  const craftMap = new Map(crafts.map((c) => [c.slug, c] as const));

  const documented = (p: Piece) => craftMap.has(p.craftSlug) && p.images.hero.length > 0;
  const heroPiece = pieces.find((p) => documented(p) && p.edition.kind !== "OPEN") ?? pieces.find(documented);
  const heroCraft = heroPiece ? craftMap.get(heroPiece.craftSlug) : undefined;

  const chosen: Piece[] = [];
  const usedCrafts = new Set<string>();
  const usedMakers = new Set<string>();
  for (const p of pieces) {
    if (chosen.length === 4) break;
    if (p.slug === heroPiece?.slug || usedCrafts.has(p.craftSlug) || usedMakers.has(p.makerSlug)) continue;
    chosen.push(p);
    usedCrafts.add(p.craftSlug);
    usedMakers.add(p.makerSlug);
  }

  const withImage = crafts.map((c) => ({ ...c, image: craftImage(c, pieces) })).filter((c) => c.image.length > 0);
  const models = pieces.flatMap((p) => (p.model ? [p.model] : []));
  const roomSizeMB = models.length > 0 ? Math.round(models.slice(0, 7).reduce((n, m) => n + m.sizeMB, 0) * 10) / 10 : null;

  return {
    hero: heroPiece && heroCraft ? { piece: heroPiece, craft: heroCraft } : null,
    pieces: chosen,
    crafts: [...withImage.filter((c) => CRAFT_RENDERS.has(c.slug)), ...withImage.filter((c) => !CRAFT_RENDERS.has(c.slug))].slice(0, 6),
    journal: [...journal].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    roomPoster: (models.find((m) => m.poster !== heroPiece?.images.hero) ?? models[0])?.poster ?? null,
    roomSizeMB,
  };
}
