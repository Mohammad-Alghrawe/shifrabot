// Writes the messages the app sends to the robot for a 20-question quiz (msgs.txt), for quiz_sim.cpp.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../../tools/app-files');
global.window = global; global.performance = { now: () => Date.now() };
global.localStorage = { getItem() { return null; }, setItem() {} };
const mk = () => { const e = { appendChild() {}, querySelector() { return e; }, querySelectorAll() { return []; }, style: {}, classList: { add() {}, remove() {}, toggle() {} }, remove() {} }; return e; };
global.document = { createElement: mk, body: { appendChild() {} } };
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js', 'lessons.js', 'quiz-bank.js', 'quiz.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const out = [];
const link = { kind: 'robot', info: { fw: '0.12.0' }, isOpen: () => true, sendJson: o => { out.push(JSON.stringify(o)); return true; }, sendFace() {}, release() {} };
const Q = ShifraBot.Quiz.init({ link, events: { rise() {} }, ide: { active: () => false }, showFace() {} });
Q.start({ source: 'both', count: 20, seed: 5 });
fs.writeFileSync(path.join(__dirname, 'msgs.txt'), out.join('\n') + '\n');   // before stop(): that would add {cmd:'stop'}
Q.stop(true);
console.log(out.length + ' messages, longest ' + Math.max(...out.map(s => s.length)) + ' bytes');
process.exit(0);
