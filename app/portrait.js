/**
 * Deterministic, offline procedural portraits. Every feature is selected from
 * the mind's id; palettes and validated colours are the only values that reach
 * the markup. No images, random sources, clocks, or keeper text are embedded.
 */

const SKIN = ["#f1d3b8", "#e0b48f", "#c68a62", "#9a6440", "#6b4128"];
const HAIR = ["#1d1a22", "#4a3426", "#8c5a2b", "#d9b36a", "#c9c9d6", "#7a2e3a"];

const FACE_SHAPES = [
  { name: "soft", d: "M38 49 Q39 31 60 30 Q81 31 82 49 L80 67 Q77 82 60 86 Q43 82 40 67Z" },
  { name: "round", d: "M37 52 Q37 31 60 30 Q83 31 83 52 Q84 76 72 83 Q60 91 48 83 Q36 76 37 52Z" },
  { name: "angular", d: "M39 45 Q43 30 60 29 Q77 30 81 45 L79 69 L69 83 L60 87 L51 83 L41 69Z" },
  { name: "long", d: "M40 45 Q43 29 60 28 Q77 29 80 45 L78 70 Q74 87 60 91 Q46 87 42 70Z" }
];

/**
 * Hair has a back layer for volume and a front layer for the fringe.
 * @type {{name:string, back:(c:string)=>string, front:(c:string)=>string}[]}
 */
const HAIR_STYLES = [
  { name: "crop",
    back: c => `<path d="M35 52 Q35 25 60 22 Q85 25 85 52 Q77 37 60 38 Q43 37 35 52Z" fill="${c}"/>`,
    front: () => "" },
  { name: "long",
    back: c => `<path d="M30 59 Q28 24 60 20 Q92 24 90 59 L95 96 L75 86 L70 73 L50 73 L45 86 L25 96Z" fill="${c}"/>`,
    front: c => `<path d="M35 48 Q43 29 62 30 Q76 31 85 47 Q70 39 57 43 Q46 47 35 48Z" fill="${c}"/>` },
  { name: "bun",
    back: c => `<circle cx="60" cy="20" r="11" fill="${c}"/>`,
    front: c => `<path d="M35 51 Q38 29 60 29 Q82 29 85 51 Q73 39 60 42 Q47 39 35 51Z" fill="${c}"/>` },
  { name: "shaved",
    back: () => "",
    front: () => `<path d="M39 45 Q60 29 81 45 Q74 38 60 38 Q46 38 39 45Z" fill="rgba(0,0,0,.18)"/>` },
  { name: "tied-back",
    back: c => `<path d="M80 40 Q99 46 91 72 Q86 62 79 59Z" fill="${c}"/>`,
    front: c => `<path d="M36 49 Q39 28 60 27 Q81 28 84 49 Q70 37 52 40 Q43 44 36 49Z" fill="${c}"/>` },
  { name: "curly",
    back: c => `<path d="M34 56 Q25 43 37 37 Q30 24 45 25 Q51 14 61 23 Q73 14 79 27 Q94 27 87 40 Q97 49 85 58Z" fill="${c}"/>`,
    front: c => `<path d="M35 46 Q39 34 48 37 Q52 27 61 35 Q70 27 75 38 Q84 35 86 48 Q69 40 60 43 Q46 39 35 46Z" fill="${c}"/>` },
  { name: "swept",
    back: c => `<path d="M35 53 Q34 26 61 22 Q84 24 86 50 L80 59 L77 41 Q57 44 35 53Z" fill="${c}"/>`,
    front: c => `<path d="M35 48 Q45 24 76 30 Q84 32 87 43 Q64 34 42 51Z" fill="${c}"/>` }
];

/** @type {{name:string, y:number, draw:(skin:string)=>string}[]} */
const NOSES = [
  { name: "bridge", y: 62, draw: () => `<path d="M60 58 L57 69 Q60 72 64 69" fill="none" stroke="rgba(70,38,30,.48)" stroke-width="1.5" stroke-linecap="round"/>` },
  { name: "soft", y: 63, draw: () => `<path d="M56 68 Q60 71 64 68" fill="none" stroke="rgba(70,38,30,.42)" stroke-width="1.6" stroke-linecap="round"/>` },
  { name: "angled", y: 61, draw: () => `<path d="M62 57 L58 68 L65 70" fill="none" stroke="rgba(70,38,30,.50)" stroke-width="1.5" stroke-linejoin="round"/>` }
];

const BADGE = { Scholar: "S", Warden: "W", Diplomat: "D", Maker: "M", Wanderer: "R", Mystic: "Y" };
const MARKS = ["none", "freckles", "scar", "earring", "beauty"];

/** @param {string} s */
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** @param {string} c */
function safeColor(c) {
  return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(c)) ? String(c) : "#7d7d92";
}

/** @param {string} kind @param {string} skin */
function portraitMark(kind, skin) {
  if (kind === "freckles") return `<g fill="rgba(105,57,39,.48)"><circle cx="47" cy="67" r=".8"/><circle cx="51" cy="69" r=".7"/><circle cx="69" cy="69" r=".7"/><circle cx="73" cy="67" r=".8"/></g>`;
  if (kind === "scar") return `<path d="M73 58 L69 70 M71 62 L74 63 M69 66 L72 67" stroke="rgba(105,57,50,.55)" stroke-width="1.1" stroke-linecap="round"/>`;
  if (kind === "earring") return `<circle cx="84" cy="64" r="3" fill="none" stroke="#d9b36a" stroke-width="1.5"/>`;
  if (kind === "beauty") return `<circle cx="70" cy="75" r="1.2" fill="rgba(60,32,28,.72)"/>`;
  return "";
}

