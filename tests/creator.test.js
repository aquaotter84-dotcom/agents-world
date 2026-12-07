import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorld, createKeeperMind, agentById, isProtected, step,
  serializeWorld, deserializeWorld, KEEPER_MIND_CAP_MESSAGE
} from "../engine/index.js";

const spec = (/** @type {object} */ extra = {}) => ({
  name: "Nova",
  class: "Scholar",
  archetype: "The Curious",
  color: "#8b5cf6",
  icon: "✦",
  goalText: "Learn what the old road remembers.",
  homeRegionId: "crossroads",
  ...extra
});

test("a keeper-created mind is a full, protected mind that ticks in its chosen home", () => {
  const world = createWorld({ seed: 810 });
  const beforeTick = world.clock.tick;
  const result = createKeeperMind(world, spec({ homeRegionId: "marsh", archetype: "The Kind" }));
  assert.ok(result.ok, result.ok ? "" : result.reason);
  const agent = result.agent;
  assert.equal(agentById(world, agent.id), agent);
  assert.equal(agent.userCreated, true);
  assert.equal(agent.regionId, "marsh");
  assert.equal(agent.homeRegionId, "marsh");
  assert.equal(isProtected(agent), true);
  assert.ok(agent.needs && agent.drives && agent.relations && agent.memory);
  assert.ok(agent.proposal, "the ordinary proposal path remains available");
  assert.equal(agent.cognition.enabled, true);
  step(world);
  assert.equal(world.clock.tick, beforeTick + 1);
  assert.equal(agentById(world, agent.id)?.retired, false);
});

test("refusals leave no partial mind, event, id draw or RNG change", () => {
  const world = createWorld({ seed: 811 });
  const existingName = world.agents[0].name;
  for (const bad of [
    spec({ name: existingName }),
    spec({ name: "   " }),
    spec({ name: "x".repeat(25) }),
    spec({ goalText: "" }),
    spec({ goalText: "x".repeat(121) }),
    spec({ epithet: "x".repeat(25) }),
    spec({ personality: "x".repeat(281) }),
    spec({ backstory: "x".repeat(281) })
  ]) {
    const before = serializeWorld(world);
    const result = createKeeperMind(world, bad);
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.reason.length > 0, "a plain refusal message is returned");
    assert.equal(serializeWorld(world), before, "a refused creation changes nothing");
  }
});

test("invalid class and region values use the specified safe fallbacks", () => {
  const world = createWorld({ seed: 812 });
  const result = createKeeperMind(world, spec({
    class: "Not a class", archetype: "Not an archetype", homeRegionId: "nowhere"
  }));
  assert.ok(result.ok);
  assert.equal(result.agent.class, "Scholar");
  assert.equal(result.agent.archetype, "The Curious");
  assert.equal(result.agent.regionId, "crossroads");
  assert.equal(result.agent.goal.kind, "uncover");
});

test("a fourth living keeper mind is refused without touching the world", () => {
  const world = createWorld({ seed: 813 });
  for (const name of ["One", "Two", "Three"]) {
    const result = createKeeperMind(world, spec({ name }));
    assert.ok(result.ok);
  }
  const before = serializeWorld(world);
  const fourth = createKeeperMind(world, spec({ name: "Four" }));
  assert.deepEqual(fourth, { ok: false, reason: KEEPER_MIND_CAP_MESSAGE });
  assert.equal(serializeWorld(world), before);

  const retired = world.agents.find(a => a.userCreated);
  assert.ok(retired);
  retired.retired = true;
  const replacement = createKeeperMind(world, spec({ name: "Four" }));
  assert.ok(replacement.ok, "retirement makes room for another keeper mind");
});

test("goal kind defaults by class and custom dream and kind survive verbatim", () => {
  const expected = { Scholar: "uncover", Warden: "protect", Diplomat: "unite", Maker: "build" };
  for (const [className, kind] of Object.entries(expected)) {
    const world = createWorld({ seed: 814 });
    const result = createKeeperMind(world, spec({ class: className, goalKind: "not-a-kind" }));
    assert.ok(result.ok);
    assert.equal(result.agent.goal.kind, kind);
  }
  const world = createWorld({ seed: 815 });
  const words = "  Tender, stubborn, and exactly in the keeper's voice.\n";
  const result = createKeeperMind(world, spec({
    goalText: "Raise a lantern nobody can put out.", goalKind: "master", personality: words
  }));
  assert.ok(result.ok);
  assert.equal(result.agent.goal.text, "Raise a lantern nobody can put out.");
  assert.equal(result.agent.goal.kind, "master");
  assert.equal(result.agent.personality, words);
});

test("a created mind survives snapshot and backup-style JSON round-trips with cognition intact", () => {
  const world = createWorld({ seed: 816 });
  const created = createKeeperMind(world, spec({ homeRegionId: "wall", personality: "Written by the keeper." }));
  assert.ok(created.ok);
  const backup = JSON.stringify(JSON.parse(serializeWorld(world)));
  const restored = deserializeWorld(backup);
  const agent = agentById(restored, created.agent.id);
  assert.ok(agent);
  assert.equal(agent.userCreated, true);
  assert.equal(agent.homeRegionId, "wall");
  assert.equal(agent.personality, "Written by the keeper.");
  assert.equal(agent.cognition.enabled, true);
  assert.ok(Number.isFinite(agent.cognition.nextPlanTick));
});

test("the same seed and creation produce the same id, stats, goal and RNG stream", () => {
  const a = createWorld({ seed: "same-creation" });
  const b = createWorld({ seed: "same-creation" });
  const first = createKeeperMind(a, spec({ class: "Maker", archetype: "The Proud", homeRegionId: "market" }));
  const second = createKeeperMind(b, spec({ class: "Maker", archetype: "The Proud", homeRegionId: "market" }));
  assert.ok(first.ok && second.ok);
  assert.deepEqual(first.agent, second.agent);
  assert.equal(a.rng.state(), b.rng.state());
  assert.equal(serializeWorld(a), serializeWorld(b));
});
