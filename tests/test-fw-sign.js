// ShifraBot — signed online firmware updates: the signing tool and the rules the robot uses must agree, every
// changed or foreign manifest must be refused, and no private key may ever be in the repo.
//   node tests/test-fw-sign.js
// The robot's own C code (firmware/ShifraBot/fw_verify.h) is checked against the same manifests by
// firmware/test/fw_verify_test.cpp (sh firmware/test/run.sh). See docs/SECURITY-TESTS.md, part 7.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const R = require('../tools/fw-release.js');

let n = 0, bad = 0;
function check(name, ok, info) { n++; if (!ok) { bad++; console.log('✗ ' + name + (info ? '  ' + info : '')); } }
function throws(name, fn, re) {
  let e = null; try { fn(); } catch (x) { e = x; }
  check(name, e && (!re || re.test(e.message)), e ? e.message : 'did not throw');
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const other = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });

// a fake ESP32 app image: magic 0xE9, chip id at offset 12, FW_VERSION inside
function image(chip, version, size) {
  const b = Buffer.alloc(size || 8192, 0x5A);
  b[0] = 0xE9; b.writeUInt16LE(chip, 12);
  Buffer.from(version + '\0').copy(b, 4000);
  return b;
}

// ---- 1. a good manifest verifies, with and without the file
const bin = image(0, '1.2.0');
const m = R.makeManifest(bin, { board: 'wt32-sc01', version: '1.2.0', notes: 'New faces' }, privateKey);
const json = JSON.stringify(m);
check('signed manifest verifies', (() => { try { R.verifyManifest(json, publicKey, bin); return true; } catch (e) { return false; } })());
check('file name from board and version', m.file === 'shifrabot-fw-wt32-sc01-1.2.0.bin', m.file);
check('signature is DER (what mbedTLS expects)', Buffer.from(m.sig, 'base64')[0] === 0x30);
check('signed text has one field per line', R.signedText(m).split('\n').length === 8, JSON.stringify(R.signedText(m)));

// ---- 2. any change after signing is refused
for (const [field, value] of [['version', '9.9.9'], ['board', 'wt32-sc01-plus'], ['file', 'other.bin'], ['size', m.size + 1],
                              ['sha256', 'a'.repeat(64)], ['notes', 'Totally safe']]) {
  throws('changed ' + field + ' is refused', () => R.verifyManifest(JSON.stringify(Object.assign({}, m, { [field]: value })), publicKey), /signature|bad manifest/);
}
throws('another key is refused', () => R.verifyManifest(json, other.publicKey), /signature/);
throws('missing signature is refused', () => R.verifyManifest(JSON.stringify(Object.assign({}, m, { sig: '' })), publicKey), /signature/);
const flipped = Buffer.from(bin); flipped[5000] ^= 1;
throws('one changed byte in the file is refused', () => R.verifyManifest(json, publicKey, flipped), /sha256/);
throws('a shorter file is refused', () => R.verifyManifest(json, publicKey, bin.subarray(0, bin.length - 1)), /size/);

// ---- 3. fields that could break the signed text cannot be signed at all
const base = { board: 'wt32-sc01', version: '1.2.0' };
throws('notes with a newline', () => R.makeManifest(bin, Object.assign({}, base, { notes: 'a\nb' }), privateKey), /notes/);
throws('notes with a quote', () => R.makeManifest(bin, Object.assign({}, base, { notes: 'say "hi"' }), privateKey), /notes/);
throws('notes too long', () => R.makeManifest(bin, Object.assign({}, base, { notes: 'x'.repeat(64) }), privateKey), /notes/);
throws('version not x.y.z', () => R.makeManifest(bin, Object.assign({}, base, { version: '1.2' }), privateKey), /version/);
throws('board with capitals', () => R.makeManifest(bin, Object.assign({}, base, { board: 'WT32' }), privateKey), /board/);

// ---- 4. the image check catches the usual mistakes
throws('bootloader / merged file (no 0xE9)', () => R.checkImage(Buffer.alloc(8192, 0xFF), 'wt32-sc01', '1.2.0'), /not an ESP32 app image/);
throws('ESP32 image for the Plus board', () => R.checkImage(image(0, '1.2.0'), 'wt32-sc01-plus', '1.2.0'), /chip id/);
throws('ESP32-S3 image for the WT32-SC01', () => R.checkImage(image(9, '1.2.0'), 'wt32-sc01', '1.2.0'), /chip id/);
throws('FW_VERSION not updated', () => R.checkImage(image(0, '1.1.0'), 'wt32-sc01', '1.2.0'), /FW_VERSION/);
throws('too big for the OTA slot', () => R.checkImage(image(0, '1.2.0', R.MAX_SIZE + 1), 'wt32-sc01', '1.2.0'), /too big/);
throws('unknown board', () => R.checkImage(image(0, '1.2.0'), 'esp8266', '1.2.0'), /unknown board/);
check('right image passes', (() => { try { R.checkImage(image(9, '1.2.0'), 'wt32-sc01-plus', '1.2.0'); return true; } catch (e) { return false; } })());

// ---- 5. versions compare as numbers (the robot refuses anything not newer)
check('1.10.0 > 1.9.9', R.compareVersions('1.10.0', '1.9.9') > 0);
check('1.1.0 = 1.1.0', R.compareVersions('1.1.0', '1.1.0') === 0);
check('1.0.9 < 1.1.0', R.compareVersions('1.0.9', '1.1.0') < 0);

// ---- 6. fw_pubkey.h: no key yet, or one valid P-256 public key, and the header round-trips
const hdr = R.pubkeyHeader(publicKey, '2026-12-21');
const tmp = path.join(require('os').tmpdir(), 'shifra-pubkey-test.h');
fs.writeFileSync(tmp, hdr);
check('public key header round-trips', R.keyId(R.readPubkeyFromHeader(tmp)) === R.keyId(publicKey));
fs.unlinkSync(tmp);
const realHdr = path.join(__dirname, '..', 'firmware', 'ShifraBot', 'fw_pubkey.h');
const realKey = R.readPubkeyFromHeader(realHdr);
const hdrText = fs.readFileSync(realHdr, 'utf8');
check('fw_pubkey.h is empty or a P-256 public key', realKey ? realKey.asymmetricKeyDetails.namedCurve === 'prime256v1' : /FW_PUBKEY_PEM\[\] = "";/.test(hdrText));
check('fw_pubkey.h key id matches its key', !realKey || hdrText.includes('"' + R.keyId(realKey) + '"'));

// ---- 7. no private key anywhere in the repo (the signing key lives in ~/.shifrabot/)
const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', '_site', 'dist', 'build']);
const leaks = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.isFile() && !/\.(bin|elf|map|png|jpg|woff2?|ttf|stl)$/i.test(e.name) && fs.statSync(p).size < 4e6) {   // firmware images quote the PEM headers
      const s = fs.readFileSync(p, 'latin1');
      if (/-----BEGIN (EC |ENCRYPTED |RSA |OPENSSH )?PRIVATE KEY-----/.test(s) && !/test-fw-sign\.js$/.test(p)) leaks.push(path.relative(ROOT, p));
    }
  }
})(ROOT);
check('no private key in the repo', !leaks.length, leaks.join(', '));
const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
check('.gitignore keeps keys and dist/ out', /\*\.pem/.test(gi) && /^\/?dist\/?$/m.test(gi), 'add *.pem and dist/');

console.log(bad ? `fw-sign: ${bad} of ${n} FAILED` : `fw-sign: all ${n} checks ok`);
process.exit(bad ? 1 : 0);
