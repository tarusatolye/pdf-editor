import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRustReencoder } from './optimize-resim-rust.js';

const args = { kind: 'jpeg', data: new Uint8Array([1, 2, 3]), width: 10, height: 8, channels: 3, targetWidth: 5, targetHeight: 4, quality: 0.65 };
const fb = async () => ({ bytes: new Uint8Array([9]), width: 5, height: 4, channels: 3 });

function reply(w, h, c, body) {
  const out = new Uint8Array(12 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, w, true); dv.setUint32(4, h, true); dv.setUint32(8, c, true);
  out.set(body, 12);
  return out.buffer;
}

test('Rust yolu: rauw gövde + başlıklar gider, yanıt çözülür', async () => {
  const calls = [];
  const core = { invoke: async (cmd, body, opt) => { calls.push([cmd, body, opt]); return cmd === 'optimize_reencode_available' ? true : reply(5, 4, 1, new Uint8Array([7, 7])); } };
  const r = await makeRustReencoder({ core, fallback: fb })(args);
  assert.deepEqual([r.width, r.height, r.channels, [...r.bytes]], [5, 4, 1, [7, 7]]);
  const [, body, opt] = calls[1];
  assert.ok(body instanceof Uint8Array);
  assert.equal(opt.headers['x-opds-quality'], '0.65');
  assert.equal(opt.headers['x-opds-target-width'], '5');
});

test('çekirdek yok ya da komut kapalı: yedek kodlayıcı', async () => {
  assert.deepEqual([...(await makeRustReencoder({ core: null, fallback: fb })(args)).bytes], [9]);
  const off = { invoke: async () => false };
  assert.deepEqual([...(await makeRustReencoder({ core: off, fallback: fb })(args)).bytes], [9]);
});

test('Rust hatası: o resim yedeğe düşer, sonraki resim yine Rust dener; komut yoksa kalıcı kapanır', async () => {
  let n = 0;
  const core = { invoke: async (cmd) => { if (cmd === 'optimize_reencode_available') return true; n++; throw new Error('jpeg decode: x'); } };
  const f = makeRustReencoder({ core, fallback: fb });
  await f(args); await f(args);
  assert.equal(n, 2);
  let m = 0;
  const missing = { invoke: async (cmd) => { if (cmd === 'optimize_reencode_available') return true; m++; throw new Error('Command optimize_reencode_image not found'); } };
  const g = makeRustReencoder({ core: missing, fallback: fb });
  await g(args); await g(args);
  assert.equal(m, 1);
});
