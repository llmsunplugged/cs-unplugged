// The search page: Pagefind's index, queried through its JS API so results
// can be narrowed by content type (the "type" filter each page declares in
// src/layouts/Page.astro).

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

const form = document.querySelector<HTMLFormElement>("form.search")!;
const input = form.querySelector<HTMLInputElement>("#q")!;
const filterBox = form.querySelector<HTMLElement>(".search__filters")!;
const summary = document.querySelector<HTMLElement>(".search__summary")!;
const list = document.querySelector<HTMLElement>(".search__results")!;

async function start() {
  let pagefind: Pagefind;
  try {
    pagefind = (await import(/* @vite-ignore */ form.dataset.pagefind!)) as Pagefind;
  } catch {
    // the index only exists in a built site, not under the dev server
    summary.textContent = "The search index is not available.";
    return;
  }

  const types = (await pagefind.filters()).type ?? {};
  for (const [type, count] of Object.entries(types)) {
    const label = document.createElement("label");
    const box = Object.assign(document.createElement("input"), {
      type: "checkbox",
      name: "type",
      value: type,
    });
    label.append(box, ` ${type} (${count})`);
    filterBox.append(label);
  }

  const params = new URLSearchParams(location.search);
  input.value = params.get("q") ?? "";
  for (const box of filterBox.querySelectorAll<HTMLInputElement>("input")) {
    box.checked = params.getAll("type").includes(box.value);
  }

  const search = async () => {
    const query = input.value.trim();
    const chosen = Array.from(
      filterBox.querySelectorAll<HTMLInputElement>("input:checked"),
      (box) => box.value,
    );
    const url = new URL(location.href);
    url.search = new URLSearchParams([
      ["q", query],
      ...chosen.map((type) => ["type", type]),
    ]).toString();
    history.replaceState(null, "", url);
    if (!query && chosen.length === 0) {
      summary.textContent = "";
      list.replaceChildren();
      return;
    }
    // a null query with filters lists everything of those types
    const { results } = await pagefind.search(query || null, {
      filters: chosen.length > 0 ? { type: { any: chosen } } : {},
    });
    const pages = await Promise.all(results.slice(0, 50).map((result) => result.data()));
    summary.textContent = `${results.length} ${results.length === 1 ? "result" : "results"}`;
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
