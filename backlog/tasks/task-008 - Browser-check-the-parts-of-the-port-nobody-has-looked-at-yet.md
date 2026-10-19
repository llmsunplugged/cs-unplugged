---
id: TASK-008
title: Browser-check the parts of the port nobody has looked at yet
status: To Do
assignee: []
created_date: '2026-10-19 23:13'
labels:
  - qa
dependencies: []
priority: medium
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Not yet checked in a browser: four of the nine at-a-distance slide decks, dark mode across the site, phone widths beyond one header check, and keyboard-only use of the at-home challenges and the block-based editor. Only page 1 of each printable's default options has been looked at. Use agent-browser against pnpm run preview.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 All nine at-a-distance decks step through without layout or script errors, with speaker notes
- [ ] #2 Each page template is checked in dark mode and at a 390 px phone width, and problems are fixed or recorded as tasks
- [ ] #3 The at-home challenges and the block-based editor can be used from the keyboard alone
- [ ] #4 Every page of each printable's default PDF is looked at
<!-- AC:END -->
