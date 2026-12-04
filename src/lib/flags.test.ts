import { afterEach, describe, expect, it, vi } from "vitest";
import {
  APP_ENVS,
  FLAG_DEFINITIONS,
  FLAG_NAMES,
  currentAppEnv,
  flagEnvSuffix,
  flagEnvVar,
  getFlags,
  isFlagEnabled,
  isFlagName,
  parseAppEnv,
  parseBooleanFlag,
  parseFlagOverrides,
  publicFlagEnvVar,
  readFlagEnvironment,
  resolveFlags,
} from "./flags";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("registry", () => {
  it("lists the launch flags", () => {
    expect(FLAG_NAMES).toEqual(
      expect.arrayContaining([
        "piece3d",
        "viewingRoom",
        "arView",
        "smoothScroll",
        "viewTransitionMorph",
        "internationalCheckout",
        "bespokeQuotes",
        "atlas",
        "hindi",
      ]),
    );
    for (const name of FLAG_NAMES) {
      expect(Object.keys(FLAG_DEFINITIONS[name].defaults).sort()).toEqual([...APP_ENVS].sort());
    }
    expect(isFlagName("viewingRoom")).toBe(true);
    expect(isFlagName("toString")).toBe(false);
    expect(isFlagName(1)).toBe(false);
  });

  it("names env variables", () => {
    expect(flagEnvSuffix("viewingRoom")).toBe("VIEWING_ROOM");
    expect(flagEnvSuffix("piece3d")).toBe("PIECE3D");
    expect(flagEnvVar("smoothScroll")).toBe("FLAG_SMOOTH_SCROLL");
    expect(publicFlagEnvVar("viewTransitionMorph")).toBe("NEXT_PUBLIC_FLAG_VIEW_TRANSITION_MORPH");
  });

  it("reads every public flag variable literally (so Next can inline it)", () => {
    for (const name of FLAG_NAMES) vi.stubEnv(publicFlagEnvVar(name), "sentinel");
    const env = readFlagEnvironment();
    for (const name of FLAG_NAMES) expect(env[publicFlagEnvVar(name)]).toBe("sentinel");
  });
});

describe("parsing", () => {
  it("parses booleans", () => {
    for (const yes of ["1", "true", "TRUE", " on ", "yes"]) expect(parseBooleanFlag(yes)).toBe(true);
    for (const no of ["0", "false", "Off", "no"]) expect(parseBooleanFlag(no)).toBe(false);
    expect(parseBooleanFlag("maybe")).toBeUndefined();
    expect(parseBooleanFlag("")).toBeUndefined();
    expect(parseBooleanFlag(undefined)).toBeUndefined();
  });

  it("parses app environments, defaulting to production", () => {
    expect(parseAppEnv("local")).toBe("local");
    expect(parseAppEnv(" Preview ")).toBe("preview");
    expect(parseAppEnv("development")).toBe("local");
    expect(parseAppEnv("dev")).toBe("local");
    expect(parseAppEnv("test")).toBe("test");
    expect(parseAppEnv("prod")).toBe("production");
    expect(parseAppEnv(undefined)).toBe("production");
  });

  it("validates Setting overrides", () => {
    expect(parseFlagOverrides({ viewingRoom: true, smoothScroll: "yes", unknown: true })).toEqual({
      viewingRoom: true,
    });
    expect(parseFlagOverrides(null)).toEqual({});
    expect(parseFlagOverrides([true])).toEqual({});
    expect(parseFlagOverrides("x")).toEqual({});
  });
});

describe("resolveFlags", () => {
  it("viewingRoom is on in local, preview and staging, off in production; smoothScroll always off", () => {
    for (const appEnv of ["local", "test", "preview", "staging"]) {
      const flags = resolveFlags({ appEnv });
      expect(flags.viewingRoom).toBe(true);
      expect(flags.smoothScroll).toBe(false);
    }
    const production = resolveFlags({ appEnv: "production" });
    expect(production.viewingRoom).toBe(false);
    expect(production.smoothScroll).toBe(false);
    expect(production.piece3d).toBe(true);
    expect(production.hindi).toBe(false);
  });

  it("unknown environment resolves with production defaults", () => {
    expect(resolveFlags().viewingRoom).toBe(false);
    expect(resolveFlags({ appEnv: "qa" }).viewingRoom).toBe(false);
  });

  it("applies Setting overrides, then env variables", () => {
    expect(resolveFlags({ appEnv: "production", overrides: { viewingRoom: true } }).viewingRoom).toBe(true);
    expect(resolveFlags({ appEnv: "local", overrides: { viewingRoom: false } }).viewingRoom).toBe(false);
    const envWins = resolveFlags({
      appEnv: "production",
      overrides: { viewingRoom: true, smoothScroll: true },
      env: { FLAG_VIEWING_ROOM: "off", NEXT_PUBLIC_FLAG_SMOOTH_SCROLL: "0" },
    });
    expect(envWins.viewingRoom).toBe(false);
    expect(envWins.smoothScroll).toBe(false);
  });

  it("server variable beats the public one; junk values are ignored", () => {
    const flags = resolveFlags({
      appEnv: "local",
      env: { FLAG_PIECE3D: "false", NEXT_PUBLIC_FLAG_PIECE3D: "true", FLAG_ATLAS: "banana" },
    });
    expect(flags.piece3d).toBe(false);
    expect(flags.atlas).toBe(true);
  });

  it("returns a frozen object", () => {
    expect(Object.isFrozen(resolveFlags({ appEnv: "local" }))).toBe(true);
  });
});

describe("process environment", () => {
  it("reads APP_ENV, then NEXT_PUBLIC_APP_ENV", () => {
    expect(currentAppEnv({ APP_ENV: "staging", NEXT_PUBLIC_APP_ENV: "local" })).toBe("staging");
    expect(currentAppEnv({ NEXT_PUBLIC_APP_ENV: "preview" })).toBe("preview");
    expect(currentAppEnv({})).toBe("production");
  });

  it("getFlags and isFlagEnabled use process.env", () => {
    vi.stubEnv("APP_ENV", "production");
    expect(currentAppEnv()).toBe("production");
    expect(getFlags().viewingRoom).toBe(false);
    expect(isFlagEnabled("viewingRoom")).toBe(false);
    expect(isFlagEnabled("viewingRoom", { viewingRoom: true })).toBe(true);
    vi.stubEnv("APP_ENV", "preview");
    expect(getFlags().viewingRoom).toBe(true);
    vi.stubEnv("FLAG_VIEWING_ROOM", "false");
    expect(isFlagEnabled("viewingRoom")).toBe(false);
  });
});
