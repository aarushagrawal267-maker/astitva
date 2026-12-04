import { describe, expect, it } from "vitest";
import {
  BASE_CURRENCY,
  DEFAULT_FX_ROUNDING_RULE,
  FX_RATE_ONE,
  LAUNCH_CURRENCIES,
  SUPPORTED_CURRENCIES,
  absMoney,
  addExclusiveTax,
  addMoney,
  allocateEvenly,
  allocateMoney,
  applyBps,
  compareMoney,
  convertMoney,
  currencyExponent,
  currencySymbol,
  divideRounded,
  extractInclusiveGst,
  extractInclusiveTax,
  formatMoney,
  fxRateFromDecimal,
  fxRateFromPpm,
  fxRateToDecimal,
  fxRateToPpm,
  invertFxRate,
  isCurrencyCode,
  isLaunchCurrency,
  isMoney,
  isNegativeMoney,
  isZeroMoney,
  maxMoney,
  minMoney,
  money,
  moneyEquals,
  moneyFromMinor,
  multiplyMoney,
  negateMoney,
  parseCurrencyCode,
  parseMajor,
  roundToIncrement,
  splitByBps,
  subtractMoney,
  sumMoney,
  toBigInt,
  toMajorString,
  toMoneyJson,
  zeroMoney,
  type CurrencyCode,
  type RoundingMode,
} from "./money";

const inr = (minor: number) => money(minor, "INR");
const amounts = (values: { amountMinor: number }[]) => values.map((value) => value.amountMinor);

describe("currencies", () => {
  it("knows launch currencies and exponents", () => {
    expect(LAUNCH_CURRENCIES).toEqual(["INR", "USD", "EUR", "GBP", "AED"]);
    expect(BASE_CURRENCY).toBe("INR");
    expect(SUPPORTED_CURRENCIES).toContain("KWD");
    expect(currencyExponent("INR")).toBe(2);
    expect(currencyExponent("AED")).toBe(2);
    expect(currencyExponent("JPY")).toBe(0);
    expect(currencyExponent("KWD")).toBe(3);
  });

  it("validates codes", () => {
    expect(isCurrencyCode("USD")).toBe(true);
    expect(isCurrencyCode("usd")).toBe(false);
    expect(isCurrencyCode("XXX")).toBe(false);
    expect(isCurrencyCode("toString")).toBe(false);
    expect(isCurrencyCode(42)).toBe(false);
    expect(isLaunchCurrency("AED")).toBe(true);
    expect(isLaunchCurrency("JPY")).toBe(false);
    expect(isLaunchCurrency(null)).toBe(false);
    expect(parseCurrencyCode(" gbp ")).toBe("GBP");
    expect(() => parseCurrencyCode("ZZZ")).toThrow(RangeError);
  });

  it("returns symbols or codes", () => {
    expect(currencySymbol("INR")).toBe("₹");
    expect(currencySymbol("AED")).toBe("AED");
  });
});

describe("money construction", () => {
  it("accepts numbers, bigints and integer strings", () => {
    expect(money(1250000, "INR")).toEqual({ amountMinor: 1250000, currency: "INR" });
    expect(money(1250000n, "INR").amountMinor).toBe(1250000);
    expect(money(" -42 ", "USD").amountMinor).toBe(-42);
    expect(moneyFromMinor(99n, "eur")).toEqual({ amountMinor: 99, currency: "EUR" });
    expect(Object.isFrozen(inr(1))).toBe(true);
    expect(Object.is(money(-0, "INR").amountMinor, 0)).toBe(true);
  });

  it("rejects floats, unsafe values, bad strings and currencies", () => {
    expect(() => money(1.5, "INR")).toThrow(RangeError);
    expect(() => money(Number.MAX_SAFE_INTEGER + 1, "INR")).toThrow(RangeError);
    expect(() => money(2n ** 60n, "INR")).toThrow(/safe integer range/);
    expect(() => money(-(2n ** 60n), "INR")).toThrow(/safe integer range/);
    expect(() => money("1.5", "INR")).toThrow(RangeError);
    expect(() => money("1e3", "INR")).toThrow(RangeError);
    expect(() => money(1, "XYZ" as CurrencyCode)).toThrow(/Unsupported currency/);
    expect(() => moneyFromMinor(1, "XYZ")).toThrow(RangeError);
  });

  it("converts and checks shape", () => {
    expect(zeroMoney("GBP")).toEqual({ amountMinor: 0, currency: "GBP" });
    expect(toBigInt(inr(5))).toBe(5n);
    expect(isMoney(inr(5))).toBe(true);
    expect(isMoney({ amountMinor: 1.5, currency: "INR" })).toBe(false);
    expect(isMoney({ amountMinor: 1, currency: "XYZ" })).toBe(false);
    expect(isMoney(null)).toBe(false);
    expect(isMoney("₹1")).toBe(false);
    expect(toMoneyJson(inr(7))).toEqual({ amountMinor: 7, currency: "INR" });
    expect(JSON.stringify(inr(1250000))).toBe('{"amountMinor":1250000,"currency":"INR"}');
  });
});

