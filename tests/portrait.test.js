import test from "node:test";
import assert from "node:assert/strict";
import { portraitSvg, expressionFor } from "../app/portrait.js";

const mind = (/** @type {string} */ id, /** @type {object} */ extra = {}) => ({ id, color: "#c084fc", class: "Scholar", ...extra });
const attribute = (/** @type {string} */ svg, /** @type {string} */ name) => svg.match(new RegExp(name + '="([^"]+)"'))?.[1];

test("a mind's portrait is byte-identical every time it is drawn", () => {
  assert.equal(portraitSvg(mind("m1")), portraitSvg(mind("m1")));
});

test("forty minds have genuinely different structures, not merely different colours", () => {
  const portraits = new Set();
  const combinations = new Set();
  const faces = new Set();
  const noses = new Set();
  const hair = new Set();
  const marks = new Set();
  for (let i = 0; i < 40; i++) {
    const svg = portraitSvg(mind("m" + i));
    portraits.add(svg);
    combinations.add(attribute(svg, "data-face-variant"));
    faces.add(attribute(svg, "data-face-shape"));
    noses.add(attribute(svg, "data-nose"));
    hair.add(attribute(svg, "data-hair-style"));
    marks.add(attribute(svg, "data-mark"));
    assert.ok(attribute(svg, "data-face-variant"));
    assert.match(svg, /data-nose-element=/);
  }
  assert.ok(portraits.size >= 30, "portraits should vary across minds, got " + portraits.size);
  assert.ok(combinations.size >= 20, "facial structures should vary, got " + combinations.size);
  assert.ok(faces.size >= 3, "jaw and cheek silhouettes vary");
  assert.ok(noses.size >= 2, "noses vary");
  assert.ok(hair.size >= 6, "hair styles vary");
  assert.ok(marks.size >= 4, "freckles, scars, jewelry and beauty marks appear");
});

test("the expression follows the mood", () => {
  assert.equal(expressionFor("warm and at ease"), "smile");
  assert.equal(expressionFor("tired"), "tired");
  assert.equal(expressionFor("restless"), "stern");
  assert.equal(expressionFor("steady"), "flat");
  assert.notEqual(portraitSvg(mind("m1"), "warm"), portraitSvg(mind("m1"), "tired"));
});

test("stern and tired expressions reshape both brows and eyes", () => {
  const ordinary = portraitSvg(mind("m1"), "steady");
  for (const mood of ["tired", "restless"]) {
    const changed = portraitSvg(mind("m1"), mood);
    assert.notEqual(attribute(changed, "data-brow-y"), attribute(ordinary, "data-brow-y"));
    assert.notEqual(attribute(changed, "data-eye-height"), attribute(ordinary, "data-eye-height"));
    assert.match(changed, /data-feature="brows"/);
    assert.match(changed, /data-feature="eyes"/);
  }
});

test("hostile colours and class names cannot break out of the markup", () => {
  const svg = portraitSvg(/** @type {any} */ ({ id: "x", color: '"><script>alert(1)</script>', class: "<b>" }));
  assert.doesNotMatch(svg, /<script|<b>/);
  assert.doesNotMatch(svg, /"><script/);
  assert.match(svg, /<svg/);
});

test("no portrait leaks undefined or NaN", () => {
  for (let i = 0; i < 20; i++) {
    const svg = portraitSvg(/** @type {any} */ (mind("id-" + i, { class: undefined })));
    assert.doesNotMatch(svg, /undefined|NaN|null/);
  }
});
