#!/usr/bin/env node
// ShifraBot — signs firmware for online updates (GitHub Releases). No npm packages: Node's own crypto.
//
//   node tools/fw-release.js keygen                      once: makes the signing key (kept OFF the repo)
//   node tools/fw-release.js sign --board wt32-sc01 --bin <ShifraBot.ino.bin> [--notes "..."]
//   node tools/fw-release.js verify dist/shifrabot-fw-wt32-sc01.json
//
// keygen writes the PRIVATE key to ~/.shifrabot/fw-signing-key.pem (outside the repo, optional passphrase) and the
// PUBLIC key to firmware/ShifraBot/fw_pubkey.h, which is compiled into the firmware. A robot installs an online
// update only if its manifest is signed by that key. Whoever has the private key can update every robot: never
// commit it, never put it in GitHub Actions secrets, keep a backup on a USB stick.
//
// sign checks the .bin (ESP32 image, right chip, FW_VERSION inside, fits the 1.9 MB slot), then writes to dist/:
//   shifrabot-fw-<board>-<version>.bin   the firmware
//   shifrabot-fw-<board>.json            the signed manifest
// Upload both to the GitHub Release v<version>. The text that is signed is built exactly like fwSignedText() in
// firmware/ShifraBot/fw_verify.h; tests/test-fw-sign.js and firmware/test/fw_verify_test.cpp check that both agree.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUBKEY_H = path.join(ROOT, 'firmware', 'ShifraBot', 'fw_pubkey.h');
const MAIN_INO = path.join(ROOT, 'firmware', 'ShifraBot', 'ShifraBot.ino');
const DEFAULT_KEY = path.join(os.homedir(), '.shifrabot', 'fw-signing-key.pem');
const BOARDS = { 'wt32-sc01': { chip: 0, name: 'WT32-SC01 (ESP32)' }, 'wt32-sc01-plus': { chip: 9, name: 'WT32-SC01 Plus (ESP32-S3)' } };
const MAX_SIZE = 0x1E0000;   // app slot of "Minimal SPIFFS (1.9MB APP with OTA)"

