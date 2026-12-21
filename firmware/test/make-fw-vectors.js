// Writes test manifests for fw_verify_test.cpp: signed by tools/fw-release.js with a throw-away key, some of them
// broken on purpose. Usage: node make-fw-vectors.js <out dir>   (writes pubkey.pem, vectors.txt)
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const R = require('../../tools/fw-release.js');

const out = process.argv[2] || '/tmp/shifra_fw_vectors';
fs.mkdirSync(out, { recursive: true });
const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const other = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
fs.writeFileSync(path.join(out, 'pubkey.pem'), publicKey.export({ type: 'spki', format: 'pem' }));

const bin = Buffer.alloc(4096, 7); bin[0] = 0xE9;
const sign = (opts, key) => R.makeManifest(bin, Object.assign({ board: 'wt32-sc01', version: '1.2.0' }, opts), key || privateKey);
const resign = (m, key) => { const x = Object.assign({}, m); delete x.sig; x.sig = crypto.sign('sha256', Buffer.from(R.signedText(x)), key || privateKey).toString('base64'); return x; };
const J = m => JSON.stringify(m);
const v = [];
const add = (expect, json, max) => v.push(expect + '\t' + (max || 1966080) + '\t' + json);

const good = sign({ notes: 'Faster quiz, new faces' });
add('FW_OK', J(good));
add('FW_OK', JSON.stringify(good, null, 1).replace(/\n/g, ' '));                       // spaces between fields
add('FW_OK', J(sign({ version: '1.10.0' })));                                           // 1.10.0 > 1.1.0 (not text order)
add('FW_NOT_NEWER', J(sign({ version: '1.1.0' })));                                     // same version again
add('FW_NOT_NEWER', J(sign({ version: '1.0.9' })));                                     // downgrade
add('FW_WRONG_BOARD', J(sign({ board: 'wt32-sc01-plus' })));
add('FW_TOO_BIG', J(good), 2048);
add('FW_BAD_SIG', J(Object.assign({}, good, { version: '9.9.9' })));                    // changed after signing
add('FW_BAD_SIG', J(Object.assign({}, good, { sha256: 'f'.repeat(64) })));
add('FW_BAD_SIG', J(Object.assign({}, good, { size: good.size + 1 })));
add('FW_BAD_SIG', J(Object.assign({}, good, { notes: 'Totally safe' })));
add('FW_BAD_SIG', J(Object.assign({}, good, { file: 'evil.bin' })));
add('FW_BAD_SIG', J(sign({}, other)));                                                  // somebody else's key
add('FW_BAD_SIG', J(Object.assign({}, good, { sig: good.sig.slice(0, -8) + 'AAAAAAA=' })));
add('FW_BAD_JSON', J(Object.assign({}, good, { notes: 'line\nbreak' })));               // \n arrives as a backslash
add('FW_BAD_JSON', J(good).replace('"version"', '"version":"1.2.0","version"'));         // the same key twice
add('FW_BAD_JSON', J(Object.assign({}, good, { format: 2 })));
add('FW_BAD_JSON', J((({ sig, ...x }) => x)(good)));                                    // no signature
add('FW_BAD_JSON', 'not json at all');
add('FW_BAD_FIELD', J(resign(Object.assign({}, good, { version: '1.2' }))));            // signed, but not x.y.z
add('FW_BAD_FIELD', J(resign(Object.assign({}, good, { board: 'WT32' }))));
add('FW_BAD_FIELD', J(resign(Object.assign({}, good, { file: '../boot.bin' }))));
add('FW_BAD_FIELD', J(resign(Object.assign({}, good, { sha256: 'ABC' }))));
add('FW_BAD_FIELD', J(Object.assign({}, good, { sig: '!!!' })));                         // not base64
add('FW_BAD_FIELD', J(resign(Object.assign({}, good, { size: 12 }))));
fs.writeFileSync(path.join(out, 'vectors.txt'), v.join('\n') + '\n');
console.log('fw vectors: ' + v.length + ' in ' + out);
