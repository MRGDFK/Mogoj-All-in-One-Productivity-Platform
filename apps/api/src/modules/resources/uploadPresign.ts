import crypto from "node:crypto";
import { PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { PresignUploadInput } from "@mogoj/shared";

type UploadType = PresignUploadInput["contentType"];

const EXTENSIONS: Record<UploadType, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** The object key. The extension follows the allowlisted type, never the client's filename. */
export function uploadKey(userId: string, contentType: UploadType, id: string = crypto.randomUUID()): string {
  return `users/${userId}/${id}.${EXTENSIONS[contentType]}`;
}

/** A 5-minute PUT URL bound to the key, size and Content-Type. */
export function presignUpload(
  client: S3Client,
  bucket: string,
  key: string,
  contentType: UploadType,
  sizeBytes: number,
): Promise<string> {
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: sizeBytes });
  // The presigner leaves content-type unsigned by default, which would let the uploader store any type.
  return getSignedUrl(client, command, { expiresIn: 300, signableHeaders: new Set(["content-type"]) });
}
