/**
 * JSON for the body of a `<script type="application/json">`. A `<` is written
 * as `<` so that no value (a translation, a user-supplied option) can
 * contain `</script>` or `<!--` and end the element early; `JSON.parse`
 * reads it back as the same string.
 */
export const jsonForScript = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");
