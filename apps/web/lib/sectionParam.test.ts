import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { withSectionParam } from "./sectionParam";

describe("withSectionParam", () => {
  it("adds the section while keeping other params", () => {
    assert.equal(withSectionParam("?status=todo", "Work"), "?status=todo&section=Work");
  });

  it("replaces an existing section", () => {
    assert.equal(withSectionParam("?section=Life&status=todo", "Work"), "?section=Work&status=todo");
  });

  it("removes the section for All sections, leaving no stray ?", () => {
    assert.equal(withSectionParam("?section=Work", null), "");
    assert.equal(withSectionParam("?section=Work&status=todo", null), "?status=todo");
  });

  it("encodes spaces and symbols", () => {
    assert.equal(withSectionParam("", "Side & Fun"), "?section=Side+%26+Fun");
  });
});
