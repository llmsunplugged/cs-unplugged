// The hero illustration of each page, as an `img/...` path for `image()`.
// Pages without a picture of their own borrow their topic's or lesson's.
// CLAUDE.md ("Image generation style") has how they are made.

const hero = (...parts: string[]) => `img/heroes/${parts.join("/")}.jpg`;

export const heroes = {
  atADistance: (lesson: string) => hero("at-a-distance", lesson),
  atHome: (activity: string) => hero("at-home", activity),
  general: (page: string) => hero("general", page),
  integration: (topic: string, integration: string) => hero("integrations", topic, integration),
  lesson: (topic: string, lesson: string) => hero("lessons", topic, lesson),
  resource: (resource: string) => hero("resources", resource),
  section: (section: string) => hero("sections", section),
  topic: (topic: string) => hero("topics", topic),
};
