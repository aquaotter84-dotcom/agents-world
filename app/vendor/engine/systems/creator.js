/**
 * Keeper creation: the engine owns the rules; the app only collects the form.
 * Validation finishes before an id, a random draw, an event or an agent is made,
 * so a refused creation leaves the world byte-for-byte untouched.
 */

import { ARCHETYPES, CLASSES, createAgent, createCognitionState } from "../model/agent.js";
import { createMemory } from "../model/memory.js";
import { livingAgents } from "../model/world.js";
import { logEvent } from "../model/events.js";
import { REGIONS } from "../content.js";

export const KEEPER_MIND_CAP = 3;
export const KEEPER_MIND_CAP_MESSAGE = "The world can hold three of yours at once — retire one to make room.";

const GOAL_KINDS = ["uncover", "protect", "unite", "build", "master", "avenge"];
const DEFAULT_GOAL_KIND = { Scholar: "uncover", Warden: "protect", Diplomat: "unite", Maker: "build" };

/** @param {string} value @param {number} max */
function within(value, max) {
  return value.length <= max;
}

/**
 * @param {import("../model/world.js").World} world
 * @param {{name: string, epithet?: string, class: string, archetype: string,
 * personality?: string, backstory?: string, color: string, icon: string,
 * goalText: string, goalKind?: string, homeRegionId?: string}} spec
 * @returns {{ok: true, agent: import("../model/agent.js").Agent}|{ok: false, reason: string}}
 */
export function createKeeperMind(world, spec) {
  const input = spec || /** @type {any} */ ({});
  const living = livingAgents(world);
  if (living.filter(a => a.userCreated).length >= KEEPER_MIND_CAP) {
    return { ok: false, reason: KEEPER_MIND_CAP_MESSAGE };
  }

  const name = String(input.name ?? "").trim();
  if (!name || !within(name, 24)) return { ok: false, reason: "Give them a name between 1 and 24 characters." };
  if (living.some(a => a.name === name)) return { ok: false, reason: "That name already belongs to a living mind." };

  const epithet = String(input.epithet ?? "").trim();
  const backstory = String(input.backstory ?? "").trim();
  const writtenPersonality = String(input.personality ?? "");
  const goalText = String(input.goalText ?? "").trim();
  if (!within(epithet, 24)) return { ok: false, reason: "Keep the epithet to 24 characters or fewer." };
  if (!within(backstory, 280)) return { ok: false, reason: "Keep the backstory to 280 characters or fewer." };
  if (!within(writtenPersonality, 280)) return { ok: false, reason: "Keep your words to 280 characters or fewer." };
  if (!goalText || !within(goalText, 120)) return { ok: false, reason: "Give them a dream between 1 and 120 characters." };

  const className = CLASSES[/** @type {keyof typeof CLASSES} */ (input.class)] ? input.class : "Scholar";
  const archetype = ARCHETYPES[/** @type {keyof typeof ARCHETYPES} */ (input.archetype)]
    ? input.archetype : "The Curious";
  const defaultKind = DEFAULT_GOAL_KIND[/** @type {keyof typeof DEFAULT_GOAL_KIND} */ (className)];
  const requestedKind = String(input.goalKind || "");
  const goalKind = GOAL_KINDS.includes(requestedKind) ? requestedKind : defaultKind;
  const requestedHome = String(input.homeRegionId || "crossroads");
  const homeRegionId = REGIONS.some(r => r.id === requestedHome) ? requestedHome : "crossroads";
  const personality = writtenPersonality.trim()
    ? writtenPersonality
    : archetype.replace(/^The /, "") + " mind. " + className + " by nature." + (backstory ? " " + backstory : "");

  // The same stagger used by the seed pilot and snapshot restoration. Creation
  // does not raise pilotCount or either global moment-budget ceiling.
  const pilotCount = Math.max(1, Math.floor(world.config.cognition.pilotCount));
  const interval = Math.max(1, world.config.cognition.planIntervalTicks);
  const nextPlanTick = 1 + Math.floor(world.agents.length * interval / pilotCount);
  const agent = createAgent({
    id: world.nextId("m"),
    name,
    epithet,
    class: className,
    archetype,
    personality,
    backstory,
    color: String(input.color || "#8b5cf6"),
    icon: (String(input.icon || "").trim() || "✦").slice(0, 2),
    regionId: homeRegionId,
    goalText,
    goalKind
  }, world.rng, world.clock.tick, createMemory(), world.config.progression.levelDivisor);
  agent.userCreated = true;
  agent.homeRegionId = homeRegionId;
  agent.regionId = homeRegionId;
  agent.cognition = createCognitionState(true, nextPlanTick);
  world.agents.push(agent);

  // This is the arrival line the app used before creation moved into the engine.
  logEvent(world, {
    kind: "act",
    agentId: agent.id,
    text: agent.name + " arrived in the world — a " + className + ", " + archetype.toLowerCase() + ".",
    significance: 0.5,
    regionId: agent.regionId
  });
  return { ok: true, agent };
}
