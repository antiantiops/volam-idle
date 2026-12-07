import assert from "node:assert/strict";
import { skillB } from "./vocong.js";

const db = { 275: { id: 275, style: 3, lv: { lifemax_yan_v: [[700, -1, 0], [14000, -1, 0]], lifemax_yan_p: [[10, -1, 0], [20, -1, 0]] } } };
const calc = (level) => skillB({ skills: level ? { 275: level } : {} }, db, 3).life;
assert.equal(calc(0), 0);
assert.equal(calc(1), 700);
assert.equal(calc(2), 14000);
