// ShifraBot — question bank for the Quiz on the robot.
//
// Every question here is SELF-CONTAINED: it can be answered on the robot's screen alone, with no card or code
// next to it. The quiz screen fits a question of up to ~100 letters and answers of up to ~70 letters, but short
// is better on a 3.5" screen: aim for one or two lines per question and one line per answer.
// Use plain ASCII (the robot's fonts have no other characters); quiz.js converts typography anyway.
//
// Shape: { q: question, o: [A, B, C, D], a: index of the right answer in o, u: unit id (lessons.js) }
// The quiz shuffles the answers every time, so the right one is not always at the same place.
//
// The lesson cards' "predict" questions are added too, but only the ones without code on their card
// (the others need the code next to them).
(function () {
  'use strict';
  var SH = window.ShifraBot = window.ShifraBot || {};
  function Q(u, q, o, a) { return { q: q, o: o, a: a, u: u }; }

  var BANK = [
    // ---- hello
    Q('hello', 'Where do the bytes of write(1, ...) go?', ['stdout: the screen', 'stdin: the keyboard', 'stderr: error messages', 'A file named 1'], 0),
    Q('hello', 'How many bytes does write need for "Hi!\\n"?', ['3', '4', '5', '6'], 1),
    Q('hello', 'Which file descriptor is meant for error messages?', ['0', '1', '2', '3'], 2),
    Q('hello', 'What does return (0); at the end of main tell the system?', ['The program had no error', 'The program printed nothing', 'Start the program again', 'Free all the memory'], 0),
    Q('hello', 'How many bytes is "C\\tis\\n"?', ['5', '7', '4', '6'], 0),
    // ---- syntax
    Q('syntax', 'Which of these is NOT a valid variable name?', ['lives2', '_count', '2lives', 'total_score'], 2),
    Q('syntax', 'What value does the literal 010 have in C?', ['10', '8', '2', '16'], 1),
    Q('syntax', 'Which literal is NOT equal to 42?', ['0x2A', '052', '0b101010', '0x42'], 3),
    Q('syntax', 'Are Score and score the same name in C?', ['Yes, C ignores case', 'No, they are two different names', 'Only for globals', 'Only inside functions'], 1),
    Q('syntax', 'Which word can NOT be used as a variable name?', ['level', 'case', 'size', 'value'], 1),
    // ---- robot
    Q('robot', 'How many bytes is ShifraBot\'s struct Face?', ['16', '20', '23', '32'], 2),
    Q('robot', 'At which address does face live in memory?', ['0x0000', '0x1000', '0x8000', '0xFFFF'], 1),
    Q('robot', 'How many letters can face.message show? (it needs a \\0)', ['15', '16', '17', '23'], 0),
    Q('robot', 'What does face.look_x = -60; do?', ['ShifraBot looks left', 'ShifraBot looks right', 'ShifraBot looks down', 'Nothing: it is invalid'], 0),
    Q('robot', 'Which field comes right after message[15] in memory?', ['mood', 'look_x', 'effect', 'brightness'], 0),
    // ---- build
    Q('build', 'Which step handles #include and #define?', ['The preprocessor', 'The linker', 'The loader', 'The CPU'], 0),
    Q('build', 'A function is declared but its body is never written. Which error?', ['A compile error', 'A linker error: undefined reference', 'A runtime error', 'No error at all'], 1),
    Q('build', 'int people = 0; then cookies / people. When does it fail?', ['When compiling', 'When linking', 'While running', 'Never'], 2),
    Q('build', 'What does the flag -Werror do?', ['Every warning becomes an error', 'It hides all warnings', 'It removes errors', 'It prints more output'], 0),
    Q('build', 'write(...) without #include <unistd.h> gives which warning?', ['Implicit declaration', 'Unused variable', 'Missing semicolon', 'Division by zero'], 0),
    // ---- vars
    Q('vars', 'int lives = 3; lives = lives - 1; What is lives now?', ['3', '2', '1', '-1'], 1),
    Q('vars', 'What is in a local int that was never given a value?', ['Always 0', 'Always -1', 'Leftover garbage', 'A compile error'], 2),
    Q('vars', 'What does = do in x = 5; ?', ['Compares x with 5', 'Stores 5 into x', 'Declares a constant', 'Prints x'], 1),
    Q('vars', 'int a = 2; a = a * a + a; What is a?', ['4', '6', '8', '2'], 1),
    // ---- types
    Q('types', 'How many bytes is an int on ShifraBot (ESP32)?', ['1', '2', '4', '8'], 2),
    Q('types', 'What is the biggest value a uint8_t can hold?', ['127', '128', '255', '256'], 2),
    Q('types', 'uint8_t u = 255; u = u + 1; What is u now?', ['256', '0', '255', '-1'], 1),
    Q('types', 'float c = 7 / 2; What does c hold?', ['3.5', '3.0', '4.0', '0.0'], 1),
    Q('types', 'What is the ASCII code of \'A\'?', ['65', '97', '48', '1'], 0),
    // ---- ops
    Q('ops', 'What is 17 % 5?', ['2', '3', '3.4', '12'], 0),
    Q('ops', 'What is 2 + 3 * 4?', ['20', '14', '24', '9'], 1),
    Q('ops', 'int a = 5; int b = a++; What is b?', ['4', '5', '6', '7'], 1),
    Q('ops', 'int a = 5; int c = ++a; What is c?', ['5', '6', '7', '4'], 1),
    Q('ops', 'What is the value of (1 && 0) || 1?', ['0', '1', '2', '-1'], 1),
    Q('ops', 'x = 10; x =- 3; What is x now?', ['7', '13', '-3', '10'], 2),
    // ---- casts
    Q('casts', 'What is (int)2.9?', ['2', '3', '2.9', '0'], 0),
    Q('casts', 'What is (int)-2.9?', ['-3', '-2', '-2.9', '0'], 1),
    Q('casts', 'uint8_t b = 300; What is b?', ['300', '255', '44', '0'], 2),
    Q('casts', 'What is \'7\' - \'0\'?', ['7', '55', '0', '48'], 0),
    Q('casts', 'Is -1 < 1u true in C? (1u is unsigned)', ['Yes: it gives 1', 'No: -1 becomes a huge unsigned', 'It does not compile', 'It crashes'], 1),
    Q('casts', 'What is (float)7 / 2?', ['3', '3.5', '4', '0'], 1),
    // ---- decide
    Q('decide', 'temp = 20. if (temp > 30) A; else if (temp > 15) B; else C; Which runs?', ['A', 'B', 'C', 'B and C'], 1),
    Q('decide', 'A case in a switch has no break. What happens?', ['The switch stops', 'It runs into the next case', 'A compile error', 'It skips the switch'], 1),
    Q('decide', 'x is 2. Is the block of if (x = 5) run?', ['No: x is 2', 'Yes: x = 5 stores 5, which is true', 'A compile error', 'It crashes'], 1),
    Q('decide', 'With if / else, how many of the two blocks run?', ['Exactly one', 'Both', 'None', 'It depends on the compiler'], 0),
    // ---- for
    Q('for', 'for (i = 0; i < 5; i++) - how many times does the body run?', ['4', '5', '6', 'Forever'], 1),
    Q('for', 'for (i = 1; i <= 10; i++) - how many times does the body run?', ['9', '10', '11', '1'], 1),
    Q('for', 'for (n = 10; n > 0; n -= 3) prints n. What is printed?', ['10 7 4 1', '10 7 4', '10 7 4 1 -2', '7 4 1'], 0),
    Q('for', 'When does the step part (i++) of a for loop run?', ['Before the first turn', 'After each turn of the body', 'Only at the very end', 'Before every check'], 1),
    // ---- while
    Q('while', 'Which loop always runs its body at least once?', ['for', 'while', 'do ... while', 'None of them'], 2),
    Q('while', 'What does continue do inside a loop?', ['Leaves the loop', 'Jumps to the next turn', 'Restarts the program', 'Nothing'], 1),
    Q('while', 'What does break do inside a loop?', ['Leaves the loop now', 'Skips one turn', 'Pauses the loop', 'Ends the program'], 0),
    Q('while', 'n = 100; while (n > 1) n = n / 2; How many turns?', ['5', '6', '7', '50'], 1),
    // ---- func
    Q('func', 'What does void before a function name mean?', ['It returns nothing', 'It takes nothing', 'It is empty', 'It is private'], 0),
    Q('func', 'void grow(int n) { n = n + 100; } Does grow(size) change size?', ['Yes', 'No: n is a copy', 'Only if size is global', 'It does not compile'], 1),
    Q('func', 'int sq(int n) { return n * n; } What is sq(sq(2))?', ['4', '8', '16', '2'], 2),
    Q('func', 'Where do a function\'s local variables live?', ['In its stack frame', 'On the heap', 'Inside face', 'In the code'], 0),
    // ---- arrays
    Q('arrays', 'int a[4]; What is the index of the last element?', ['3', '4', '0', '5'], 0),
    Q('arrays', 'int a[4] = {10, 20, 30, 40}; What is a[2]?', ['20', '30', '40', '2'], 1),
    Q('arrays', 'You read a[4] of an array of 4. What does C do?', ['Error when compiling', 'It stops the program', 'It reads the memory after the array', 'It gives 0'], 2),
    Q('arrays', 'int a[6]; What is sizeof(a) / sizeof(a[0])?', ['6', '24', '4', '1'], 0),
    // ---- strings
    Q('strings', 'How many bytes does "ShifraBot" take in memory?', ['9', '10', '11', '16'], 1),
    Q('strings', 'What is strlen("ab")?', ['1', '2', '3', '0'], 1),
    Q('strings', 'What does strcmp return when both strings are equal?', ['1', '0', '-1', 'Their length'], 1),
    Q('strings', 'char w[] = "ShifraBot"; w[3] = 0; What does put_str(w) print?', ['ShifraBot', 'Shi', 'Sh', 'ShiraBot'], 1),
    Q('strings', 'Can you write face.message = "Hi"; in C?', ['Yes', 'No: use strcpy, arrays can\'t be assigned', 'Only with 2 letters', 'Only in main'], 1),
    // ---- putnbr
    Q('putnbr', 'What is 4271 % 10?', ['4', '1', '427', '71'], 1),
    Q('putnbr', 'What is 4271 / 10?', ['427', '427.1', '1', '4'], 0),
    Q('putnbr', 'How does the digit 7 become the character \'7\'?', ['7 + \'0\'', '7 - \'0\'', '7 * 10', '7 * 48'], 0),
    Q('putnbr', 'Why is -2147483648 a special case in ft_putnbr?', ['-n does not fit in an int', 'It has 11 digits', 'It is not a number', 'It is always 0'], 0),
    Q('putnbr', 'What does ft_atoi("  -42ab") return?', ['42', '-42', '0', '-4'], 1),
    // ---- printf
    Q('printf', 'Which printf code prints an int?', ['%d', '%s', '%c', '%f'], 0),
    Q('printf', 'What does printf("%05d", 42) print?', ['42', '00042', '   42', '42000'], 1),
    Q('printf', 'What does printf("%x", 255) print?', ['255', 'ff', 'FF', '0xff'], 1),
    Q('printf', 'How do you print a % sign with printf?', ['%%', '\\%', '%p', '%s'], 0),
    Q('printf', 'snprintf(buf, 6, "%s", "far too long") puts what in buf?', ['far too long', 'far t', 'far to', 'Nothing'], 1),
    // ---- structs
    Q('structs', 'How do you read the field x of a struct variable p?', ['p.x', 'p->x', '*p.x', 'p[x]'], 0),
    Q('structs', 'struct { char c; int n; } - how many bytes on ShifraBot?', ['5', '8', '2', '4'], 1),
    Q('structs', 'What does Face b = face; do?', ['Copies all 23 bytes', 'Makes b point to face', 'A compile error', 'Copies only message'], 0),
    Q('structs', 'Why does the compiler add padding inside a struct?', ['So each field starts at a good address', 'To make it smaller', 'For security', 'To store the type name'], 0),
    // ---- pointers
    Q('pointers', 'int x = 42; int *p = &x; *p = 99; What is x now?', ['42', '99', '0', 'The address of x'], 1),
    Q('pointers', 'What does &x give you?', ['The value of x', 'The address of x', 'A copy of x', 'The size of x'], 1),
    Q('pointers', 'How big is a pointer on ShifraBot?', ['1 byte', '2 bytes', '4 bytes', '8 bytes'], 2),
    Q('pointers', 'What happens when you write through a NULL pointer?', ['Nothing', 'The program crashes', 'It writes to face', 'It returns 0'], 1),
    Q('pointers', 'Face *f = &face; How do you set the mood through f?', ['f->mood = 1;', 'f.mood = 1;', '*f.mood = 1;', '&f.mood = 1;'], 0),
    // ---- heap
    Q('heap', 'malloc(5 * sizeof(int)) asks for how many bytes on ShifraBot?', ['5', '20', '4', '9'], 1),
    Q('heap', 'What does malloc return when there is no room left?', ['0 bytes', 'NULL', '-1', 'It crashes'], 1),
    Q('heap', 'You free the same block twice. What is that?', ['Fine', 'A double free bug', 'It frees more memory', 'A leak'], 1),
    Q('heap', 'A malloc copy of "hello" needs how many bytes?', ['5', '6', '4', '10'], 1),
    Q('heap', 'What does free(NULL) do?', ['Nothing: it is safe', 'It crashes', 'It frees everything', 'It leaks'], 0),
    // ---- args
    Q('args', './greet Sam 42 - what is argc?', ['2', '3', '1', '42'], 1),
    Q('args', './greet Sam 42 - what is argv[0]?', ['"Sam"', '"./greet"', '"42"', 'NULL'], 1),
    Q('args', './calc 40 2 - what is argv[1]?', ['The int 40', 'The string "40"', 'The float 40.0', 'The char \'4\''], 1),
    Q('args', 'What is argv[argc]?', ['NULL', 'The last word', 'The program name', 'Garbage'], 0),
    // ---- bits
    Q('bits', 'What is 1 << 3?', ['3', '4', '8', '16'], 2),
    Q('bits', 'What is 6 & 3?', ['9', '7', '2', '5'], 2),
    Q('bits', 'What is 6 | 3?', ['9', '7', '2', '5'], 1),
    Q('bits', 'How do you turn bit B on in x?', ['x |= B;', 'x &= B;', 'x ^= ~B;', 'x = B;'], 0),
    Q('bits', 'How do you turn bit B off in x?', ['x &= ~B;', 'x |= ~B;', 'x ^= B;', 'x = 0;'], 0),
    Q('bits', 'What is 0b1010 in decimal?', ['10', '1010', '5', '12'], 0),
    // ---- memory
    Q('memory', 'Which way does the stack grow on ShifraBot?', ['Up', 'Down', 'Both ways', 'It does not grow'], 1),
    Q('memory', 'strcpy puts 17 bytes into face.message[16]. What gets overwritten?', ['mood', 'look_x', 'effect', 'Nothing'], 0),
    Q('memory', 'What is the safe way to copy text into a buffer?', ['snprintf(dst, sizeof(dst), "%s", src)', 'strcpy(dst, src)', 'dst = src', 'memcpy without a size'], 0),
    Q('memory', 'A function calls itself forever. What happens?', ['Stack overflow', 'Heap overflow', 'Nothing', 'A memory leak'], 0),
    Q('memory', 'A pointer to a local variable of a function that returned is...', ['Dangling', 'NULL', 'void', 'Safe'], 0),
    // ---- files
    Q('files', 'What belongs in a .h header?', ['Prototypes, #define, types', 'Function bodies', 'main()', 'Variable definitions'], 0),
    Q('files', 'Why does every header need an include guard?', ['So it is pasted only once', 'To make it faster', 'To hide it', 'To link it'], 0),
    Q('files', 'In a Makefile rule, what is $@?', ['The target', 'The first dependency', 'All dependencies', 'The compiler'], 0),
    Q('files', 'Every command line in a Makefile must start with...', ['A TAB', '4 spaces', 'A #', 'A $'], 0),
    Q('files', 'What does static before a function do?', ['Makes it private to its file', 'Makes it faster', 'Makes it global', 'Puts it on the heap'], 0),
    Q('files', '"undefined reference to ft_putstr" comes from which step?', ['The linker', 'The preprocessor', 'The compiler', 'Run time'], 0),

    // read C like the compiler
    Q('reader', 'The lexer is greedy. How is a+++b cut into tokens?', ['a++ + b', 'a + ++b', 'a + + + b', 'It cannot be cut'], 0),
    Q('reader', 'Why does x=y/*p; fail to compile?', ['/* starts a comment', 'x is not declared', 'You cannot divide pointers', '= must have spaces'], 0),
    Q('reader', 'What is the value of the char literal \'0\'?', ['48', '0', '30', '1'], 0),
    Q('reader', 'How many bytes does the string "0" take in memory?', ['2', '1', '4', '0'], 0),
    Q('reader', 'gcc says: expected \';\' before \'return\' on line 7. Where is the ; missing?', ['At the end of the line above', 'On line 7, before return', 'After return', 'At the end of the file'], 0),
    Q('reader', 'gcc prints 12 errors after one change. Which do you fix first?', ['The first one', 'The last one', 'The longest one', 'Any of them'], 0),
    Q('reader', 'What does -Werror do?', ['Turns every warning into an error', 'Hides all warnings', 'Adds more warnings', 'Shows only errors'], 0),
    Q('reader', 'gcc: \'totl\' undeclared (first use in this function). Most likely cause?', ['A typo in a variable name', 'A missing #include', 'A missing ;', 'The linker failed'], 0),

    // number bases
    Q('bases', 'What is 0b1001 in decimal?', ['9', '1001', '17', '6'], 0),
    Q('bases', 'What is 0x1F in decimal?', ['31', '16', '115', '25'], 0),
    Q('bases', 'What does put_nbr(010); print?', ['8', '10', '2', '010'], 0),
    Q('bases', 'How many bits does one hex digit hold?', ['4', '2', '8', '16'], 0),
    Q('bases', 'What is 255 in hexadecimal?', ['0xFF', '0xF0', '0x255', '0xFE'], 0),
    Q('bases', 'What is 6 in binary?', ['110', '101', '011', '111'], 0),
    Q('bases', 'In one byte (two\'s complement), what is -1?', ['0xFF', '0x01', '0x80', '0xFE'], 0),
    Q('bases', 'How far apart are \'A\' and \'a\' in ASCII?', ['0x20 (32)', '0x10 (16)', '1', '26'], 0),
    Q('bases', 'int x = 0x12345678 on ShifraBot (little-endian). Which byte is first in memory?', ['0x78', '0x12', '0x34', '0x56'], 0),
    Q('bases', 'Why is int m = 09; a compile error?', ['A leading 0 means octal, and 9 is not octal', '9 is too big for int', 'Numbers need a 0x', 'm is a keyword'], 0),

    // shortcuts
    Q('idioms', 'Which test is the same as if (n != 0)?', ['if (n)', 'if (!n)', 'if (n == 1)', 'if (n = 0)'], 0),
    Q('idioms', 'Which test is the same as if (p == NULL)?', ['if (!p)', 'if (p)', 'if (*p)', 'if (&p)'], 0),
    Q('idioms', 'p points to {5, 9}. What does int x = *p++; give x?', ['5', '6', '9', '10'], 0),
    Q('idioms', 'Which of these changes the value p points to?', ['(*p)++', '*p++', '*++p', 'p++'], 0),
    Q('idioms', 'What does while ((*d++ = *s++)); do?', ['Copies s into d, \\0 included', 'Compares s and d', 'Counts the chars of s', 'Swaps s and d'], 0),
    Q('idioms', 'x is 2. if (x > 5); put_str("big"); What happens?', ['big is printed', 'Nothing is printed', 'Compile error', 'It loops forever'], 0),
    Q('idioms', 't is an int array. Which is the same as t[3]?', ['*(t + 3)', '*t + 3', '&t + 3', 't + 3'], 0),
    Q('idioms', 'char *p = "hi"; p[0] = \'H\'; What happens?', ['Undefined: literals are read-only', 'p becomes "Hi"', 'Compile error', 'Nothing'], 0),

    // more strings and bases in code
    Q('strings', 'What does strcmp("cat", "cat") return?', ['0', '1', '-1', '3'], 0),
    Q('strings', 'char a[] = "hi", b[] = "hi"; What is a == b?', ['0: two different arrays', '1: same text', 'Compile error', 'Undefined'], 0),
    Q('putnbr', 'To print n in base 16, which digit do you print last?', ['digits[n % 16]', 'digits[n / 16]', 'n % 10 + \'0\'', 'digits[16]'], 0)
  ];

  // The lesson cards' predict questions that need no code next to them.
  function fromLessons() {
    if (!SH.Lessons) return [];
    var out = [];
    SH.Lessons.units.forEach(function (u) {
      (u.learn || []).forEach(function (c) {
        if (!c.predict || c.code || !c.predict.o || c.predict.o.length < 2 || c.predict.o.length > 4) return;
        out.push({ q: c.predict.q, o: c.predict.o.slice(), a: c.predict.a, u: u.id, src: 'card' });
      });
    });
    return out;
  }

  // deterministic shuffle when a seed is given (tests), random otherwise
  function shuffle(arr, seed) {
    arr = arr.slice();
    var s = seed || Math.floor(Math.random() * 233280);
    function rnd() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  // the same question with its answers in a new order (the right one follows)
  function shuffleOptions(q, seed) {
    var idx = shuffle(q.o.map(function (o, i) { return i; }), seed);
    return Object.assign({}, q, { o: idx.map(function (i) { return q.o[i]; }), a: idx.indexOf(q.a) });
  }

  SH.QuizBank = {
    BANK: BANK,
    fromLessons: fromLessons,
    shuffle: shuffle,
    shuffleOptions: shuffleOptions,
    byUnit: function (uid, pool) { return (pool || BANK).filter(function (q) { return q.u === uid; }); },
    // { source: 'bank' | 'both', unit: id | 'all', count, seed }
    pick: function (opts) {
      opts = opts || {};
      var pool = opts.source === 'bank' || opts.source === 'short' ? BANK.slice() : BANK.concat(fromLessons());
      if (opts.unit && opts.unit !== 'all') pool = pool.filter(function (q) { return q.u === opts.unit; });
      var out = shuffle(pool, opts.seed).slice(0, Math.max(1, opts.count | 0 || 10));
      return out.map(function (q, i) { return shuffleOptions(q, opts.seed ? opts.seed + i + 1 : 0); });
    }
  };
})();
