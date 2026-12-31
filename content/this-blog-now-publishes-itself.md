---
title: "This blog now publishes itself"
date: "2026-12-31"
topic: Engineering
excerpt: "Posts on this site are just Markdown files in a GitHub repo. Push to main and the site picks them up within seconds - no CMS, no rebuild job, nothing to babysit."
---

Posts on this site are just Markdown files in a GitHub repo. Push to main
and the site picks them up within seconds - no CMS, no rebuild job,
nothing to babysit.

## How it works

1. Every `content/*.md` file in the repo is a post. Frontmatter carries
   the title, date and excerpt; the filename is the slug.
2. GitHub fires a webhook on every push to `main`. The site verifies the
   HMAC signature and drops its cache.
3. The next visitor gets fresh content, fetched straight from the repo.

If the webhook gets lost (power blip, DNS hiccup), a 5-minute TTL cache
acts as the polling fallback - so worst case, a new post shows up five
minutes late.

## Why Git as the database

Markdown in Git means every post is versioned, diffable and backed up by
design. Infrastructure can die completely; the content survives because
it lives elsewhere. The database only holds things that genuinely need
one - comments, sessions.

This post, of course, was published exactly that way.

## Update after a DNS outage

The blog now starts with the Markdown bundled at deployment. A signed push
starts a background refresh, and the next read after five minutes checks for
changes if a webhook was missed. Readers keep the last complete snapshot
while that happens. [Here's what led to the change](/blog/a-ten-second-page/).
