/* Pure reply sanitizer for model-backed chat, thoughts, whispers, and petitions.
 *
 * Reasoning-style models sometimes leak their scaffolding: planning
 * ("We need to respond as..."), cross-talk from other minds, or — the
 * worst case — echoing the system prompt back almost verbatim, so the
 * keeper sees the instructions instead of the mind. This module strips
 * the scaffolding; null means misfire and the caller shows a soft
 * fallback instead of the raw text.
 *
 * cleanReply is for chat (with the cross-talk identity check);
 * stripScaffolding is for any other model-voiced surface — whispers may
 * name another mind legitimately, so the identity check must not run there.
 *
 * No dependencies, no DOM: safe to unit-test in node and to import
 * from the app module.
 */

/* Sentence-level planning/meta patterns. */
const META = /\bwe (?:need to|must|should|will|shall|have to|are to) (?:respond|reply|answer|write (?:a|the) (?:reply|response)|keep (?:it|the reply|the response) (?:short|concise|vivid)|stay in character)\b|provide (one|a) (short|vivid) sentence|example:|in third person|never break character|stay in character|narrat\w* (your|my) reasoning|\bas an ai\b|(never|no) mention.{0,30}\bai\b|(the )?user (says|might|wants)|this is a prompt|comply with policy|disallowed content|it'?s (safe|permissible)|\bwe are told to\b|you would never say aloud|\boptionally add\b|answer with exactly|\bin your own voice\b|reply with (only|these lines)/i;

/* Scaffolding phrases the app itself puts into prompts. A reply carrying
 * two or more of them is the model echoing its instructions, not answering.
 * These track the actual prompt builders in server/prompt.js, so when the
 * prompts change, this list must change with them. */
const ECHO_MARKERS = [
  "where you are:",
  "what you are working on:",
  "live state:",
  "temperament:",
  "never mention you are ai",
  "output only the reply",
  "no preamble, no planning",
  "never narrate your reasoning",
  "reply with only",
  "your current private thought",
  "right now:",
  "your condition:",
  "what you are for:",
  "answer with exactly",
  "optionally add a",
  "you would never say aloud",
  "in your own voice",
  "reply with these lines only",
  "minds living in",
  "we are told to",
  "we have some context",
];

/** True when the text reads like the system prompt echoed back.
 * @param {unknown} text */
export function looksLikePromptEcho(text) {
  const lower = String(text || "").toLowerCase();
  let hits = 0;
  for (const marker of ECHO_MARKERS) {
    if (lower.includes(marker) && ++hits >= 2) return true;
  }
  return false;
}

/**
 * Strip prompt scaffolding from any model-voiced text, without the chat
 * reply's cross-talk identity check. Whispers about another mind name that
 * mind legitimately, so the identity heuristic must not run here.
 * @param {string} text raw model output
 * @returns {string|null} the cleaned text, or null on misfire
 */
export function stripScaffolding(text) {
  let t = String(text || "").trim().replace(/^["“”']+|["“”']+$/g, "").trim();
  if (!t) return null;
  if (looksLikePromptEcho(t)) return null; // the prompt itself, echoed
  const sents = t.split(/(?<=[.!?])\s+/).filter(s => s.trim());
  const kept = sents.filter(s => !META.test(s));
  if (kept.length * 2 < sents.length) return null; // mostly planning — misfire
  t = (kept.length ? kept : sents).join(" ").trim();
  const quoted = t.match(/["“]([^"”]{12,220})["”]/);
  if (quoted) t = quoted[1].trim();
  if (META.test(t)) return null;
  return t || null;
}

/**
 * @param {string} text raw model output
 * @param {{id: string, name: string}} agent the mind being voiced
 * @param {{id: string, name: string}[]} agents other living minds, for cross-talk detection
 * @returns {string|null} the cleaned reply, or null on misfire
 */
export function cleanReply(text, agent, agents = []) {
  const t = stripScaffolding(text);
  if (t == null) return null;
  // Merely mentioning another mind is not impersonation. Only reject an
  // explicit speaker label or an unambiguous first-person identity claim.
  // Compare literal strings: keeper-created names may contain punctuation,
  // regex metacharacters, or non-Latin letters.
  const normalized = t.trim().toLowerCase();
  const ownName = String(agent.name || "").trim().toLowerCase();
  const names = agents
    .filter(m => m.id !== agent.id)
    .map(m => String(m.name || "").trim().toLowerCase())
    .filter(name => name && name !== ownName);
  for (const name of names) {
    if (normalized.startsWith(name + ":")) return null;
    for (const prefix of ["i am ", "i'm ", "i’m ", "my name is "]) {
      const claim = prefix + name;
      if (normalized === claim || [".", "!", "?", ",", ";"].some(mark => normalized.startsWith(claim + mark))) {
        return null;
      }
    }
  }
  return t;
}
