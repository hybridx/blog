---
title: "Why your Let's Encrypt renewal keeps failing (and it's not you)"
date: "2026-12-24"
topic: Homelab
excerpt: "Spent an evening debugging why HTTP-01 challenges timed out for a DDNS hostname. Turns out my ISP silently blocks inbound port 80 on residential connections."
---

Spent an evening debugging why HTTP-01 challenges timed out for a DDNS hostname. Turns out
my ISP silently blocks inbound port 80 on residential connections. DNS-01 with a wildcard
is the only sane path if you're on one of these connections - write it down before you
lose an evening to it too.

## The symptoms

The ACME client would start the challenge, serve the token correctly, and then Let's
Encrypt would time out hitting `http://yourhost/.well-known/acme-challenge/...` even
though port forwarding was perfect and the firewall was wide open.

## The fix

Switch to **DNS-01** with a wildcard certificate (`*.181094.xyz`):

```bash
certbot certonly \
  --dns-cloudflare \
  --dns-cloudflare-credentials ~/.secrets/cf.ini \
  -d "181094.xyz" -d "*.181094.xyz"
```

One cert covers every subdomain, renewals happen without any inbound connectivity, and
you never think about port 80 again.