describe("arithmetic", () => {
  it("adds, subtracts, sums, negates", () => {
    expect(addMoney(inr(100), inr(250)).amountMinor).toBe(350);
    expect(subtractMoney(inr(100), inr(250)).amountMinor).toBe(-150);
    expect(sumMoney([inr(1), inr(2), inr(3)], "INR").amountMinor).toBe(6);
    expect(sumMoney([], "USD")).toEqual({ amountMinor: 0, currency: "USD" });
    expect(negateMoney(inr(5)).amountMinor).toBe(-5);
    expect(absMoney(inr(-5)).amountMinor).toBe(5);
    expect(absMoney(inr(5)).amountMinor).toBe(5);
    expect(multiplyMoney(inr(333), 3).amountMinor).toBe(999);
    expect(multiplyMoney(inr(333), 3n).amountMinor).toBe(999);
  });

  it("refuses to mix currencies", () => {
    expect(() => addMoney(inr(1), money(1, "USD"))).toThrow(/Currency mismatch/);
    expect(() => subtractMoney(inr(1), money(1, "USD"))).toThrow(/Currency mismatch/);
    expect(() => sumMoney([inr(1), money(1, "USD")], "INR")).toThrow(/Currency mismatch/);
    expect(() => compareMoney(inr(1), money(1, "USD"))).toThrow(/Currency mismatch/);
  });

  it("guards quantity and overflow", () => {
    expect(() => multiplyMoney(inr(1), 1.5)).toThrow(RangeError);
    expect(() => addMoney(money(Number.MAX_SAFE_INTEGER, "INR"), inr(1))).toThrow(RangeError);
  });

  it("compares", () => {
    expect(compareMoney(inr(1), inr(2))).toBe(-1);
    expect(compareMoney(inr(2), inr(1))).toBe(1);
    expect(compareMoney(inr(2), inr(2))).toBe(0);
    expect(moneyEquals(inr(2), inr(2))).toBe(true);
    expect(moneyEquals(inr(2), money(2, "USD"))).toBe(false);
    expect(moneyEquals(inr(2), inr(3))).toBe(false);
    expect(isZeroMoney(inr(0))).toBe(true);
    expect(isZeroMoney(inr(1))).toBe(false);
    expect(isNegativeMoney(inr(-1))).toBe(true);
    expect(isNegativeMoney(inr(0))).toBe(false);
    expect(minMoney(inr(1), inr(2)).amountMinor).toBe(1);
    expect(minMoney(inr(3), inr(2)).amountMinor).toBe(2);
    expect(maxMoney(inr(1), inr(2)).amountMinor).toBe(2);
    expect(maxMoney(inr(3), inr(2)).amountMinor).toBe(3);
  });
});

