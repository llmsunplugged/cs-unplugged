import { describe, expect, it } from "vitest";
import { getGlossary, getTopics, lessonsOf } from "../src/lib/content";
import { findResource, resources } from "../src/lib/resources";

const [binary] = getTopics("en");

describe("the Binary numbers topic", () => {
  it("has its lessons, in both age groups", () => {
    expect(binary!.title).toBe("Binary numbers");
    expect(binary!.lessons).toHaveLength(6);
    expect(
      new Set(binary!.lessons.flatMap((lesson) => lesson.ages.map((age) => age.slug))),
    ).toEqual(new Set(["5-7", "8-10"]));
  });

  it("joins a lesson to its outcomes, printables and challenges", () => {
    const lesson = binary!.lessons.find((l) => l.slug === "how-binary-digits-work")!;
    expect(lesson.duration).toBe(45);
    expect(lesson.outcomes[0]).toMatchObject({ areas: [{ name: "Algorithmic Thinking" }] });
    expect(lesson.printables).toContainEqual({
      slug: "binary-cards",
      description: "One set for class demonstration.",
    });
    expect(lesson.challenges).toHaveLength(22);
  });

  it("reads every declared test case", () => {
    const tested = binary!.challenges.filter((challenge) => challenge.testCases.length > 0);
    expect(tested).toHaveLength(23);
    expect(tested.flatMap((challenge) => challenge.testCases)).toHaveLength(65);
  });

  it("links each challenge to at most one lesson", () => {
    for (const challenge of binary!.challenges)
      expect(lessonsOf(binary!, challenge).length).toBeLessThanOrEqual(1);
  });

  it("has a generated printable for every resource its lessons use", () => {
    for (const printable of binary!.lessons.flatMap((lesson) => lesson.printables)) {
      expect(findResource(printable.slug), printable.slug).toBeDefined();
    }
  });
});

describe("printables", () => {
  it("has one PDF for every combination of options", () => {
    for (const resource of resources) {
      const combinations = resource.options.reduce(
        (count, option) => count * option.values.length,
        1,
      );
      expect(resource.files, resource.slug).toHaveLength(combinations);
    }
  });
});

describe("the glossary", () => {
  it("lists terms in alphabetical order", () => {
    const terms = getGlossary("en").map((entry) => entry.term);
    expect(terms.length).toBeGreaterThan(10);
    expect(terms).toEqual(terms.toSorted((a, b) => a.localeCompare(b)));
  });
});
