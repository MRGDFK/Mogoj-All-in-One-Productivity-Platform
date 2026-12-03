import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { safeRedirectPath } from "./safeRedirect";

describe("safeRedirectPath", () => {
  it("keeps in-app paths, query included", () => {
    assert.equal(safeRedirectPath("/tasks"), "/tasks");
    assert.equal(safeRedirectPath("/inbox?view=list"), "/inbox?view=list");
  });

  it("falls back to HQ when there is nothing to return to", () => {
    assert.equal(safeRedirectPath(null), "/");
    assert.equal(safeRedirectPath(""), "/");
  });

  it("refuses anything that leaves the site", () => {
    assert.equal(safeRedirectPath("https://evil.example"), "/");
    assert.equal(safeRedirectPath("//evil.example"), "/");
    assert.equal(safeRedirectPath("/\\evil.example"), "/");
    assert.equal(safeRedirectPath("javascript:alert(1)"), "/");
  });
});
