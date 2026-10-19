---
id: TASK-002
title: Tell visitors on the home and about pages that the site is in other languages
status: To Do
assignee: []
created_date: '2026-10-19 23:13'
labels:
  - translations
dependencies: []
priority: medium
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The translations are hard to find: the only way in is the language links in the footer. Add a short note near the top of the home and about pages naming the languages the site is available in, with links. Interface text goes through t(), so the note itself is translatable.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The home and about pages say near the top, in one or two lines, that the site is available in other languages, and link to each
- [ ] #2 The note shows in every locale, in that locale's language where a translation exists
- [ ] #3 pnpm run check and pnpm run build:local pass
<!-- AC:END -->
