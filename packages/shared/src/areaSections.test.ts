import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createAreaSchema,
  dashboardQuerySchema,
  groupAreasBySection,
  normalizeSection,
  OTHER_SECTION_LABEL,
  sectionNames,
  taskQuerySchema,
  updateAreaSchema,
} from "./index";

const area = (id: string, section: string | null, order: number) => ({ id, section, order });

describe("normalizeSection", () => {
  it("trims and turns blank into null", () => {
    assert.equal(normalizeSection("  Work  "), "Work");
    assert.equal(normalizeSection("   "), null);
    assert.equal(normalizeSection(""), null);
    assert.equal(normalizeSection(null), null);
    assert.equal(normalizeSection(undefined), null);
  });
});

describe("area section schema", () => {
  it("stores the section as typed (trimmed); empty becomes null", () => {
    assert.equal(createAreaSchema.parse({ name: "a", section: "  Life " }).section, "Life");
    assert.equal(createAreaSchema.parse({ name: "a", section: "" }).section, null);
    assert.equal(updateAreaSchema.parse({ section: null }).section, null);
    assert.equal(createAreaSchema.parse({ name: "a" }).section, undefined);
  });

  it("caps the section at 40 characters", () => {
    assert.ok(createAreaSchema.safeParse({ name: "a", section: "x".repeat(40) }).success);
    assert.equal(createAreaSchema.safeParse({ name: "a", section: "x".repeat(41) }).success, false);
  });

  it("task and dashboard queries accept an optional section filter", () => {
    assert.equal(taskQuerySchema.parse({ section: "Work" }).section, "Work");
    assert.equal(taskQuerySchema.parse({}).section, undefined);
    assert.equal(dashboardQuerySchema.parse({ section: "Work" }).section, "Work");
  });
});

describe("groupAreasBySection", () => {
  it("shows no headers when no area has a section", () => {
    const areas = [area("a", null, 1), area("b", null, 2)];
    assert.deepEqual(groupAreasBySection(areas), [{ key: null, label: null, areas }]);
  });

  it("groups case-insensitively, labels with the lowest-order area's spelling, keeps area order", () => {
    const groups = groupAreasBySection([area("a", "work", 3), area("b", "Work", 1), area("c", "WORK", 2)]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0]!.label, "Work");
    assert.deepEqual(groups[0]!.areas.map((x) => x.id), ["b", "c", "a"]);
  });

  it("orders sections by their lowest area order and puts unsectioned areas last under Other", () => {
    const groups = groupAreasBySection([
      area("x", null, 0),
      area("l1", "Life", 5),
      area("w1", "Work", 2),
      area("l2", "Life", 1),
      area("w2", "Work", 9),
    ]);
    assert.deepEqual(groups.map((g) => g.label), ["Life", "Work", OTHER_SECTION_LABEL]);
    assert.deepEqual(groups.map((g) => g.areas.map((x) => x.id)), [["l2", "l1"], ["w1", "w2"], ["x"]]);
    assert.equal(groups[2]!.key, null);
  });

  it("breaks order ties alphabetically", () => {
    const groups = groupAreasBySection([area("b", "Beta", 1), area("a", "Alpha", 1)]);
    assert.deepEqual(groups.map((g) => g.label), ["Alpha", "Beta"]);
  });
});

describe("sectionNames", () => {
  it("lists distinct section names in display order, without Other", () => {
    const names = sectionNames([area("x", null, 0), area("w", "Work", 2), area("l", "life", 1), area("l2", "Life", 3)]);
    assert.deepEqual(names, ["life", "Work"]);
  });
});