describe("divideRounded", () => {
  const cases: [bigint, bigint, Record<RoundingMode, bigint>][] = [
    [5n, 2n, { HALF_UP: 3n, HALF_EVEN: 2n, UP: 3n, DOWN: 2n, CEILING: 3n, FLOOR: 2n }],
    [7n, 2n, { HALF_UP: 4n, HALF_EVEN: 4n, UP: 4n, DOWN: 3n, CEILING: 4n, FLOOR: 3n }],
    [-5n, 2n, { HALF_UP: -3n, HALF_EVEN: -2n, UP: -3n, DOWN: -2n, CEILING: -2n, FLOOR: -3n }],
    [-7n, 2n, { HALF_UP: -4n, HALF_EVEN: -4n, UP: -4n, DOWN: -3n, CEILING: -3n, FLOOR: -4n }],
    [10n, 3n, { HALF_UP: 3n, HALF_EVEN: 3n, UP: 4n, DOWN: 3n, CEILING: 4n, FLOOR: 3n }],
    [11n, 3n, { HALF_UP: 4n, HALF_EVEN: 4n, UP: 4n, DOWN: 3n, CEILING: 4n, FLOOR: 3n }],
    [-11n, 3n, { HALF_UP: -4n, HALF_EVEN: -4n, UP: -4n, DOWN: -3n, CEILING: -3n, FLOOR: -4n }],
    [6n, 3n, { HALF_UP: 2n, HALF_EVEN: 2n, UP: 2n, DOWN: 2n, CEILING: 2n, FLOOR: 2n }],
  ];
  for (const [numerator, denominator, expected] of cases) {
    for (const [mode, value] of Object.entries(expected)) {
      it(`${numerator}/${denominator} ${mode} = ${value}`, () => {
        expect(divideRounded(numerator, denominator, mode as RoundingMode)).toBe(value);
      });
    }
  }

  it("defaults to half-up, normalises a negative denominator, rejects zero", () => {
    expect(divideRounded(5n, 2n)).toBe(3n);
    expect(divideRounded(5n, -2n)).toBe(-3n);
    expect(() => divideRounded(1n, 0n)).toThrow(/Division by zero/);
  });

  it("rounds to increments", () => {
    expect(roundToIncrement(money(12345, "USD"), 100).amountMinor).toBe(12300);
    expect(roundToIncrement(money(12350, "USD"), 100).amountMinor).toBe(12400);
    expect(roundToIncrement(money(12301, "USD"), 100, "UP").amountMinor).toBe(12400);
    expect(roundToIncrement(money(12399, "USD"), 500, "DOWN").amountMinor).toBe(12000);
    expect(() => roundToIncrement(inr(1), 0)).toThrow(RangeError);
    expect(() => roundToIncrement(inr(1), 1.5)).toThrow(RangeError);
  });
});

describe("basis points and allocation", () => {
  it("applies bps half-up", () => {
    expect(applyBps(inr(1000), 1250).amountMinor).toBe(125);
    expect(applyBps(inr(999), 50).amountMinor).toBe(5); // 4.995 → 5
    expect(applyBps(inr(-999), 50).amountMinor).toBe(-5);
    expect(applyBps(inr(999), 50, "DOWN").amountMinor).toBe(4);
    expect(applyBps(inr(1000), 11800).amountMinor).toBe(1180);
    expect(() => applyBps(inr(1), -1)).toThrow(RangeError);
    expect(() => applyBps(inr(1), 0.5)).toThrow(RangeError);
  });

  it("splits deposit and balance that sum exactly", () => {
    const [deposit, balance] = splitByBps(inr(1250001), 3000);
    expect(deposit.amountMinor).toBe(375000);
    expect(balance.amountMinor).toBe(875001);
    expect(deposit.amountMinor + balance.amountMinor).toBe(1250001);
    expect(splitByBps(inr(100), 10000).map((m) => m.amountMinor)).toEqual([100, 0]);
    expect(splitByBps(inr(100), 0).map((m) => m.amountMinor)).toEqual([0, 100]);
    expect(() => splitByBps(inr(100), 10001)).toThrow(RangeError);
  });

  it("allocates with the largest remainder", () => {
    expect(amounts(allocateMoney(inr(100), [1, 1, 1]))).toEqual([34, 33, 33]);
    expect(amounts(allocateMoney(inr(5), [3, 7]))).toEqual([2, 3]); // 1.5 / 3.5 → tie, earlier first
    expect(amounts(allocateMoney(inr(10), [1, 2, 7]))).toEqual([1, 2, 7]);
    expect(amounts(allocateMoney(inr(1), [0, 1]))).toEqual([0, 1]);
    expect(amounts(allocateMoney(inr(7), [1n, 1n]))).toEqual([4, 3]);
    expect(amounts(allocateMoney(inr(-100), [1, 1, 1]))).toEqual([-34, -33, -33]);
    expect(amounts(allocateMoney(inr(101), [70, 20, 10]))).toEqual([71, 20, 10]);
    expect(amounts(allocateMoney(inr(0), [1, 1]))).toEqual([0, 0]);
    expect(amounts(allocateEvenly(inr(10), 3))).toEqual([4, 3, 3]);
  });

  it("allocation always sums to the input", () => {
    for (const total of [1, 99, 1000, 123457, -987]) {
      for (const weights of [[1], [1, 2, 3], [13, 0, 29, 7], [5, 5, 5, 5, 5, 5, 5]]) {
        const parts = allocateMoney(inr(total), weights);
        expect(parts.reduce((acc, part) => acc + part.amountMinor, 0)).toBe(total);
      }
    }
  });

  it("rejects bad weights", () => {
    expect(() => allocateMoney(inr(1), [])).toThrow(RangeError);
    expect(() => allocateMoney(inr(1), [0, 0])).toThrow(/all be zero/);
    expect(() => allocateMoney(inr(1), [-1, 2])).toThrow(/non-negative/);
    expect(() => allocateMoney(inr(1), [1.5])).toThrow(/integers/);
    expect(() => allocateEvenly(inr(1), 0)).toThrow(RangeError);
  });
});

