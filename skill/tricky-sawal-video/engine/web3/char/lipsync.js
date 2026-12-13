// lipsync.js - mouth shapes that follow the words being said (not a random flap).
// A line's text (Devanagari Hindi / Nepali, or Latin / romanised) is split into syllables and sounds; each sound has a mouth SHAPE
// (viseme) and a share of the time; the line's frames are spread over them; shapes blend into each other (co-articulation: the lips
// start the next shape before the current sound ends); m / b / p close the lips, f / v put the lower lip under the teeth, o / u round
// them, i / e spread them; word gaps and pauses (, . ? । !) close or relax the mouth. A loudness envelope (if given) scales how open.
//
//   const sched = lipSchedule("नमस्ते बाबा, आउनुहोस्", f0, f1);   sched(f) -> { vis, open, w, round, ... } (mouth params for face.js)
//
// Mouth parameters (all 0..1 unless said): open (jaw / lips apart), w (width x1), round (pursed), teethT / teethB (teeth showing),
// tongue, press (lips pressed together), tuck (lower lip under the upper teeth).
import { clamp, lerp, sm } from "../core/util.js";

export const SHAPES = {
  rest: { open: 0, w: 1, round: 0, teethT: 0, teethB: 0, tongue: 0, press: 0, tuck: 0 },
  mm: { open: 0, w: 0.96, round: 0.05, teethT: 0, teethB: 0, tongue: 0, press: 1, tuck: 0 },
  ff: { open: 0.14, w: 1.02, round: 0, teethT: 1, teethB: 0, tongue: 0, press: 0, tuck: 1 },
  aa: { open: 0.9, w: 1.0, round: 0.08, teethT: 0.55, teethB: 0.2, tongue: 0.55, press: 0, tuck: 0 },
  ee: { open: 0.34, w: 1.3, round: 0, teethT: 1, teethB: 0.85, tongue: 0.1, press: 0, tuck: 0 },
  ih: { open: 0.5, w: 1.12, round: 0, teethT: 0.8, teethB: 0.4, tongue: 0.35, press: 0, tuck: 0 },
  oh: { open: 0.66, w: 0.74, round: 0.85, teethT: 0.2, teethB: 0, tongue: 0.3, press: 0, tuck: 0 },
  oo: { open: 0.3, w: 0.55, round: 1, teethT: 0, teethB: 0, tongue: 0, press: 0, tuck: 0 },
  sh: { open: 0.3, w: 0.78, round: 0.6, teethT: 1, teethB: 1, tongue: 0, press: 0, tuck: 0 },
  tt: { open: 0.26, w: 1.05, round: 0, teethT: 0.9, teethB: 0.6, tongue: 0.9, press: 0, tuck: 0 },
  kk: { open: 0.46, w: 1.0, round: 0.05, teethT: 0.5, teethB: 0.3, tongue: 0.45, press: 0, tuck: 0 },
};
const KEYS = Object.keys(SHAPES.rest);
export function mixShape(a, b, t) { const o = {}; for (const k of KEYS) o[k] = lerp(a[k], b[k], t); return o; }

// ---------------------------------------------------------------- text -> sounds
// Devanagari
const DV = {
  vowel: { "अ": "aa", "आ": "aa", "इ": "ih", "ई": "ee", "उ": "oo", "ऊ": "oo", "ऋ": "ih", "ए": "ee", "ऐ": "ee", "ओ": "oh", "औ": "oh", "ॲ": "aa", "ऑ": "oh" },
  sign: { "ा": "aa", "ि": "ih", "ी": "ee", "ु": "oo", "ू": "oo", "ृ": "ih", "े": "ee", "ै": "ee", "ो": "oh", "ौ": "oh", "ॅ": "ee", "ॉ": "oh" },
  cons: (ch) => /[पफबभम]/.test(ch) ? "mm" : /[व]/.test(ch) ? "ff" : /[चछजझशषसञ]/.test(ch) ? "sh" : /[टठडढणतथदधनलरळ]/.test(ch) ? "tt" : /[कखगघङहय]/.test(ch) ? "kk" : null,
};
const LAT = { vowel: { a: "aa", e: "ee", i: "ih", o: "oh", u: "oo", y: "ih" }, cons: (c) => /[mbp]/.test(c) ? "mm" : /[fv]/.test(c) ? "ff" : /[w]/.test(c) ? "oo" : /[sz]/.test(c) ? "sh" : /[cjx]/.test(c) ? "sh" : /[tdnlr]/.test(c) ? "tt" : /[kgqh]/.test(c) ? "kk" : null };

