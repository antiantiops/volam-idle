"use strict";

const ROSE = { k: "marchCanhHong", rate: 0.01 };
const CHRYSANTHEMUM = { k: "marchCanhCuc", rate: 0.02 };
const BAND_90_ZONES = new Set([225, 226, 227, 224, 340, 75, 322, 321, 144, 124, 93]);
const VN_OFFSET_MS = 7 * 3600 * 1000;

function roiCanhHoa({ bat, dropBat, capTruoc, zone, bacRoi, now }, random = Math.random) {
  if (bat !== true || dropBat !== true) return [];
  if (typeof now !== "number" || !Number.isFinite(now)) return [];
  if (typeof capTruoc !== "number" || !Number.isFinite(capTruoc) || capTruoc < 50) return [];
  if (!Number.isInteger(bacRoi) || bacRoi < 10 || bacRoi > 90 || bacRoi % 10 !== 0) return [];
  if (bacRoi === 90 && !BAND_90_ZONES.has(zone)) return [];

  const vn = new Date(now + VN_OFFSET_MS);
  if (Number.isNaN(vn.getTime()) || vn.getUTCMonth() !== 2) return [];
  const het = Date.UTC(vn.getUTCFullYear(), 3, 1) - VN_OFFSET_MS; // 00:00 Apr 1, UTC+7

  const out = [];
  for (const { k, rate } of [ROSE, CHRYSANTHEMUM]) {
    const r = random();
    if (Number.isFinite(r) && r >= 0 && r < 1 && r < rate) out.push({ k, n: 1, het });
  }
  return out;
}

module.exports = { roiCanhHoa };
