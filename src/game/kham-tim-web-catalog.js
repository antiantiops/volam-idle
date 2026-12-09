const suffixes = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'];
const rawNames = {
  2: 'Khổng Tước Nguyên Thạch',
  3: 'Mật Nguyên Khoáng',
  4: 'Phù Dung Nguyên Thạch',
  5: 'Chu Sa Nguyên Khoáng',
  6: 'Chung Nhũ Nguyên Thạch',
};
const base = () => ({ ic: 'item/script/item_xuanjingkuangshi.png', c: [1, 1], o: 425, ktc: 1, dung: null });
const rawIcons = { 2: 'item/script/item_kongqueshi.png', 3: 'item/script/item_miyinkuang.png', 4: 'item/script/item_furongshi.png', 5: 'item/script/item_zhushakuang.png', 6: 'item/script/item_zhongrushi.png' };
const validSlot = slot => Number.isInteger(slot) && slot >= 1 && slot <= 6;
const validSeries = (slot, series) => slot % 2 === 1 || (Number.isInteger(series) && series >= 0 && series <= 4);

export function rawKey(slot, series) {
  if (!validSlot(slot) || !validSeries(slot, series)) return null;
  if (slot === 1) return 'ms:149';
  return slot % 2 ? `ms:ht-raw:${slot}` : `ms:ht-raw:${slot}:${series}`;
}

export function magicKey(slot, series, key, tier) {
  const oddSeries = slot % 2 ? series == null || Number.isInteger(series) && series >= 0 && series <= 4 : Number.isInteger(series) && series >= 0 && series <= 4;
  if (!validSlot(slot) || !oddSeries || typeof key !== 'string' || !/^[a-z][a-z0-9_]*$/i.test(key) || !Number.isInteger(tier) || tier < 1 || tier > 10) return null;
  return `ms:ht-stone:${slot}:${slot % 2 && series == null ? 'x' : series}:${key}:${tier}`;
}

export function* webOreDefs(rows) {
  const seen = new Set();
  for (const row of rows) {
    const { k, pre, se, lv, w } = row;
    if (typeof k !== 'string' || ![0, 1, 2, 5, 6, 7, 8].some(type => Number(w?.[type]) > 0)) continue;
    if (![0, 1].includes(pre) || !Number.isInteger(lv) || lv < 1 || lv > 10) continue;
    if (pre === 1 ? se !== -1 : !Number.isInteger(se) || se < 0 || se > 4) continue;
    const slots = pre === 1 ? [1, 3, 5] : [2, 4, 6];
    for (const slot of slots) {
      const series = slot % 2 ? null : se;
      const variants = slot % 2 ? [null, 0, 1, 2, 3, 4] : [series];
      for (const stoneSeries of variants) {
        const key = magicKey(slot, stoneSeries, k, lv);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const suffix = stoneSeries == null ? '' : ` · ${suffixes[stoneSeries]}`;
        yield [key, {
          ...base(), ic: slot === 1 ? 'item/script/item_xuantiekuang.png' : rawIcons[slot], n: `Đá ma thuật · Dòng ${slot}${suffix} · Cấp ${lv}`,
          intro: `Dùng để khảm; thuộc tính ${k}.`, htSlot: slot, htSeries: stoneSeries,
          htStat: k, cap: lv,
        }];
      }
    }
  }
}

export function* webRawDefs() {
  for (const slot of [2, 3, 4, 5, 6]) {
    if (!rawNames[slot]) continue;
    if (slot % 2) {
      yield [rawKey(slot), { ...base(), ic: rawIcons[slot], n: rawNames[slot], intro: 'Nguyên liệu đá ma thuật.', htRaw: slot, htSeries: null }];
    } else {
      for (let series = 0; series <= 4; series++) {
        yield [rawKey(slot, series), { ...base(), ic: rawIcons[slot], n: `${rawNames[slot]} · ${suffixes[series]}`, intro: 'Nguyên liệu đá ma thuật.', htRaw: slot, htSeries: series }];
      }
    }
  }
}
