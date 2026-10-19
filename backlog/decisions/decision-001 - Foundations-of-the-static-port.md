---
id: decision-001
title: Foundations of the static port
date: '2026-10-19 23:12'
status: accepted
---
## Context

www.csunplugged.org is a Django/Postgres/Docker app (uccser/cs-unplugged) and classic.csunplugged.org a Hugo site (uccser/cs-unplugged-classic). This repository is an experimental port of both to one static site, hosted on the llmsunplugged accounts. www.csunplugged.org remains the live site. The aim is a modern dev workflow (every change a commit, checks and build in CI, automatic deploys), not getting off UC's infrastructure.

## Decision

- CS Unplugged keeps its own identity: the brand layer carries its name, logo and palette. It shares only astro-theme-university with LLMs Unplugged and stays a separate site
- no database and no backend: content is files in git, edited only through git (no CMS), so pull requests and the Crowdin workflow keep working
- hosting is Cloudflare in the llmsunplugged account, chosen for server-side redirects; a small monthly cost is fine, so don't trade quality for a free tier
- PDFs and other large binaries live in the R2 bucket, never in the deploy artifact or git
- every old URL resolves, by keeping the route or by a redirect; a large redirect set is fine, broken links are not
- programming challenges run in the browser with Pyodide, served from the site's own origin (school network filters); the port needs no Jobe server
- uccser/cs-unplugged stays the content source, untouched by the port

## Consequences

- content and structure edits go through git and Crowdin, so the content team would need a git-based workflow
- attempts at challenges live in the browser's localStorage, not a server session
