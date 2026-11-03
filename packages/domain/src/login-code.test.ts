import { describe, expect, it } from "vitest";
import {
  checkLoginCode,
  hashLoginCode,
  LOGIN_CODE_MAX_ATTEMPTS,
  loginCodeExpiry,
  newLoginCode,
  normalizeEmail,
} from "./login-code";

const now = Date.parse("2026-11-03T10:00:00Z");
const record = async (over = {}) => ({
  codeHash: await hashLoginCode("a@b.fr", "123456"),
  expiresAt: new Date(now + 60_000),
  attempts: 0,
  ...over,
});

describe("newLoginCode", () => {
  it("always gives six digits, keeping leading zeros", () => {
    expect(newLoginCode(() => 0)).toBe("000000");
    expect(newLoginCode(() => 0.999999)).toBe("999999");
    for (let i = 0; i < 100; i++) expect(newLoginCode()).toMatch(/^\d{6}$/);
  });
});

describe("normalizeEmail", () => {
  it("makes one account of the same address however it is typed", () => {
    expect(normalizeEmail("  Lea.Martin@Gmail.COM ")).toBe("lea.martin@gmail.com");
  });
});

describe("hashLoginCode", () => {
  it("never reveals the code and depends on the address", async () => {
    const hash = await hashLoginCode("a@b.fr", "123456");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(await hashLoginCode("c@d.fr", "123456"));
  });
});

describe("checkLoginCode", () => {
  it("accepts the right code", async () => {
    expect(await checkLoginCode(await record(), "a@b.fr", "123456", now)).toBe("ok");
  });
  it("refuses a wrong code", async () => {
    expect(await checkLoginCode(await record(), "a@b.fr", "000000", now)).toBe("wrong");
  });
  it("refuses an expired code, even when right", async () => {
    const r = await record({ expiresAt: new Date(now) });
    expect(await checkLoginCode(r, "a@b.fr", "123456", now)).toBe("expired");
  });
  it("locks after too many attempts, even with the right code", async () => {
    const r = await record({ attempts: LOGIN_CODE_MAX_ATTEMPTS });
    expect(await checkLoginCode(r, "a@b.fr", "123456", now)).toBe("locked");
  });
  it("treats a missing record like a wrong code", async () => {
    expect(await checkLoginCode(null, "a@b.fr", "123456", now)).toBe("wrong");
  });
});

describe("loginCodeExpiry", () => {
  it("lasts ten minutes", () => {
    expect(loginCodeExpiry(now).toISOString()).toBe("2026-11-03T10:10:00.000Z");
  });
});
