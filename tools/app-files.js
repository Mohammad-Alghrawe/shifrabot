// ShifraBot — where the app's files are, for the Node tests and tools.
//   const { src, APP } = require('../tools/app-files');   src('cc.js') → absolute path of app/js/compiler/cc.js
// Files are found by name anywhere under app/js, so a test lists only names and never breaks when a file moves.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const index = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) {
      if (index[e.name]) throw new Error('two app files named ' + e.name + ': ' + index[e.name] + ', ' + p);
      index[e.name] = p;
    }
  }
})(path.join(APP, 'js'));
function src(name) {
  if (!index[name]) throw new Error('no app file named ' + name);
  return index[name];
}
module.exports = { ROOT, APP, src, files: index };
