/**
 * About Us (RESTRUCTURE_PLAN §4): who ASTITVA is. Built only from the page system. Copy is drawn from
 * §1 of ASTITVA_Final_Architecture_Specification.md (brand core, principles, what the house is not);
 * nothing here is a fact the house has not stated. Shared by /about and /house.
 */
import { AboutNav, PullQuote } from "@/components/editorial";
import { CardGrid, PageHeader, Plate, Section, SectionHeading, Split, TextCard, TextLink } from "@/components/system";
import { asset } from "@/lib/asset";
import { homeCopy } from "@/messages/en/shell";

/** The About standfirst; also the page description of /about and /house. */
export const ABOUT_STANDFIRST =
  "ASTITVA keeps the record of Indian handcraft: every piece is made by hand, numbered, and traceable to the workshop that made it.";

/** The belief the house is built on (About and the Maker Charter). */
export const BELIEF = "If the maker is not known, recorded and fairly paid, it is not an ASTITVA piece.";

const principles = [
  {
    title: "The maker is named",
    body: "Every piece names the workshop that made it, and the maker once they have agreed to be named. Nothing is published without a record of where it was made.",
  },
  {
    title: "Slow by design",
    body: "The making time is shown before the price, never hidden. While your piece is made, its making journal keeps you informed.",
  },
  {
    title: "The maker before the product",
    body: "Makers have their own place in the main menu, and every craft has a page on how it is made. A maker’s profile is a portrait, not a footnote.",
  },
  {
    title: "Proof anyone can check",
    body: "Every certificate can be checked by anyone with its code, and the method behind it is published in full.",
  },
  {
    title: "Fair pay, recorded",
    body: "Each piece shows how its price is built and the share set aside for its maker. The Maker Charter sets out what the house commits to.",
  },
  {
    title: "Craftsmanship, not artificial scarcity",
    body: "No countdown timers, no “only a few left” banners and no invented waiting lists. Edition counts come from the registry.",
  },
];

const promise = [
  { label: "01", title: "Signed", body: "Each piece carries the name of the workshop that made it, and of its maker once they agree." },
  { label: "02", title: "Numbered", body: "Each piece is entered in the house registry under its own serial." },
  { label: "03", title: "Traceable", body: "Its certificate of provenance can be checked at any time, by anyone." },
  { label: "04", title: "Fairly paid", body: "The price shows the share set aside for the maker." },
];

const notList = [
  "Not a marketplace: there are no third-party sellers and no open listings.",
  "Not a souvenir shop or a generic store: no discount banners and nothing “trending”.",
  "Not a charity: no donation framing and no pity imagery.",
  "Not a brand that uses makers as a story: a maker appears only with signed consent and a verified record.",
];

const further = [
  { title: "How we work", body: "How made to order works, and how a price is built.", href: "/house/model", link: "How we work" },
  { title: "Maker Charter", body: "What the house commits to every maker it works with.", href: "/house/charter", link: "Read the Charter" },
  { title: "Authenticity", body: "How serials and signed certificates of provenance work.", href: "/authenticity", link: "How it works" },
  { title: "Impact", body: "Reported only from recorded data, with the method shown.", href: "/impact", link: "See the method" },
];

export function AboutContent() {
  return (
    <>
      <PageHeader
        label="About Us"
        title="Every craft has its own identity."
        standfirst={ABOUT_STANDFIRST}
        plate={{
          src: asset("/products/standing-bronze-figure/hero.webp"),
          alt: "A standing figure cast in bronze, on a round lotus base",
          caption: "Standing figure in bronze, lost-wax casting · photographed by the house",
          demo: false,
        }}
      />
      <AboutNav current="/about" />

      <Section aria-labelledby="about-idea">
        <Split
          aside={
            <div>
              <p className="type-label m-0">Our name</p>
              <p lang="hi" className="mt-6 mb-0 font-devanagari text-[clamp(2rem,1.4rem+2.4vw,3.25rem)] leading-[1.35] text-text">
                {homeCopy.tagline}
              </p>
              <p className="mt-4 mb-0 type-body-l italic text-text" translate="no">
                {homeCopy.transliteration}
              </p>
              <p className="mt-1 mb-0 type-small text-text-muted">{homeCopy.meaning}</p>
            </div>
          }
        >
          <h2 id="about-idea" className="type-h2 m-0 text-text">
            The idea
          </h2>
          <p className="mt-6 mb-0 type-body-l text-text">
            Own a piece made by hand in India, with a record of the workshop that made it and of the share set aside for its maker.
          </p>
          <p className="mt-6 mb-0 type-body text-text-muted">
            The house keeps the permanent record of what was made, where and by whom. It is where a piece is chosen or commissioned
            and its making followed, and where visitors are received: in the journal and in the 3D Viewing Room, where pieces can be
            seen from every side.
          </p>
          <div className="mt-8">
            <TextLink href="/viewing-room">Enter the 3D Viewing Room</TextLink>
          </div>
        </Split>
      </Section>

      <Section
        tone="sandstone"
        heading={{
          label: "Philosophy",
          title: "What we hold to.",
          intro: "A principle only counts if it changes what you see. Each of ours changes something on this site.",
        }}
      >
        <CardGrid max={3}>
          {principles.map((p) => (
            <TextCard key={p.title} title={p.title}>
              <p>{p.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      <Section
        heading={{
          label: "The promise",
          title: "What makes a piece ASTITVA",
          intro: "Every piece is signed, numbered, traceable and fairly paid for.",
          action: { label: "Verify a piece", href: "/verify" },
        }}
      >
        <CardGrid>
          {promise.map((p) => (
            <TextCard key={p.title} label={p.label} title={p.title}>
              <p>{p.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      <Section tone="lamp" aria-label="The belief the house is built on">
        <Split
          aside={
            <div className="max-w-[24rem]">
              <Plate
                src={asset("/products/dhokra-tribal-couple/detail-1.webp")}
                alt="Detail of a Dhokra brass casting, its surface built from fine threads of wax"
                aspect="4:5"
                caption="Dhokra couple, lost-wax brass · detail"
              />
            </div>
          }
        >
          <div className="flex h-full flex-col justify-center">
            <p className="type-label m-0 mb-8 text-text-muted">The belief the house is built on</p>
            <PullQuote>{BELIEF}</PullQuote>
            <div className="mt-10">
              <TextLink href="/house/charter">Read the Maker Charter</TextLink>
            </div>
          </div>
        </Split>
      </Section>

      <Section aria-labelledby="about-not">
        <Split
          aside={
            <SectionHeading
              id="about-not"
              label="Plainly"
              title="What ASTITVA is not"
              intro="Saying what we will not do is part of the promise."
            />
          }
        >
          <ul className="m-0 list-none p-0">
            {notList.map((line) => (
              <li key={line} className="border-t border-line py-5 type-body-l text-text last:border-b">
                {line}
              </li>
            ))}
          </ul>
        </Split>
      </Section>

      <Section
        tone="sandstone"
        heading={{ label: "About Us", title: "More about the house", action: { label: "Read the Journal", href: "/journal" } }}
      >
        <CardGrid aria-label="More about the house">
          {further.map((f) => (
            <TextCard key={f.href} title={f.title} link={{ label: f.link, href: f.href }}>
              <p>{f.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
