import { describe, expect, it } from "vitest";
import {
  isMailLocal,
  mailLocalBase,
  nextMailLocal,
  normalizeName,
  recipientLocal,
} from "./mail-address";

describe("normalizeName", () => {
  it.each([
    ["Léa", "lea"],
    ["  Chloé-Marie ", "chloemarie"],
    ["Noé", "noe"],
    ["Zoë", "zoe"],
    ["Jean Baptiste", "jeanbaptiste"],
    ["Le Floc'h", "lefloch"],
    ["Maximilien-Alexandre-Philippe", "maximilienalexandrep"],
  ])("%j → %j", (input, out) => expect(normalizeName(input)).toBe(out));

  it.each(["", "  ", "é", "!!", "李"])("rejects %j", (input) =>
    expect(normalizeName(input)).toBeNull(),
  );
});

describe("mailLocalBase", () => {
  it("joins first and last name with a dot", () => {
    expect(mailLocalBase("Léa", "Martin")).toBe("lea.martin");
    expect(mailLocalBase("Jean Baptiste", "Dupont-Moreau")).toBe("jeanbaptiste.dupontmoreau");
  });
  it("returns null when a name is unusable", () => {
    expect(mailLocalBase("!!", "Martin")).toBeNull();
    expect(mailLocalBase("Léa", "李")).toBeNull();
  });
});

describe("nextMailLocal", () => {
  it("keeps the base when it is free", () => {
    expect(nextMailLocal("lea.martin", ["lea.martinez", "tom.martin"])).toBe("lea.martin");
  });
  it("adds the smallest free number from 2", () => {
    expect(nextMailLocal("lea.martin", ["lea.martin"])).toBe("lea.martin2");
    expect(nextMailLocal("lea.martin", ["lea.martin", "lea.martin2", "lea.martin4"])).toBe(
      "lea.martin3",
    );
  });
});

describe("isMailLocal", () => {
  it.each(["lea.martin", "lea.martin2", "jeanbaptiste.dupontmoreau", "li.wu", "lea.k7m2"])(
    "accepts %s",
    (s) => expect(isMailLocal(s)).toBe(true),
  );
  it.each(["lea", "lea.m", "Lea.martin", "l.martin", "lea_martin", "lea.martin.2", ".martin"])(
    "rejects %s",
    (s) => expect(isMailLocal(s)).toBe(false),
  );
});

describe("recipientLocal", () => {
  it("extracts the local part for our domain, case-insensitive", () => {
    expect(recipientLocal("Lea.Martin@Harmony.example", "harmony.example")).toBe("lea.martin");
    expect(recipientLocal("<lea.martin2@harmony.example>", "harmony.example")).toBe(
      "lea.martin2",
    );
  });
  it("refuses other domains or malformed locals", () => {
    expect(recipientLocal("lea.martin@evil.example", "harmony.example")).toBeNull();
    expect(recipientLocal("admin@harmony.example", "harmony.example")).toBeNull();
    expect(recipientLocal("not an address", "harmony.example")).toBeNull();
  });
});