// ---------------- the rules (same as fw_verify.h) ----------------
function checkFields(m) {
  const err = [];
  if (!/^[a-z0-9-]{1,23}$/.test(m.board)) err.push('board');
  if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(m.version)) err.push('version');
  if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,62}$/.test(m.file)) err.push('file');
  if (!Number.isInteger(m.size) || m.size < 1024 || m.size > 999999999) err.push('size');
  if (!/^[0-9a-f]{64}$/.test(m.sha256)) err.push('sha256');
  if (typeof m.notes !== 'string' || m.notes.length > 63 || !/^[\x20-\x7e]*$/.test(m.notes) || /["\\]/.test(m.notes)) err.push('notes');
  if (err.length) throw new Error('bad manifest field: ' + err.join(', '));
}

function signedText(m) {
  return 'shifrabot-fw/1\n' + m.board + '\n' + m.version + '\n' + m.file + '\n' + m.size + '\n' + m.sha256 + '\n' + m.notes + '\n';
}

function compareVersions(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

function keyId(publicKey) {
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return crypto.createHash('sha256').update(der).digest('hex').slice(0, 8);
}

// the ESP32 image header: magic 0xE9, chip id (uint16 LE) at offset 12
function checkImage(bin, board, version) {
  const b = BOARDS[board];
  if (!b) throw new Error('unknown board "' + board + '" (use ' + Object.keys(BOARDS).join(' or ') + ')');
  if (bin.length < 1024 || bin[0] !== 0xE9) throw new Error('not an ESP32 app image (choose ShifraBot.ino.bin, not bootloader, partitions or merged)');
  const chip = bin.readUInt16LE(12);
  if (chip !== b.chip) throw new Error('this .bin is for chip id ' + chip + ', but ' + b.name + ' needs ' + b.chip + ': wrong board selected in the Arduino IDE?');
  if (bin.length > MAX_SIZE) throw new Error('too big: ' + bin.length + ' bytes, the OTA slot holds ' + MAX_SIZE);
  if (!bin.includes(Buffer.from(version + '\0'))) throw new Error('FW_VERSION "' + version + '" is not inside this .bin: choose ShifraBot.ino.bin, exported after changing FW_VERSION');
}

function makeManifest(bin, opts, privateKey) {
  const m = {
    format: 1,
    board: opts.board,
    version: opts.version,
    file: 'shifrabot-fw-' + opts.board + '-' + opts.version + '.bin',
    size: bin.length,
    sha256: crypto.createHash('sha256').update(bin).digest('hex'),
    notes: opts.notes == null ? 'ShifraBot ' + opts.version : opts.notes,
  };
  checkFields(m);
  m.sig = crypto.sign('sha256', Buffer.from(signedText(m)), privateKey).toString('base64');   // DER, as mbedTLS expects
  return m;
}

// returns the parsed manifest if the signature (and, with bin, the file) is right; throws otherwise
function verifyManifest(json, publicKey, bin) {
  const m = JSON.parse(json);
  if (m.format !== 1) throw new Error('unknown manifest format');
  checkFields(m);
  const ok = crypto.verify('sha256', Buffer.from(signedText(m)), publicKey, Buffer.from(m.sig || '', 'base64'));
  if (!ok) throw new Error('signature does not match this public key');
  if (bin) {
    if (bin.length !== m.size) throw new Error('size differs from the manifest');
    if (crypto.createHash('sha256').update(bin).digest('hex') !== m.sha256) throw new Error('sha256 differs from the manifest');
  }
  return m;
}

function pubkeyHeader(publicKey, date) {
  const pem = publicKey.export({ type: 'spki', format: 'pem' }).trim().split('\n');
  return '// ShifraBot firmware - the PUBLIC key that online updates must be signed with.\n' +
    '// GENERATED by `node tools/fw-release.js keygen` on ' + date + '. Safe to publish; the private key is NOT in the repo.\n' +
    '// A firmware built with this file installs only updates signed by the matching private key.\n' +
    '#pragma once\n' +
    '#define FW_KEY_ID "' + keyId(publicKey) + '"\n' +
    'static const char FW_PUBKEY_PEM[] =\n' + pem.map(l => '  "' + l + '\\n"').join('\n') + ';\n';
}

function readPubkeyFromHeader(file) {
  const s = fs.readFileSync(file || PUBKEY_H, 'utf8');
  const lines = [...s.matchAll(/^\s*"([^"]*)\\n"/gm)].map(x => x[1]);
  if (!lines.length || !lines[0].includes('BEGIN PUBLIC KEY')) return null;
  return crypto.createPublicKey(lines.join('\n') + '\n');
}

function fwVersionInSketch() {
  const m = /#define\s+FW_VERSION\s+"([^"]+)"/.exec(fs.readFileSync(MAIN_INO, 'utf8'));
  return m && m[1];
}

module.exports = { BOARDS, MAX_SIZE, checkFields, signedText, compareVersions, keyId, checkImage, makeManifest,
                   verifyManifest, pubkeyHeader, readPubkeyFromHeader };

// ---------------- command line ----------------
function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2); o[k] = (i + 1 < argv.length && !argv[i + 1].startsWith('--')) ? argv[++i] : true; }
    else o._.push(argv[i]);
  }
  return o;
}

let pipedLines = null;            // passphrases piped in (not a terminal): one per line
function askHidden(question) {   // a passphrase prompt that does not echo
  return new Promise(resolve => {
    const stdin = process.stdin;
    process.stdout.write(question);
    if (!stdin.isTTY) {
      if (pipedLines) { process.stdout.write('\n'); return resolve(pipedLines.shift() || ''); }
      let d = ''; stdin.on('data', c => d += c);
      stdin.on('end', () => { pipedLines = d.replace(/\r/g, '').split('\n'); process.stdout.write('\n'); resolve(pipedLines.shift() || ''); });
      return;
    }
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let s = '';
    const on = ch => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') { stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', on); process.stdout.write('\n'); resolve(s); }
      else if (ch === '\u0003') process.exit(1);
      else if (ch === '\u007f' || ch === '\b') s = s.slice(0, -1);
      else s += ch;
    };
    stdin.on('data', on);
  });
}

async function loadPrivateKey(file) {
  const pem = fs.readFileSync(file, 'utf8');
  if (!pem.includes('ENCRYPTED')) return crypto.createPrivateKey(pem);
  const passphrase = process.env.SHIFRABOT_KEY_PASS || await askHidden('Passphrase of ' + file + ': ');
  try { return crypto.createPrivateKey({ key: pem, passphrase }); }
  catch (e) { throw new Error('wrong passphrase for ' + file); }
}

