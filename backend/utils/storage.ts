/**
 * Storage adapter — local disk by default, S3-compatible when configured.
 *
 * Set environment variables to enable S3:
 *   STORAGE_DRIVER=s3
 *   AWS_REGION=us-east-1
 *   AWS_ACCESS_KEY_ID=...
 *   AWS_SECRET_ACCESS_KEY=...
 *   AWS_S3_BUCKET=my-eduflow-bucket
 *   AWS_S3_ENDPOINT=...   (optional — for MinIO / Cloudflare R2 / Backblaze B2)
 *   AWS_S3_PUBLIC_URL=...  (optional — CDN prefix instead of signed URLs)
 *
 * The API is storage-agnostic: callers get back a public URL and a storage key.
 * Use the key to delete the file later via deleteFile().
 */

import fs from "fs";
import path from "path";
import { Readable } from "stream";
import logger from "./logger";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface StoredFile {
  /** Opaque key used to address the file (path on disk or S3 object key). */
  key: string;
  /** Publicly accessible URL served to clients. */
  url: string;
  /** MIME type of the stored file. */
  mimeType: string;
  /** File size in bytes. */
  size: number;
}

export interface UploadInput {
  /** Buffer or Readable stream of the file content. */
  data: Buffer | Readable;
  /** Desired storage sub-path, e.g. "avatars/abc.jpg". Must be safe (no "../"). */
  key: string;
  mimeType: string;
  size: number;
}

// ---------------------------------------------------------------------------
// Driver detection
// ---------------------------------------------------------------------------

const driver = process.env.STORAGE_DRIVER || "local";

// ---------------------------------------------------------------------------
// Local-disk driver
// ---------------------------------------------------------------------------

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "uploads");
const LOCAL_URL_PREFIX = process.env.STORAGE_LOCAL_URL_PREFIX || "/uploads";

function localKey(key: string): string {
  // Prevent path traversal
  const safe = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
  return path.join(LOCAL_UPLOAD_DIR, safe);
}

async function localUpload(input: UploadInput): Promise<StoredFile> {
  const fullPath = localKey(input.key);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });

  if (Buffer.isBuffer(input.data)) {
    fs.writeFileSync(fullPath, input.data);
  } else {
    await new Promise<void>((resolve, reject) => {
      const ws = fs.createWriteStream(fullPath);
      (input.data as Readable).pipe(ws);
      ws.on("finish", resolve);
      ws.on("error", reject);
    });
  }

  const safe = path.normalize(input.key).replace(/^(\.\.(\/|\\|$))+/, "");
  return {
    key: input.key,
    url: `${LOCAL_URL_PREFIX}/${safe.replace(/\\/g, "/")}`,
    mimeType: input.mimeType,
    size: input.size,
  };
}

async function localDelete(key: string): Promise<void> {
  const fullPath = localKey(key);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

function localUrl(key: string): string {
  const safe = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
  return `${LOCAL_URL_PREFIX}/${safe.replace(/\\/g, "/")}`;
}

// ---------------------------------------------------------------------------
// S3 driver (lazy-loaded — only imported when STORAGE_DRIVER=s3)
// ---------------------------------------------------------------------------

interface S3Client {
  send(command: unknown): Promise<unknown>;
}

interface PutObjectCommand {
  new (params: {
    Bucket: string;
    Key: string;
    Body: Buffer | Readable;
    ContentType: string;
    ContentLength?: number;
  }): unknown;
}

interface DeleteObjectCommand {
  new (params: { Bucket: string; Key: string }): unknown;
}

interface GetObjectCommand {
  new (params: { Bucket: string; Key: string }): unknown;
}

interface S3PreSigner {
  getSignedUrl(
    client: S3Client,
    command: unknown,
    options: { expiresIn: number },
  ): Promise<string>;
}

interface S3Module {
  S3Client: new (config: {
    region: string;
    endpoint?: string;
    credentials: { accessKeyId: string; secretAccessKey: string };
    forcePathStyle?: boolean;
  }) => S3Client;
  PutObjectCommand: PutObjectCommand;
  DeleteObjectCommand: DeleteObjectCommand;
  GetObjectCommand: GetObjectCommand;
}

let _s3Client: S3Client | null = null;
let _S3Cmds: S3Module | null = null;
let _presigner: S3PreSigner | null = null;

async function getS3(): Promise<{
  client: S3Client;
  cmds: S3Module;
  presigner: S3PreSigner;
}> {
  if (_s3Client && _S3Cmds && _presigner) {
    return { client: _s3Client, cmds: _S3Cmds, presigner: _presigner };
  }

  try {
    // Dynamically import so the dependency is optional at runtime
    const s3Module =
      (await import("@aws-sdk/client-s3")) as unknown as S3Module;
    const presignModule =
      (await import("@aws-sdk/s3-request-presigner")) as unknown as S3PreSigner;

    const endpoint = process.env.AWS_S3_ENDPOINT;
    _s3Client = new s3Module.S3Client({
      region: process.env.AWS_REGION || "us-east-1",
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
    });
    _S3Cmds = s3Module;
    _presigner = presignModule;

    return { client: _s3Client, cmds: _S3Cmds, presigner: _presigner };
  } catch {
    throw new Error(
      "STORAGE_DRIVER=s3 requires @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner. " +
        "Run: pnpm add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner",
    );
  }
}

const S3_BUCKET = process.env.AWS_S3_BUCKET || "";
const S3_PUBLIC_URL = process.env.AWS_S3_PUBLIC_URL || "";

async function s3Upload(input: UploadInput): Promise<StoredFile> {
  const { client, cmds } = await getS3();

  const command = new cmds.PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: input.key,
    Body: input.data,
    ContentType: input.mimeType,
    ...(Buffer.isBuffer(input.data)
      ? { ContentLength: input.data.length }
      : {}),
  });

  await client.send(command);

  const url = S3_PUBLIC_URL
    ? `${S3_PUBLIC_URL.replace(/\/$/, "")}/${input.key}`
    : `https://${S3_BUCKET}.s3.${process.env.AWS_REGION || "us-east-1"}.amazonaws.com/${input.key}`;

  return { key: input.key, url, mimeType: input.mimeType, size: input.size };
}

