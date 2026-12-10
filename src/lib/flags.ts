/**
 * Feature flags (spec §6.9 item 7, §6.11, §20 rollback). Pure and isomorphic.
 *
 * Resolution order, last wins:
 *   1. the per-environment default in `FLAG_DEFINITIONS`;
 *   2. overrides stored in the audited `Setting` registry (the platform module
 *      reads them and passes them to `resolveFlags`; validate with
 *      `parseFlagOverrides`);
 *   3. environment variables, for preview deployments and emergencies:
 *      `FLAG_<NAME>` on the server, `NEXT_PUBLIC_FLAG_<NAME>` on both server
 *      and client (e.g. `FLAG_VIEWING_ROOM=false`). Values: true/false, 1/0,
 *      on/off, yes/no; anything else is ignored.
 *
 * The app environment comes from `APP_ENV` (server) or `NEXT_PUBLIC_APP_ENV`
 * (client bundles); an unknown or missing value resolves as `production`, the
 * safest defaults. Prefer resolving flags on the server and passing the
 * booleans to client components as props, so both render the same thing.
 */

export const APP_ENVS = ["local", "test", "preview", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

type FlagDefinition = {
  description: string;
  /** Default per app environment. */
  defaults: Readonly<Record<AppEnv, boolean>>;
};

const everywhere = (value: boolean): Record<AppEnv, boolean> => ({
  local: value,
  test: value,
  preview: value,
  staging: value,
  production: value,
});

const notInProduction: Record<AppEnv, boolean> = { ...everywhere(true), production: false };

export const FLAG_DEFINITIONS = {
  piece3d: { description: "“View in 3D” tab on piece pages (§5A.2.2).", defaults: everywhere(true) },
  viewingRoom: {
    description:
      "The Viewing Room at /viewing-room and its navigation link (§3.28). Production stays off until the founders switch it on (§21.3A).",
    defaults: notInProduction,
  },
  viewingRoomSound: {
    description: "Room sound toggle, “Hear the metal” (v1.1, §4).",
    defaults: everywhere(false),
  },
  arView: {
    description: "“View in your space” AR on QA-passed models (§5A). Not wired yet: no piece has an AR record, so it stays off.",
    defaults: everywhere(false),
  },
  smoothScroll: {
    description: "Lenis smooth scrolling; off in v1 (§5.9, §6.1).",
    defaults: everywhere(false),
  },
  viewTransitionMorph: {
    description: "Card-to-piece and Atlas-to-craft View Transition morphs (§6.8).",
    defaults: everywhere(true),
  },
  internationalCheckout: {
    description: "Checkout to non-Indian addresses and non-INR charge currencies (§11.12).",
    defaults: everywhere(true),
  },
  bespokeQuotes: { description: "Bespoke enquiries and quotes (§3.14, §8.12).", defaults: everywhere(true) },
  atlas: { description: "The Craft Atlas map on /crafts (§3.5).", defaults: everywhere(true) },
  hindi: { description: "Hindi at /hi/… (later; §6.5, §18).", defaults: everywhere(false) },
} as const satisfies Record<string, FlagDefinition>;

export type FlagName = keyof typeof FLAG_DEFINITIONS;
export type Flags = Readonly<Record<FlagName, boolean>>;
export type FlagOverrides = Partial<Record<FlagName, boolean>>;

export const FLAG_NAMES = Object.keys(FLAG_DEFINITIONS) as FlagName[];

export function isFlagName(value: unknown): value is FlagName {
  return typeof value === "string" && Object.hasOwn(FLAG_DEFINITIONS, value);
}

/** "viewingRoom" → "VIEWING_ROOM". */
export function flagEnvSuffix(name: FlagName): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase();
}

/** Server variable name, e.g. `FLAG_VIEWING_ROOM`. */
export function flagEnvVar(name: FlagName): string {
  return `FLAG_${flagEnvSuffix(name)}`;
}

/** Client-visible variable name, e.g. `NEXT_PUBLIC_FLAG_VIEWING_ROOM`. */
export function publicFlagEnvVar(name: FlagName): string {
  return `NEXT_PUBLIC_${flagEnvVar(name)}`;
}

/** Parses a boolean-ish string; returns undefined for anything unrecognised. */
export function parseBooleanFlag(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const text = value.trim().toLowerCase();
  if (["1", "true", "on", "yes"].includes(text)) return true;
  if (["0", "false", "off", "no"].includes(text)) return false;
  return undefined;
}

