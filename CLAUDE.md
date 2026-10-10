# CS Unplugged (static site)

Static Astro port of csunplugged.org. The README covers the commands and how the
content, runner, printables and deploy fit together; read it first.

## Conventions

- Prefix commands with `mise exec --`
- `pnpm run check` and `pnpm run build:local` must both pass before a commit;
  the build runs the accessibility and broken-link checks
- URLs are a compatibility surface: every route matches the Django site's. Do
  not rename a route without adding a redirect to `public/_redirects`
- `src/content/` is ported content, excluded from the formatter. Keep its
  layout (structure YAML beside per-locale text) so the Crowdin mapping holds
- `getStaticPaths` is hoisted out of the page's frontmatter, so it cannot see
  constants declared there; put path helpers in `src/lib/paths.ts`
- Verify UI changes with `agent-browser` against `pnpm run preview`
