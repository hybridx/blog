---
title: "What would I lose if I removed this wrapper?"
date: "2026-12-31"
topic: Engineering
excerpt: "One question I ask in code review when a perfectly good platform API has acquired a second name."
---

Here's a small frontend abstraction I struggle to justify.

```js
export function goToPage(url) {
  window.location.assign(url)
}
```

Now I have two things to look up when I want to understand a navigation. One of them is documented by every browser. The other one requires opening another file to discover that it does exactly what the first one does.

And if the caller is a piece of text that takes me to another page, I probably wanted an anchor in the first place.

## The wrapper I'd keep

Take the code that loads posts for this site. I don't want the homepage, RSS feed and article route to each decide what happens when GitHub takes too long to answer.

Should a failed request wipe the list? Can a partially downloaded set replace the previous one? Should ten readers arriving together start ten refreshes?

Those are decisions about this particular blog. I'm happy to put them in one place, give that code a name and make every caller use it. If I change my mind about freshness, there's one policy to update.

## A review habit

When I see a helper in a change, I try to read the call site once with the implementation substituted back in.

Sometimes the result is a mess of repeated error handling, unit conversion or business rules. Great. Now I know precisely what the helper is buying me.

Sometimes I get a shorter sentence, one less import and a familiar API. In that case I'd rather keep the boring version.

I don't need a prediction about what the application might become in two years. A concrete example of the decision the wrapper owns today is usually enough.
