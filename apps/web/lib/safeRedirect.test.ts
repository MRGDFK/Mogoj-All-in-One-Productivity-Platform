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

  // Browsers strip tab/CR/LF from URLs, so "/<TAB>/host" becomes "//host" (another site).
  it("refuses control characters that browsers strip into a protocol-relative URL", () => {
    assert.equal(safeRedirectPath("/\t/evil.example"), "/");
    assert.equal(safeRedirectPath("/\n/evil.example"), "/");
    assert.equal(safeRedirectPath("/\r/evil.example"), "/");
    assert.equal(safeRedirectPath("/\t\\evil.example"), "/");
  });

  it("keeps the hash of an in-app path", () => {
    assert.equal(safeRedirectPath("/tasks?view=list#today"), "/tasks?view=list#today");
  });
});
