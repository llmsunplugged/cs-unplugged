import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heroAlts } from "../src/lib/hero-alts";

const root = new URL("../src/assets/", import.meta.url);
const heroFiles = readdirSync(new URL("img/heroes", root), { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".jpg"))
  .map((file) => `img/heroes/${file}`)
  .toSorted();

describe("the social card alt text", () => {
  it("covers every hero image", () => {
    const missing = heroFiles.filter((path) => !heroAlts[path]);
    expect(missing).toEqual([]);
  });

  it("names no image that does not exist", () => {
    expect(Object.keys(heroAlts).filter((path) => !heroFiles.includes(path))).toEqual([]);
  });

  it("is one short phrase without a full stop", () => {
    for (const [path, alt] of Object.entries(heroAlts)) {
      expect(alt.length, path).toBeLessThanOrEqual(125);
      expect(alt, path).not.toMatch(/\.$/);
      expect(alt, path).not.toMatch(/^(an? )?(image|picture) of/i);
    }
  });
});
