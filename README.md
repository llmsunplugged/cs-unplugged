# CS Unplugged: static port

This is an experimental port of the
[CS Unplugged website](https://www.csunplugged.org) to a static site. The
lessons, activities, illustrations, translations and the original website are
the work of the CS Unplugged team at the
[University of Canterbury](https://www.canterbury.ac.nz/), New Zealand, and
their contributors. Their source is
[uccser/cs-unplugged](https://github.com/uccser/cs-unplugged).

**The live site remains [www.csunplugged.org](https://www.csunplugged.org).**

The port serves the same content, at the same addresses, from files built ahead
of time instead of from a Django server and database. It is built with
[Astro](https://astro.build) and
[astro-theme-university](https://github.com/ANUcybernetics/astro-theme-university).
It covers the seven topics, the at-home activities, the at-a-distance lessons and
their slide decks, and the general pages, in the original site's six languages:
English, German, Spanish, French, te reo Māori and simplified Chinese.

## Credits

CS Unplugged was founded by Tim Bell, Ian Witten and Michael Fellows. The
[people page](https://www.csunplugged.org/en/people/) names the writers,
illustrators, developers and translators who made the material and the website,
and [the original repository](https://github.com/uccser/cs-unplugged/graphs/contributors)
has the history of their work, which this one does not carry.

These parts come from that repository:

- all the lesson text, its structure and test cases, and the translations
- the illustrations, photos, logos, slide decks and printables, apart from the
  banner illustrations described below
- the block-based editor's blocks, the decks' speaker notes window and slide
  styles, the print stylesheet, and the rules for checking answers

The port changed these things:

- the text is converted from Markdown with Verto tags to MDX, and the slide decks
  from Django templates to HTML; photos of the at-home steps are scaled down
- programs in "Plugging it in" run in the browser, not on a server, and attempts
  are saved in the browser
- the layout, navigation and search are new, as is some interface text
- the at-home and at-a-distance lessons have a duration, age group and topics.
  The original does not give these, so some are estimates that the content team
  has not checked (`src/content/structure/lesson-metadata.yaml`)
- the banner illustrations (`src/assets/img/heroes/`) were generated for the port
  with an AI image model, using the original illustrations as a style reference.
  They are not the work of the CS Unplugged illustrators

Please report problems with the port here, and problems with the lessons or the
live site to [the original project](https://github.com/uccser/cs-unplugged/issues).

## Commands

Node, pnpm and uv come from `mise.toml` (`mise install`, then prefix commands with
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

The CS Unplugged translators work on Crowdin
([translate.csunplugged.org](https://translate.csunplugged.org)). This
repository is ready to sync with it: `crowdin.yml` maps the English files (the content MDX and
YAML, and the English catalogue) to each language's directory, and
`.github/workflows/crowdin.yml` syncs nightly: it uploads the English, then
opens one pull request with every language's approved translations.

Translations happen in the Django repository, and this workflow does nothing. A
Crowdin project manager would switch the project over, once:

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

The translations here come from the Django repository:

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

The licences are the original project's:

- content is
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  (`LICENCE-CONTENT`), by the University of Canterbury Computer Science Education
  Research Group and the CS Unplugged contributors, with the changes listed under
  [Credits](#credits). The banner illustrations are shared under the same licence
- code is [MIT](https://opensource.org/licenses/MIT) (`LICENCE`)
- third-party software, fonts and logos keep their own licences
  (`LICENCE-THIRD-PARTY`)
