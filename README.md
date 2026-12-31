# [Notes from the Homelab](https://blog.181094.xyz/)

<img align="right" src="public/lab.svg" width="280" alt="A stack of servers and an open laptop" />

I'm Deepesh Nair. I write about the frontend, the machines at home that serve it, and the occasional DNS outage that connects the two.

[Read the blog](https://blog.181094.xyz/) · [Browse the Markdown](content/) · [RSS](https://blog.181094.xyz/rss.xml) · [About](https://blog.181094.xyz/about/)

### Start here

- [How a 2.5 KB page took ten seconds to load](content/a-ten-second-page.md)
- [The back button is part of your frontend](content/what-the-back-button-should-remember.md)
- [Three laptops, one Proxmox cluster](content/three-laptops-one-proxmox-cluster.md)

<br clear="right" />

## Publishing

Add a file such as `content/first-post.md`. Use letters, numbers, hyphens or underscores in the filename. The filename becomes the URL at `/blog/first-post/`.

```markdown
---
title: "My first post"
date: "2026-12-31"
topic: Frontend
excerpt: "One short paragraph for the index and RSS readers."
---

Write the article here.
```

Push to `main`. Everything in `content/` is public. A signed GitHub push starts a refresh. The server also checks every five minutes even when there are no visitors, so publishing works if webhook delivery fails. A reader can see the previous version while that runs. No code deployment is needed for a Markdown edit.

## How the site works

```mermaid
flowchart LR
    Reader -->|HTTPS| Proxy[Reverse proxy]
    Proxy --> Web[Astro on Node]
    Web --> Posts[In-memory posts]
    Files[Markdown in the build] -->|Cold start| Posts
    Repo[GitHub main] -->|Signed push| Web
    Web -->|Background check| API[GitHub Contents API]
    API -->|Complete snapshot| Posts
    Owner[Manual deploy] --> CI[GitHub-hosted checks]
    Host[Homelab publisher] -->|Verify successful run| CI
    Host -->|Build and test exact commit| Web
```

- [Content loader](src/lib/github.ts) bundles the posts at build time, checks the directory listing and downloads changed blobs by their Git identifiers. Concurrent readers share one refresh. Failed refreshes retain the previous snapshot. A restart during an outage falls back to the last deployment.
- [Article rendering](src/lib/markdown.ts) parses Markdown and sanitizes the HTML. Search and filters operate on the titles, summaries and metadata already on the page. The articles work without client JavaScript.
- [Health](src/pages/api/health.ts) checks the article snapshot and any configured PostgreSQL or MinIO connections. A null value means unconfigured. The production reading path uses neither service. The unfinished admin, OAuth, upload and comment routes are disabled in production.
- [The production layout](src/layouts/Base.astro) loads fonts and artwork from the same origin. The [RSS feed](src/pages/rss.xml.ts) uses the same post list as the homepage.

## Local development

Use Node 24.24.0 and npm. A public checkout needs no tokens or database to display posts.

```sh
npm ci --ignore-scripts
npm start
```

Visit [localhost:4321](http://localhost:4321). Run the same offline checks as CI after building.

```sh
npm run build
node --test tests/site.mjs
npm audit --audit-level=high
```

The test stalls GitHub, opens every post, checks the feed, exercises signed and rejected pushes and simulates a failed download. For optional local services see [compose.yaml](compose.yaml) and [.env.example](.env.example). Keep credentials outside the repository.

## Releasing code

1. The owner runs [deploy](https://github.com/hybridx/blog/actions/workflows/deploy.yml) on `main`. The hosted runner checks the selected SHA, verifies Node, installs locked dependencies with lifecycle scripts disabled, audits, builds and tests. The workflow has no token permissions or deployment secrets.
2. A [timer](ops/blog-publish.timer) on the homelab checks GitHub about every three minutes. The [approval check](ops/check-release.py) verifies the workflow, repository, branch, actor, triggering actor and current commit. If main advances before activation, run the workflow on the new head.
3. An unprivileged [publisher](ops/publish.sh) builds and tests a fresh checkout. The service switches releases through a symlink. A [live check](ops/restart.sh) verifies health and article links and restores the previous release on failure when one exists. The GitHub check confirms eligibility. Verify the actual rollout on the host.
4. The [web process](ops/runtime.conf) runs under a separate dynamic identity with a read-only filesystem. The host administrator installs the files in [ops](ops/) separately. A repository push cannot update the installed system units or privileged restart script.

### Operations

- Review the publisher with `journalctl -u blog-publish.service` and the web service with `journalctl -u blog.service`. Releases are retained for rollback. The host checks free space and attempts a build once per approved run. Re-run the workflow after correcting a failed build.
- Configure a GitHub push webhook with JSON, TLS verification and a dedicated `WEBHOOK_SECRET` matching the server's environment. The endpoint is `https://blog.181094.xyz/api/webhook`.
- Check [health](https://blog.181094.xyz/api/health) and open an article after a release. Earlier design notes in `docs/` describe experiments and future options. This README describes the deployed path.

Use [Check public site](https://github.com/hybridx/blog/actions/workflows/check-site.yml) to verify the homepage and RSS feed from outside the LAN. This read-only workflow runs independently of deployment.
