import NextLink from "next/link";
import { Plate } from "@/components/system/plate";
import { TextLink } from "@/components/system/text-link";
import { Button } from "@/components/ui/button";
import { asset } from "@/lib/asset";
import "./commerce.css";

/** The one empty state for the bag and checkout. */
export function EmptyBag({ title = "Your bag is empty" }: { title?: string }) {
  return (
    <div className="cm-empty">
      <div className="cm-empty__plate">
        <Plate src={asset("/demo/images/bell-metal-lota/hero-800.webp")} alt="" aspect="1:1" />
      </div>
      <h2 className="type-h3 m-0 text-ink">{title}</h2>
      <p className="type-body m-0 text-text-muted">
        Each piece is made by a named maker, signed and numbered. Take your time; your bag keeps what you
        choose on this device.
      </p>
      <div className="cm-empty__actions">
        <Button asChild variant="primary">
          <NextLink href="/collections" prefetch={false}>
            Explore the collection
          </NextLink>
        </Button>
        <TextLink href="/bespoke">Commission a bespoke piece</TextLink>
      </div>
    </div>
  );
}
