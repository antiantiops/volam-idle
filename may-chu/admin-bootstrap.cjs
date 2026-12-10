"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Caller MUST enforce local transport and CSRF; never expose in production.
// Contract: canBootstrap returns false for any unavailable/unsafe state. bootstrap
// throws Error with .status (400 invalid input, 409 unavailable, 500 setup failed).
const MARKER = ".admin-bootstrap.lock";
const TEN_RE = /^[a-z0-9_]{3,20}$/;
const MK_RE = /^[^\x00-\x1f\x7f]{12,128}$/;

function emptyGenuineDir(dir) {
  const s = fs.lstatSync(dir);
  return s.isDirectory() && !s.isSymbolicLink() && fs.readdirSync(dir).length === 0;
}

function inspect(root, allowedMarker = false) {
  const rs = fs.lstatSync(root);
  if (!rs.isDirectory() || rs.isSymbolicLink()) return false;
  const entries = fs.readdirSync(root);
  let sawTk = false;
  for (const name of entries) {
    const full = path.join(root, name);
    // Game startup creates its resource-signing key even on a fresh install.
    if (name === "khoa-tai-nguyen.txt") {
      const key = fs.lstatSync(full);
      if (!key.isFile() || key.size !== 64 || !/^[0-9a-f]{64}$/.test(fs.readFileSync(full, "utf8"))) return false;
      continue;
    }
    if (name === "phong-giu.json") {
      const state = fs.lstatSync(full);
      if (!state.isFile() || state.isSymbolicLink() || state.size > 256) return false;
      let value;
      try { value = JSON.parse(fs.readFileSync(full, "utf8")); } catch { return false; }
      if (!value || typeof value !== "object" || Array.isArray(value)) return false;
      const keys = Object.keys(value);
      if (keys.length !== 2 || !Object.hasOwn(value, "luc") || !Object.hasOwn(value, "va") ||
          !Number.isSafeInteger(value.luc) || value.luc <= 0 || !Array.isArray(value.va) || value.va.length !== 0) return false;
      continue;
    }
    if (allowedMarker && name === MARKER) {
      const ms = fs.lstatSync(full);
      if (!ms.isFile() || ms.isSymbolicLink()) return false;
      continue;
    }
    if (name !== "tai-khoan" || sawTk || !emptyGenuineDir(full)) return false;
    sawTk = true;
  }
  return true;
}

function canBootstrap(D) {
  try { return !!D && typeof D.ROOT === "string" && inspect(D.ROOT); }
  catch { return false; }
}

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  throw err;
}

function bootstrap(D, ten, mk) {
  if (typeof ten !== "string" || !TEN_RE.test(ten) || typeof mk !== "string" || !MK_RE.test(mk))
    fail(400, "Invalid username or password");
  if (!D || typeof D.ROOT !== "string" || typeof D.taoTk !== "function" || !canBootstrap(D))
    fail(409, "Admin bootstrap unavailable");

  const marker = path.join(D.ROOT, MARKER);
  try { fs.writeFileSync(marker, "admin bootstrap reserved\n", { flag: "wx", mode: 0o600 }); }
  catch { fail(409, "Admin bootstrap unavailable"); }

  try {
    if (!inspect(D.ROOT, true)) fail(409, "Admin bootstrap state changed");
    return D.taoTk(ten, mk, true);
  } catch (err) {
    if (err && err.status) throw err;
    fail(500, "Admin bootstrap failed; marker retained for manual recovery");
  }
}

module.exports = { canBootstrap, bootstrap };
