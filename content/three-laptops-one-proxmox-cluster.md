---
title: "Three laptops, one Proxmox cluster: what breaks and what doesn't"
date: "2026-12-27"
topic: Homelab
excerpt: "My homelab runs on three Proxmox nodes behind a residential connection with unreliable power. Here's the topology, the failure modes I've actually hit, and the parts that turned out to be over-engineered."
---

My homelab runs on three Proxmox nodes, behind a residential connection, on
power that fails more often than I'd like. It took a year of tuning to get to
"boring", and this is what that looked like.

## The topology

```
ISP (unreliable power grid)
  └─ Main router (UPS backed)
      ├─ LAN cable → Router 2 (WiFi AP, UPS backed)
      ├─ LAN cable → Router 3 (WiFi AP, UPS backed)
      └─ ethernet → 5-port switch → 3 × Proxmox nodes
```

Everything in the server path is wired. WiFi is only for client devices.
Every router sits on a UPS, because in a duplex home with wired backhaul,
one power blip in the wrong corner takes down the whole network path.

On the nodes: a 3-node Proxmox cluster running containers - AWX for
automation, an nginx proxy manager that terminates TLS and handles Let's
Encrypt for every subdomain, Pi-hole for DNS, InfluxDB + Grafana for metrics,
and a media VM. Subdomains (`blog`, `gym`, `stream`, `stats`, ...) point at
the same public IP via DDNS and land on the right container through reverse
proxy rules.

## What actually breaks

- **Power.** Nodes come back, but not everything does - a node that boots
  before the switch is up needs one manual `pvecm expected 1` to rejoin
  quorum. Scheduled reboots after kernel updates are done one node at a time,
  with quorum checks between.
- **The ISP, not the hardware.** Port 80 is silently blocked inbound, so
  HTTP-01 certificate challenges time out. Wildcard certs via DNS-01 are the
  only sane path - I wrote a whole post about that.
- **Hairpin NAT.** Every device inside the LAN shares one external IP when
  reaching my own public hostnames. Anything that keys sessions or rate
  limits by IP sees `192.168.1.1` for the whole household. Ask me how I
  found out.

## What was over-engineered

- Monitoring with per-service dashboards for everything. In practice I look
  at two graphs: node temperature and WAN latency.
- Fancy backup schemes. Now it's Proxmox Backup Server to an external disk
  plus content that matters living in Git - which is most of it.

## Why laptops make good nodes

Built-in battery = free UPS for each node. They idle low, they're quiet, and
consumer hardware you already own is the cheapest HA you'll ever get. The
cluster survives a node dying; what it can't survive is me being clever at
2am - which is why every risky operation now goes through an AWX approval
flow before it touches a node.
