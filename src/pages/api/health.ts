import type { APIRoute } from 'astro';
import { sql } from 'drizzle-orm';
import { db } from '../../lib/db';
import { listPosts } from '../../lib/github';
import { checkMinioConnection } from '../../lib/minio';

export const GET: APIRoute = async () => {
  // The public Markdown site can run without the comments and image services.
  // null means unconfigured, false means configured but unavailable.
  const database = process.env.DATABASE_URL || import.meta.env.DEV
    ? await db.execute(sql`SELECT 1`).then(() => true, () => false)
    : null;
  const minio = process.env.MINIO_ENDPOINT || import.meta.env.DEV
    ? await checkMinioConnection()
    : null;
  const cache = await listPosts().then((posts) => posts.length > 0, () => false);

  const healthy = cache && database !== false && minio !== false;
  return Response.json({ database, minio, cache, uptime: process.uptime() }, {
    status: healthy ? 200 : 503,
  });
};
