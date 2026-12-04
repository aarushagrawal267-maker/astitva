import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LOCALE,
  HOUSE_TIME_ZONE,
  formatDate,
  formatDateTime,
  formatDayRange,
  formatDimensions,
  formatDimensionsBoth,
  formatEdition,
  formatInteger,
  formatIsoDate,
  formatLength,
  formatMonthYear,
  formatTime,
  formatTimeZoneName,
  formatWeight,
  groupDigits,
  lengthValue,
  toDate,
} from "./format";

// 13:15 UTC = 18:45 IST.
const instant = "2026-12-04T13:15:00Z";

describe("digit grouping", () => {
  it("groups the Indian way", () => {
    expect(groupDigits("0")).toBe("0");
    expect(groupDigits("999")).toBe("999");
    expect(groupDigits("1000")).toBe("1,000");
    expect(groupDigits("125000")).toBe("1,25,000");
    expect(groupDigits("1234567")).toBe("12,34,567");
    expect(groupDigits("123456789")).toBe("12,34,56,789");
  });

  it("groups internationally", () => {
    expect(groupDigits("1000", "international")).toBe("1,000");
    expect(groupDigits("125000", "international")).toBe("125,000");
    expect(groupDigits("1234567", "international")).toBe("1,234,567");
  });

  it("rejects non-digits", () => {
    expect(() => groupDigits("12.5")).toThrow(RangeError);
    expect(() => groupDigits("")).toThrow(RangeError);
    expect(() => groupDigits("-1")).toThrow(RangeError);
  });

  it("formats integers", () => {
    expect(formatInteger(125000)).toBe("1,25,000");
    expect(formatInteger(-125000)).toBe("−1,25,000");
    expect(formatInteger(10n ** 10n, "international")).toBe("10,000,000,000");
    expect(() => formatInteger(1.5)).toThrow(RangeError);
  });
});

describe("dates", () => {
  it("defaults to en-IN and the house zone", () => {
    expect(DEFAULT_LOCALE).toBe("en-IN");
    expect(HOUSE_TIME_ZONE).toBe("Asia/Kolkata");
    expect(formatDate(instant)).toBe("4 December 2026");
    expect(formatDate(new Date(instant), { style: "medium" })).toBe("4 Dec 2026");
    expect(formatDate(Date.parse(instant), { style: "short" })).toMatch(/^04\/12\/(20)?26$/);
  });

  it("respects the zone at a day boundary", () => {
    const lateUtc = "2026-12-04T20:00:00Z"; // 01:30 on 5 Dec in IST
    expect(formatDate(lateUtc)).toBe("5 December 2026");
    expect(formatDate(lateUtc, { timeZone: "Europe/London", locale: "en-GB" })).toBe("4 December 2026");
    expect(formatIsoDate(lateUtc)).toBe("2026-12-05");
    expect(formatIsoDate(lateUtc, "UTC")).toBe("2026-12-04");
  });

  it("formats month-year, time and zone", () => {
    expect(formatMonthYear(instant)).toBe("December 2026");
    expect(formatMonthYear(instant, { locale: "en-GB", timeZone: "UTC" })).toBe("December 2026");
    expect(formatTime(instant)).toBe("6:45 pm");
    expect(formatTime(instant, { timeZone: "UTC", locale: "en-GB" })).toBe("13:15");
    expect(formatTimeZoneName(instant)).toBe("IST");
    expect(formatTimeZoneName(instant, "Europe/London", "en-GB")).toBe("GMT");
  });

  it("formats date-time with the zone, as hold expiries need", () => {
    expect(formatDateTime(instant)).toBe("4 December 2026, 6:45 pm IST");
    expect(formatDateTime(instant, { showZone: false })).toBe("4 December 2026, 6:45 pm");
    expect(formatDateTime(instant, { style: "medium", timeZone: "Europe/London", locale: "en-GB" })).toBe(
      "4 Dec 2026, 13:15 GMT",
    );
  });

  it("falls back if the runtime omits date parts", () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([]);
    try {
      expect(formatTimeZoneName(instant, "Asia/Kolkata")).toBe("Asia/Kolkata");
      expect(formatIsoDate(instant)).toBe("--");
    } finally {
      spy.mockRestore();
    }
  });

  it("validates input and copies dates", () => {
    const original = new Date(instant);
    const copy = toDate(original);
    expect(copy).not.toBe(original);
    expect(copy.getTime()).toBe(original.getTime());
    expect(() => toDate("not a date")).toThrow(RangeError);
    expect(() => formatDate(Number.NaN)).toThrow(RangeError);
  });
});

