---
title: "What a fake sudo prompt taught me about password prompts"
date: "2026-12-30"
topic: Security
excerpt: "The scariest part of building a phishing demo wasn't the exfiltration - it was how hard it was to make the fake prompt look wrong. Password prompts are a trust shortcut, and trust shortcuts get abused."
---

When I built the fake "shell update" prompt for my security demo, I expected
the hard part to be the exfiltration. It wasn't. The hard part was this:
**making the prompt look fake** - and failing.

## The prompt that nobody questions

```
[zsh] Upgrade available: zsh 5.9.1 → 5.9.2 (security patch)
This update fixes CVE-2026-31337 — credential caching vulnerability.

Password:
```

Read it again. The CVE is invented. The version numbers are plausible but
wrong. The wording is slightly off. And it doesn't matter - because a password
prompt in a terminal carries so much inherited trust that people type before
they parse.

Two details made it convincing:

- It asks **twice**, with "Sorry, try again." - exactly like sudo failing.
  That's a real system behavior, so the brain files it under "normal".
- It uses `/dev/tty` directly for input and output, so it works even with
  Powerlevel10k's instant prompt, which would otherwise swallow it.

## The real lesson for terminal users

A terminal password prompt has **no origin display**. A browser shows you the
URL and the padlock; a TTY shows you only text, and any script can print text.
So the rule that matters:

- If a prompt appears when you didn't run `sudo`, it's not sudo.
- Real package updates never ask for your password in a fresh terminal
  without you running anything.

## The second half of the demo

After the password is captured, the payload collects `~/.ssh` - private keys,
`authorized_keys`, config - and exfiltrates them too. That's the part that
gets the audible reaction in demos: everyone knows passwords can leak, but
people are genuinely surprised that their SSH keys sit one `cat` away from any
script they've ever piped into bash.

Defenses that actually help here: passwordless sudo with per-command rules,
SSH keys with passphrases, and hardware keys for anything that matters. But
mostly: read what you execute. The demo exists so that lesson sticks.