async function s3Delete(key: string): Promise<void> {
  const { client, cmds } = await getS3();
  await client.send(
    new cmds.DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }),
  );
}

async function s3SignedUrl(
  key: string,
  expiresInSeconds = 3600,
): Promise<string> {
  const { client, cmds, presigner } = await getS3();
  return presigner.getSignedUrl(
    client,
    new cmds.GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
    {
      expiresIn: expiresInSeconds,
    },
  );
}

// ---------------------------------------------------------------------------
// Public API — driver-agnostic
// ---------------------------------------------------------------------------

/**
 * Upload a file to the configured storage backend.
 * Returns a StoredFile with a publicly accessible URL.
 */
export async function uploadFile(input: UploadInput): Promise<StoredFile> {
  logger.debug("storage.uploadFile: driver=%s key=%s", driver, input.key);
  if (driver === "s3") return s3Upload(input);
  return localUpload(input);
}

/**
 * Delete a previously uploaded file by its storage key.
 */
export async function deleteFile(key: string): Promise<void> {
  logger.debug("storage.deleteFile: driver=%s key=%s", driver, key);
  if (driver === "s3") return s3Delete(key);
  return localDelete(key);
}

/**
 * Get the public URL for a stored file.
 * For S3 with private ACL, returns a signed URL valid for 1 hour by default.
 * For S3 with CDN/public URL configured, returns the permanent CDN URL.
 * For local storage, returns the static path URL.
 */
export async function getFileUrl(
  key: string,
  expiresInSeconds = 3600,
): Promise<string> {
  if (driver === "s3") {
    if (S3_PUBLIC_URL) {
      return `${S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
    }
    return s3SignedUrl(key, expiresInSeconds);
  }
  return localUrl(key);
}

/**
 * Upload a multer file from disk into the storage backend.
 * Use this in route handlers to move a multer-saved file into the configured store.
 *
 * @example
 *   const stored = await uploadMulterFile(req.file, 'avatars');
 *   user.avatar_url = stored.url;
 */
export async function uploadMulterFile(
  file: Express.Multer.File,
  folder: string,
): Promise<StoredFile> {
  const ext = path.extname(file.originalname).toLowerCase();
  const key = `${folder}/${file.filename || file.originalname}${ext && !file.filename?.endsWith(ext) ? ext : ""}`;

  if (driver === "s3") {
    // Read the temp file written by multer disk storage, then clean it up
    const buffer = fs.readFileSync(file.path);
    const stored = await s3Upload({
      data: buffer,
      key,
      mimeType: file.mimetype,
      size: file.size,
    });
    fs.unlinkSync(file.path); // remove temp file after S3 upload
    return stored;
  }

  // Local: multer already wrote to uploads/ — just return the URL
  const relative = path
    .relative(LOCAL_UPLOAD_DIR, file.path)
    .replace(/\\/g, "/");
  return {
    key: relative,
    url: `${LOCAL_URL_PREFIX}/${relative}`,
    mimeType: file.mimetype,
    size: file.size,
  };
}
