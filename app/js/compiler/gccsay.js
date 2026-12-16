// ShifraBot — "gcc says": for a ShifraBot compiler message, the message gcc prints for the same mistake.
// ShifraBot's messages are written for beginners; on a real computer the student will read gcc's. Showing both under
// every error teaches the real wording one mistake at a time.
//
//   ShifraBot.GccSays.lookup(e, src, file) → 'main.c:4:5: error: expected \';\' before \'put_nbr\'' | null
//   e = {message, line, col, pos} as made by cc.js; src = the source text (to find the next token); file = name
//
// Each rule: [regex on ShifraBot's message, function(match, ctx) → gcc text (after "error: " / "warning: "), kind,
//             where] — where: 'next' = gcc reports at the next token (a missing ';' shows up one line late).
(function () {
  'use strict';
  var SH = typeof window !== 'undefined' ? (window.ShifraBot = window.ShifraBot || {}) : {};

  // the next token after position pos in src (skips spaces and comments), with its line and column
  function nextToken(src, pos) {
    var i = pos, n = src.length;
    for (;;) {
      while (i < n && /\s/.test(src[i])) i++;
      if (src.substr(i, 2) === '//') { while (i < n && src[i] !== '\n') i++; continue; }
      if (src.substr(i, 2) === '/*') { var j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      break;
    }
    if (i >= n) return null;
    var m = /^([A-Za-z_]\w*|\d\w*|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|->|\+\+|--|<<=?|>>=?|[<>=!&|+\-*\/%^]=|&&|\|\||\S)/.exec(src.slice(i));
    var before = src.slice(0, i), line = before.split('\n').length, col = i - before.lastIndexOf('\n');
    return { text: m ? m[1] : src[i], line: line, col: col };
  }
  function q(s) { return '‘' + s + '’'; }   // gcc's own quotes: ‘x’

  var RULES = [
    [/^Missing ';'/, function (m, c) { return 'expected ' + q(';') + ' before ' + q(c.next ? c.next.text : '}'); }, 'error', 'next'],
    [/^Missing '\}'/, function () { return 'expected declaration or statement at end of input'; }, 'error', 'end'],
    [/^Missing '\)'|^Expected '\)'/, function (m, c) { return 'expected ' + q(')') + ' before ' + q(c.next ? c.next.text : ';'); }, 'error', 'next'],
    [/^'(\w+)' is not declared/, function (m) { return q(m[1]) + ' undeclared (first use in this function)'; }, 'error'],
    [/^There's no function called '(\w+)'/, function (m) { return 'implicit declaration of function ' + q(m[1]) + ' [-Wimplicit-function-declaration]  (then the linker: undefined reference to ' + q(m[1]) + ')'; }, 'warning'],
    [/^Implicit declaration of '(\w+)'/, function (m) { return 'implicit declaration of function ' + q(m[1]) + ' [-Wimplicit-function-declaration]'; }, 'warning'],
    [/^The (?:static )?function '(\w+)' is declared but never written/, function (m) { return 'undefined reference to ' + q(m[1]) + '  (from the linker, ld)'; }, 'error'],
    [/^'(\w+)' is not a type/, function (m) { return 'unknown type name ' + q(m[1]); }, 'error'],
    [/^'(\w+)' is a C keyword, so it can't be/, function (m) { return 'expected identifier or ' + q('(') + ' before ' + q(m[1]); }, 'error'],
    [/^'(\w+)' is already declared/, function (m) { return 'redefinition of ' + q(m[1]); }, 'error'],
    [/^'(\w+)' is declared with two different types|^The function '(\w+)' is declared twice with different types/, function (m) { return 'conflicting types for ' + q(m[1] || m[2]); }, 'error'],
    [/^The function '(\w+)' is written twice/, function (m) { return 'redefinition of ' + q(m[1]); }, 'error'],
    [/^(\w+)\(\) takes (no values|\d+)[^,]*, but you gave (\d+)/, function (m) {
      var want = m[2] === 'no values' ? 0 : +m[2];
      return (+m[3] > want ? 'too many' : 'too few') + ' arguments to function ' + q(m[1]); }, 'error'],
    [/should end with a return statement/, function () { return 'control reaches end of non-void function [-Wreturn-type]'; }, 'warning'],
    [/^'(\w+)' must return a .* value/, function () { return q('return') + ' with no value, in function returning non-void'; }, 'error'],
    [/^'(\w+)' is void, so it can't return a value/, function () { return q('return') + ' with a value, in function returning void'; }, 'warning'],
    [/^This sets .* instead of comparing/, function () { return 'suggest parentheses around assignment used as truth value [-Wparentheses]'; }, 'warning'],
    [/^This comparison does nothing/, function () { return 'statement with no effect [-Wunused-value]'; }, 'warning'],
    [/^This line computes a value but doesn't store it/, function () { return 'statement with no effect [-Wunused-value]'; }, 'warning'],
    [/^There's a ';' right after (if|while|for)/, function (m) { return 'suggest braces around empty body in an ' + q(m[1]) + ' statement [-Wempty-body]'; }, 'warning'],
    [/^%(\w) prints (?:a decimal number|a whole number|text|an address), but .* is (.+)\.$/, function (m) {
      var want = { d: 'int', i: 'int', u: 'unsigned int', x: 'unsigned int', X: 'unsigned int', o: 'unsigned int', c: 'int', s: 'char *', p: 'void *', f: 'double' }[m[1]] || 'int';
      return 'format ' + q('%' + m[1]) + ' expects argument of type ' + q(want) + ', but the argument has type ' + q(m[2]) + ' [-Wformat=]'; }, 'warning'],
    [/has more % codes than values/, function () { return 'format expects a matching argument for every % code [-Wformat=]'; }, 'warning'],
    [/has more values than % codes/, function () { return 'too many arguments for format [-Wformat-extra-args]'; }, 'warning'],
    [/^Can't put a number into a pointer/, function () { return 'initialization makes pointer from integer without a cast [-Wint-conversion]'; }, 'warning'],
    [/^Can't store a pointer/, function () { return 'initialization makes integer from pointer without a cast [-Wint-conversion]'; }, 'warning'],
    [/^The pointer types are different \((.+) → (.+)\)/, function (m) { return 'initialization of ' + q(m[2]) + ' from incompatible pointer type ' + q(m[1]) + ' [-Wincompatible-pointer-types]'; }, 'warning'],
    [/^Comparing a pointer with a number/, function () { return 'comparison between pointer and integer'; }, 'warning'],
    [/^(-?[\d.]+) doesn't fit in (\w[\w ]*) \(.*\), so .* becomes (-?\d+(?:\.\d+)?)/, function (m) { return 'overflow in conversion from ' + q('int') + ' to ' + q(m[2]) + ' changes value from ' + q(m[1]) + ' to ' + q(m[3]) + ' [-Woverflow]'; }, 'warning'],
    [/^'0?(\d+)' isn't a valid number: a number that starts with 0 is octal/, function (m) { var d = /[89]/.exec(m[1]); return 'invalid digit ' + q(d ? d[0] : '8') + ' in octal constant'; }, 'error'],
    [/^This string is never closed/, function () { return 'missing terminating " character'; }, 'error'],
    [/^This character is missing its closing quote/, function () { return "missing terminating ' character"; }, 'error'],
    [/^This comment is never closed/, function () { return 'unterminated comment'; }, 'error'],
    [/^You can only (increase|decrease) \((\+\+|--)\)/, function (m) { return 'lvalue required as ' + (m[1] === 'increase' ? 'increment' : 'decrement') + ' operand'; }, 'error'],
    [/^You can only (assign to|change)/, function () { return 'lvalue required as left operand of assignment'; }, 'error'],
    [/^Arrays can't be changed with '='/, function () { return 'assignment to expression with array type'; }, 'error'],
    [/^Dividing by zero/, function () { return 'division by zero [-Wdiv-by-zero]'; }, 'warning'],
    [/^Operation on '(\w+)' may be undefined/, function (m) { return 'operation on ' + q(m[1]) + ' may be undefined [-Wsequence-point]'; }, 'warning'],
    [/^'(.+)' is a pointer, so use -> instead of '\.'/, function (m) { return q(m[1]) + ' is a pointer; did you mean to use ' + q('->') + '?'; }, 'error'],
    [/^(.+) has no field '(\w+)'/, function (m) { return q(m[1]) + ' has no member named ' + q(m[2]); }, 'error'],
    [/^'break' can only be used/, function () { return 'break statement not within loop or switch'; }, 'error'],
    [/^'continue' can only be used/, function () { return 'continue statement not within a loop'; }, 'error'],
    [/^This 'else' has no 'if' before it/, function () { return q('else') + ' without a previous ' + q('if'); }, 'error'],
    [/^Expected a value here, but found (.+)\.$/, function (m) { return 'expected expression before ' + q(m[1].replace(/^'|'$/g, '')); }, 'error'],
    [/^Your program needs a main\(\) function/, function () { return 'undefined reference to ' + q('main') + '  (from the linker, ld)'; }, 'error'],
    [/: No such file or directory$/, function (m, c) { return c.msg.replace(/^.*?(\S+: No such file or directory)$/, '$1'); }, 'fatal error']
  ];

  function lookup(e, src, file) {
    var msg = e && (e.message || e.msg);
    if (!msg) return null;
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i], m = r[0].exec(msg);
      if (!m) continue;
      var line = e.line || 1, col = e.col || 1, next = null;
      if (src != null && e.pos != null) {
        next = nextToken(src, r[3] === 'next' ? e.pos : e.pos);
        if (r[3] === 'next' && next) { line = next.line; col = next.col; }
      }
      if (r[3] === 'end' && src != null) { line = src.replace(/\s+$/, '').split('\n').length; col = 1; }
      var text = r[1](m, { next: next, msg: msg });
      return (file || 'main.c') + ':' + line + ':' + col + ': ' + r[2] + ': ' + text;
    }
    return null;
  }

  SH.GccSays = { lookup: lookup, RULES: RULES, nextToken: nextToken };
  if (typeof module !== 'undefined') module.exports = SH.GccSays;
})();
