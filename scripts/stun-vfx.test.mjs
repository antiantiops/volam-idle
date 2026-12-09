import { it } from "node:test";
import assert from "node:assert/strict";
import { installVoCong } from "../src/game/vocong.js";

class World {}
installVoCong(World);

const state = { spr: "stun", n: 10, part: "Head" };
function world(overrides = {}) {
  const draws = [];
  const w = Object.assign(Object.create(World.prototype), {
    time: 1, tk: null, player: { buffs: new Map(), x: 0, y: 0 },
    hero: {}, P: { vc: { st: (id) => id === 50 ? state : null, draw: (...args) => draws.push(args) } },
    riding: () => false, vcBuaNguoi: () => null,
    ...overrides,
  });
  return { w, draws };
}
const entity = (kind, extra = {}) => ({ kind, uid: 0, x: 1, y: 2, hp: 10, alive: true, ...extra });

it("draws animated stun on hero and living mob/bot, only after body", () => {
  for (const e of [entity("hero", { stunUntil: 2 }), entity("mob", { stunUntil: 2 }), entity("other", { tkb: true, act: "idle" })]) {
    const overrides = e.kind === "other" ? { tk: {}, tk: { nguoi: new Map([[e.name, { alive: true, hienChoang: 2 }]]) } } : {};
    const { w, draws } = world(overrides);
    if (e.kind === "other") e.name = "bot";
    if (e.kind === "other") w.tk.nguoi.set(e.name, { alive: true, hienChoang: 2 });
    assert.ok(w.vcStateList(e).includes(50));
    w.vcDrawStates({}, e, true);
    assert.equal(draws.length, 0);
    w.vcDrawStates({}, e, false);
    assert.equal(draws.length, 1);
    assert.equal(draws[0][1], "stun");
    assert.equal(draws[0][5], 0);
    w.time = 1 + 1 / 18;
    w.vcDrawStates({}, e, false);
    assert.notEqual(draws[1][2], draws[0][2]);
  }
});

it("uses strict expiry and excludes dead, immune, hoang-loan-only, and dead actions", () => {
  const cases = [
    [entity("hero", { stunUntil: 1 }), false],
    [entity("hero", { hp: 0, stunUntil: 2 }), false],
    [entity("mob", { stunUntil: 2, mienChoang: true }), false],
    [entity("mob", { alive: false, stunUntil: 2 }), false],
    [entity("mob", { hoangLoanUntil: 2 }), false],
  ];
  for (const [e, expected] of cases) assert.equal(world().w.vcStateList(e).includes(50), expected);
  const { w } = world({ tk: { nguoi: new Map([["foe", { alive: true, hienChoang: 2 }]]) } });
  assert.equal(w.vcStateList(entity("other", { name: "foe", act: "die" })).includes(50), false);
  w.tk.nguoi.get("foe").alive = false;
  assert.equal(w.vcStateList(entity("other", { name: "foe", act: "idle" })).includes(50), false);
});

it("shows locally marked remote stun in Tống Kim only while remote alive; not on clone", () => {
  const remote = { alive: true, hienChoang: 2 };
  const { w } = world({ tk: { nguoi: new Map([["foe", remote]]) } });
  const foe = entity("other", { name: "foe", act: "idle" });
  assert.equal(w.vcStateList(foe).includes(50), true);
  assert.equal(w.vcStateList({ ...foe, pt: true }).includes(50), false);
  remote.alive = false;
  assert.equal(w.vcStateList(foe).includes(50), false);
});
