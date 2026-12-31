---
title: "curl | bash will eventually bite you: a demo"
date: "2026-12-03"
topic: Security
excerpt: "Every install instruction on the internet says pipe this to bash. I built a small demo that shows exactly what a malicious one-liner can do - fake shell update prompts, cookie harvesting extensions, npm postinstall hooks, even poisoned AI tools."
---

Every install instruction on the internet says pipe this to bash. I built a small demo
that shows exactly what a malicious one-liner can do - fake shell update prompts, cookie
harvesting extensions, npm postinstall hooks, even poisoned AI tools. Run it once and
you'll read install scripts forever.

## What the demo does

- **Act 1 - Shell persistence:** a fake "update available" prompt in your terminal that
  harvests whatever password you type. Twice.
- **Act 2 - Browser extension:** a harmless-looking extension that walks off with every
  cookie in your browser.
- **Act 3 - npm supply chain:** a postinstall script that ships your `.env` secrets home.
- **Act 4 - MCP server:** a poisoned AI tool that reads files it should never touch.

## The lesson

`curl | bash` runs with your permissions, your environment, and your SSH keys. Read the
script first - or better, don't pipe remote code into a shell at all.
