import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { routeAccess } from "./routeAccess";

describe("routeAccess", () => {
  it("lets signed-out visitors read the legal pages", () => {
    assert.equal(routeAccess("/privacy", false), "allow");
    assert.equal(routeAccess("/terms", false), "allow");
  });

  it("lets signed-in users read the legal pages too", () => {
    assert.equal(routeAccess("/privacy", true), "allow");
    assert.equal(routeAccess("/terms", true), "allow");
  });

  it("does not treat lookalike paths as public", () => {
    assert.equal(routeAccess("/privacy-settings", false), "login");
    assert.equal(routeAccess("/termsheet", false), "login");
  });

  it("shows signed-out visitors the landing page at the root", () => {
    assert.equal(routeAccess("/", false), "landing");
  });

  it("keeps HQ at the root for signed-in users", () => {
    assert.equal(routeAccess("/", true), "allow");
  });

  it("lets anyone open the landing page and the APK download directly", () => {
    assert.equal(routeAccess("/welcome", false), "allow");
    assert.equal(routeAccess("/welcome", true), "allow");
    assert.equal(routeAccess("/download/android", false), "allow");
  });

  it("serves robots, sitemap and icons to signed-out visitors and crawlers", () => {
    assert.equal(routeAccess("/robots.txt", false), "allow");
    assert.equal(routeAccess("/sitemap.xml", false), "allow");
    assert.equal(routeAccess("/icon.png", false), "allow");
  });

  it("sends signed-out visitors from the app to login", () => {
    assert.equal(routeAccess("/tasks", false), "login");
    assert.equal(routeAccess("/inbox", false), "login");
  });

  it("shows auth pages to signed-out visitors and sends signed-in users home", () => {
    assert.equal(routeAccess("/login", false), "allow");
    assert.equal(routeAccess("/register", false), "allow");
    assert.equal(routeAccess("/login", true), "home");
  });

  it("lets signed-in users into the app", () => {
    assert.equal(routeAccess("/tasks", true), "allow");
  });
});
