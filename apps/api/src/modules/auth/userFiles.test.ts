import { test } from "node:test";
import assert from "node:assert/strict";
import { DeleteObjectCommand, ListObjectsV2Command, type S3Client } from "@aws-sdk/client-s3";
import { deleteUserFiles } from "./userFiles.js";

function fakeBucket(keys: string[], pageSize: number, failOn?: string) {
  const deleted: string[] = [];
  const send = async (command: unknown) => {
    if (command instanceof ListObjectsV2Command) {
      const { Prefix, ContinuationToken } = command.input;
      const match = keys.filter((k) => k.startsWith(Prefix!));
      const start = Number(ContinuationToken ?? 0);
      const end = start + pageSize;
      return { Contents: match.slice(start, end).map((Key) => ({ Key })), NextContinuationToken: end < match.length ? String(end) : undefined };
    }
    assert.ok(command instanceof DeleteObjectCommand);
    if (command.input.Key === failOn) throw new Error("storage is down");
    deleted.push(command.input.Key!);
    return {};
  };
  return { client: { send } as unknown as S3Client, deleted };
}

test("deletes every file of that user, across pages, and nobody else's", async () => {
  const { client, deleted } = fakeBucket(["users/u1/a.png", "users/u1/b.pdf", "users/u1/c.png", "users/u10/x.png", "users/u2/y.png"], 2);
  await deleteUserFiles(client, "bucket", "u1");
  assert.deepEqual(deleted.sort(), ["users/u1/a.png", "users/u1/b.pdf", "users/u1/c.png"]);
});

test("a storage failure is reported, so the account isn't deleted with files left behind", async () => {
  const { client } = fakeBucket(["users/u1/a.png"], 2, "users/u1/a.png");
  await assert.rejects(deleteUserFiles(client, "bucket", "u1"), /storage is down/);
});
