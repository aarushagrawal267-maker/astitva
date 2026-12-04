import { describe, expect, it } from "vitest";
import { z } from "zod";
import { crockfordCheckCharacter } from "./ids";
import { fxRateToDecimal } from "./money";
import {
  LIMITS,
  boundedArray,
  bpsSchema,
  checkboxSchema,
  craftCodeSchema,
  creationSerialSchema,
  currencyCodeSchema,
  e164PhoneSchema,
  emailSchema,
  fieldErrorsFromZod,
  formDataToObject,
  fxRateSchema,
  fxRoundingRuleSchema,
  gstinCheckCharacter,
  gstinSchema,
  hsnCodeSchema,
  indianPinCodeSchema,
  isValidGstin,
  isoDateTimeSchema,
  launchCurrencySchema,
  messageSchema,
  minorAmountSchema,
  moneySchema,
  nameSchema,
  nonNegativeMoneySchema,
  orderNumberSchema,
  paginationSchema,
  parseFormData,
  problemErrorsFromZod,
  publicCodeSchema,
  slugSchema,
  textSchema,
  uuidSchema,
} from "./zod-helpers";

const firstMessage = (schema: z.ZodType, value: unknown): string | undefined => {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
};

describe("money schemas", () => {
  it("currency codes", () => {
    expect(currencyCodeSchema.parse("KWD")).toBe("KWD");
    expect(currencyCodeSchema.safeParse("usd").success).toBe(false);
    expect(launchCurrencySchema.parse("AED")).toBe("AED");
    expect(launchCurrencySchema.safeParse("JPY").success).toBe(false);
  });

  it("minor amounts", () => {
    expect(minorAmountSchema.parse(125)).toBe(125);
    expect(minorAmountSchema.parse(125n)).toBe(125);
    expect(minorAmountSchema.parse(" -125 ")).toBe(-125);
    expect(minorAmountSchema.safeParse(1.5).success).toBe(false);
    expect(minorAmountSchema.safeParse("1.5").success).toBe(false);
    expect(firstMessage(minorAmountSchema, 2n ** 60n)).toBe("Amount is too large");
    expect(minorAmountSchema.safeParse(-(2n ** 60n)).success).toBe(false);
  });

  it("money objects are strict", () => {
    expect(moneySchema.parse({ amountMinor: 1250000, currency: "INR" })).toEqual({
      amountMinor: 1250000,
      currency: "INR",
    });
    expect(moneySchema.parse({ amountMinor: -5, currency: "USD" }).amountMinor).toBe(-5);
    expect(moneySchema.safeParse({ amountMinor: 12.5, currency: "INR" }).success).toBe(false);
    expect(moneySchema.safeParse({ amountMinor: 1, currency: "INR", extra: true }).success).toBe(false);
    expect(nonNegativeMoneySchema.parse({ amountMinor: 0, currency: "INR" }).amountMinor).toBe(0);
    expect(nonNegativeMoneySchema.safeParse({ amountMinor: -1, currency: "INR" }).success).toBe(false);
  });

  it("bps, FX rates and rounding rules", () => {
    expect(bpsSchema.parse(1800)).toBe(1800);
    expect(bpsSchema.safeParse(10001).success).toBe(false);
    expect(bpsSchema.safeParse(-1).success).toBe(false);
    expect(fxRateToDecimal(fxRateSchema.parse("0.01197605"))).toBe("0.01197605");
    expect(firstMessage(fxRateSchema, "1e-8")).toBe("Use a decimal with at most 8 places");
    expect(firstMessage(fxRateSchema, "0.00")).toBe("Rate must be positive");
    expect(fxRoundingRuleSchema.parse({ mode: "UP", incrementMinor: 100 })).toEqual({
      mode: "UP",
      incrementMinor: 100,
    });
    expect(fxRoundingRuleSchema.safeParse({ mode: "NEAREST", incrementMinor: 1 }).success).toBe(false);
    expect(fxRoundingRuleSchema.safeParse({ mode: "UP", incrementMinor: 0 }).success).toBe(false);
  });
});

