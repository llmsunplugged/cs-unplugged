---
id: TASK-007
title: Fold classic.csunplugged.org in as an archive section
status: To Do
assignee: []
created_date: '2026-10-19 23:13'
labels:
  - content
dependencies: []
priority: low
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
classic.csunplugged.org is a Hugo site (uccser/cs-unplugged-classic) of about 50 pages; the home page still links out to it. Fold it in as an archive section of this site so there is one site to maintain. Its 216 PDFs total 699 MB. Ghostscript (`-sDEVICE=pdfwrite -dPDFSETTINGS=/printer`, keeping the original when it is not smaller) takes them to 228 MB with no visible change on the page spot-checked. Most of the bloat is the ~20 MB Chinese activity PDFs, PDFium exports that draw every glyph as thousands of duplicated form XObjects with no embedded fonts; these drop to ~3 MB each. The PDFs go in the R2 bucket, like the printables.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The classic site's pages render as an archive section of this site, in the CS Unplugged brand
- [ ] #2 Every page of each compressed PDF is visually diffed against its original before publishing, and any that differ keep the original
- [ ] #3 The PDFs are served from the bucket, not the deploy artifact or git
- [ ] #4 Every classic.csunplugged.org URL redirects to its page in the archive section
<!-- AC:END -->
