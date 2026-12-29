# Tiêu Dao — isolated overlay, not a release

Base: effective Ba Lăng runtime at 3269276, not a clean public checkout. Run in a fresh private staging directory. Set `S` to this scripts directory. Provide `baseline/` with matching game files, `cl/` and `sv/` with authorized settings, client Lua and loose resources. Use decoded `fx/` (raw path hex + extension) or supply `fx.jsonl` from the pack lookup and run `python3 "$S/unpack.py"` with libucl.so.1. No assets included. Requires Python 3, Pillow, iconv and Node 24.

```
python3 "$S/icons.py" .
python3 "$S/levels.py"
python3 "$S/pack.py"
node "$S/books.cjs"
mkdir -p overlay/may-chu overlay/src/game
cp baseline/may-chu/do.js overlay/may-chu/
cp baseline/src/game/vocong.js overlay/src/game/
(cd overlay && patch --fuzz=0 -p1 < "$S/runtime.patch")
```

Use an isolated game copy with overlay merged, disposable data only. From its root run `node - < "$S/server.cjs"`. `combat.js` is a Playwright evaluation expression for a disposable joined character near Ba Lăng training targets; it modifies in-memory stats and forces proc RNG. Not for Live.

Open: special points 1883/2116 have no consistent source for regeneration and cap; 1896 untargetable phase, 1903 state 192 and companion triggers not verified. 1901 Web tier 180 provisional; last duplicate autoreplyskill wins. 1910 uses book marker without XP. Native books 5217/5218 accept level 80, Web uses tier 90. No store additions. Do not publish before resolving discrepancies.
