import { describe, expect, it } from "vitest";
import { translateGeneral } from "../scripts/translate-general";
import { getTopics, isTranslated } from "../src/lib/content";
import { t } from "../src/lib/i18n";
import { withLang } from "../src/lib/lang";
import { parsePo } from "../src/lib/po";

describe("parsePo", () => {
  it("joins continued strings, unescapes them and skips fuzzy and empty entries", () => {
    const catalogue = parsePo(
      [
        'msgid ""\nmsgstr "Language: de\\n"',
        'msgid ""\n"Say \\"hi\\""\nmsgstr ""\n"Sag \\"hallo\\""',
        '#, fuzzy\nmsgid "Guess"\nmsgstr "Rate"',
        'msgid "Empty"\nmsgstr ""',
        'msgctxt "menu"\nmsgid "Open"\nmsgstr "Öffnen"',
      ].join("\n\n"),
    );
    expect([...catalogue]).toEqual([
      ['Say "hi"', 'Sag "hallo"'],
      ["menu\u0004Open", "Öffnen"],
    ]);
  });
});

describe("t", () => {
  it("translates by msgid, and leaves English and unknown strings as they are", () => {
    expect(t("de", "Topics")).toBe("Themen");
    expect(t("en", "Topics")).toBe("Topics");
    expect(t("de", "No such string")).toBe("No such string");
  });

  it("finds upstream's msgid for this site's wording of it", () => {
    expect(t("fr", "Contact us")).toBe(t("fr", "Contact Us"));
    expect(t("en", "Contact us")).toBe("Contact us");
  });

  it("fills placeholders", () => {
    expect(t("de", "Not available in %(language)s", { language: "Deutsch" })).toBe(
      "Nicht in Deutsch verfügbar",
    );
  });
});

describe("localised content", () => {
  it("uses a locale's own text, and English where it has none", () => {
    const binary = getTopics("de").find((topic) => topic.slug === "binary-numbers")!;
    expect(binary.title).toBe("Binärzahlen");
    expect(binary.lessons).toHaveLength(getTopics("en")[0]!.lessons.length);
    const kidbots = getTopics("zh-hans").find((topic) => topic.slug === "kidbots")!;
    expect(kidbots.title).toBe("Kidbots");
  });

  it("knows which files a locale has translated", () => {
    expect(isTranslated("fr", "glossary/parity")).toBe(true);
    expect(isTranslated("zh-hans", "kidbots/kidbots")).toBe(false);
    expect(isTranslated("zh-hans", "binary-numbers/binary-numbers")).toBe(true);
  });
});

describe("translateGeneral", () => {
  const catalogue = new Map([
    ["About", "Über uns"],
    [
      'Read the <a href="%(url)s">guide</a> first.',
      'Lies zuerst den <a href="%(url)s">Leitfaden</a>.',
    ],
    ["Why it works", "Warum es funktioniert"],
  ]);

  it("swaps each block that is a msgid for its translation, keeping links and components", () => {
    const english = [
      '---\ntitle: "About"\n---\n',
      "Read the [guide](/en/guide/)\nfirst.\n",
      "## Why it works\n",
      '<Figure src="img/a.png" />\n',
      "Not in the catalogue.\n",
    ].join("\n");
    expect(translateGeneral(english, catalogue)).toEqual({
      mdx: [
        '---\ntitle: "Über uns"\n---\n',
        "Lies zuerst den [Leitfaden](/en/guide/).\n",
        "## Warum es funktioniert\n",
        '<Figure src="img/a.png" />\n',
        "Not in the catalogue.\n",
      ].join("\n"),
      translated: 2,
      total: 3,
    });
  });
});

describe("withLang", () => {
  it("marks each top-level element, leaving what is inside alone", () => {
    expect(withLang('<h2 id="a">Bits</h2>\n<p>One <em>bit</em></p>', "en")).toBe(
      '<h2 id="a" lang="en">Bits</h2>\n<p lang="en">One <em>bit</em></p>',
    );
  });
});
