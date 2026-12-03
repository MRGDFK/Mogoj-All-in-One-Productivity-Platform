import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NEW_USER_PREFERENCES, shouldShowTour, withTourDone, withTourPending } from "./onboarding";

describe("onboarding tour flag", () => {
  it("marks brand-new accounts as needing the tour", () => {
    assert.equal(shouldShowTour(NEW_USER_PREFERENCES), true);
  });

  it("never shows the tour to accounts without the flag (everyone who signed up before it existed)", () => {
    assert.equal(shouldShowTour({}), false);
    assert.equal(shouldShowTour(undefined), false);
    assert.equal(shouldShowTour({ quickCaptureShortcut: { key: "j", mod: true } }), false);
  });

  it("only treats a literal true as pending", () => {
    assert.equal(shouldShowTour({ tourPending: "true" }), false);
    assert.equal(shouldShowTour({ tourPending: 1 }), false);
  });

  it("finishing the tour clears the flag and keeps every other setting", () => {
    const prefs = { tourPending: true, quickCaptureShortcut: { key: "j", mod: true }, columnColors: { task: {} } };
    const next = withTourDone(prefs);
    assert.equal(shouldShowTour(next), false);
    assert.deepEqual(next.quickCaptureShortcut, prefs.quickCaptureShortcut);
    assert.deepEqual(next.columnColors, prefs.columnColors);
    assert.equal(prefs.tourPending, true, "does not mutate the input");
  });

  it("replaying the tour sets the flag and keeps every other setting", () => {
    const next = withTourPending({ quickCaptureShortcut: { key: "j", mod: true } });
    assert.equal(shouldShowTour(next), true);
    assert.deepEqual(next.quickCaptureShortcut, { key: "j", mod: true });
  });

  it("handles missing preferences when updating", () => {
    assert.equal(shouldShowTour(withTourPending(undefined)), true);
    assert.equal(shouldShowTour(withTourDone(undefined)), false);
  });
});
