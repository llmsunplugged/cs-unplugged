// The search page: Pagefind's index, queried through its JS API so results
// can be narrowed by the filters pages declare: "type" on every indexed page
// (src/layouts/Page.astro) and the lesson facts on lesson pages
// (src/components/LessonMeta.astro).

import { isRecord } from "../lib/guards";
import { ui } from "./ui";

interface PagefindResult {
  data(): Promise<{
    url: string;
    excerpt: string;
    meta: { title: string };
    filters: Record<string, string[]>;
  }>;
}

interface Pagefind {
  filters(): Promise<Record<string, Record<string, number>>>;
  search(
    query: string | null,
    options: { filters: Record<string, unknown> },
  ): Promise<{ results: PagefindResult[] }>;
}

const isPagefind = (value: unknown): value is Pagefind =>
  isRecord(value) && typeof value.filters === "function" && typeof value.search === "function";

// the filters offered, in order, with the legend each group carries
const FILTERS: Record<string, string> = {
  type: ui("Type of content"),
  format: ui("Lesson format"),
  topic: ui("Topic"),
  ages: ui("Ages"),
  duration: ui("Duration"),
  "suitable for": ui("Suitable for"),
  "curriculum area": ui("Curriculum area"),
};

const form = document.querySelector<HTMLFormElement>("form.search")!;
const input = form.querySelector<HTMLInputElement>("#q")!;
const filterBox = form.querySelector<HTMLElement>(".search__filters")!;
const summary = document.querySelector<HTMLElement>(".search__summary")!;
const list = document.querySelector<HTMLElement>(".search__results")!;

async function start() {
  let pagefind: Pagefind;
  try {
    const loaded: unknown = await import(/* @vite-ignore */ form.dataset.pagefind!);
    if (!isPagefind(loaded)) throw new TypeError("not a Pagefind module");
    pagefind = loaded;
  } catch {
    // the index only exists in a built site, not under the dev server
    summary.textContent = ui("The search index is not available.");
    return;
  }

  const available = await pagefind.filters();
  const params = new URLSearchParams(location.search);
  input.value = params.get("q") ?? "";
  for (const [name, legend] of Object.entries(FILTERS)) {
    const values = Object.entries(available[name] ?? {});
    if (values.length === 0) continue;
    const group = document.createElement("fieldset");
    group.append(Object.assign(document.createElement("legend"), { textContent: legend }));
    for (const [value, count] of values.toSorted(([a], [b]) =>
      a.localeCompare(b, undefined, { numeric: true }),
    )) {
      const label = document.createElement("label");
      const box = Object.assign(document.createElement("input"), {
        type: "checkbox",
        name,
        value,
        checked: params.getAll(name).includes(value),
      });
      label.append(box, ` ${value} (${count})`);
      group.append(label);
    }
    filterBox.append(group);
  }

  const search = async () => {
    const query = input.value.trim();
    const chosen = Array.from(
      filterBox.querySelectorAll<HTMLInputElement>("input:checked"),
      (box) => [box.name, box.value] as [string, string],
    );
    const url = new URL(location.href);
    url.search = new URLSearchParams([["q", query], ...chosen]).toString();
    history.replaceState(null, "", url);
    if (!query && chosen.length === 0) {
      summary.textContent = "";
      list.replaceChildren();
      return;
    }
    // values of one filter widen the search, separate filters narrow it;
    // a null query with filters lists everything that matches them
    const filters = Object.fromEntries(
      Object.entries(Object.groupBy(chosen, ([name]) => name)).map(([name, pairs]) => [
        name,
        { any: pairs!.map(([, value]) => value) },
      ]),
    );
    const { results } = await pagefind.search(query || null, { filters });
    const pages = await Promise.all(results.slice(0, 50).map((result) => result.data()));
    summary.textContent = ui(results.length === 1 ? "%(count)s result" : "%(count)s results", {
      count: results.length,
    });
    list.replaceChildren(
      ...pages.map((page) => {
        const item = document.createElement("li");
        const link = Object.assign(document.createElement("a"), {
          href: page.url,
          textContent: page.meta.title,
        });
        const type = Object.assign(document.createElement("span"), {
          className: "badge",
          textContent: page.filters.type?.[0] ?? "",
        });
        const excerpt = document.createElement("p");
        // Pagefind escapes the page text and adds only its own <mark> tags
        excerpt.innerHTML = page.excerpt;
        item.append(link, " ", type, excerpt);
        return item;
      }),
    );
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  form.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(search, 150);
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  await search();
}

void start();
