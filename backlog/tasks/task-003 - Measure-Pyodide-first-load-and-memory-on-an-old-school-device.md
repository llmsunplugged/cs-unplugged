---
id: TASK-003
title: Measure Pyodide first load and memory on an old school device
status: To Do
assignee: []
created_date: '2026-10-19 23:13'
labels:
  - plugging-it-in
dependencies: []
priority: medium
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Programming challenges run Python in Pyodide in a Web Worker. On a desktop, Pyodide is about 6 MB on first visit (3.6 MB wasm and 2.5 MB stdlib, gzipped), then cached; an infinite loop costs 5 s per test case plus an interpreter restart (17 s for a three-case challenge). Nobody has tried it on the kind of hardware schools have: an old Chromebook or a low-end Windows laptop on a school network. The block-based editor adds an 800 kB Blockly chunk on its pages.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 First-load time to a runnable editor, and a warm reload, are recorded on at least one old school device (named, with its browser version)
- [ ] #2 Peak memory of the page and worker during a test run is recorded on the same device
- [ ] #3 The time-limit path (an infinite loop) is tried on the device and its total time recorded
- [ ] #4 The findings and any change they call for (a longer timeout, a loading message, preloading) are written up for the UC maintainers
<!-- AC:END -->
