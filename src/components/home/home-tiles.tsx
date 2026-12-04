/**
 * Home tiles built on the page system: a craft tile (Plate 4:5, name, region) and a journal item
 * (Plate 3:2, date, title, dek). One stretched link each, so every tile is a single tab stop.
 */
import NextLink from "next/link";
import { Plate } from "@/components/system";
import type { Craft, JournalPost } from "@/content/types";
import { formatDate } from "./format-date";

export function CraftTile({ craft }: { craft: Craft }) {
  return (
    <article className="home-tile">
      <Plate src={craft.image} alt={`${craft.name}, ${craft.region}`} aspect="4:5" />
      <div className="home-tile__body">
        <h3 className="home-tile__title type-card-title">
          <NextLink href={`/crafts/${craft.slug}`} prefetch={false} className="home-tile__link">
            {craft.name}
          </NextLink>
        </h3>
        <p className="home-tile__meta">
          {craft.region}, {craft.state}
        </p>
      </div>
    </article>
  );
}

export function JournalItem({ post }: { post: JournalPost }) {
  return (
    <article className="home-tile">
      <Plate src={post.image} alt="" aspect="3:2" />
      <div className="home-tile__body">
        <p className="home-tile__meta">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </p>
        <h3 className="home-tile__title type-card-title">
          <NextLink href={`/journal/${post.slug}`} prefetch={false} className="home-tile__link">
            {post.title}
          </NextLink>
        </h3>
        <p className="home-tile__dek">{post.dek}</p>
      </div>
    </article>
  );
}
