---
id: TASK-001
title: Finalise the Crowdin setup
status: To Do
assignee: []
created_date: '2026-10-19 03:37'
updated_date: '2026-10-19 23:13'
labels:
  - translations
dependencies: []
priority: medium
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Translators work on Crowdin (translate.csunplugged.org), through the Django repository. This repository has the config (crowdin.yml) and a nightly sync workflow (.github/workflows/crowdin.yml), but the workflow does nothing until the project is pointed here, and that switch-over needs a Crowdin project manager from the UC team (README, "Translations" > "Crowdin", has the steps). Until then the translations are a one-off port from the Django repository and English edits here never reach translators.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The repository has the CROWDIN_PROJECT_ID variable and CROWDIN_PERSONAL_TOKEN secret, and Actions may open pull requests
- [ ] #2 Crowdin holds this repository's English sources (content MDX and YAML, and src/locale/en/LC_MESSAGES/django.po), with the existing translations attached to them rather than only suggested by translation memory
- [ ] #3 MDX files show components (<Panel>, <Figure>) in Crowdin's editor as tags, not text to translate
- [ ] #4 The Django repository no longer uploads sources to the same Crowdin project
- [ ] #5 A manual run of the crowdin workflow opens a pull request whose translations pass pnpm run check and the build
- [ ] #6 A lead translator or proofreader is named for each language, or the languages without one are recorded
<!-- AC:END -->
