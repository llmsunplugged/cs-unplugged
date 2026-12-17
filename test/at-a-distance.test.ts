import { describe, expect, it } from "vitest";
import { convertSlides } from "../scripts/django-slides";
import {
  type DistanceLesson,
  getDistanceLessons,
  slidesOf,
  slidesScriptOf,
} from "../src/lib/at-a-distance";

const INCLUDES: Record<string, string> = {
  "open.html": '<div class="speech-bubble">\n<blockquote>\n',
  "code.html":
    '{% load static %}\n<code data-line-numbers="{{ lines }}"></code>\n{% if interactive %}<iframe src="https://example.org/"></iframe>{% endif %}\n{% read_static_file \'img/a.svg\' %}\n',
};
const convert = (source: string) =>
  convertSlides(source, "Lesson name", (template) => INCLUDES[template]);

describe("convertSlides", () => {
  it("replaces an include with its template, arguments applied", () => {
    const { html, images } = convert(
      '<section>\n<h2>Python</h2>\n{% include "code.html" with lines="3-5" interactive=True %}\n</section>\n',
    );
    expect(html).toContain('<code data-line-numbers="3-5"></code>');
    expect(html).toContain('<iframe title="Python" src="https://example.org/"></iframe>');
    expect(html).toContain("<!-- static-file: img/a.svg -->");
    expect(images).toEqual(["img/a.svg"]);
  });

  it("leaves out what an include's unset arguments guard", () => {
    const { html } = convert('<section>{% include "code.html" %}</section>\n');
    expect(html).toContain('data-line-numbers=""');
    expect(html).not.toContain("<iframe");
  });

  it("turns a static tag into its path and names the image", () => {
    const { html, images } = convert(
      "{% load static %}\n\n<section data-background-image=\"{% static 'img/b.jpg' %}\">\n<img src=\"{% static 'img/c.png' %}\">\n</section>\n",
    );
    expect(html).toBe(
      '<section data-background-image="img/b.jpg">\n<img alt="" src="img/c.png">\n</section>\n',
    );
    expect(images).toEqual(["img/b.jpg", "img/c.png"]);
  });

  it("moves the template's script out, without its template comments", () => {
    const { html, script } = convert(
      "<section></section>\n\n<script>\n    {% comment %} Wait {% endcomment %}\n    var a = `${1}`;\n</script>\n",
    );
    expect(html).toBe("<section></section>\n");
    expect(script).toBe("<script>\n    var a = `${1}`;\n</script>\n");
  });

  it("keeps headings in order for a screen reader without changing their elements", () => {
    const { html } = convert(
      "<section><h2>&nbsp;</h2><iframe></iframe></section>\n<section><h2>A</h2><h4>B</h4><h4>C</h4></section>\n",
    );
    expect(html).toContain('<h2 aria-hidden="true">&nbsp;</h2><iframe title="Lesson name">');
    expect(html).toContain('<h2>A</h2><h4 aria-level="3">B</h4><h4 aria-level="3">C</h4>');
  });

  it("stops on a template tag it does not know", () => {
    expect(() => convert("<section>{% url 'x' %}</section>")).toThrow("unconverted template tag");
  });
});

// a missing image throws before its URL is asked for
const slidesFor = (lesson: DistanceLesson) => slidesOf("en", lesson, async () => "/image.webp");

describe("the at-a-distance lessons", () => {
  const lessons = getDistanceLessons("en");

  it("lists the nine lessons in the order of the structure file", () => {
    expect(lessons.map((lesson) => lesson.slug)).toEqual([
      "stroop-effect",
      "algorithms",
      "binary-representation",
      "parity-magic",
      "qr-codes",
      "product-code-check-digits",
      "image-compression",
      "information-theory",
      "finite-state-automata",
    ]);
  });

  it("joins a lesson to its title, suitability and supporting resources", () => {
    expect(lessons.find((lesson) => lesson.slug === "binary-representation")).toMatchObject({
      title: "Binary Representation",
      students: "not-recommended",
      educators: "suitable",
    });
    expect(lessons[1].supportingResources[0]).toEqual({
      text: "Computer Science Field Guide on Algorithms",
      url: "https://www.csfieldguide.org.nz/en/chapters/algorithms/",
    });
  });

  it("resolves every image and inlined file its slides use", async () => {
    for (const lesson of lessons) {
      // oxlint-disable-next-line no-await-in-loop
      const slides = await slidesFor(lesson);
      expect(slides, lesson.slug).not.toMatch(/"img\/|static-file:|\{%|\{\{/);
      expect(slides, lesson.slug).toContain('<aside class="notes">');
    }
    expect(await slidesFor(lessons[1])).toContain('id="compare-block"');
  });

  it("keeps the two decks' own scripts", () => {
    expect(lessons.filter((lesson) => slidesScriptOf(lesson)).map((lesson) => lesson.slug)).toEqual(
      ["stroop-effect", "binary-representation"],
    );
  });
});
