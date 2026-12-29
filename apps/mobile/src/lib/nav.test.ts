import { test } from "node:test";
import assert from "node:assert/strict";
import { PANEL_ITEMS, activePanelKey } from "./nav";

test("the side panel lists what the tab bar doesn't, in the web sidebar's order", () => {
  assert.deepEqual(
    PANEL_ITEMS.map((i) => i.label),
    ["My Day", "Areas", "Resources", "Archive", "Logbook"],
  );
});

test("highlights the section the current route belongs to", () => {
  assert.equal(activePanelKey("/my-day"), "my-day");
  assert.equal(activePanelKey("/areas"), "areas");
  assert.equal(activePanelKey("/areas/cmarea001"), "areas");
  assert.equal(activePanelKey("/resources/cmres001"), "resources");
  assert.equal(activePanelKey("/logbook/2026-12-30"), "logbook");
  assert.equal(activePanelKey("/settings"), "settings");
});

test("a tab or an unknown route highlights nothing", () => {
  assert.equal(activePanelKey("/home"), null);
  assert.equal(activePanelKey("/tasks/cmtask001"), null);
  assert.equal(activePanelKey("/capture"), null);
});
