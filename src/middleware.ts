import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async ({ url }, next) => {
  // Keep unfinished editing and authentication endpoints out of production.
  const disabled = /^\/(admin|api\/(auth|comments|images))(\/|$)/.test(url.pathname);
  const response = disabled && import.meta.env.PROD
    ? new Response('Not found', { status: 404 })
    : await next();
  response.headers.set('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data:");
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return response;
});