/** Normalises an APP_ENV value; unknown or missing → "production". */
export function parseAppEnv(value: string | undefined): AppEnv {
  const text = value?.trim().toLowerCase();
  if (text === "development" || text === "dev") return "local";
  return (APP_ENVS as readonly string[]).includes(text ?? "") ? (text as AppEnv) : "production";
}

/**
 * Validates a stored overrides object (Setting value): keeps known flag
 * names with boolean values and drops everything else.
 */
export function parseFlagOverrides(value: unknown): FlagOverrides {
  const overrides: FlagOverrides = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return overrides;
  for (const [key, flag] of Object.entries(value)) {
    if (isFlagName(key) && typeof flag === "boolean") overrides[key] = flag;
  }
  return overrides;
}

export type FlagEnvironment = Readonly<Record<string, string | undefined>>;

export type ResolveFlagsInput = {
  appEnv?: AppEnv | string | undefined;
  /** Environment variables (defaults to nothing; `getFlags()` passes process.env). */
  env?: FlagEnvironment;
  /** Setting-backed overrides. */
  overrides?: FlagOverrides;
};

/** Pure resolution: defaults for the environment, then Setting overrides, then env variables. */
export function resolveFlags(input: ResolveFlagsInput = {}): Flags {
  const appEnv = parseAppEnv(input.appEnv);
  const env = input.env ?? {};
  const overrides = input.overrides ?? {};
  const flags = {} as Record<FlagName, boolean>;
  for (const name of FLAG_NAMES) {
    const fromEnv = parseBooleanFlag(env[flagEnvVar(name)]) ?? parseBooleanFlag(env[publicFlagEnvVar(name)]);
    flags[name] = fromEnv ?? overrides[name] ?? FLAG_DEFINITIONS[name].defaults[appEnv];
  }
  return Object.freeze(flags);
}

/**
 * Reads process.env. NEXT_PUBLIC_* variables are referenced literally so
 * Next inlines them into client bundles; server-only variables are present
 * only on the server.
 */
export function readFlagEnvironment(): FlagEnvironment {
  return {
    ...process.env,
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_FLAG_PIECE3D: process.env.NEXT_PUBLIC_FLAG_PIECE3D,
    NEXT_PUBLIC_FLAG_VIEWING_ROOM: process.env.NEXT_PUBLIC_FLAG_VIEWING_ROOM,
    NEXT_PUBLIC_FLAG_VIEWING_ROOM_SOUND: process.env.NEXT_PUBLIC_FLAG_VIEWING_ROOM_SOUND,
    NEXT_PUBLIC_FLAG_AR_VIEW: process.env.NEXT_PUBLIC_FLAG_AR_VIEW,
    NEXT_PUBLIC_FLAG_SMOOTH_SCROLL: process.env.NEXT_PUBLIC_FLAG_SMOOTH_SCROLL,
    NEXT_PUBLIC_FLAG_VIEW_TRANSITION_MORPH: process.env.NEXT_PUBLIC_FLAG_VIEW_TRANSITION_MORPH,
    NEXT_PUBLIC_FLAG_INTERNATIONAL_CHECKOUT: process.env.NEXT_PUBLIC_FLAG_INTERNATIONAL_CHECKOUT,
    NEXT_PUBLIC_FLAG_BESPOKE_QUOTES: process.env.NEXT_PUBLIC_FLAG_BESPOKE_QUOTES,
    NEXT_PUBLIC_FLAG_ATLAS: process.env.NEXT_PUBLIC_FLAG_ATLAS,
    NEXT_PUBLIC_FLAG_HINDI: process.env.NEXT_PUBLIC_FLAG_HINDI,
  };
}

/** The current app environment: APP_ENV, else NEXT_PUBLIC_APP_ENV, else production. */
export function currentAppEnv(env: FlagEnvironment = readFlagEnvironment()): AppEnv {
  return parseAppEnv(env["APP_ENV"] ?? env["NEXT_PUBLIC_APP_ENV"]);
}

/** Flags for the current process (no Setting overrides; the platform layer adds those). */
export function getFlags(overrides?: FlagOverrides): Flags {
  const env = readFlagEnvironment();
  return resolveFlags({ appEnv: currentAppEnv(env), env, ...(overrides ? { overrides } : {}) });
}

export function isFlagEnabled(name: FlagName, overrides?: FlagOverrides): boolean {
  return getFlags(overrides)[name];
}
