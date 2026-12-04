/**
 * The content of one folio panel (§4.2, §4.2.1): family columns or described links in columns 1–7, the
 * plate (or the Viewing Room feature card) in columns 8–12, and a foot with the landing link. Pure
 * render; the open/close behaviour lives in DesktopNav. Never a form inside a menu.
 */
import { DemoBadge } from "@/components/ui/demo-badge";
import { cn } from "@/lib/cn";
import { IntentLink } from "./intent-link";
import { linkIsCurrent } from "./route-state";
import type { NavFeatureCard, NavGroup, NavLink, NavMenu, NavPlate } from "./types";

interface FolioProps {
  menu: NavMenu;
  pathname: string | null;
  onNavigate?: () => void;
}

const noop = () => {};

function current(pathname: string | null, link: NavLink) {
  return linkIsCurrent(pathname, link) ? ("page" as const) : undefined;
}

function FolioLink({ link, pathname, onNavigate }: { link: NavLink; pathname: string | null; onNavigate?: (() => void) | undefined }) {
  return (
    <IntentLink href={link.href} className="folio__link" aria-current={current(pathname, link)} onClick={onNavigate ?? noop}>
      <span className="link-label" translate={link.meta ? "no" : undefined}>
        {link.label}
      </span>
      {link.isDemo ? <DemoBadge /> : null}
      {link.meta ? <span className="folio__meta">{link.meta}</span> : null}
    </IntentLink>
  );
}

function DescribedLink({ link, pathname, onNavigate }: { link: NavLink; pathname: string | null; onNavigate?: (() => void) | undefined }) {
  return (
    <IntentLink href={link.href} className="folio__described" aria-current={current(pathname, link)} onClick={onNavigate ?? noop}>
      <span className="folio__described-title link-standalone">
        <span className="link-label">{link.label}</span>
      </span>
      {link.description ? <span className="folio__described-line">{link.description}</span> : null}
    </IntentLink>
  );
}

function Group({ group, menuId, index, pathname, onNavigate }: {
  group: NavGroup;
  menuId: string;
  index: number;
  pathname: string | null;
  onNavigate?: (() => void) | undefined;
}) {
  const headingId = `folio-${menuId}-g${index}`;
  return (
    <div>
      <p id={headingId} className="folio__group-heading type-label">
        {group.heading}
      </p>
      {group.links.length === 0 ? (
        <p className="folio__group-empty">{group.emptyText}</p>
      ) : (
        <ul className="folio__links" aria-labelledby={headingId}>
          {group.links.map((link) => (
            <li key={link.href}>
              <FolioLink link={link} pathname={pathname} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FolioPlate({ plate }: { plate: NavPlate }) {
  return (
    <figure className="folio__plate">
      <div className="folio__plate-frame" style={plate.dominantColor ? { backgroundColor: plate.dominantColor } : undefined}>
        {/* Plates load at low priority, only when the menu is opened (§4.2.1). */}
        {/* eslint-disable-next-line @next/next/no-img-element -- CMS media with its own variants; next/image would eagerly add sizes */}
        <img src={plate.src} alt={plate.alt} width={plate.width} height={plate.height} loading="lazy" decoding="async" fetchPriority="low" />
        {plate.isDemo ? <DemoBadge placement="overlay" /> : null}
      </div>
      <figcaption className="type-caption">
        {plate.caption}
        {plate.honestyLabel ? <span className="block">{plate.honestyLabel}</span> : null}
      </figcaption>
    </figure>
  );
}

function FeatureCard({ card, pathname, onNavigate }: { card: NavFeatureCard; pathname: string | null; onNavigate?: (() => void) | undefined }) {
  return (
    <div className="flex flex-col gap-4">
      {card.image ? <FolioPlate plate={card.image} /> : null}
      <p className="type-h4 text-ink">{card.title}</p>
      {card.description ? <p className="type-small text-teak">{card.description}</p> : null}
      <ul className="m-0 flex list-none flex-wrap gap-x-6 p-0">
        {card.links.map((link) => (
          <li key={link.href}>
            <IntentLink href={link.href} className="link-standalone" aria-current={current(pathname, link)} onClick={onNavigate ?? noop}>
              <span className="link-label">{link.label}</span>
            </IntentLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MenuFolio({ menu, pathname, onNavigate }: FolioProps) {
  const described = menu.layout === "described";
  const showEmpty = Boolean(menu.emptyText) && menu.groups.every((g) => g.links.length === 0);
  const aside = menu.feature ? (
    <FeatureCard card={menu.feature} pathname={pathname} onNavigate={onNavigate} />
  ) : menu.plate ? (
    <FolioPlate plate={menu.plate} />
  ) : null;
  const describedLinks = described ? menu.groups.flatMap((g) => g.links) : [];

  return (
    <div className="folio__inner container-content grid-house">
      <div className={cn("folio__main", !aside && "folio__main--wide")}>
        {showEmpty ? (
          <p className="folio__empty">{menu.emptyText}</p>
        ) : described ? (
          <ul className="folio__links folio__columns folio__columns--described" aria-label={menu.label}>
            {describedLinks.map((link) => (
              <li key={link.href}>
                <DescribedLink link={link} pathname={pathname} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="folio__columns">
            {menu.groups.map((group, i) => (
              <Group
                key={group.heading}
                group={group}
                menuId={menu.id}
                index={i}
                pathname={pathname}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
        {menu.comingLine ? <p className="folio__coming">{menu.comingLine}</p> : null}
      </div>
      {aside ? <div className="folio__aside">{aside}</div> : null}
      <div className="folio__foot">
        <IntentLink href={menu.landing.href} className="link-standalone" aria-current={current(pathname, menu.landing)} onClick={onNavigate ?? noop}>
          <span className="link-label">{menu.landing.label}</span>
        </IntentLink>
        {menu.extraLinks?.map((link) => (
          <IntentLink key={link.href} href={link.href} className="link-standalone" aria-current={current(pathname, link)} onClick={onNavigate ?? noop}>
            <span className="link-label">{link.label}</span>
          </IntentLink>
        ))}
      </div>
    </div>
  );
}
