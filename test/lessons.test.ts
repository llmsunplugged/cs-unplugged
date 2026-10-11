import { describe, expect, it } from "vitest";
import { getLessons } from "../src/lib/lessons";

describe("the lesson summaries", () => {
  const lessons = getLessons("en");
  const count = (format: string) => lessons.filter((lesson) => lesson.format === format).length;

  it("cover every lesson of every section", () => {
    expect(count("classroom")).toBe(26);
    expect(count("at-home")).toBe(8);
    expect(count("at-a-distance")).toBe(9);
  });

  it("give a classroom lesson its topic, duration, ages and curriculum areas", () => {
    const lesson = lessons.find((l) => l.slug === "how-binary-digits-work")!;
    expect(lesson).toMatchObject({
      format: "classroom",
      topics: [{ slug: "binary-numbers", title: "Binary numbers" }],
      ages: [{ min: 8, max: 10 }],
      inferred: [],
    });
    expect(lesson.duration).toBeGreaterThan(0);
    expect(lesson.curriculumAreas.length).toBeGreaterThan(0);
  });

  it("join the other sections to topics, and say what was inferred", () => {
    expect(lessons.find((l) => l.slug === "binary-challenge")).toMatchObject({
      format: "at-home",
      topics: [{ slug: "binary-numbers" }],
      inferred: ["ages", "duration"],
    });
    expect(lessons.find((l) => l.slug === "binary-representation")).toMatchObject({
      format: "at-a-distance",
      topics: [{ slug: "binary-numbers" }],
      audiences: [
        { name: "Teaching students", verdict: "not-recommended" },
        { name: "Teaching educators", verdict: "suitable" },
      ],
    });
  });

  it("give every lesson a duration and an age group", () => {
    for (const lesson of lessons) {
      expect(lesson.duration, lesson.slug).toBeGreaterThan(0);
      expect(lesson.ages.length, lesson.slug).toBeGreaterThan(0);
    }
  });

  it("link every lesson to a page of its own", () => {
    expect(new Set(lessons.map((lesson) => lesson.href)).size).toBe(lessons.length);
  });
});
