import { Link } from "@/components/ui/link";
import { MakerPlate } from "./maker-plate";

export interface MakerCardData {
  slug: string;
  label: string;
  craftName: string;
  district: string;
  state: string;
  since: string;
  image: string | null;
  isDemo: boolean;
}

/** One maker in the /artisans grid (§3.7): image or plate, name, craft, district, verified mark. */
export function MakerCard({ maker }: { maker: MakerCardData }) {
  return (
    <article className="group" data-testid="maker-card">
      <Link href={`/artisans/${maker.slug}`} variant="plain" className="block focus-visible:outline-offset-4">
        <MakerPlate {...maker} />
        <h3 className="mt-4 type-card-title text-ink group-hover:underline">{maker.label}</h3>
      </Link>
      <p className="mt-1 type-small text-text-muted">
        {maker.craftName} · {maker.district}, {maker.state}
      </p>
      <p className="mt-2 type-label">
        <span className="badge badge-verified">Verified</span>
      </p>
    </article>
  );
}
