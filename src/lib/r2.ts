import {
  S3Client,
  DeleteObjectCommand,
  PutObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";

/**
 * Cloudflare R2 client (S3-compatible). All part photos live here as web-ready
 * WebP; the public bucket URL is served directly (next.config `unoptimized`).
 * Degrades by throwing only when actually used without credentials — imports
 * stay safe so the app runs on DATABASE_URL + AUTH_SECRET alone.
 */
let _client: S3Client | null = null;

export function r2(): S3Client {
  if (_client) return _client;
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || (!env.R2_ENDPOINT && !env.R2_ACCOUNT_ID)) {
    throw new Error("R2 credentials are not configured");
  }
  _client = new S3Client({
    region: "auto",
    endpoint: env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
  return _client;
}

export const r2Bucket = () => env.R2_BUCKET ?? "chevyford";

export function publicUrl(key: string) {
  const base = env.R2_PUBLIC_URL ?? `https://pub-${env.R2_ACCOUNT_ID}.r2.dev`;
  return `${base.replace(/\/+$/, "")}/${key}`;
}

export async function createUploadUrl(opts: {
  key: string;
  contentType: string;
  expiresIn?: number;
  cacheControl?: string;
}) {
  const command = new PutObjectCommand({
    Bucket: r2Bucket(),
    Key: opts.key,
    ContentType: opts.contentType,
    CacheControl: opts.cacheControl ?? "public, max-age=31536000, immutable",
  });
  const url = await getSignedUrl(r2(), command, { expiresIn: opts.expiresIn ?? 60 * 5 });
  return { url, key: opts.key, publicUrl: publicUrl(opts.key) };
}

/** Server-side upload straight to R2 (works even when a client network blocks
 *  *.r2.cloudflarestorage.com directly). */
export async function uploadObject(opts: {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}) {
  await r2().send(
    new PutObjectCommand({
      Bucket: r2Bucket(),
      Key: opts.key,
      Body: opts.body,
      ContentType: opts.contentType,
      CacheControl: opts.cacheControl ?? "public, max-age=31536000, immutable",
    }),
  );
  return { key: opts.key, publicUrl: publicUrl(opts.key) };
}

export async function deleteObject(key: string) {
  await r2().send(new DeleteObjectCommand({ Bucket: r2Bucket(), Key: key }));
}

export async function objectExists(key: string) {
  try {
    await r2().send(new HeadObjectCommand({ Bucket: r2Bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function listObjects(prefix?: string, max = 100) {
  const res = await r2().send(
    new ListObjectsV2Command({ Bucket: r2Bucket(), Prefix: prefix, MaxKeys: max }),
  );
  return res.Contents ?? [];
}

/** Content-addressed-ish media key under a typed folder. */
export function buildMediaKey(opts: {
  folder: "parts" | "categories" | "vehicles" | "uploads" | "logos" | "banners" | "blog";
  id?: string;
  filename: string;
}) {
  const ts = Date.now().toString(36);
  const safe = opts.filename.toLowerCase().replace(/[^a-z0-9.\-_]/g, "-");
  const id = opts.id ? `${opts.id}/` : "";
  return `${opts.folder}/${id}${ts}-${safe}`;
}
