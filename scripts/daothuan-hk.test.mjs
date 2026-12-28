import assert from 'node:assert/strict';
import { looksOf } from '../src/game/itemdb.js';

const pairs = [ // shield key, blade key, shield skin, blade skin
  ['hk:7817', 'hk:7827', 212, 211],
  ['hk:7837', 'hk:7847', 212, 211],
  ['hk:7857', 'hk:7867', 212, 211],
  ['hk:7877', 'hk:7887', 212, 211],
  ['hk:7897', 'hk:7907', 212, 211],
  ['hk:7917', 'hk:7927', 214, 213],
  ['hk:7937', 'hk:7947', 214, 213],
  ['hk:7957', 'hk:7967', 214, 213],
  ['hk:7977', 'hk:7987', 214, 213],
  ['hk:7997', 'hk:8007', 214, 213],
  ['hk:8017', 'hk:8027', 214, 213],
  ['hk:8037', 'hk:8047', 216, 215],
  ['hk:8057', 'hk:8067', 216, 215],
  ['hk:8077', 'hk:8087', 216, 215],
  ['hk:8097', 'hk:8107', 216, 215],
  ['hk:8117', 'hk:8127', 216, 215],
  ['hk:8137', 'hk:8147', 216, 215],
  ['hk:8157', 'hk:8167', 218, 217],
  ['hk:8734', 'hk:8744', 246, 247],
];

function check(k, skin) {
  for (const rideOff of [false, true]) {
    const hero = { looks: { weapon: 211, horse: 1 }, equip: { Weapon: { k } }, rideOff };
    const expected = { weapon: skin ?? 211, horse: rideOff ? 0 : 1 };
    if (skin !== undefined) expected.weaponSkin = skin;
    assert.deepEqual(looksOf(hero), expected, `${k} rideOff=${rideOff}`);
  }
}

for (const [shield, blade, shieldSkin, bladeSkin] of pairs) {
  check(shield, shieldSkin);
  check(blade, bladeSkin);
}
for (const key of ['meleeweapon:71', 'meleeweapon:81', 'hk:9075', 'hk:9085']) check(key);
