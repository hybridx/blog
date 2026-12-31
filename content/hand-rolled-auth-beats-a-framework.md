---
title: "Hand-rolled auth beats a framework (for small things)"
date: "2026-12-10"
topic: Security
excerpt: "For a small internal tool I needed one password gate - not OAuth, not a session framework. Node's built-in crypto gives you scrypt hashing, HMAC-signed cookies and rate limiting in about 60 lines. Here's the pattern."
---

Every framework wants you to adopt its auth story: OAuth flows, session
stores, adapters. Sometimes you need exactly one password gate for one page -
and hand-rolling it teaches you what the frameworks actually do.

## The requirements

One page behind a password. No user accounts. The password should never
touch disk in plaintext, login attempts should be rate-limited, and the
session cookie should be stateless so restarts don't log anyone out.

## The 60-line pattern

**Hash with scrypt, salted, constant-time compared:**

```js
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}
// verify: re-derive with the same salt, then crypto.timingSafeEqual
```

**Stateless sessions: HMAC-signed expiry.** The cookie is
`<expiry>.<HMAC(secret, expiry)>` - no session table. Verification is
recomputing the HMAC and comparing in constant time. Revocation is rotating
the secret; everything else is stateless by design.

**Rate limit by IP, in memory:**

```js
// 5 failures per IP -> 15-minute lockout
const e = loginFails.get(ip) || { count: 0, until: 0 };
if (e.count >= 5 && Date.now() < e.until) return res.status(429);
```

**Cookie hygiene:** `HttpOnly; SameSite=Strict; Secure` (Secure set
conditionally when running behind HTTPS, so local HTTP still works), and a
setter CLI so passwords rotate without redeploying UI.

## What I learned doing it

- `timingSafeEqual` throws if lengths differ - compare buffers you
  produced, and fail closed.
- scrypt parameters are part of the hash format string for a reason:
  you'll want to raise N later without breaking old hashes.
- Rate limiting on the *failure* path only - never penalize the successful
  login of a returning user.

Frameworks exist because auth has edge cases - CSRF, credential stuffing,
rotation. For a single gate on an internal tool, those 60 auditable lines are
easier to reason about than a dependency pulling in an auth framework. And
unlike the framework, you'll understand every line when it 3am-fails.