describe("lengths and dimensions", () => {
  it("converts millimetres without float noise", () => {
    expect(lengthValue(340, "cm")).toBe("34");
    expect(lengthValue(345, "cm")).toBe("34.5");
    expect(lengthValue(0, "cm")).toBe("0");
    expect(lengthValue(254, "in")).toBe("10");
    expect(lengthValue(340, "in")).toBe("13.4"); // 13.385… → 13.4
    expect(lengthValue(127, "in")).toBe("5");
    expect(lengthValue(1, "in")).toBe("0"); // 0.039 → 0.0
    expect(lengthValue(2, "in")).toBe("0.1"); // 0.0787 → 0.1
    expect(formatLength(340)).toBe("34 cm");
    expect(formatLength(340, "in")).toBe("13.4 in");
    expect(() => lengthValue(-1, "cm")).toThrow(RangeError);
    expect(() => lengthValue(3.5, "cm")).toThrow(RangeError);
  });

  it("formats dimension lines", () => {
    const d = { widthMm: 260, depthMm: 180, heightMm: 340 };
    expect(formatDimensions(d)).toBe("W 26 × D 18 × H 34 cm");
    expect(formatDimensions(d, "in")).toBe("W 10.2 × D 7.1 × H 13.4 in");
    expect(formatDimensions({ heightMm: 340 })).toBe("H 34 cm");
    expect(formatDimensions({ widthMm: 260, depthMm: null, heightMm: 340 })).toBe("W 26 × H 34 cm");
    expect(formatDimensions({})).toBe("");
    expect(formatDimensionsBoth(d)).toBe("W 26 × D 18 × H 34 cm (W 10.2 × D 7.1 × H 13.4 in)");
    expect(formatDimensionsBoth({})).toBe("");
  });
});

describe("weights", () => {
  it("metric", () => {
    expect(formatWeight(850)).toBe("850 g");
    expect(formatWeight(0)).toBe("0 g");
    expect(formatWeight(1000)).toBe("1 kg");
    expect(formatWeight(1250)).toBe("1.25 kg");
    expect(formatWeight(1204)).toBe("1.2 kg");
    expect(formatWeight(1205)).toBe("1.21 kg");
    expect(formatWeight(12_345_678)).toBe("12,345.68 kg");
  });

  it("imperial", () => {
    expect(formatWeight(380, "imperial")).toBe("13.4 oz");
    expect(formatWeight(1, "imperial")).toBe("0 oz");
    expect(formatWeight(454, "imperial")).toBe("1 lb");
    expect(formatWeight(850, "imperial")).toBe("1 lb 14 oz");
    expect(formatWeight(1000, "imperial")).toBe("2 lb 3 oz");
    expect(formatWeight(453, "imperial")).toBe("1 lb"); // just under a pound, rounds to 16 oz
  });

  it("rejects bad input", () => {
    expect(() => formatWeight(-1)).toThrow(RangeError);
    expect(() => formatWeight(1.5, "imperial")).toThrow(RangeError);
  });
});

describe("editions and ranges", () => {
  it("formats edition numbers", () => {
    expect(formatEdition(7, 25)).toBe("No. 07 of 25");
    expect(formatEdition(7, 25, "fraction")).toBe("07 / 25");
    expect(formatEdition(1, 1)).toBe("No. 01 of 01");
    expect(formatEdition(42, 250)).toBe("No. 042 of 250");
    expect(() => formatEdition(0, 25)).toThrow(RangeError);
    expect(() => formatEdition(26, 25)).toThrow(RangeError);
    expect(() => formatEdition(1.5, 25)).toThrow(RangeError);
    expect(() => formatEdition(1, 0)).toThrow(RangeError);
  });

  it("formats day and week ranges", () => {
    expect(formatDayRange(5, 8)).toBe("5–8 days");
    expect(formatDayRange(1, 1)).toBe("1 day");
    expect(formatDayRange(3, 3)).toBe("3 days");
    expect(formatDayRange(42, 63)).toBe("6–9 weeks");
    expect(formatDayRange(40, 60)).toBe("5–9 weeks");
    expect(formatDayRange(42, 42)).toBe("6 weeks");
    expect(formatDayRange(3, 14)).toBe("1–2 weeks");
    expect(formatDayRange(0, 7)).toBe("0–7 days");
    expect(() => formatDayRange(9, 8)).toThrow(RangeError);
    expect(() => formatDayRange(-1, 8)).toThrow(RangeError);
    expect(() => formatDayRange(1, 8.5)).toThrow(RangeError);
  });
});