describe("GST", () => {
  it("extracts intra-state CGST + SGST from an inclusive price", () => {
    // ₹1,180.00 at 18 %: tax 180.00, CGST 90.00, SGST 90.00.
    const result = extractInclusiveGst(inr(118000), 1800, "INTRA_STATE");
    expect(result.taxable.amountMinor).toBe(100000);
    expect(result.cgst.amountMinor).toBe(9000);
    expect(result.sgst.amountMinor).toBe(9000);
    expect(result.igst.amountMinor).toBe(0);
    expect(result.cess.amountMinor).toBe(0);
    expect(result.totalTax.amountMinor).toBe(18000);
  });

  it("extracts inter-state IGST", () => {
    const result = extractInclusiveGst(inr(105000), 500, "INTER_STATE");
    expect(result.igst.amountMinor).toBe(5000);
    expect(result.taxable.amountMinor).toBe(100000);
    expect(result.cgst.amountMinor + result.sgst.amountMinor).toBe(0);
  });

  it("rounds per component and still sums to gross", () => {
    for (const gross of [1, 99, 12345, 1250000, 999999]) {
      for (const rate of [0, 300, 500, 1200, 1800, 2800]) {
        for (const supply of ["INTRA_STATE", "INTER_STATE"] as const) {
          const r = extractInclusiveGst(inr(gross), rate, supply, rate === 2800 ? 1200 : 0);
          const sum =
            r.taxable.amountMinor +
            r.cgst.amountMinor +
            r.sgst.amountMinor +
            r.igst.amountMinor +
            r.cess.amountMinor;
          expect(sum).toBe(gross);
          expect(r.cgst.amountMinor).toBe(r.sgst.amountMinor);
        }
      }
    }
  });

  it("handles odd paise and cess", () => {
    // 12345 × 900 / 11800 = 941.53 → 942 each half.
    const intra = extractInclusiveGst(inr(12345), 1800, "INTRA_STATE");
    expect(intra.cgst.amountMinor).toBe(942);
    expect(intra.taxable.amountMinor).toBe(12345 - 1884);
    const withCess = extractInclusiveGst(inr(140000), 2800, "INTER_STATE", 1200);
    expect(withCess.igst.amountMinor).toBe(28000);
    expect(withCess.cess.amountMinor).toBe(12000);
    expect(withCess.taxable.amountMinor).toBe(100000);
  });

  it("zero-rated exports and negatives", () => {
    const zero = extractInclusiveGst(money(50000, "USD"), 0, "INTER_STATE");
    expect(zero.totalTax.amountMinor).toBe(0);
    expect(zero.taxable.amountMinor).toBe(50000);
    const refund = extractInclusiveGst(inr(-118000), 1800, "INTRA_STATE");
    expect(refund.cgst.amountMinor).toBe(-9000);
    expect(refund.taxable.amountMinor).toBe(-100000);
  });

  it("single-rate helpers", () => {
    expect(extractInclusiveTax(inr(112000), 1200)).toEqual({ net: inr(100000), tax: inr(12000) });
    expect(extractInclusiveTax(inr(101), 1800, "DOWN").tax.amountMinor).toBe(15);
    expect(addExclusiveTax(inr(100000), 1800)).toEqual({ tax: inr(18000), gross: inr(118000) });
    expect(addExclusiveTax(inr(999), 50).tax.amountMinor).toBe(5);
  });

  it("validates rates", () => {
    expect(() => extractInclusiveGst(inr(1), 10001, "INTER_STATE")).toThrow(/rateBps/);
    expect(() => extractInclusiveGst(inr(1), 1800, "INTER_STATE", -1)).toThrow(/cessBps/);
    expect(() => addExclusiveTax(inr(1), 1.5)).toThrow(/rateBps/);
  });
});

