---
title: "How much JavaScript does a blog search need?"
date: "2026-12-31"
topic: Frontend
excerpt: "I already sent the browser every title and summary. For a small archive, that gives me a search index and a useful stopping point."
---

I caught myself thinking about search indexes for a page where I could still count the articles without scrolling very far.

Here's the actual interaction I wanted. I remember writing something about a certificate renewal. I type “renewal”. Everything unrelated gets out of the way. I clear the field and I'm back at the full list.

Every word I need for that interaction is already on the page.

## One way to lose the plot

I could generate a little JSON document during the build, download it when the input gets focus, and search that. Reasonable enough. Except this blog can publish a new article between builds. Now there's a window where you can see a title on the homepage and get zero results when you paste that exact title into search.

That's the kind of bug I find especially irritating because I had to do extra work to create it.

The small version looks like this.

```js
const query = input.value.trim().toLowerCase()
for (const article of articles) {
  article.hidden = !article.textContent.toLowerCase().includes(query)
}
```

The real filter also checks the selected topic. Both conditions have to pass. Changing topics shouldn't quietly forget what I typed.

## What I try before I call it done

I search for a word that's only in a summary. I switch to a topic that has no matches. I clear the field. I use Tab to get to the first result and check that it's actually visible.

Then I disable JavaScript. I still expect to be able to read every article. The links were ordinary links before I added the search box and they should stay that way.

## Where this stops working

If you remember a line halfway through a post, this search won't find it. That's a real limitation. Full-text search would give me a good reason to build an index.

For now I get to skip an endpoint, an extra request and a synchronisation problem. I particularly like the last one.
