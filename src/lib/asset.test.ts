import { afterEach, describe, expect, it, vi } from "vitest";

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import("./asset");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("asset helpers without a base path (server build)", () => {
  it("leave every URL unchanged", async () => {
    const { asset, withBasePath, stripBasePath, isDemoAsset } = await load({ NEXT_PUBLIC_BASE_PATH: "", NEXT_PUBLIC_TRAILING_SLASH: "" });
    expect(asset("/demo/models/a.glb")).toBe("/demo/models/a.glb");
    expect(withBasePath("/verify")).toBe("/verify");
    expect(stripBasePath("/demo/x.webp")).toBe("/demo/x.webp");
    expect(isDemoAsset("/demo/x.webp")).toBe(true);
    expect(isDemoAsset("/lab/x.webp")).toBe(false);
  });
});

describe("asset helpers under /astitva (static export)", () => {
  it("prefix root-relative files once", async () => {
    const { asset } = await load({ NEXT_PUBLIC_BASE_PATH: "/astitva", NEXT_PUBLIC_TRAILING_SLASH: "1" });
    expect(asset("/demo/images/a/hero.webp")).toBe("/astitva/demo/images/a/hero.webp");
    expect(asset("/astitva/demo/images/a/hero.webp")).toBe("/astitva/demo/images/a/hero.webp");
    expect(asset("/vendor/3d/three-r187/draco/gltf/")).toBe("/astitva/vendor/3d/three-r187/draco/gltf/");
    expect(asset("/astitvaX/file.png")).toBe("/astitva/astitvaX/file.png");
  });

  it("leave absolute, protocol-relative, data and relative URLs alone", async () => {
    const { asset } = await load({ NEXT_PUBLIC_BASE_PATH: "/astitva" });
    for (const url of ["https://example.com/a.png", "//cdn.example.com/a.png", "data:image/svg+xml,x", "a.png", "#main"]) {
      expect(asset(url)).toBe(url);
    }
  });

  it("give page links the trailing slash the export uses", async () => {
    const { withBasePath } = await load({ NEXT_PUBLIC_BASE_PATH: "/astitva", NEXT_PUBLIC_TRAILING_SLASH: "1" });
    expect(withBasePath("/verify")).toBe("/astitva/verify/");
    expect(withBasePath("/bespoke?piece=a&maker=b")).toBe("/astitva/bespoke/?piece=a&maker=b");
    expect(withBasePath("/viewing-room?piece=x#room")).toBe("/astitva/viewing-room/?piece=x#room");
    expect(withBasePath("/")).toBe("/astitva/");
    expect(withBasePath("/lab/models/room.glb")).toBe("/astitva/lab/models/room.glb");
  });

  it("strip the base path to recognise demo files", async () => {
    const { stripBasePath, isDemoAsset } = await load({ NEXT_PUBLIC_BASE_PATH: "/astitva" });
    expect(stripBasePath("/astitva/demo/models/a.glb")).toBe("/demo/models/a.glb");
    expect(stripBasePath("/astitva")).toBe("/");
    expect(isDemoAsset("/astitva/demo/models/a.glb")).toBe(true);
    expect(isDemoAsset(undefined)).toBe(false);
  });
});