describe("FX", () => {
  it("parses and prints numeric(18,8) rates", () => {
    expect(fxRateFromDecimal("0.01197605").scaled).toBe(1197605n);
    expect(fxRateFromDecimal("83.5").scaled).toBe(8350000000n);
    expect(fxRateFromDecimal(" 1 ").scaled).toBe(100000000n);
    expect(fxRateToDecimal(fxRateFromDecimal("83.5"))).toBe("83.50000000");
    expect(fxRateToDecimal(fxRateFromDecimal("0.00000001"))).toBe("0.00000001");
    expect(fxRateFromDecimal({ toFixed: (digits: number) => (0.0119).toFixed(digits) }).scaled).toBe(
      1190000n,
    );
  });

  it("rejects floats in disguise and bad rates", () => {
    for (const bad of ["1e-8", "-1", "0", "0.000000000", "1.123456789", "abc", "", "12345678901.0", ".5"]) {
      expect(() => fxRateFromDecimal(bad), bad).toThrow(RangeError);
    }
  });

  it("converts ppm", () => {
    expect(fxRateFromPpm(11976).scaled).toBe(1197600n);
    expect(fxRateFromPpm(11976n).scaled).toBe(1197600n);
    expect(fxRateToPpm(fxRateFromDecimal("0.01197605"))).toBe(11976n);
    expect(fxRateToPpm(fxRateFromDecimal("0.01197650"))).toBe(11977n);
    expect(fxRateToPpm(fxRateFromDecimal("0.01197650"), "DOWN")).toBe(11976n);
    expect(() => fxRateFromPpm(0)).toThrow(RangeError);
    expect(() => fxRateFromPpm(1.5)).toThrow(RangeError);
  });

  it("inverts", () => {
    expect(fxRateToDecimal(invertFxRate(fxRateFromDecimal("83.5")))).toBe("0.01197605");
    expect(fxRateToDecimal(invertFxRate(fxRateFromDecimal("0.01197605")))).toBe("83.49998539");
    expect(invertFxRate(FX_RATE_ONE)).toEqual(FX_RATE_ONE);
    expect(() => invertFxRate(fxRateFromDecimal("9999999999"))).toThrow(/rounds to zero/);
  });

  it("converts INR to USD with buffer and rounding rule", () => {
    const rate = fxRateFromDecimal("0.01197605"); // 1 INR = 0.01197605 USD
    // ₹1,25,000.00 → $1,497.00625 → 149701 cents
    expect(convertMoney(inr(12500000), "USD", rate)).toEqual(money(149701, "USD"));
    // +2 % buffer → 1526.94637... → 152695
    expect(convertMoney(inr(12500000), "USD", rate, { bufferBps: 200 }).amountMinor).toBe(152695);
    // round up to whole dollars
    expect(
      convertMoney(inr(12500000), "USD", rate, {
        bufferBps: 200,
        rounding: { mode: "UP", incrementMinor: 100 },
      }).amountMinor,
    ).toBe(152700);
    expect(DEFAULT_FX_ROUNDING_RULE).toEqual({ mode: "HALF_UP", incrementMinor: 1 });
  });

  it("handles different exponents", () => {
    // 1 INR = 1.8 JPY: ₹100.00 → ¥180
    expect(convertMoney(inr(10000), "JPY", fxRateFromDecimal("1.8"))).toEqual(money(180, "JPY"));
    // 1 JPY = 0.55 INR: ¥181 → ₹99.55
    expect(convertMoney(money(181, "JPY"), "INR", fxRateFromDecimal("0.55"))).toEqual(inr(9955));
    // 1 INR = 0.0037 KWD: ₹1,000.00 → 3.700 KWD
    expect(convertMoney(inr(100000), "KWD", fxRateFromDecimal("0.0037"))).toEqual(money(3700, "KWD"));
    // KWD → INR: 1.234 KWD × 270.5 = ₹333.797 → 33380 paise
    expect(convertMoney(money(1234, "KWD"), "INR", fxRateFromDecimal("270.5"))).toEqual(inr(33380));
  });

  it("refunds round symmetrically", () => {
    const rate = fxRateFromDecimal("0.01197605");
    expect(convertMoney(inr(-12500000), "USD", rate).amountMinor).toBe(-149701);
  });

  it("guards misuse", () => {
    expect(convertMoney(inr(100), "INR", FX_RATE_ONE)).toEqual(inr(100));
    expect(() => convertMoney(inr(100), "INR", fxRateFromDecimal("2"))).toThrow(/identity rate/);
    expect(() => convertMoney(inr(100), "USD", FX_RATE_ONE, { bufferBps: -1 })).toThrow(/bufferBps/);
    expect(() => convertMoney(inr(100), "XYZ" as CurrencyCode, FX_RATE_ONE)).toThrow(/Unsupported/);
    expect(() =>
      convertMoney(inr(100), "USD", FX_RATE_ONE, { rounding: { mode: "UP", incrementMinor: 0 } }),
    ).toThrow(/incrementMinor/);
  });
});

