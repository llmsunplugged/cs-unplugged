---
id: TASK-006
title: Cut csunplugged.org over to the static site
status: To Do
assignee: []
created_date: '2026-10-19 23:13'
labels:
  - deploy
dependencies: []
priority: medium
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The port is previewed at https://cs-unplugged.llmsunplugged.workers.dev, deployed from CI on every push to main, with its PDFs in the R2 bucket cs-unplugged-files. www.csunplugged.org remains the live site. Cutover would move that address to the port, and would be done with the UC maintainers, who hold the domain and the Django deployment.

Known loose ends to settle on the way:

- the bucket is served from its r2.dev address, which is rate-limited and meant for development; it needs a custom domain (a pdf.* subdomain, as llmsunplugged.org does) and RESOURCE_BASE_URL updated to match
- historic unit-plan URLs: only the literal `unit-plan` slug is redirected, but Django accepted any slug there; check the server logs or search referrers for others
- Vimeo embeds show 'Sorry, this video isn't available' (at-home activity pages, the QR codes slide). The same happens on www.csunplugged.org, so it is the Vimeo account's settings, not the port; raise with the UC maintainers
- upstream logged at-home attempts to the server; the static site keeps them in localStorage only
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The R2 bucket has a custom domain, and RESOURCE_BASE_URL and every PDF link use it
- [ ] #2 www.csunplugged.org (and the bare domain) serve the static site, with the same redirects working there
- [ ] #3 Every route in a crawl of the Django site's sitemap resolves on the new site (200 or a redirect to a 200)
- [ ] #4 The Vimeo playback problem is raised with the UC maintainers and either fixed or recorded as theirs
- [ ] #5 What happens to uccser/cs-unplugged and the Jobe server is settled with the UC maintainers
<!-- AC:END -->
