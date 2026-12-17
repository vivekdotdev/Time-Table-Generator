import assert from "node:assert/strict";
import { test } from "node:test";
import { insertClassItemSchema, type ClassItem } from "../shared/schema";
import {
  autoArrangeClasses, findConflicts, loadTimetable, saveTimetable,
} from "../client/src/lib/timetable-utils";

const example = (fields: Partial<ClassItem> = {}): ClassItem => ({
  id: "a", name: "Math", days: ["Monday"], startTime: "09:00", endTime: "10:00", ...fields,
});

test("rejects blank subjects, reversed times, and hours outside the grid", () => {
  for (const fields of [{name: "  "}, {endTime: "08:00"}, {startTime: "05:30"}, {endTime: "22:01"}]) {
    assert.equal(insertClassItemSchema.safeParse(example(fields)).success, false);
  }
  assert.equal(insertClassItemSchema.safeParse(example({startTime: "06:00", endTime: "22:00"})).success, true);
});

test("adjacent classes and classes on separate days do not overlap", () => {
  assert.equal(findConflicts([example(), example({id: "b", startTime: "10:00", endTime: "11:00"}), example({id: "c", days: ["Tuesday"]})]).length, 0);
});

test("arranges a multi-day class consistently without mutating its original times", () => {
  const subjects = [example({endTime: "12:00"}), example({id: "b", days: ["Monday", "Tuesday"]})];
  const result = autoArrangeClasses(subjects);
  assert.equal(result.conflicts.length, 0);
  assert.equal(findConflicts(result.arranged).length, 0);
  assert.deepEqual(result.arranged.find((item) => item.id === "b")?.days, ["Monday", "Tuesday"]);
  assert.equal(subjects[1].startTime, "09:00");
});

test("flags a class that cannot fit", () => {
  const subjects = [example({startTime:"06:00",endTime:"22:00"}), example({id:"b"})];
  assert.deepEqual(autoArrangeClasses(subjects).conflicts.map((item) => item.id), ["b"]);
});

test("saving an empty timetable overwrites the last class; corrupt storage cannot crash load", () => {
  let saved: string | null = null;
  Object.defineProperty(globalThis, "localStorage", {configurable:true, value:{
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value; },
  }});
  assert.ok(saveTimetable([example()]));
  assert.equal(loadTimetable().classes.length, 1);
  assert.ok(saveTimetable([]));
  assert.deepEqual(loadTimetable().classes, []);
  saved = '{"classes": 12}';
  assert.deepEqual(loadTimetable().classes, []);
});