describe("decimal text", () => {
  it("prints major strings", () => {
    expect(toMajorString(inr(1250000))).toBe("12500.00");
    expect(toMajorString(inr(-5))).toBe("-0.05");
    expect(toMajorString(money(180, "JPY"))).toBe("180");
    expect(toMajorString(money(3700, "KWD"))).toBe("3.700");
  });

  it("parses typed amounts strictly", () => {
    expect(parseMajor("1,25,000", "INR")).toEqual(inr(12500000));
    expect(parseMajor("1250.5", "INR")).toEqual(inr(125050));
    expect(parseMajor(" -12.30 ", "USD")).toEqual(money(-1230, "USD"));
    expect(parseMajor("180", "JPY")).toEqual(money(180, "JPY"));
    expect(parseMajor("3.7", "KWD")).toEqual(money(3700, "KWD"));
    expect(parseMajor("1 000_000", "INR").amountMinor).toBe(100000000);
    expect(() => parseMajor("1.234", "INR")).toThrow(/decimal places/);
    expect(() => parseMajor("1.5", "JPY")).toThrow(/decimal places/);
    expect(() => parseMajor("₹100", "INR")).toThrow(/Invalid amount/);
    expect(() => parseMajor("", "INR")).toThrow(/Invalid amount/);
    expect(() => parseMajor("1e5", "INR")).toThrow(/Invalid amount/);
  });
});

describe("formatMoney", () => {
  it("groups INR the en-IN way", () => {
    expect(formatMoney(inr(12500000))).toBe("₹1,25,000");
    expect(formatMoney(inr(1234567890))).toBe("₹1,23,45,678.90");
    expect(formatMoney(inr(99900))).toBe("₹999");
    expect(formatMoney(inr(100000))).toBe("₹1,000");
    expect(formatMoney(inr(0))).toBe("₹0");
    expect(formatMoney(inr(5))).toBe("₹0.05");
  });

  it("other currencies group in threes", () => {
    expect(formatMoney(money(125050, "USD"))).toBe("$1,250.50");
    expect(formatMoney(money(1250000, "EUR"))).toBe("€12,500");
    expect(formatMoney(money(10000000, "GBP"))).toBe("£100,000");
    expect(formatMoney(money(1250000, "AED"))).toBe("AED 12,500");
    expect(formatMoney(money(180, "JPY"))).toBe("¥180");
    expect(formatMoney(money(3700, "KWD"))).toBe("KWD 3.700");
  });

  it("supports options", () => {
    expect(formatMoney(inr(12500000), { minorDigits: "always" })).toBe("₹1,25,000.00");
    expect(formatMoney(inr(12500000), { display: "code" })).toBe("INR 1,25,000");
    expect(formatMoney(inr(12500000), { grouping: "international" })).toBe("₹125,000");
    expect(formatMoney(money(12500000, "USD"), { grouping: "indian" })).toBe("$1,25,000");
    expect(formatMoney(money(180, "JPY"), { minorDigits: "always" })).toBe("¥180");
    expect(formatMoney(inr(-50000))).toBe("−₹500");
    expect(formatMoney(inr(50000), { signDisplay: "always" })).toBe("+₹500");
    expect(formatMoney(inr(0), { signDisplay: "always" })).toBe("₹0");
  });
});
