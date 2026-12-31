---
title: "The back button is part of your frontend"
date: "2026-12-31"
topic: Frontend
excerpt: "My favourite way to review a list page takes about thirty seconds. Find something, open it, go back, and try to open the next thing."
---

Imagine you're looking at a list of failed jobs. You've narrowed it down to one machine and sorted by the last run. You open the third failure, read the log and hit Back.

All machines. All statuses. Page one.

Every component on the screen might be working exactly as specified. The experience is still awful.

## I start with a question about the URL

If I copy the address and send it to someone who's allowed to see the same data, what do I expect them to see?

For that jobs page I'd expect the machine, status and sort order to survive. Those are good candidates for query parameters. The expanded row might be worth keeping too, especially if I'm trying to point someone at a particular failure.

The text I was halfway through typing in an unsubmitted form is a different matter. I'd be rather surprised to find that in a link. URLs have a habit of turning up in history, logs and screenshots.

## A tiny distinction that changes the experience

There's a big difference between replacing a history entry and adding one.

If I'm typing a filter, I don't want to press Back eight times to undo the word “database”. Replacing the current entry while I type can make sense. Opening a job is a deliberate navigation, so I want another entry for that.

I also like a real link on each row. I can open three failures in separate tabs, compare them and close them in whatever order I want. A clickable div is a surprisingly expensive way to lose that behaviour.

## The second click

The first click tells me whether the detail page works. The second tells me whether the list supports the job I came here to do.

That's why I try to open the next result before I finish reviewing a frontend change. It catches a whole class of problems that won't show up in a screenshot of either page.