async function main() {
  const a = args(process.argv.slice(2));
  const cmd = a._[0];
  if (cmd === 'keygen') {
    const keyFile = a.key || DEFAULT_KEY;
    if (fs.existsSync(keyFile)) throw new Error(keyFile + ' exists. A new key means robots with the old firmware can no longer update online: delete it yourself if you are sure.');
    if (path.resolve(keyFile).startsWith(ROOT + path.sep)) throw new Error('the private key must not be inside the repo folder');
    let pass = a['no-passphrase'] ? '' : await askHidden('Passphrase for the private key (empty = none): ');
    if (pass) { const again = await askHidden('Same passphrase again: '); if (again !== pass) throw new Error('the passphrases differ'); }
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const pem = pass ? privateKey.export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: pass })
                     : privateKey.export({ type: 'pkcs8', format: 'pem' });
    fs.mkdirSync(path.dirname(keyFile), { recursive: true });
    fs.writeFileSync(keyFile, pem, { mode: 0o600 });
    fs.writeFileSync(PUBKEY_H, pubkeyHeader(publicKey, new Date().toISOString().slice(0, 10)));
    console.log('private key  ' + keyFile + '   <- back it up (USB stick), never commit it');
    console.log('public key   ' + path.relative(ROOT, PUBKEY_H) + '   key id ' + keyId(publicKey) + '   <- commit this one');
    console.log('Robots need firmware built with this fw_pubkey.h (upload once by wire or local OTA) to accept online updates.');
    return;
  }
  if (cmd === 'sign') {
    const board = a.board, binFile = a.bin;
    if (!board || !binFile) throw new Error('usage: sign --board wt32-sc01|wt32-sc01-plus --bin <ShifraBot.ino.bin> [--notes "text"] [--key file] [--out dist]');
    const version = a.version || fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();
    const sketch = fwVersionInSketch();
    if (sketch !== version) throw new Error('FW_VERSION in ShifraBot.ino is "' + sketch + '" but the release is "' + version + '"');
    const pub = readPubkeyFromHeader();
    if (!pub) throw new Error('firmware/ShifraBot/fw_pubkey.h has no key yet: run keygen first');
    const bin = fs.readFileSync(binFile);
    checkImage(bin, board, version);
    const priv = await loadPrivateKey(a.key || DEFAULT_KEY);
    if (keyId(crypto.createPublicKey(priv)) !== keyId(pub)) throw new Error('this private key does not match fw_pubkey.h');
    const m = makeManifest(bin, { board, version, notes: a.notes }, priv);
    const out = path.resolve(a.out || path.join(ROOT, 'dist'));
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, m.file), bin);
    const json = JSON.stringify(m, null, 1) + '\n';
    fs.writeFileSync(path.join(out, 'shifrabot-fw-' + board + '.json'), json);
    verifyManifest(json, pub, bin);
    console.log('signed  ' + board + ' v' + version + '  ' + bin.length + ' bytes  sha256 ' + m.sha256.slice(0, 16) + '…  key ' + keyId(pub));
    console.log('upload to the release v' + version + ':');
    console.log('  ' + path.join(out, m.file));
    console.log('  ' + path.join(out, 'shifrabot-fw-' + board + '.json'));
    return;
  }
  if (cmd === 'verify') {
    const file = a._[1];
    if (!file) throw new Error('usage: verify <shifrabot-fw-BOARD.json> [file.bin]');
    const json = fs.readFileSync(file, 'utf8');
    const pub = readPubkeyFromHeader();
    if (!pub) throw new Error('fw_pubkey.h has no key');
    const m0 = JSON.parse(json);
    const binFile = a._[2] || path.join(path.dirname(file), m0.file || '');
    const bin = fs.existsSync(binFile) ? fs.readFileSync(binFile) : null;
    const m = verifyManifest(json, pub, bin);
    if (bin) checkImage(bin, m.board, m.version);
    console.log('OK  ' + m.board + ' v' + m.version + (bin ? '  (file checked)' : '  (manifest only)') + '  key ' + keyId(pub));
    return;
  }
  console.log('usage: node tools/fw-release.js keygen | sign --board B --bin F [--notes T] | verify MANIFEST [BIN]');
  process.exitCode = 1;
}

if (require.main === module) main().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