describe("identifier schemas", () => {
  it("uuid and slug", () => {
    expect(uuidSchema.safeParse("0192f1e4-6c1a-7b2e-8f3d-1a2b3c4d5e6f").success).toBe(true);
    expect(uuidSchema.safeParse("nope").success).toBe(false);
    expect(slugSchema.parse(" dhokra-bastar ")).toBe("dhokra-bastar");
    expect(firstMessage(slugSchema, "Dhokra Bastar")).toBe(
      "Use lowercase letters, digits and single hyphens",
    );
    expect(slugSchema.safeParse("").success).toBe(false);
  });

  it("craft code", () => {
    expect(craftCodeSchema.parse(" blp ")).toBe("BLP");
    expect(craftCodeSchema.safeParse("B1").success).toBe(false);
  });

  it("order number", () => {
    expect(orderNumberSchema.parse("ast 7k2m-9qxd")).toBe("AST-7K2M9QXD");
    expect(firstMessage(orderNumberSchema, "AST-123")).toBe("That is not an order number");
  });

  it("publicCode with reason-specific messages", () => {
    const body = "0123456789AB";
    const code = body + crockfordCheckCharacter(body);
    expect(
      publicCodeSchema.parse(
        `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}-${code.slice(12)}`,
      ),
    ).toBe(code);
    expect(firstMessage(publicCodeSchema, "")).toBe("Enter the code on the certificate card");
    expect(firstMessage(publicCodeSchema, "ABC")).toBe("The code has 13 characters");
    expect(firstMessage(publicCodeSchema, "0123456789ABU")).toBe("The code uses letters and digits only");
    const wrong = code.slice(-1) === "0" ? "1" : "0";
    expect(firstMessage(publicCodeSchema, body + wrong)).toBe(
      "This code looks mistyped. Check the last character.",
    );
  });

  it("creation serial", () => {
    expect(creationSerialSchema.parse("ast-blp-2027-00042")).toBe("AST-BLP-2027-00042");
    expect(creationSerialSchema.safeParse("AST-7K2M9QXD").success).toBe(false);
  });
});

describe("people and address schemas", () => {
  it("text limits", () => {
    expect(nameSchema.parse("  [Maker]  ")).toBe("[Maker]");
    expect(nameSchema.safeParse("   ").success).toBe(false);
    expect(nameSchema.safeParse("x".repeat(LIMITS.name + 1)).success).toBe(false);
    expect(messageSchema.safeParse("x".repeat(LIMITS.message)).success).toBe(true);
    expect(textSchema(5, 0).parse("")).toBe("");
  });

  it("email is trimmed and lower-cased", () => {
    expect(emailSchema.parse("  Buyer@Example.Invalid ")).toBe("buyer@example.invalid");
    expect(firstMessage(emailSchema, "not-an-email")).toBe("Enter a valid email address");
    expect(emailSchema.safeParse(`${"a".repeat(250)}@x.in`).success).toBe(false);
  });

  it("E.164 phone", () => {
    expect(e164PhoneSchema.parse("+91 98765-43210")).toBe("+919876543210");
    expect(e164PhoneSchema.parse("+1 (415) 555.0100")).toBe("+14155550100");
    expect(e164PhoneSchema.safeParse("9876543210").success).toBe(false);
    expect(e164PhoneSchema.safeParse("+0123456789").success).toBe(false);
  });

  it("PIN and HSN", () => {
    expect(indianPinCodeSchema.parse("110 001")).toBe("110001");
    expect(indianPinCodeSchema.safeParse("011001").success).toBe(false);
    expect(indianPinCodeSchema.safeParse("11001").success).toBe(false);
    for (const code of ["8306", "830629", "83062910"]) expect(hsnCodeSchema.parse(code)).toBe(code);
    expect(hsnCodeSchema.safeParse("83062").success).toBe(false);
  });

  it("GSTIN format and checksum", () => {
    expect(gstinCheckCharacter("27AAPFU0939F1Z")).toBe("V");
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true);
    expect(isValidGstin("27AAPFU0939F1ZW")).toBe(false);
    expect(isValidGstin("27AAPFU0939F1AV")).toBe(false);
    expect(gstinSchema.parse(" 27aapfu0939f1zv ")).toBe("27AAPFU0939F1ZV");
    expect(firstMessage(gstinSchema, "27AAPFU0939F1ZW")).toBe("Enter a valid 15-character GSTIN");
  });
});