// sounds: [{ s: shape, d: relative duration, gap? }]; a word gap is a short closing, punctuation a longer rest
export function sounds(text) {
  const out = [], push = (s, d) => out.push({ s, d });
  for (const word of String(text).split(/(\s+|[,.!?।॥;:—-]+)/)) {
    if (!word) continue;
    if (/^[,.!?।॥;:—-]+$/.test(word)) { push("rest", 2.6); continue; }
    if (/^\s+$/.test(word)) { push("mm", 0.45); continue; }
    const chars = [...word.normalize("NFC")];
    for (let i = 0; i < chars.length; i++) { const ch = chars[i], lo = ch.toLowerCase();
      if (DV.vowel[ch]) { push(DV.vowel[ch], 1.4); continue; }
      if (DV.sign[ch]) { if (out.length && out[out.length - 1].inh) { out[out.length - 1].s = DV.sign[ch]; out[out.length - 1].inh = false; } else push(DV.sign[ch], 1.4); continue; }
      if (ch === "्") { if (out.length && out[out.length - 1].inh) out.pop(); continue; } // halant: no vowel after the consonant
      if (ch === "ं" || ch === "ँ") { push("mm", 0.5); continue; }
      if (ch === "ः") { push("kk", 0.4); continue; }
      const dc = DV.cons(ch);
      if (dc) { push(dc, dc === "mm" ? 0.7 : 0.55); out.push({ s: "aa", d: 1.2, inh: true }); continue; } // the inherent "a" after a consonant
      if (LAT.vowel[lo]) { const prev = out[out.length - 1]; if (prev && prev.lat && prev.s === LAT.vowel[lo]) { prev.d += 0.5; continue; } out.push({ s: LAT.vowel[lo], d: 1.3, lat: true }); continue; }
      const lc = LAT.cons(lo); if (lc) { push(lc, lc === "mm" ? 0.7 : 0.5); continue; } }
    // the inherent vowel at the end of a Hindi word is not said (schwa deletion): shorten it
    const last = out[out.length - 1]; if (last && last.inh) last.d = 0.5;
  }
  return out;
}

// ---------------------------------------------------------------- schedule over a line's frames
// opts: { env: fn(f) 0..1 loudness or array, lead: frames the lips move ahead of the sound (2), tail: frames to close (3) }
export function lipSchedule(text, f0, f1, o = {}) {
  const S = sounds(text); if (!S.length) return () => ({ vis: "rest", ...SHAPES.rest });
  // leading / trailing closed lips are not stretched by the line's length
  const tot = S.reduce((a, b) => a + b.d, 0), span = Math.max(1, f1 - f0), lead = o.lead ?? 1.5;
  const t0 = []; let acc = 0; for (const x of S) { t0.push(f0 + (acc / tot) * span); acc += x.d; }
  const env = typeof o.env === "function" ? o.env : Array.isArray(o.env) ? (f) => o.env[Math.round(f)] ?? 0 : null;
  return (f) => {
    if (f < f0 - 2 || f > f1 + (o.tail ?? 3)) return { vis: "rest", ...SHAPES.rest };
    const g = f + lead; let i = 0; while (i < S.length - 1 && t0[i + 1] <= g) i++;
    const a = S[i], b = S[i + 1], segEnd = i + 1 < S.length ? t0[i + 1] : f1, segLen = Math.max(0.5, segEnd - t0[i]);
    // hold the shape for most of the sound, blend into the next over its last ~40% (and at least 1.5 frames)
    const u = clamp((g - t0[i]) / segLen), bl = b ? sm(clamp((u - 0.6) / 0.4)) : 0;
    let m = mixShape(SHAPES[a.s], b ? SHAPES[b.s] : SHAPES.rest, bl);
    if (f > f1) m = mixShape(m, SHAPES.rest, clamp((f - f1) / (o.tail ?? 3)));
    if (f < f0) m = mixShape(SHAPES.rest, m, clamp((f - f0 + 2) / 2));
    const loud = env ? clamp(env(f) * 1.4) : 0.85 + 0.15 * Math.sin(f * 0.7);
    m.open *= loud; m.teethT *= clamp(loud + 0.3); m.vis = bl < 0.5 ? a.s : b.s; return m;
  };
}
// a speaker with no text: varied syllables (not a flap) - consonant/vowel pairs from a fixed pseudo-random sequence
export function babbleSchedule(f0, f1, seed = 1, o = {}) {
  const sy = ["ma", "ne", "ko", "ta", "bhi", "ru", "sa", "pa", "ho", "la", "ke", "dhu", "ja", "ni", "ga", "vo"]; let txt = ""; let r = seed * 9301 + 49297;
  const nSyl = Math.max(2, Math.round((f1 - f0) / 6)); for (let i = 0; i < nSyl; i++) { r = (r * 9301 + 49297) % 233280; txt += sy[r % sy.length]; if (r % 4 === 0) txt += " "; }
  return lipSchedule(txt, f0, f1, o);
}
