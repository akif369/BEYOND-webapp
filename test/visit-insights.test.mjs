import test from "node:test";
import assert from "node:assert/strict";
import { visitInsights, duration } from "../lib/visit-insights.ts";

const asOf = "2026-12-13T10:00:00Z";
const scan = (id, start, end = null) => ({ id, checkInAt: start, checkOutAt: end, branch: null });

test("counts local days, splits Monday weeks and merges overlapping scans", () => {
  const first = scan("1", "2026-12-06T17:30:00Z", "2026-12-06T18:00:00Z");
  const data = visitInsights([
    scan("3", "2026-12-06T18:30:00Z"),
    scan("2", "2026-12-06T17:45:00Z", "2026-12-06T18:15:00Z"), first, first,
  ], asOf, 4, false);
  assert.equal(data.start, "2026-11-16");
  assert.equal(data.activeDays, 2);
  assert.equal(data.checkIns, 3);
  assert.equal(data.best, 2);
  assert.equal(data.activeWeeks, 2);
  assert.deepEqual(data.bars.map(bar => bar.count), [0, 0, 1, 1]);
  assert.deepEqual(data.weeklyVisits.slice(-2).map(bar => bar.count), [2, 1]);
  assert.equal(data.visitsPerWeek, 3 / 8);
  assert.equal(duration(data.time), "45 min");
  assert.equal(data.days[0].date, "2026-12-07");
});

test("excludes invalid, missing and future times from totals and keeps older history", () => {
  const data = visitInsights([
    scan("1", "2026-12-11T09:00:00Z", "2026-12-11T08:00:00Z"),
    scan("2", "2026-12-13T08:00:00Z"),
    scan("3", "2026-12-13T09:00:00Z", "2026-12-13T11:00:00Z"),
    scan("4", "2026-11-04T08:00:00Z", "2026-11-04T09:00:00Z"),
  ], asOf, 4, true);
  assert.equal(data.time, 0);
  assert.equal(data.best, 1);
  assert.equal(data.days.length, 3);
  assert.equal(data.checkIns, 3);
  assert.equal(data.partial, false);
  assert.equal(data.visitsPerWeek, null, "8 weeks can be incomplete even when 4 weeks are loaded");
});

test("unloaded weeks are unknown and the oldest loaded week can be partial", () => {
  const data = visitInsights([scan("1", "2026-12-06T08:00:00Z")], asOf, 4, true);
  assert.equal(data.partial, true);
  assert.deepEqual(data.bars.map(bar => bar.count), [null, null, 1, 0]);
  assert.equal(data.bars[2].partial, true);
  assert.equal(data.weeklyVisits[0].count, null);
  assert.equal(data.visitsPerWeek, null);
  assert.equal(visitInsights([], asOf, 8, false).activeDays, 0);
});

test("weekly visits average includes eight Monday weeks regardless of the consistency period", () => {
  const counts = [3, 5, 4, 6, 3, 5, 4, 6];
  const visits = counts.flatMap((n, i) => Array.from({ length: n }, (_, j) =>
    scan(i + "-" + j, new Date(Date.UTC(2026, 9, 19 + 7 * i + j, 8)).toISOString())));
  visits.push(scan("older", "2026-10-18T09:00:00Z"), scan("future", "2026-12-13T12:00:00Z"));
  for (const period of [4, 8, 16]) {
    const data = visitInsights(visits, asOf, period, true);
    assert.equal(data.weeklyVisits[0].date, "2026-10-19");
    assert.equal(data.weeklyVisits[7].end, "2026-12-13");
    assert.deepEqual(data.weeklyVisits.map(bar => bar.count), counts);
    assert.equal(data.visitsPerWeek, 4.5);
  }
});
