---
title: "Who gets to reboot the homelab?"
date: "2026-12-31"
topic: Homelab
excerpt: "A security update, a kernel reboot and a family watching a movie can all be perfectly reasonable at the same time. My automation needs to know the difference."
---

The fastest way to discover that your home infrastructure has users is to restart something during a movie.

I run a mix of machines. Some are part of a Proxmox cluster. One has a very specific job serving media. Treating them all as a list of Linux hosts that need updates would make for a pleasantly short playbook and a fairly unpleasant evening.

## Three decisions hiding inside one checkbox

When I say “automatic updates”, I have to be more precise.

1. Which packages am I willing to install unattended?
2. Which services can restart while people are using them?
3. Who decides when the whole machine goes down?

For the machines I manage through AWX, I keep the routine security work separate from a general upgrade. The wider change gets a human decision. I want to know what else is about to move before I accept that risk.

The media box has its own update mechanism. It stays outside the automatic reboot path. That's one less exception for a future version of me to remember at midnight.

## A loop can be serial and still go wrong

Taking down one cluster node at a time sounds sensible. But “one at a time” only buys me something if I check the state of the first node before moving on.

A machine answering SSH is a useful milestone. I also want to know whether the cluster sees it again and whether the services I care about are back. If those checks disagree, the next machine can wait.

This is where I get more value out of a playbook that stops with a good explanation than one that tries very hard to finish.

## My favourite outcome

In the morning I want to be able to tell which machines changed, which were deliberately skipped, and what still needs me. A skipped media box and an unreachable cluster node are very different answers.

If I have to read every line of the job log to tell them apart, I've still got work to do.
