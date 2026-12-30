import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { areasSummary, logbookSummary, resourcesSummary } from "./pageSummary";

describe("page summaries", () => {
  it("adds up projects and tasks over the areas", () => {
    const areas = [
      { projectCount: 0, openTaskCount: 3, doneTaskCount: 0 },
      { projectCount: 1, openTaskCount: 2, doneTaskCount: 2 },
    ];
    assert.equal(areasSummary(areas), "2 areas, 1 project, 2 of 7 tasks done");
    assert.equal(areasSummary([{}]), "1 area, 0 projects");
    assert.equal(areasSummary([]), "");
  });

  it("counts resources by type and leaves out the missing ones", () => {
    assert.equal(resourcesSummary([{ type: "note" }, { type: "link" }, { type: "note" }, { type: "pdf" }]), "2 notes, 1 link, 1 PDF");
    assert.equal(resourcesSummary([]), "");
  });

  it("counts the days and words of the logbook", () => {
    assert.equal(logbookSummary([{ wordCount: 1200 }, { wordCount: 34 }]), "2 days written, 1,234 words");
    assert.equal(logbookSummary([{ wordCount: 1 }]), "1 day written, 1 word");
    assert.equal(logbookSummary([]), "");
  });
});
