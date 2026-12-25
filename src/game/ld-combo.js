// Pure tactical combo plans & deterministic picker for classic Lien Dau (10 factions).

const freezePlan = (plan) => Object.freeze({
  open: Object.freeze(plan.open),
  secondary: Object.freeze(plan.secondary),
  buff: Object.freeze(plan.buff),
  mode: plan.mode,
});

// Unsupported by engine (excluded from buff/open): 713 Ngu Tuyet An (hide), 710 Me Anh Tung (blink).
export const LD_COMBOS = Object.freeze({
  shaolin: freezePlan({
    open: [20, 19],
    secondary: [321, 318, 319, 271, 11],
    buff: [15, 16, 21, 273],
    mode: "pressure",
  }),
  tianwang: freezePlan({
    open: [41, 35],
    secondary: [323, 322, 325, 32, 324, 37, 31],
    buff: [33, 42, 36],
    mode: "pressure",
  }),
  tangmen: freezePlan({
    open: [249, 351, 349, 345, 303, 50],
    secondary: [339, 302, 342, 58, 341, 54, 47, 45],
    buff: [48],
    mode: "range",
  }),
  wudu: freezePlan({
    open: [390, 72, 356, 73],
    secondary: [353, 355, 71, 74, 68, 384],
    buff: [75, 66],
    mode: "poison",
  }),
  emei: freezePlan({
    open: [380, 82],
    secondary: [328, 88, 385, 91],
    buff: [252, 86, 92, 93, 89, 282, 332],
    mode: "range",
  }),
  cuiyan: freezePlan({
    open: [108, 113, 111],
    secondary: [337, 336, 105],
    buff: [114, 109, 100, 269],
    mode: "range",
  }),
  gaibang: freezePlan({
    open: [128, 125],
    secondary: [357, 359],
    buff: [360, 130, 277, 274, 124, 129],
    mode: "range",
  }),
  tianren: freezePlan({
    open: [391, 364, 143, 140],
    secondary: [362, 361, 148, 142, 138, 141],
    buff: [150],
    mode: "pressure",
  }),
  wudang: freezePlan({
    open: [165, 267, 164],
    secondary: [365, 368, 158],
    buff: [157, 166, 160, 159],
    mode: "range",
  }),
  kunlun: freezePlan({
    open: [181, 175, 174, 394],
    secondary: [375, 372, 182, 176, 172],
    buff: [275, 173, 178],
    mode: "range",
  }),
});

const firstReady = (list, ready) => {
  if (!Array.isArray(list)) return null;
  for (let i = 0; i < list.length; i++) {
    const cand = list[i];
    if (cand && ready(cand)) return cand;
  }
  return null;
};

export function ldComboPick(e, m, t, ready) {
  if (!e || !m || !e.ldKit || typeof ready !== "function") return null;
  const openList = Array.isArray(e.ldKit.open) ? e.ldKit.open : [];
  const secList = Array.isArray(e.ldKit.secondary) ? e.ldKit.secondary : [];
  const st = e.B && e.B.ldCombo;

  if (st && st.target === m && typeof st.until === "number" && t <= st.until) {
    if (st.hit === true) return firstReady(secList, (c) => c.id !== st.id && ready(c));
    return null;
  }

  return firstReady(openList, (c) => secList.some((next) => next && next.id !== c.id) && ready(c));
}