/**
 * @param {string} mood
 * @returns {"smile"|"flat"|"tired"|"stern"}
 */
export function expressionFor(mood) {
  const m = String(mood || "").toLowerCase();
  if (/angry|tense|bitter|wary|cold|sharp|restless|furious|guarded/.test(m)) return "stern";
  if (/tired|weary|sleep|low|sad|lonely|drained|hollow|numb/.test(m)) return "tired";
  if (/warm|happy|content|glad|bright|eager|calm|easy|buoyant|at ease|cheerful/.test(m)) return "smile";
  return "flat";
}

/**
 * @param {{ id: string, color: string, class?: string }} agent
 * @param {string} [mood]
 * @returns {string}
 */
export function portraitSvg(agent, mood = "") {
  const id = String(agent.id);
  const h = hash(id);
  const featurePick = (/** @type {string} */ feature, /** @type {number} */ n) => hash(id + "|" + feature) % n;
  const color = safeColor(agent.color);
  const skin = SKIN[featurePick("skin", SKIN.length)];
  const hair = HAIR[featurePick("hair", HAIR.length)];
  const face = FACE_SHAPES[featurePick("face", FACE_SHAPES.length)];
  const style = HAIR_STYLES[featurePick("style", HAIR_STYLES.length)];
  const nose = NOSES[featurePick("nose", NOSES.length)];
  const mark = MARKS[featurePick("mark", MARKS.length)];
  const build = 45 + featurePick("build", 9);
  const eyeGap = 13 + featurePick("eye-gap", 5);
  const browTilt = featurePick("brow", 3) - 1;
  const expr = expressionFor(mood);
  const rawClass = String(agent.class || "");
  const badge = BADGE[/** @type {keyof typeof BADGE} */ (rawClass)]
    || (/^[A-Za-z0-9]$/.test(rawClass.charAt(0)) ? rawClass.charAt(0).toUpperCase() : "?");
  const bg = `g${h.toString(36)}`;
  const eyeY = 58;
  const eyeHeight = expr === "tired" ? 1.8 : expr === "stern" ? 2.7 : expr === "smile" ? 3.3 : 3.8;
  const eyeWidth = 6 + featurePick("eye-width", 3);
  const browY = expr === "stern" ? 46 : expr === "tired" ? 50 : 49;
  const tilt = expr === "stern" ? 3 : expr === "tired" ? -1 : browTilt;
  const mouth = expr === "smile" ? "M50 78 Q60 86 70 78"
    : expr === "stern" ? "M52 80 L68 80"
    : expr === "tired" ? "M52 81 Q60 78 68 81"
    : "M52 80 Q60 82 68 80";
  const left = 60 - eyeGap, right = 60 + eyeGap;
  const eye = (/** @type {number} */ x) => `<path d="M${x - eyeWidth} ${eyeY} Q${x} ${eyeY - eyeHeight - 1} ${x + eyeWidth} ${eyeY} Q${x} ${eyeY + eyeHeight} ${x - eyeWidth} ${eyeY}Z" fill="#f4eadc" opacity=".92"/><ellipse cx="${x}" cy="${eyeY}" rx="2.5" ry="${eyeHeight}" fill="#1d1a22"/><path d="M${x - eyeWidth} ${eyeY} Q${x} ${eyeY - eyeHeight - 1} ${x + eyeWidth} ${eyeY}" fill="none" stroke="#30242a" stroke-width="1.2"/>`;

  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${badge} portrait" data-face-shape="${face.name}" data-hair-style="${style.name}" data-nose="${nose.name}" data-mark="${mark}" data-expression="${expr}" data-face-variant="${face.name}-${style.name}-${nose.name}-${mark}">
  <defs><radialGradient id="${bg}" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${color}" stop-opacity=".95"/><stop offset="1" stop-color="#0b0b12"/></radialGradient></defs>
  <rect width="120" height="120" fill="url(#${bg})"/>
  <path d="M${60 - build} 120 Q${60 - build} 92 60 90 Q${60 + build} 92 ${60 + build} 120Z" fill="${color}" opacity=".85"/>
  <rect x="53" y="76" width="14" height="19" rx="5" fill="${skin}"/>
  ${style.back(hair)}
  <ellipse cx="37" cy="59" rx="4" ry="7" fill="${skin}"/><ellipse cx="83" cy="59" rx="4" ry="7" fill="${skin}"/>
  <path d="${face.d}" fill="${skin}"/>
  <path d="M42 68 Q47 83 60 86 Q73 83 78 68 Q74 84 60 88 Q46 84 42 68Z" fill="rgba(70,35,35,.08)"/>
  ${style.front(hair)}
  <g data-feature="brows" data-brow-y="${browY}" fill="none" stroke="#1d1a22" stroke-width="2.3" stroke-linecap="round"><path d="M${left - 5} ${browY + tilt} Q${left} ${browY - 1} ${left + 5} ${browY - tilt}"/><path d="M${right - 5} ${browY - tilt} Q${right} ${browY - 1} ${right + 5} ${browY + tilt}"/></g>
  <g data-feature="eyes" data-eye-height="${eyeHeight}">${eye(left)}${eye(right)}</g>
  <g data-nose-element="${nose.name}" data-nose-y="${nose.y}">${nose.draw(skin)}</g>
  ${portraitMark(mark, skin)}
  <path d="${mouth}" fill="none" stroke="#5a2d2d" stroke-width="2.3" stroke-linecap="round"/>
  <circle cx="98" cy="98" r="13" fill="#0b0b12" stroke="${color}" stroke-width="2.5"/>
  <text x="98" y="103" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="700" fill="${color}">${badge}</text>
</svg>`;
}
