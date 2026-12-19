import { describe, expect, it } from "vitest";
import { getNavPolicy, normalizeNavPathname } from "./nav-policy";

describe("getNavPolicy", () => {
  it("normalizes trailing slashes, query strings and hashes", () => {
    expect(normalizeNavPathname("/home///?tab=recent#top")).toBe("/home");
    expect(getNavPolicy("/home/?tab=recent#top").showNav).toBe(true);
  });
  it("normalizes supported language prefixes", () => {
    expect(getNavPolicy("/ko/home").showNav).toBe(true);
    expect(getNavPolicy("/en-US/messages").showNav).toBe(true);
  });
  it("hides navigation for unregistered routes and detail query states", () => {
    expect(getNavPolicy("/not-registered").showNav).toBe(false);
    expect(getNavPolicy("/items?item=abc").showNav).toBe(false);
  });
});
