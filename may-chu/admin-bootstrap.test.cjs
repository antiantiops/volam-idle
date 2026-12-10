"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "admin-bootstrap-"));
try {
  process.env.VL_DU_LIEU = root;
  const D = require("./du-lieu.js");
  const { canBootstrap, bootstrap } = require("./admin-bootstrap.cjs");
  const key = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(path.join(root, "khoa-tai-nguyen.txt"), key);
  fs.mkdirSync(path.join(root, "tai-khoan"));
  assert.equal(canBootstrap(D), true);

  const badInput = (ten, mk) => assert.throws(() => bootstrap(D, ten, mk), (e) => e.status === 400);
  badInput("ab", "valid-password");
  badInput("valid_user", "bad");
  assert.equal(fs.existsSync(path.join(root, ".admin-bootstrap.lock")), false);
  assert.deepEqual(fs.readdirSync(path.join(root, "tai-khoan")), []);

  const created = bootstrap(D, "first_admin", "valid-password");
  assert.equal(created.ten, "first_admin");
  assert.equal(created.admin, true);
  assert.equal(D.dungMk(created, "valid-password"), true);
  assert.equal(D.dsTk().length, 1);
  const original = fs.readFileSync(path.join(root, "tai-khoan", "first_admin.json"), "utf8");
  assert.throws(() => bootstrap(D, "second_admin", "another-password"), (e) => e.status === 409);
  assert.equal(D.dsTk().length, 1);
  assert.equal(fs.readFileSync(path.join(root, "tai-khoan", "first_admin.json"), "utf8"), original);

  const keyPath = path.join(root, "khoa-tai-nguyen.txt");
  fs.writeFileSync(keyPath, "0".repeat(63));
  assert.equal(canBootstrap(D), false);
  fs.writeFileSync(keyPath, key);
  fs.writeFileSync(path.join(root, "unexpected-data"), "x");
  assert.equal(canBootstrap(D), false);
  assert.throws(() => bootstrap(D, "third_admin", "another-password"), (e) => e.status === 409);
  console.log("admin bootstrap PASS");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
