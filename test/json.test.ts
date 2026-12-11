import { describe, expect, it } from "vitest";
import { jsonForScript } from "../src/lib/json";

describe("jsonForScript", () => {
  it("keeps markup from closing the script element and round-trips the value", () => {
    const value = { a: "</script><script>alert(1)</script>", b: ["<!--", "plain"] };
    const json = jsonForScript(value);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(value);
  });
});
