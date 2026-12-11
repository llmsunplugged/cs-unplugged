# CS Unplugged (static site)

Static Astro port of csunplugged.org. The README covers the commands and how the
content, runner, printables and deploy fit together; read it first.

## Conventions

- Prefix commands with `mise exec --`
- `pnpm run check` and `pnpm run build:local` must both pass before a commit;
  the build runs the accessibility and broken-link checks
- URLs are a compatibility surface: every route matches the Django site's. Do
  not rename a route without adding a redirect to `public/_redirects`
- `src/content/` is ported content, excluded from the formatter. Keep its layout
  (structure YAML beside per-locale text) so the Crowdin mapping holds
- Interface text goes through `t()`/`translator()` from `src/lib/i18n.ts`, keyed
  by upstream's msgid where upstream had the string (README, "Translations");
  never hardcode English in a template. After adding or changing a string, run
  `pnpm run i18n:extract`
- Don't run `port:translations` once Crowdin syncs with this repo: Crowdin owns
  the locale directories
- `getStaticPaths` is hoisted out of the page's frontmatter, so it cannot see
  constants declared there; put path helpers in `src/lib/paths.ts`
- Verify UI changes with `agent-browser` against `pnpm run preview`

## Image generation style

Prompt suffix: flat cartoon illustration in the CS Unplugged house style: bold
uniform black outlines, flat saturated fills with no gradients or shading,
simple friendly diverse children, plain flat background, no text, no lettering,
no logos. Wide composition: the subject sits in the right two-thirds of the
frame, with open calm space on the left and along the bottom edge

Reference images: `src/assets/img/topics/` (the upstream topic illustrations)

Heroes (`src/assets/img/heroes/<section>/<slug>.jpg`) are `banana-3` at 21:9.
What the picture shows must be correct (dot counts, parity, a valid tree or
network); when wording alone doesn't hold the structure, draw an exact diagram
and pass it as the first reference image. Each hero has its social card's alt
text in `src/lib/hero-alts.ts`.
