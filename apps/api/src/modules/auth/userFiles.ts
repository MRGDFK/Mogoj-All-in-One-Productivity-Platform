import { DeleteObjectCommand, ListObjectsV2Command, type S3Client } from "@aws-sdk/client-s3";

/** Removes everything the user uploaded (see uploadKey). Throws on the first failure. */
export async function deleteUserFiles(client: S3Client, bucket: string, userId: string): Promise<void> {
  let next: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: `users/${userId}/`, MaxKeys: 100, ContinuationToken: next }),
    );
    await Promise.all((page.Contents ?? []).map(({ Key }) => client.send(new DeleteObjectCommand({ Bucket: bucket, Key }))));
    next = page.NextContinuationToken;
  } while (next);
}
