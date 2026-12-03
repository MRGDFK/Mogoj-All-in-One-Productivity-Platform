import { test } from "node:test";
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";
import { presignUpload, uploadKey } from "./uploadPresign.js";

// Dummy credentials: presigning is local HMAC math and never contacts the endpoint.
const client = new S3Client({
  region: "auto",
  endpoint: "https://dummy.r2.cloudflarestorage.com",
  credentials: { accessKeyId: "AKIDDUMMY", secretAccessKey: "dummy-secret" },
});

test("the object extension comes from the allowlisted content type, not the filename", () => {
  assert.equal(uploadKey("u1", "image/png", "abc"), "users/u1/abc.png");
  assert.equal(uploadKey("u1", "image/jpeg", "abc"), "users/u1/abc.jpg");
  assert.equal(uploadKey("u1", "application/pdf", "abc"), "users/u1/abc.pdf");
});

test("the presigned PUT signs Content-Type, so the uploader cannot swap it", async () => {
  const url = new URL(await presignUpload(client, "bucket", "users/u1/abc.png", "image/png", 10));
  const signed = url.searchParams.get("X-Amz-SignedHeaders") ?? "";
  assert.ok(signed.split(";").includes("content-type"), `signed headers were: ${signed}`);
  assert.ok(url.pathname.endsWith("/users/u1/abc.png"));
});
