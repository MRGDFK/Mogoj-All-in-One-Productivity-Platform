import { test } from "node:test";
import assert from "node:assert/strict";
import { PANEL_ITEMS, activePanelKey } from "./nav";

test("the side panel lists the web sidebar's destinations in its order", () => {
  assert.deepEqual(
    PANEL_ITEMS.map((i) => i.label),
    ["My Day", "Inbox", "HQ", "Tasks", "Projects", "Areas", "Resources", "Archive"],
  );
});

test("highlights the section the current route belongs to", () => {
  assert.equal(activePanelKey("/home"), "hq");
  assert.equal(activePanelKey("/"), "hq");
  assert.equal(activePanelKey("/my-day"), "my-day");
  assert.equal(activePanelKey("/inbox"), "inbox");
  assert.equal(activePanelKey("/areas"), "areas");
  assert.equal(activePanelKey("/areas/cmarea001"), "areas");
  assert.equal(activePanelKey("/resources/cmres001"), "resources");
  assert.equal(activePanelKey("/settings"), "settings");
});

test("an unknown route highlights nothing", () => {
  assert.equal(activePanelKey("/capture"), null);
});
