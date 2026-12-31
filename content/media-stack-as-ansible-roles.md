---
title: "My whole media stack is Ansible roles now"
date: "2026-12-21"
topic: Homelab
excerpt: "Jellyfin, Sonarr, Radarr, Prowlarr, Overseerr, qBittorrent, Transmission and Flaresolverr - all deployable with one playbook. Here's the role layout, the volumes wiring, and the permission trick that took me the longest to get right."
---

At some point maintaining a media server by hand became harder than
automating it. The result: my entire media stack is Ansible roles now - one
playbook, idempotent, reproducible on any fresh VM.

## One playbook, ten roles

```
jellyfin-media-stack/
├── site.yml
├── inventory/hosts
├── group_vars/all.yml
└── roles/
    ├── docker
    ├── jellyfin
    ├── sonarr
    ├── radarr
    ├── prowlarr
    ├── overseerr
    ├── qbittorrent
    ├── transmission
    └── flaresolverr
```

`ansible-playbook -i inventory/hosts site.yml` brings up the full stack on a
clean host: Docker first, then every service as a container with its volumes,
ports, and environment wired from `group_vars`.

## The parts that were fiddly

**Shared permissions.** Jellyfin and the torrent clients need to read the
same media directories, on a VM whose OS disk is internal but media lives on
an external USB qcow2. The fix is boring and reliable: a shared `media` group
with SetGID `2775` on every media directory, so anything the downloaders
write is automatically readable by Jellyfin - no per-file chown scripts.

**Flaresolverr.** Indexers behind Cloudflare challenges need it; Prowlarr
points at the Flaresolverr container and the problem goes away. One more
container, one less recurring manual step.

**Two torrent clients.** I kept qBittorrent and Transmission roles both,
because some indexers behave differently per client. The roles are nearly
identical - which is the point: with roles, a second client costs ten lines
of YAML, not an afternoon.

## What I'd do differently

Start with the volumes layout on paper before the first container runs.
Retroactively re-mounting a media library across five services is the kind
of evening that makes automation look attractive in the first place - so
automate the layout too, not just the services.
