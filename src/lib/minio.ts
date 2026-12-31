import './load-env';
import {
  DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand,
  S3Client, paginateListObjectsV2,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const Bucket = process.env.MINIO_BUCKET ?? 'blog-images';
const host = process.env.MINIO_ENDPOINT || 'localhost:9000';
const protocol = process.env.MINIO_USE_SSL === 'true' ? 'https' : 'http';
const client = new S3Client({
  endpoint: `${protocol}://${host.includes(':') ? host : host + ':9000'}`,
  region: process.env.MINIO_REGION || 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
    secretAccessKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
  },
});

export async function checkMinioConnection(): Promise<boolean> {
  try {
    await client.send(new HeadBucketCommand({ Bucket }), { abortSignal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
}

export async function uploadImage(Body: Buffer, Key: string, ContentType: string): Promise<void> {
  await client.send(new PutObjectCommand({ Bucket, Key, Body, ContentType }));
}

export function getImageUrl(Key: string): Promise<string> {
  return getSignedUrl(client, new GetObjectCommand({ Bucket, Key }), { expiresIn: 7 * 86400 });
}

export async function listImages(): Promise<string[]> {
  const names: string[] = [];
  for await (const page of paginateListObjectsV2({ client }, { Bucket })) {
    for (const object of page.Contents ?? []) if (object.Key) names.push(object.Key);
  }
  return names;
}

export async function deleteImage(Key: string): Promise<void> {
  await client.send(new DeleteObjectCommand({ Bucket, Key }));
}
