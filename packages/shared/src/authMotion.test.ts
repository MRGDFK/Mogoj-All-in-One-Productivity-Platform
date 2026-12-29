import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formCompleteness, magnetOffset, quadrantLight, QUADRANTS } from "./authMotion";
import { loginSchema, registerSchema } from "./schemas/auth.schema";

const rect = { left: 100, top: 100, width: 300, height: 40 };
const centre = { x: 250, y: 120 };

describe("magnetOffset", () => {
  it("rests when the pointer is at the centre or out of reach", () => {
    assert.deepEqual(magnetOffset(centre, rect), { x: 0, y: 0 });
    assert.deepEqual(magnetOffset({ x: 250, y: 400 }, rect), { x: 0, y: 0 });
  });

  it("pulls towards the pointer on both axes", () => {
    const o = magnetOffset({ x: 380, y: 135 }, rect);
    assert.ok(o.x > 0 && o.y > 0);
    const back = magnetOffset({ x: 120, y: 105 }, rect);
    assert.ok(back.x < 0 && back.y < 0);
  });

  it("never pulls past its limit", () => {
    for (let x = 60; x <= 440; x += 5) {
      for (let y = 60; y <= 180; y += 5) {
        const o = magnetOffset({ x, y }, rect, { reach: 28, maxX: 10, maxY: 6 });
        assert.ok(Math.abs(o.x) <= 10 && Math.abs(o.y) <= 6, `${x},${y} → ${o.x},${o.y}`);
      }
    }
  });

  it("starts from nothing at the edge of its reach, so the button does not jump", () => {
    const o = magnetOffset({ x: 250, y: 100 - 27.9 }, rect, { reach: 28, maxX: 10, maxY: 6 });
    assert.ok(Math.abs(o.y) < 0.1);
  });

  it("the button stays under a pointer that is on it", () => {
    for (let x = 100; x <= 400; x += 10) {
      for (const y of [100, 110, 130, 140]) {
        const o = magnetOffset({ x, y }, rect);
        assert.ok(x >= rect.left + Math.min(o.x, 0) && x <= rect.left + rect.width + Math.max(o.x, 0));
        assert.ok(Math.sign(o.x) === 0 || Math.sign(o.x) === Math.sign(x - centre.x));
        assert.ok(Math.sign(o.y) === 0 || Math.sign(o.y) === Math.sign(y - centre.y));
      }
    }
  });

  it("ignores an element that has no size yet", () => {
    assert.deepEqual(magnetOffset({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 0 }), { x: 0, y: 0 });
  });
});

describe("formCompleteness", () => {
  it("counts the fields the real schema accepts", () => {
    assert.equal(formCompleteness(loginSchema, { email: "", password: "" }), 0);
    assert.equal(formCompleteness(loginSchema, { email: "a@b.co", password: "" }), 0.5);
    assert.equal(formCompleteness(loginSchema, { email: "a@b.co", password: "x" }), 1);
  });

  it("a password that breaks the rules does not count on sign-up", () => {
    const values = { name: "Eve", email: "a@b.co", password: "short" };
    assert.equal(formCompleteness(registerSchema, values), 2 / 3);
    assert.equal(formCompleteness(registerSchema, { ...values, password: "Long enough!" }), 1);
  });
});

describe("quadrantLight", () => {
  it("lights the quadrant the pointer is in, and leaves the opposite one dark", () => {
    assert.equal(quadrantLight({ x: -1, y: -1 }, QUADRANTS.projects), 1);
    assert.equal(quadrantLight({ x: -1, y: -1 }, QUADRANTS.archive), 0);
    assert.equal(quadrantLight({ x: 1, y: -1 }, QUADRANTS.areas), 1);
    assert.equal(quadrantLight({ x: 0, y: 0 }, QUADRANTS.resources), 0);
  });
});
