const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const vm = require('node:vm');
const src = fs.readFileSync(require.resolve('./api.js'), 'utf8');
const helper = src.match(/const chuanHoaIP = [\s\S]+?(?=\nfunction guiJson)/)[0];
const env = { VL_TRUSTED_PROXY_IP: '192.0.2.9' };
const ip = vm.runInNewContext(helper + '\ndiaChi', { net, process: { env } });
const req = (remoteAddress, headers) => ({ socket: { remoteAddress }, headers });
assert.equal(ip(req('::ffff:192.0.2.9', {'x-real-ip':'198.51.100.1'})), '198.51.100.1');
assert.equal(ip(req('192.0.2.9', {'x-real-ip':'2001:db8::1'})), '2001:db8::1');
for (const headers of [{'x-real-ip':'198.51.100.1, 198.51.100.2'}, {'x-real-ip':'not-ip'}, {'x-forwarded-for':'198.51.100.1','cf-connecting-ip':'198.51.100.1'}])
  assert.equal(ip(req('192.0.2.9', headers)), '192.0.2.9');
assert.equal(ip(req('192.0.2.10', {'x-real-ip':'198.51.100.1'})), '192.0.2.10');
delete env.VL_TRUSTED_PROXY_IP;
assert.equal(ip(req('192.0.2.9', {'x-real-ip':'198.51.100.1'})), '192.0.2.9');
console.log('client IP PASS');
