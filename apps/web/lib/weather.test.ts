// Run: pnpm --filter @mogoj/api exec tsx --test "<abs path to this file>"
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cloudPlan, dayPhase, feelBand, formatTemp, parseWeatherPreview, roundCoord, seasonFor, vibe, weatherLabel, weatherScene } from "./weather";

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

describe("seasonFor", () => {
  it("uses the tropical pattern near the equator (Dhaka)", () => {
    const dhaka = 23.8;
    assert.equal(seasonFor(12, dhaka), "cool");
    assert.equal(seasonFor(2, dhaka), "cool");
    assert.equal(seasonFor(4, dhaka), "hot");
    assert.equal(seasonFor(7, dhaka), "monsoon");
    assert.equal(seasonFor(10, dhaka), "autumn");
  });
  it("follows the meteorological seasons in the north", () => {
    assert.equal(seasonFor(1, 51.5), "winter");
    assert.equal(seasonFor(4, 51.5), "spring");
    assert.equal(seasonFor(7, 51.5), "summer");
    assert.equal(seasonFor(10, 51.5), "autumn");
  });
  it("flips them in the south", () => {
    assert.equal(seasonFor(1, -33.9), "summer");
    assert.equal(seasonFor(7, -33.9), "winter");
    assert.equal(seasonFor(10, -33.9), "spring");
  });
});

describe("feelBand", () => {
  it("bands the feels-like temperature", () => {
    assert.equal(feelBand(5), "cold");
    assert.equal(feelBand(14), "cool");
    assert.equal(feelBand(25), "mild");
    assert.equal(feelBand(30), "warm");
    assert.equal(feelBand(36), "hot");
  });
});

describe("cloudPlan", () => {
  it("gives a sunny sky a few thin streaks and at most a puff", () => {
    const plan = cloudPlan("clear", 10, 8);
    assert.equal(plan.streaks, 2);
    assert.ok(plan.puffs <= 1);
  });
  it("scales puffs with cloud cover, up to five", () => {
    assert.equal(cloudPlan("cloudy", 100, 8).puffs, 5);
    assert.equal(cloudPlan("partly", 40, 8).puffs, 2);
  });
  it("falls back to the scene when cover is unknown", () => {
    assert.ok(cloudPlan("cloudy", undefined, undefined).puffs >= 4);
    assert.equal(cloudPlan("clear", undefined, undefined).puffs, 0);
  });
  it("drifts faster in more wind, never faster than 12s a cycle", () => {
    assert.ok(cloudPlan("partly", 40, 30).drift < cloudPlan("partly", 40, 5).drift);
    assert.ok(cloudPlan("partly", 40, 500).drift >= 12);
  });
  it("keeps clouds visible but faint", () => {
    const { opacity } = cloudPlan("partly", 50, 8);
    assert.ok(opacity >= 0.22 && opacity <= 0.42);
  });
  it("draws no puffs in fog", () => {
    assert.equal(cloudPlan("fog", 100, 3).puffs, 0);
  });
});

describe("vibe", () => {
  it("is soft mist on a mild cool-season day (Dhaka in December)", () => {
    assert.deepEqual(vibe("cool", "mild"), { haze: 0.5, sun: "soft", accent: "mist" });
  });
  it("picks one accent per season", () => {
    assert.equal(vibe("autumn", "cool").accent, "leaves");
    assert.equal(vibe("spring", "mild").accent, "petals");
    assert.equal(vibe("hot", "hot").accent, "shimmer");
    assert.equal(vibe("monsoon", "warm").accent, "heavy");
    assert.equal(vibe("winter", "cold").accent, "mist");
  });
  it("only shimmers in a temperate summer when it is actually warm", () => {
    assert.equal(vibe("summer", "mild").accent, null);
    assert.equal(vibe("summer", "hot").accent, "shimmer");
  });
  it("tones the sun by how warm it feels", () => {
    assert.equal(vibe("summer", "warm").sun, "bright");
    assert.equal(vibe("summer", "hot").sun, "hot");
  });
});

describe("parseWeatherPreview extras", () => {
  it("reads cloud cover, feels-like, month and latitude", () => {
    assert.deepEqual(parseWeatherPreview("?weather=clear&hour=14&cover=12&temp=24&month=12&lat=23.8"), {
      scene: "clear",
      hour: 14,
      isDay: true,
      cover: 12,
      apparent: 24,
      month: 12,
      lat: 23.8,
    });
  });
  it("drops bad extras but keeps the rest", () => {
    assert.deepEqual(parseWeatherPreview("?weather=clear&hour=14&cover=999&month=13&lat=abc"), { scene: "clear", hour: 14, isDay: true });
  });
});