describe("lists, pagination, dates, checkboxes", () => {
  it("bounded arrays", () => {
    expect(boundedArray(z.string()).safeParse(Array(100).fill("a")).success).toBe(true);
    expect(boundedArray(z.string()).safeParse(Array(101).fill("a")).success).toBe(false);
    expect(boundedArray(z.int(), 2).safeParse([1, 2, 3]).success).toBe(false);
  });

  it("pagination defaults and caps", () => {
    expect(paginationSchema.parse({})).toEqual({ limit: 20 });
    expect(paginationSchema.parse({ limit: "50", cursor: "abc" })).toEqual({ limit: 50, cursor: "abc" });
    expect(paginationSchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(paginationSchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(paginationSchema.safeParse({ page: 2 }).success).toBe(false);
  });

  it("ISO timestamps", () => {
    expect(isoDateTimeSchema.safeParse("2026-12-04T13:15:00Z").success).toBe(true);
    expect(isoDateTimeSchema.safeParse("2026-12-04T18:45:00+05:30").success).toBe(true);
    expect(isoDateTimeSchema.safeParse("4 Dec 2026").success).toBe(false);
  });

  it("checkboxes", () => {
    expect(checkboxSchema.parse("on")).toBe(true);
    expect(checkboxSchema.parse("true")).toBe(true);
    expect(checkboxSchema.parse("1")).toBe(true);
    expect(checkboxSchema.parse(true)).toBe(true);
    expect(checkboxSchema.parse(undefined)).toBe(false);
    expect(checkboxSchema.parse(null)).toBe(false);
    expect(checkboxSchema.parse("off")).toBe(false);
    expect(checkboxSchema.parse(false)).toBe(false);
  });
});

describe("FormData helpers", () => {
  it("turns FormData into an object", () => {
    const formData = new FormData();
    formData.append("email", "a@b.in");
    formData.append("tag", "one");
    formData.append("tag", "two");
    formData.append("tag", "three");
    formData.append("ids[]", "x");
    formData.append("$ACTION_ID_abc", "");
    const file = new File(["hello"], "note.txt", { type: "text/plain" });
    formData.append("upload", file);
    const object = formDataToObject(formData);
    expect(object["email"]).toBe("a@b.in");
    expect(object["tag"]).toEqual(["one", "two", "three"]);
    expect(object["ids"]).toEqual(["x"]);
    expect(object["$ACTION_ID_abc"]).toBeUndefined();
    expect(object["upload"]).toBeInstanceOf(File);
  });

  it("parses with field errors for FormState", () => {
    const schema = z.strictObject({
      email: emailSchema,
      name: nameSchema,
      agree: checkboxSchema,
      address: z.strictObject({ pin: indianPinCodeSchema }).optional(),
    });
    const good = new FormData();
    good.append("email", "Buyer@Example.Invalid");
    good.append("name", "[Maker]");
    good.append("agree", "on");
    expect(parseFormData(schema, good)).toEqual({
      success: true,
      data: { email: "buyer@example.invalid", name: "[Maker]", agree: true },
    });

    const bad = new FormData();
    bad.append("email", "nope");
    bad.append("name", "  ");
    const result = parseFormData(schema, bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors["email"]).toEqual(["Enter a valid email address"]);
      expect(result.fieldErrors["name"]).toHaveLength(1);
      expect(result.error).toBeInstanceOf(z.ZodError);
    }
  });

  it("shapes nested and form-level errors", () => {
    const schema = z
      .strictObject({ address: z.strictObject({ pin: indianPinCodeSchema }), a: z.string(), b: z.string() })
      .refine((value) => value.a === value.b, "Values must match");
    const nested = schema.safeParse({ address: { pin: "0" }, a: "x", b: "x" });
    expect(nested.success).toBe(false);
    if (!nested.success) {
      expect(fieldErrorsFromZod(nested.error)).toEqual({ "address.pin": ["Enter a 6-digit PIN code"] });
      expect(problemErrorsFromZod(nested.error)).toEqual([
        { field: "address.pin", code: "INVALID_FORMAT", message: "Enter a 6-digit PIN code" },
      ]);
    }
    const formLevel = schema.safeParse({ address: { pin: "110001" }, a: "x", b: "y" });
    expect(formLevel.success).toBe(false);
    if (!formLevel.success) {
      expect(fieldErrorsFromZod(formLevel.error)).toEqual({ _form: ["Values must match"] });
      expect(problemErrorsFromZod(formLevel.error)[0]?.field).toBe("");
    }
  });
});
