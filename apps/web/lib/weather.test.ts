// Run: pnpm --filter @mogoj/api exec tsx --test "<abs path to this file>"
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dayPhase, formatTemp, isStale, parseWeatherPreview, roundCoord, weatherLabel, weatherScene } from "./weather";

describe("weatherScene (WMO weather codes)", () => {
  const cases: [number, string][] = [
    [0, "clear"], [1, "clear"], [2, "partly"], [3, "cloudy"],
    [45, "fog"], [48, "fog"],
    [51, "drizzle"], [55, "drizzle"], [57, "drizzle"],
    [61, "rain"], [65, "rain"], [67, "rain"], [80, "rain"], [82, "rain"],
    [71, "snow"], [77, "snow"], [85, "snow"], [86, "snow"],
    [95, "storm"], [96, "storm"], [99, "storm"],
  ];
  for (const [code, scene] of cases) {
    it(`code ${code} is ${scene}`, () => assert.equal(weatherScene(code), scene));
  }
  it("falls back to cloudy for an unknown code", () => {
    assert.equal(weatherScene(42), "cloudy");
  });
});

describe("weatherLabel", () => {
  it("says Sunny by day and Clear at night for code 0", () => {
    assert.equal(weatherLabel(0, true), "Sunny");
    assert.equal(weatherLabel(0, false), "Clear");
  });
  it("names intensities", () => {
    assert.equal(weatherLabel(61, true), "Light rain");
    assert.equal(weatherLabel(65, true), "Heavy rain");
    assert.equal(weatherLabel(95, false), "Thunderstorm");
    assert.equal(weatherLabel(3, true), "Overcast");
  });
  it("has a label for an unknown code", () => {
    assert.equal(weatherLabel(42, true), "Cloudy");
  });
});

describe("dayPhase", () => {
  it("splits the day into dawn 5–7, day 8–16, dusk 17–19, night 20–4", () => {
    const at = (h: number) => dayPhase(h);
    assert.deepEqual([4, 5, 7, 8, 16, 17, 19, 20, 0].map(at), ["night", "dawn", "dawn", "day", "day", "dusk", "dusk", "night", "night"]);
  });
});

describe("formatTemp", () => {
  it("rounds to whole degrees Celsius", () => {
    assert.equal(formatTemp(23.6), "24°C");
    assert.equal(formatTemp(-3.4), "-3°C");
  });
  it("never shows -0", () => {
    assert.equal(formatTemp(-0.4), "0°C");
  });
});

describe("roundCoord", () => {
  it("rounds to 2 decimals (about 1 km)", () => {
    assert.equal(roundCoord(23.81034), 23.81);
    assert.equal(roundCoord(-0.125678), -0.13);
  });
});

describe("isStale", () => {
  const now = 1_000_000_000;
  it("is fresh under 30 minutes and stale from 30 minutes", () => {
    assert.equal(isStale(now - 29 * 60_000, now), false);
    assert.equal(isStale(now - 30 * 60_000, now), true);
  });
});

describe("parseWeatherPreview (dev-only switch)", () => {
  it("reads a scene and an hour", () => {
    assert.deepEqual(parseWeatherPreview("?weather=rain&hour=10"), { scene: "rain", hour: 10, isDay: true });
  });
  it("treats night hours as not day", () => {
    assert.deepEqual(parseWeatherPreview("?weather=clear&hour=22"), { scene: "clear", hour: 22, isDay: false });
  });
  it("allows an hour alone (time-of-day gradient only)", () => {
    assert.deepEqual(parseWeatherPreview("?hour=6"), { scene: null, hour: 6, isDay: true });
  });
  it("ignores unknown scenes and bad hours, and is null with nothing to preview", () => {
    assert.equal(parseWeatherPreview("?weather=tornado&hour=25"), null);
    assert.equal(parseWeatherPreview(""), null);
  });
});
