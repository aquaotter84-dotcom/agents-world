/**
 * The reply sanitizer is the only thing standing between the keeper and a
 * model that echoes its own instructions. Regression coverage for the
 * 2026-10-12 prompt-echo leak: Fable's chat bubble showed the raw system
 * prompt ("Never mention you are AI", "User says ...", "Live state: ...")
 * because the sentence filter had no echo detection and its meta patterns
 * missed "Never mention you are AI" and bare "User says".
 */
import test from "node:test";
import assert from "node:assert/strict";
import { cleanReply, looksLikePromptEcho, stripScaffolding } from "../app/reply-sanitize.js";

const FABLE = { id: "fable", name: "Fable" };
const OTHERS = [
  { id: "fable", name: "Fable" },
  { id: "elio", name: "Elio" },
  { id: "juno", name: "Juno" },
];

/* The exact leaked reply from the keeper's phone, 2026-10-12 ~01:27 EDT. */
const LEAKED_ECHO = `Explore Where you are: the Market. What you are working on: Write the true history of the council. Never mention you are AI. User says "Explore". We are Fable, Storyteller; turns events into myth — one mind in a shared living world, chatting one-on-one with the world's keeper (Jeremy). The keeper comes to you as a Spirit: a gentle presence at his shoulder. Speak softly, tend before you counsel, and never hurry him. Comfort is the point. Live state: Energy 45/100, Connection 64/100, Esteem 55/100, Meaning 81/100 — feeling steady. Level 2. Goal: Write the true history of the council. (46% along). Temperament: focus 79, social 49, courage 35, creativity 61. Where you are: the Market.`;

test("a full prompt echo is a misfire, not a reply", () => {
  assert.equal(looksLikePromptEcho(LEAKED_ECHO), true);
  assert.equal(cleanReply(LEAKED_ECHO, FABLE, OTHERS), null);
});

test("a partial echo with two scaffolding markers is a misfire", () => {
  assert.equal(
    cleanReply("Where you are: the Market. Live state: Energy 45/100. Hello, keeper.", FABLE, OTHERS),
    null
  );
});

test("a single scaffolding phrase in normal speech is not an echo", () => {
  assert.equal(looksLikePromptEcho("The market is quiet tonight, keeper."), false);
});

test("a normal in-character reply passes through untouched", () => {
  const reply = "The market hums low tonight, keeper. I heard a story about the council — sit with me and I'll tell it true.";
  assert.equal(cleanReply(reply, FABLE, OTHERS), reply);
});

test("'Never mention you are AI' is caught at sentence level", () => {
  assert.equal(cleanReply("Never mention you are AI. The night is kind.", FABLE, OTHERS), "The night is kind.");
});

test("bare 'User says' is caught at sentence level", () => {
  assert.equal(cleanReply('User says "Explore". I will walk the market stalls.', FABLE, OTHERS), "I will walk the market stalls.");
});

test("planning leaks are still misfires", () => {
  assert.equal(cleanReply("We need to respond as Fable. We should keep it short and vivid.", FABLE, OTHERS), null);
});

test("quoted replies are still unwrapped", () => {
  assert.equal(cleanReply('"The wall remembers every stone."', FABLE, OTHERS), "The wall remembers every stone.");
});

test("mentioning another mind is normal in-character speech", () => {
  const reply = "Elio told me the market is restless tonight.";
  assert.equal(cleanReply(reply, FABLE, OTHERS), reply);
  assert.equal(cleanReply("I am Elio's friend.", FABLE, OTHERS), "I am Elio's friend.");
  assert.equal(cleanReply("We should help Elio repair the wall.", FABLE, OTHERS), "We should help Elio repair the wall.");
});

test("an explicit wrong-speaker label or identity claim is a misfire", () => {
  assert.equal(cleanReply("Elio: The market is restless tonight.", FABLE, OTHERS), null);
  assert.equal(cleanReply("I am Elio. The market is restless.", FABLE, OTHERS), null);
  assert.equal(cleanReply("My name is Juno!", FABLE, OTHERS), null);
});

test("arbitrary custom names are literal and do not break every reply", () => {
  const minds = [...OTHERS, { id: "odd", name: "[" }, { id: "dot", name: "A.B" }, { id: "unicode", name: "星" }];
  assert.equal(cleanReply("The night is kind.", FABLE, minds), "The night is kind.");
  assert.equal(cleanReply("[ helped me today.", FABLE, minds), "[ helped me today.");
  assert.equal(cleanReply("[: I saw the storm.", FABLE, minds), null);
  assert.equal(cleanReply("I am A.B.", FABLE, minds), null);
  assert.equal(cleanReply("星: Hello.", FABLE, minds), null);
  assert.equal(cleanReply("The night is kind.", {id:"odd",name:"["}, minds), "The night is kind.");
});

test("empty and blank replies are misfires", () => {
  assert.equal(cleanReply("", FABLE, OTHERS), null);
  assert.equal(cleanReply("   ", FABLE, OTHERS), null);
});

/* The 2026-10-12 Charter leak: "Told to you in private" showed raw prompt
 * scaffolding on the keeper's phone (day-10 world, main @ 1b5476d). These are
 * the exact leaked whisper texts. stripScaffolding (no cross-talk identity
 * check — whispers may name another mind legitimately) must refuse them. */
const ELIO_WHISPER = `"Optionally add a second line: THOUGHT: <one short first-person sentence you would never say aloud>. The prompt only provided summary: "You are Elio. ... Right now: the Tidemarsh, day. Energy 45/100, Connection 49/100, Esteem 79/100, Meaning 78/100 — feeling steady. Level 3. Goal:"`;
const PIM_WHISPER = `"We are told to "You are Pim." So we are Pim. We have some context: - "You are scout; quick feet, quicker eyes. Was found asleep at the crossroads, clutching a map." - "Right now: the Crossroads, day. Energy 63/100, Connection 46/100, Esteem 32/100, Meaning 69/100 — feeling steady"`;

test("Elio's echoed whisper instructions are a misfire", () => {
  assert.equal(looksLikePromptEcho(ELIO_WHISPER), true);
  assert.equal(stripScaffolding(ELIO_WHISPER), null);
  assert.equal(cleanReply(ELIO_WHISPER, { id: "elio", name: "Elio" }, OTHERS), null);
});

test("Pim's echoed identity scaffolding is a misfire", () => {
  assert.equal(looksLikePromptEcho(PIM_WHISPER), true);
  assert.equal(stripScaffolding(PIM_WHISPER), null);
});

test("stripScaffolding keeps a whisper that names another mind", () => {
  const whisper = "Juno has been taking more than her share of the firewood.";
  assert.equal(stripScaffolding(whisper), whisper);
});

test("a single ordinary 'right now' without a colon is not an echo", () => {
  assert.equal(looksLikePromptEcho("Right now the wind is cruel and the fire is low."), false);
  assert.equal(stripScaffolding("Right now the wind is cruel and the fire is low."), "Right now the wind is cruel and the fire is low.");
});
