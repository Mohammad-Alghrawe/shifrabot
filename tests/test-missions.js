// ShifraBot — mission tests (Node only): every starter must fail, every solution must pass,
// and typical student mistakes must fail with a useful reason.
//   node tests/test-missions.js        (-v prints every objective)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const M = ShifraBot.Missions, verbose = process.argv.includes('-v');

function check(m, src) {
  const r = M.runHeadless(src, { touches: m.testTouches, sensors: m.sensors ? { battery: m.sensors.battery.value } : null });
  if (r.compileError) return { done: false, compile: r.compileError.message, items: [] };
  const cases = M.hasCases(m) ? M.runCases(m, src) : null;
  return M.evaluate(m, r, cases);
}
function show(res) {
  if (res.compile) return '   compile error: ' + res.compile;
  return res.items.map(i => `   ${i.state === 'ok' ? '✓' : i.state === 'fail' ? '✗' : '·'} ${i.short}${i.why ? ' — ' + i.why : ''}`).join('\n') +
    res.rules.filter(x => !x.ok).map(x => '\n   ⛔ ' + x.text).join('');
}

// typical mistakes: [mission id, description, transform(solution) → code]
const MISTAKES = [
  ['boxes', 'hard-coded 80', s => s.replace('energy = energy + boost;', 'energy = 80;')],
  ['boxes', 'kept 150', s => s.replace('int8_t turn = 100;', 'int8_t turn = 150;')],
  ['battery', '<= 20 edge bug', s => s.replace('battery < 20', 'battery <= 20')],
  ['battery', 'no else', s => s.replace(/\} else \{[\s\S]*?\n    \}/, '}')],
  ['radar', 'x < 100 (off by one)', s => s.replace('x <= 100', 'x < 100')],
  ['radar', 'no sleep', s => s.replace('        sleep_ms(80);\n', '')],
  ['tickle', 'no counter', s => s.replace(/count\+\+;\n.*\n.*message\[1\].*\n/, '')],
  ['dance', 'i <= 6', s => s.replace('i < 6', 'i <= 6')],
  ['dance', 'wrong order', s => s.replace('MOOD_ANNOYED, MOOD_SLEEP', 'MOOD_SLEEP, MOOD_ANNOYED').replace('COLOR_RED, COLOR_PURPLE', 'COLOR_PURPLE, COLOR_RED')],
  ['backup', 'field-by-field restore', s => s.replace('face = backup;', 'face.mood = backup.mood;')],
  ['surgeon', 'uses .mood', s => s.replace('p[16] = MOOD_SURPRISED;', 'face.mood = MOOD_SURPRISED;')],
  ['surgeon', 'wink by value', s => s.replace('void wink(Face *f) {\n    f->effect = FX_WINK_L;', 'void wink(Face f) {\n    f.effect = FX_WINK_L;').replace('wink(&face);', 'wink(face);')],
  ['signals', 'overwrites byte', s => s.replace('face.effect &= ~FX_BLUSH;', 'face.effect = FX_WINK_L;')],
  ['overflow', 'uses MOOD_HACKER', s => s.replace('strcpy(face.message, attack);', 'strcpy(face.message, attack);\n    face.mood = MOOD_HACKER;')],
  ['overflow', '16 chars only', s => s.replace('0123456789ABCDEF\\x05', '0123456789ABCDEF')],
  ['overflow', 'unsafe patch', s => s.replace('snprintf(face.message, sizeof(face.message), "%s", attack);', 'strcpy(face.message, attack);')],
];

let fails = 0;
for (const m of M.list) {
  const st = check(m, m.starter), so = check(m, m.solution);
  const ok = !st.done && so.done;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${String(M.list.indexOf(m) + 1).padStart(2)} ${m.title.padEnd(16)} starter ${st.done ? 'PASSES (bad)' : 'fails'} (${st.passed}/${st.total}) · solution ${so.done ? 'passes' : 'FAILS'} (${so.passed}/${so.total})`);
  if (verbose || !ok) { console.log('  starter:\n' + show(st)); console.log('  solution:\n' + show(so)); }
}
console.log('');
for (const [id, what, tf] of MISTAKES) {
  const m = M.byId(id), src = tf(m.solution);
  if (src === m.solution) { console.log('FAIL mistake transform did nothing: ' + id + ' ' + what); fails++; continue; }
  const res = check(m, src);
  const bad = res.items.filter(i => i.state !== 'ok').map(i => i.why || i.short).concat(res.rules.filter(x => !x.ok).map(x => x.text));
  if (res.done) fails++;
  console.log(`${res.done ? 'FAIL' : 'ok  '} ${id.padEnd(9)} ${what.padEnd(24)} → ${res.compile || bad[0]}`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall good');
process.exit(fails ? 1 : 0);
