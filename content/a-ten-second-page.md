---
title: "How a 2.5 KB page took ten seconds to load"
date: "2026-12-31"
topic: Homelab
excerpt: "The favicon came back in 45 ms. The homepage took 10.7 seconds and had no posts. That gap was the most useful clue in the whole investigation."
---

I like that the smallest file on this site helped explain the biggest problem.

The blog was slow. Looking at the homepage, you'd have had a hard time working out what it was busy doing. A bit of text, a few links, no giant image carousel. Even the disappointing version of the page fit into about 2.5 KB over the wire.

So I put two requests next to each other.

```text
/favicon.svg     200      0.045 s
/                200     10.676 s
```

Both requests went through the same front door. The difference was what happened on the other side. The server could hand over the icon immediately. To show a list of articles it first had to ask GitHub which files existed, then go and get the Markdown for each post.

## There are two DNS lookups in this story

My browser could resolve the blog's domain. I could reach the reverse proxy. TLS worked. All of that was finished in about 160 ms.

The machine serving the blog had its own question to answer. Where is GitHub?

Its only configured resolver had stopped answering. It was still reachable over the network, which made a successful ping particularly unhelpful. A DNS query from inside the container timed out. The same query sent to another resolver returned an address almost immediately.

Even the deployment runner had gone offline. Two apparently separate failures, one dependency.

## The second measurement mattered more

After fixing DNS, the first request took 1.83 seconds. The next one took 32 ms. I could have refreshed the page all evening and convinced myself the problem was solved.

Somebody still had to pay for that first request every time the cache expired. And the posts were sitting right there in the repository used to build the site.

The blog now starts with that copy. It checks GitHub in the background and swaps in a complete set of articles once the fetch succeeds. A failed refresh leaves the last working copy alone.

## What I want the check to say

The old deployment check looked for the blog title. The error page had a perfectly good title.

The question I actually wanted answered was whether a reader could open an article. That's a much better test of a blog than asking whether I managed to serve my own name.
