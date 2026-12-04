import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Colophon, madeColophon, madeToOrderColophon } from "./colophon";
import { directionFor, isBcp47, NativeName } from "./native-name";
import { Seal, SealGlyph } from "./seal";
import { SignatureThread } from "./signature-thread";

describe("NativeName", () => {
  it("validates BCP 47 tags and resolves direction", () => {
    for (const tag of ["hi", "or", "ur", "ks-Arab", "ks-Deva", "bn-IN", "sa-Deva-IN"]) expect(isBcp47(tag), tag).toBe(true);
    for (const tag of ["", "Hindi", "hi_IN", "h"]) expect(isBcp47(tag), tag).toBe(false);
    expect(directionFor("ur")).toBe("rtl");
    expect(directionFor("ks")).toBe("rtl");
    expect(directionFor("ks-Arab")).toBe("rtl");
    expect(directionFor("ks-Deva")).toBe("ltr");
    expect(directionFor("hi")).toBe("ltr");
  });

  it("renders the reviewed original first, with lang and dir, and the Latin form untranslated", () => {
    const html = renderToStaticMarkup(<NativeName text="अस्तित्व" lang="hi" attribution="Hindi: the house name" reviewed latin="Astitva" />);
    expect(html).toContain('lang="hi"');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('translate="no"');
    expect(html).toContain('data-attribution="Hindi: the house name"');
    expect(html.indexOf("अस्तित्व")).toBeLessThan(html.indexOf("Astitva"));
  });

  it("renders only the Latin form until a native reader has reviewed the string", () => {
    const html = renderToStaticMarkup(<NativeName text="अस्तित्व" lang="hi" attribution="Hindi" reviewed={false} latin="Astitva" />);
    expect(html).not.toContain("अस्तित्व");
    expect(html).toContain("Astitva");
    expect(renderToStaticMarkup(<NativeName text="अस्तित्व" lang="hi" attribution="Hindi" reviewed={false} />)).toBe("");
  });

  it("refuses a missing attribution or a malformed language tag", () => {
    expect(() => renderToStaticMarkup(<NativeName text="x" lang="Hindi" attribution="Hindi" reviewed />)).toThrow(/BCP 47/);
    expect(() => renderToStaticMarkup(<NativeName text="x" lang="hi" attribution=" " reviewed />)).toThrow(/attribution/);
  });
});

describe("Colophon", () => {
  it("assembles the approved sentences without inventing values", () => {
    expect(
      madeColophon({ maker: "[Maker]", district: "[District]", state: "[State]", material: "[material]", days: 1, completed: "[date]", number: 7, of: 25 }),
    ).toBe("Made by [Maker] in [District], [State], of [material], over 1 day, completed [date]. Number 07 of 25.");
    expect(madeColophon({ maker: "[Maker]", district: "[D]", state: "[S]", material: "[m]", days: 40, completed: "[date]" })).toBe(
      "Made by [Maker] in [D], [S], of [m], over 40 days, completed [date].",
    );
    expect(madeToOrderColophon({ district: "[D]", state: "[S]", material: "[m]", weeks: 8 })).toBe(
      "Made to order in [D], [S], of [m], over about 8 weeks.",
    );
  });

  it("renders the seal only when asked", () => {
    expect(renderToStaticMarkup(<Colophon>Text</Colophon>)).not.toContain("seal");
    expect(renderToStaticMarkup(<Colophon seal>Text</Colophon>)).toContain('aria-label="Seal of the house of ASTITVA"');
  });
});

describe("marks", () => {
  it("the seal is a single ring around the monogram and can be decorative", () => {
    const html = renderToStaticMarkup(<Seal size={96} />);
    expect(html.match(/<circle/g)).toHaveLength(1);
    expect(html).toContain('lang="hi"');
    expect(renderToStaticMarkup(<Seal label={null} />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<SealGlyph />)).toContain('aria-label="Verified maker"');
  });

  it("the signature thread is decorative, one colour, with a unique pattern id per instance", () => {
    const html = renderToStaticMarkup(
      <>
        <SignatureThread />
        <SignatureThread tone="sandstone" />
      </>,
    );
    expect(html.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(2);
    const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`url(#${id})`);
    expect(html).not.toMatch(/<(animate|animateTransform|linearGradient|radialGradient)/);
  });
});
