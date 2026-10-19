import { describe, expect, it } from "vitest";
import { vertoToMdx } from "../scripts/verto";

describe("vertoToMdx", () => {
  it("moves the opening heading into frontmatter", () => {
    expect(vertoToMdx("# How binary digits work\n\n## Key questions\n").mdx).toBe(
      '---\ntitle: "How binary digits work"\n---\n\n## Key questions\n',
    );
  });

  it("turns a panel's headings into its title and subtitle", () => {
    const source =
      '{panel type="general" subtitle="true"}\n\n# Solution 1\n\n## (check digits)\n\nText.\n\n{panel end}\n';
    expect(vertoToMdx(source).mdx).toBe(
      '<Panel type="general" title="Solution 1" subtitle="(check digits)">\n\nText.\n\n</Panel>\n',
    );
  });

  it("keeps a tag's indentation, so it stays inside its list item", () => {
    const { mdx, images } = vertoToMdx('1.  Step\n\n    {image file-path="img/a.png" alt="A"}\n');
    expect(mdx).toContain('\n    <Figure src="img/a.png" alt="A" />\n');
    expect(images).toEqual(["img/a.png"]);
  });

  it("converts inline tags and escapes what MDX would read as JSX", () => {
    const source = 'B<br>W if a < b {glossary-link term="bit"}bits{glossary-link end} `<kept>`\n';
    expect(vertoToMdx(source).mdx).toBe(
      String.raw`B<br />W if a \< b <GlossaryLink term="bit">bits</GlossaryLink> ` + "`<kept>`\n",
    );
  });

  it("leaves code fences alone, apart from the python3 language name", () => {
    const source = "```python3\nprint('{x} < 1')\n```\n\n```scratch\nif <(a) > (b)> then\n```\n";
    expect(vertoToMdx(source).mdx).toBe(source.replace("python3", "python"));
  });

  it("wraps a captioned image's caption in the figure", () => {
    const source =
      '{image file-path="img/a.png" alt="A" caption="true"}\n\nA caption.\n\n{image end}\n';
    expect(vertoToMdx(source).mdx).toBe(
      '<Figure src="img/a.png" alt="A">\n\nA caption.\n\n</Figure>\n',
    );
  });

  it("joins a tag split over several lines, and drops comments", () => {
    const source = '{comment add a video}\n\n{image file-path="img/a.png" alt="One.\nTwo."}\n';
    expect(vertoToMdx(source).mdx).toBe('<Figure src="img/a.png" alt="One. Two." />\n');
  });

  it("resolves named routes, following a renamed topic", () => {
    const source =
      "[a]('topics:lesson' 'kidbots' 'modulo') [b]('topics:programming_challenge' 'unplugged-programming' 'x')\n";
    expect(vertoToMdx(source).mdx).toBe(
      "[a](/en/topics/kidbots/modulo/) [b](/en/topics/kidbots/programming/x/)\n",
    );
  });

  it("resolves the what's-it-all-about route", () => {
    expect(
      vertoToMdx("[a]('topics:topic_whats_it_all_about' 'error-detection-and-correction')\n").mdx,
    ).toBe("[a](/en/topics/error-detection-and-correction/whats-it-all-about/)\n");
  });

  it("resolves named routes in double quotes, keeping a query string", () => {
    expect(
      vertoToMdx(
        "[a](\"resources:resource\" \"sorting-network-cards\") [b]('resources:resource' 'x'?type=riding_hood)\n",
      ).mdx,
    ).toBe("[a](/en/resources/sorting-network-cards/) [b](/en/resources/x/?type=riding_hood)\n");
  });

  it("refuses a tag it does not know", () => {
    expect(() => vertoToMdx('{boxed-text type="x"}\n')).toThrow(/unknown verto tag/);
  });
});
