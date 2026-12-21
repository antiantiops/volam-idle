import { lvAttrs, statsOnly, kindOf, isHeal } from "./vocong.js";

const DEFAULT_TICK = 1 / 18;
const MIN_BUFF_SEC = 5;
const BLOCKED_IDS = new Set([713, 716, 738]);

// Stat keys genuinely applied by vocong.js addAttrs (excluding max HP/MP and unsupported hide/immunity).
const SAFE_STAT_KEYS = new Set([
  "attackspeed_v", "attackspeed_yan_v",
  "castspeed_v", "castspeed_yan_v",
  "fastwalkrun_p",
  "physicsres_p", "physicsres_yan_p",
  "coldres_p", "coldres_yan_p",
  "fireres_p", "fireres_yan_p",
  "poisonres_p", "poisonres_yan_p",
  "lightingres_p", "lightingres_yan_p",
  "allres_p", "allres_yan_p",
  "meleedamagereturn_p", "rangedamagereturn_p", "poisondamagereturn_p",
  "adddefense_v", "manashield_p", "dynamicmagicshield_v",
  "fasthitrecover_v", "fasthitrecover_yan_v",
  "freezetimereduce_p", "stuntimereduce_p", "poisontimereduce_p",
  "addphysicsdamage_p", "addphysicsdamage_v", "addphysicsmagic_v",
  "addcolddamage_v", "addcoldmagic_v",
  "addfiredamage_v", "addfiremagic_v",
  "addlightingdamage_v", "addlightingmagic_v",
  "addpoisondamage_v", "addpoisonmagic_v",
  "attackratingenhance_p", "attackratingenhance_v",
  "deadlystrikeenhance_p",
  "coldenhance_p", "fireenhance_p", "lightingenhance_p", "poisonenhance_p",
  "ignoredefense_p", "anti_poisonres_p", "anti_poisonres_yan_p"
]);

/**
 * Extract a timed stat buff definition from a skill catalog entry.
 * @param {object} s - Skill catalog record.
 * @param {number} lv - Skill level (>= 1).
 * @param {number} [tick=1/18] - Seconds per game tick.
 * @param {number} [tpc=0] - Fallback cast cooldown in ticks from vocong metadata.
 * @returns {{attrs: object, dur: number, cost: number, costType: number, cd: number}|null}
 */
export function ldStatBuff(s, lv, tick = DEFAULT_TICK, tpc = 0) {
  if (!s || lv < 1 || BLOCKED_IDS.has(+s.id)) return null;
  if (!(tick > 0)) return null;
  if (s.aura || (s.target && (s.target.enemy || !s.target.self))) return null;
  if (kindOf(s) !== "buff" || isHeal(s, lv)) return null;

  const costType = s.cost ? (s.cost.type || 0) : 0;
  if (costType !== 0 && costType !== 2) return null;

  const raw = lvAttrs(s, lv);
  const filtered = statsOnly(raw);
  const attrs = {};
  let maxFrames = 0;

  for (const [k, v] of Object.entries(filtered)) {
    if (!SAFE_STAT_KEYS.has(k)) continue;
    if (!Array.isArray(v) || typeof v[0] !== "number" || !Number.isFinite(v[0]) || v[0] === 0) continue;
    if (!(v[1] > 0)) continue;
    attrs[k] = v;
    if (v[1] > maxFrames) maxFrames = v[1];
  }

  const dur = maxFrames * tick;
  if (!Object.keys(attrs).length || dur <= MIN_BUFF_SEC) return null;

  const cost = (raw.skill_cost_v && raw.skill_cost_v[0] > 0) ? raw.skill_cost_v[0] : 0;
  const cdFrames = (raw.skill_mintimepercast_v && raw.skill_mintimepercast_v[0] > 0)
    ? raw.skill_mintimepercast_v[0]
    : (tpc > 0 ? tpc : 0);

  return { attrs, dur, cost, costType, cd: cdFrames * tick };
}

/**
 * Purely select an expired, off-cooldown, affordable buff from e.ldBuffs during a safe window.
 * Caller guarantees enemy `m` is visible and `e.ldBuffs` holds `{ id, lv, attrs, dur, cost, cd }` entries.
 * @param {object} e - Bot entity.
 * @param {object} m - Visible enemy entity.
 * @param {number} t - Current game time in seconds.
 * @param {object} [opts]
 * @param {number} [opts.renewLead=0] - Seconds before expiry to allow recast.
 * @param {number} [opts.closeFactor=1.25] - Multiplier on attack range for unsafe close-attack window.
 * @returns {object|null}
 */
export function ldBuffPick(e, m, t, { renewLead = 0, closeFactor = 1.25 } = {}) {
  if (!e || e.hp <= 0 || !m || m.hp <= 0 || !Array.isArray(e.ldBuffs) || !e.ldBuffs.length) return null;
  if (e.act === "attack" || e.act === "hurt" || e.act === "die") return null;
  if (e.B && e.B.pk && e.B.pk.emg) return null;

  const dx = m.x - e.x;
  const dy = (m.y - e.y) * 2;
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist)) return null;

  const range = Math.max((e.tam || 65) + (m.radius || 14), (m.tam || 65) + (e.radius || 14));
  if (m.act === "attack" && dist <= range * closeFactor) return null;

  const buaHet = (e.B && e.B.buaHet) || {};
  const cdMap = (e.p && e.p.cd) || {};
  const mp = e.mp ?? 0;
  const hp = e.hp ?? 0;
  const minHp = Math.max(1, Math.ceil((e.hpMax || hp) * 0.4));

  for (const b of e.ldBuffs) {
    if (!b || b.id == null || (b.heal && hp > (e.hpMax || hp) * 0.55)) continue;
    if ((buaHet[b.id] || 0) > t + renewLead) continue;
    if ((cdMap[b.id] || 0) > t) continue;
    const cost = b.cost || 0;
    const costType = b.costType || 0;
    if (costType === 2) {
      if (hp - cost < minHp) continue;
    } else if (costType === 0) {
      if (mp < cost) continue;
    } else {
      continue;
    }
    return b;
  }

  return null;
}
