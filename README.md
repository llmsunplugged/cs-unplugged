# CS Unplugged (static site)

A static [Astro](https://astro.build) port of
[csunplugged.org](https://www.csunplugged.org), built on
[astro-theme-university](https://github.com/ANUcybernetics/astro-theme-university)
with a CS Unplugged brand layer. It is an experiment in
doing the work of the Django, Postgres and Jobe services of
[uccser/cs-unplugged](https://github.com/uccser/cs-unplugged) with files in git
and a build. The live site remains [www.csunplugged.org](https://www.csunplugged.org).

This is a spike of the whole site: the seven topics, the at-home activities,
the at-a-distance lessons and their slide decks, and the general pages, in the
six languages the Django site served (English, German, Spanish, French, te reo
Māori and simplified Chinese).

## Commands

Node and pnpm come from `mise.toml` (`mise install`, then prefix commands with
`mise exec --`).

```bash
pnpm install
pnpm run dev           # dev server (no search index, no redirects)
pnpm run build:local   # production build that serves the printables itself
pnpm run preview       # serve dist/ with Cloudflare's local runtime, on :8787
pnpm run check         # typecheck, lint, format check, tests
```

`pnpm run build` is the deploy build. It needs `PUBLIC_RESOURCE_BASE_URL`, the
public URL of the bucket that holds the printable PDFs.

## How it fits together

- `src/content/` keeps the Django site's layout: `structure/` is the
  language-neutral YAML (which lessons a topic has, their outcomes, their test
  cases) and `en/` is the text. A translation is the same tree under its own
  locale directory; text that is missing falls back to English.
  `src/lib/content.ts` joins the two.
- The text is MDX. The verto tags of the Django site (`{panel}`, `{image}`,
  `{iframe}`, `{video}`, `{glossary-link}`) are components in
  `src/components/verto/`.
- Every page keeps the URL it had on the Django site. `public/_redirects` holds
  the few server-side redirects for URLs that were already deprecated.
- Programming challenges run in the browser. `src/lib/runner/` loads
  [Pyodide](https://pyodide.org) in a Web Worker, served from this site's own
  origin, and stops an infinite loop by terminating the worker. Attempts are
  kept in the browser's `localStorage`.
- A challenge is attempted as typed Python or as blocks. The block-based editor
  is [Blockly](https://developers.google.com/blockly) with the Django site's
  Scratch-style blocks, kept as upstream wrote them in `src/vendor/blockly/`;
  the blocks generate Python for the same runner.
- Every lesson, whichever section it is in, is described the same way by
  `src/lib/lessons.ts` and shown by `src/components/LessonMeta.astro`, whose
  values are also the search filters. What the Django site never recorded for
  the at-home and at-a-distance lessons is in
  `src/content/structure/lesson-metadata.yaml`.
- Search is [Pagefind](https://pagefind.app), with a content-type filter, at
  `/<locale>/search/`. Pagefind indexes each language separately, by the page's
  `lang`.

## Porting a topic

```bash
pnpm run port <path to uccser/cs-unplugged>/csunplugged <topic-slug>
```

The script (`scripts/port-topic.ts`) copies the topic's structure YAML and test
cases, converts its Markdown to MDX and copies the images it uses. It stops on
any verto tag it does not know. Re-running it overwrites the topic, so port
first and edit afterwards.

The other sections have their own scripts, run the same way:
`pnpm run port:at-home` and `pnpm run port:at-a-distance`.

## Translations

Every route is built once per locale (`LOCALES` in `src/lib/content.ts`), at
the Django site's URL prefixes (`/de/`, `/zh-hans/`); the content directories
keep Crowdin's names (`zh_Hans`).

- Content text is the locale's copy of the English file. Where a locale has
  none, the page shows the English under a notice, marked `lang="en"`, names
  the English page as its canonical URL and stays out of that language's search
  index. A
  translated YAML file is read over the English one, entry by entry, so a
  translation that predates an entry still loads.
- Interface strings go through `t(locale, msgid)` (`src/lib/i18n.ts`), which
  reads the gettext catalogues in `src/locale/`. The key is the English msgid,
  as on the Django site, so upstream's translations carry over; `ALIASES`
  (`src/lib/msgids.ts`) maps this site's wording to upstream's where the two
  differ only slightly. A string with no translation stays English.
- `pnpm run i18n:extract` writes the English catalogue from the msgids the
  code uses, and `pnpm run check` fails when it is out of date. Where `t()`
  takes a variable, mark the strings it can be with `msg()`.
- Upstream's general pages were templates, so their translations are in the
  catalogues; the port rebuilds each locale's copy of them from the English
  MDX, paragraph by paragraph.
- The printable PDFs and the at-a-distance slides are English in every locale.

### Crowdin

Translators work on Crowdin
([translate.csunplugged.org](https://translate.csunplugged.org)), as they do
for the Django site. `crowdin.yml` maps the English files (the content MDX and
YAML, and the English catalogue) to each language's directory, and
`.github/workflows/crowdin.yml` syncs nightly: it uploads the English, then
opens one pull request with every language's approved translations.

Switching the Crowdin project from the Django repository to this one is a
manual step for a project manager, done once:

1. Set the workflow's variable and secret (its header lists them).
2. Upload this repository's sources and the existing translations, so they
   are attached to the new files rather than only suggested by translation
   memory:
   `crowdin upload sources && crowdin upload translations --auto-approve-imported`
   (the [Crowdin CLI](https://crowdin.github.io/crowdin-cli/), with the same
   two values in the environment).
3. Check a few MDX files in Crowdin's editor: components (`<Panel>`,
   `<Figure>`) should show as tags, not text to translate.
4. Delete the Django repository's files from the Crowdin project, or stop its
   sync, so the two don't both upload sources.

The translations come from the Django repository:

```bash
pnpm run port:translations <path to uccser/cs-unplugged>/csunplugged
```

`scripts/port-translations.ts` replaces every locale directory under
`src/content/` and `src/locale/` from upstream; once Crowdin syncs here, don't
run it again.

## At a distance

```bash
pnpm run port:at-a-distance <path to uccser/cs-unplugged>/csunplugged
pnpm run pdfs:at-a-distance   # against `pnpm run preview`; writes out/slides/
```

The port script also converts the nine reveal.js decks from Django templates to
HTML fragments (`src/content/en/at-a-distance/<lesson>/slides.html`). The slides
and speaker-notes PDFs go to the printables bucket: upload `out/slides/` to
`<bucket>/slides/`.

## Printables

The PDFs are generated offline by the Django site's own generator classes and
served from a bucket; they are never committed and never part of the built site.

```bash
uv run scripts/printables/generate.py <path to uccser/cs-unplugged>/csunplugged <resource-slug>
```

This writes every option combination to `out/resources/<slug>/`, with the
filenames the Django site used, and records them in `src/data/resources.json`,
which the resource pages are built from. Upload `out/resources/<slug>/` to
`<bucket>/en/<slug>/`.

## Deploying

`.github/workflows/deploy.yml` checks and builds every push and pull request,
and deploys `main` to Cloudflare (`wrangler.jsonc`). Its header lists the
repository variable and secrets it needs.

## Licence

Code is MIT (`LICENCE`); content is CC BY-SA 4.0 (`LICENCE-CONTENT`); see
`LICENCE-THIRD-PARTY` for the rest. All three are carried over from
uccser/cs-unplugged.
