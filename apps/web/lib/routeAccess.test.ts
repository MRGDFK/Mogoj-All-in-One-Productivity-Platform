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

  it("sends signed-out visitors from the app to login", () => {
    assert.equal(routeAccess("/", false), "login");
    assert.equal(routeAccess("/tasks", false), "login");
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
