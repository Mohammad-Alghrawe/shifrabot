// ShifraBot — the C cheatsheet that the robot shows on its own screen.
//
// One card = one screen on the robot: swipe up for the next card, down for the previous one,
// left / right to jump to the next / previous unit. Cards follow the course order (lessons.js units).
//
// Rules, because the robot's screen is 480x320 and its fonts are ASCII only
// (firmware/test checks them with the robot's real fonts):
//   t  title    one line,        about 30 letters at most
//   c  code     up to 7 lines,   38 letters per line at most (monospace)
//   n  note     up to 3 lines of plain text
//   plain ASCII only: no arrows, no typographic quotes, no accents.
//
// firmware/tools/gen-data.js turns this file and quiz-bank.js into firmware/ShifraBot/shifrabot_data.h.
(function () {
  'use strict';
  var SH = typeof window !== 'undefined' ? (window.ShifraBot = window.ShifraBot || {}) : {};
  function C(u, t, c, n) { return { u: u, t: t, c: c.replace(/^\n/, '').replace(/\n$/, ''), n: n }; }

  var CARDS = [
    // ---------------------------------------------------------------- hello
    C('hello', 'The smallest program', `
#include <unistd.h>

int main(void)
{
    write(1, "Hi!\\n", 4);
    return (0);
}`, 'main is where every program starts. return (0) tells the system: no error.'),
    C('hello', 'write(fd, text, bytes)', `
write(1, "OK\\n", 3);   // screen
write(2, "Oops\\n", 5); // errors
// 0 = stdin   (keyboard)
// 1 = stdout  (screen)
// 2 = stderr  (error messages)`, 'The last number is how many bytes to send. Count them: \\n is ONE byte.'),
    C('hello', 'Escape sequences', `
'\\n'   new line
'\\t'   tab
'\\0'   end of a string (value 0)
'\\\\'   one backslash
'\\''   a single quote`, 'Each escape is written with 2 letters but is only 1 byte in memory.'),

    // ---------------------------------------------------------------- syntax
    C('syntax', 'Names (identifiers)', `
int lives2;     // ok
int _count;     // ok
int 2lives;     // NO: digit first
int case;       // NO: a keyword
int Score, score; // 2 names!`, 'Letters, digits and _ only, never a digit first. C cares about upper / lower case.'),
    C('syntax', 'Number literals', `
42      // decimal
052     // octal: a leading 0 !
0x2A    // hexadecimal
'A'     // a char: the number 65
42L     // long,   42u  unsigned`, 'All of the first three are the same value 42. Never write 010 when you mean ten.'),
    C('syntax', 'Comments and statements', `
// one line comment
/* a comment over
   several lines */
x = 5;          // ends with ;
{ a = 1; b = 2; }  // a block`, 'Missing ; is the most common compile error. The error is often reported on the NEXT line.'),

    // ---------------------------------------------------------------- robot
    C('robot', 'struct Face (23 bytes at 0x1000)', `
char message[16]; // text + '\\0'
char mood;     // MOOD_HAPPY ...
char look_x;   // -100 left..100 right
char look_y;   // -100 up..100 down
char eye_open; // 0 shut..100 open
char eye_color, brightness, effect;`, 'Every program has the variable face. Write a field and ShifraBot shows it.'),
    C('robot', 'Talk to the face', `
face.mood = MOOD_SURPRISED;
face.eye_color = COLOR_ORANGE;
face.look_x = -60;    // look left
face.eye_open = 30;
face_reset();       // back to normal`, 'Names from shifrabot.h are just numbers: MOOD_SURPRISED is 3.'),
    C('robot', 'shifrabot.h names', `
MOOD_NEUTRAL 0   COLOR_CYAN   0
MOOD_HAPPY   1   COLOR_GREEN  1
MOOD_ANNOYED 2   COLOR_PINK   2
MOOD_SURPRISED 3 COLOR_ORANGE 3
MOOD_SLEEP   4   COLOR_RED    4`, 'Use the names, not the numbers: the code explains itself.'),

    // ---------------------------------------------------------------- build
    C('build', 'From code to program', `
main.c  -- preprocessor --> #include
        -- compiler -----> main.o
main.o  -- linker -------> program
program -- run ----------> output`, 'Each step has its own kind of error. Read the first error first.'),
    C('build', 'Three kinds of errors', `
x = 5      // compile: missing ;
foo();     // linker: undefined
           //  reference to foo
a / 0      // runtime: crash while
           //  the program runs`, 'Compile and link errors stop the build. Runtime errors only show up when it runs.'),
    C('build', 'Warnings are hints', `
cc -Wall -Wextra -Werror main.c
// -Wall    most useful warnings
// -Wextra  even more
// -Werror  every warning = error`, 'A warning is the compiler saying: this is legal, but probably not what you meant.'),

    // ---------------------------------------------------------------- vars
    C('vars', 'Declare, assign, use', `
int lives;        // declare
lives = 3;        // assign
int score = 0;    // both at once
lives = lives - 1;
put_nbr(lives);   // 2`, 'A variable is a named box in memory. Its type says how big the box is.'),
    C('vars', 'Scope: where a name lives', `
int g = 1;          // global
int main(void)
{
    int a = 2;      // local to main
    { int b = 3; }  // only inside {}
    return (a + g); // b is gone here
}`, 'A local variable disappears at the closing } of its block.'),
    C('vars', 'Uninitialized = garbage', `
int x;          // value: anything!
int y = 0;      // always start known
x = x + 1;      // undefined result`, 'Locals are NOT set to 0 for you. Give every variable a value before you read it.'),

    // ---------------------------------------------------------------- types
    C('types', 'Sizes (on ShifraBot)', `
char    1 byte   -128..127
short   2 bytes  -32768..32767
int     4 bytes  about +/-2.1 billion
long    4 bytes  (8 on most PCs)
float   4 bytes  ~7 digits
double  8 bytes  ~15 digits`, 'sizeof(type) gives the size in bytes. Check it, do not guess.'),
    C('types', 'unsigned', `
unsigned char c = 255;  // 0..255
c = c + 1;              // 0 (wraps)
char s = 127;
s = s + 1;              // -128 here
unsigned int u = -1;    // 4294967295`, 'unsigned types have no negative numbers. Going past the end wraps around.'),
    C('types', 'char is a small number', `
char c = 'A';     // 65
c = c + 1;        // 'B'
'a' - 'A'         // 32
'7' - '0'         // 7 (digit value)`, 'Characters are numbers from the ASCII table. That is why you can do maths on them.'),

    // ---------------------------------------------------------------- ops
    C('ops', 'Arithmetic', `
7 / 2     // 3   (int division)
7 % 2     // 1   (remainder)
7.0 / 2   // 3.5
-7 / 2    // -3  (toward 0)
-7 % 2    // -1`, 'int / int is always an int: the fraction is thrown away.'),
    C('ops', 'Compare and logic', `
a == b   a != b   a < b   a >= b
a && b   // and: both true
a || b   // or:  at least one
!a       // not
if (x = 5)  // BUG: = assigns!`, 'In C, 0 is false and anything else is true. Use == to compare.'),
    C('ops', '++ and --', `
i++;      // i = i + 1
x = i++;  // x gets OLD i, then +1
x = ++i;  // +1 first, x gets NEW i
i += 3;   // i = i + 3
i *= 2;   // i = i * 2`, 'Alone on a line, i++ and ++i do the same thing.'),
    C('ops', 'Precedence', `
2 + 3 * 4      // 14, not 20
(2 + 3) * 4    // 20
a < b && b < c // compare first
x & 1 == 0     // BUG: is x & (1 == 0)`, 'When in doubt, add parentheses. They cost nothing.'),

    // ---------------------------------------------------------------- casts
    C('casts', 'Implicit conversions', `
int i = 3.9;        // 3 (cut)
double d = 7 / 2;   // 3.0 !
double e = 7 / 2.0; // 3.5
char c = 300;       // 44 (300-256)`, 'The type of the result is chosen BEFORE it is stored. 7 / 2 is already 3.'),
    C('casts', 'Explicit cast', `
int a = 7, b = 2;
double r = (double)a / b;   // 3.5
int pct = (int)(0.75 * 100); // 75
unsigned char u = (unsigned char)-1;
                            // 255`, '(type)value converts on purpose. Cast one operand before dividing.'),
    C('casts', 'Mixing signed and unsigned', `
unsigned int u = 1;
int i = -1;
if (i < u)      // FALSE!
    ...         // -1 becomes huge`, 'When signed meets unsigned, the signed one is converted. Avoid mixing them.'),

    // ---------------------------------------------------------------- decide
    C('decide', 'if / else if / else', `
if (score >= 90)
    face.mood = MOOD_HAPPY;
else if (score >= 50)
    face.mood = MOOD_NEUTRAL;
else
    face.mood = MOOD_ANNOYED;`, 'The first true condition wins; the others are skipped.'),
    C('decide', 'switch', `
switch (key)
{
  case 'l': face.look_x = -60; break;
  case 'r': face.look_x = 60;  break;
  default:  face_reset();
}`, 'Without break, the code falls through into the next case.'),
    C('decide', 'The ternary ?:', `
int big = (a > b) ? a : b;
face.mood = ok ? MOOD_HAPPY
               : MOOD_ANNOYED;`, 'condition ? value_if_true : value_if_false. Good for small choices.'),

    // ---------------------------------------------------------------- for
    C('for', 'The for loop', `
for (int i = 0; i < 5; i++)
    put_nbr(i);     // 01234
// start;  keep going while;  step`, 'The condition is checked BEFORE every round, also the first one.'),
    C('for', 'Counting patterns', `
for (i = 10; i > 0; i--)  // 10..1
for (i = 0; i < n; i += 2) // evens
for (i = 0; i <= n; i++)  // n+1 times
for (;;)                  // forever`, 'i < n runs n times. i <= n runs n + 1 times: a classic off-by-one.'),
    C('for', 'Nested loops', `
for (y = 0; y < 3; y++)
{
    for (x = 0; x < 4; x++)
        put_char('*');
    put_char('\\n');
}`, 'The inner loop runs completely for every round of the outer one: 3 x 4 stars.'),

    // ---------------------------------------------------------------- while
    C('while', 'while', `
int n = 1234;
while (n > 0)
{
    put_nbr(n % 10);  // 4 3 2 1
    n = n / 10;
}`, 'Use while when you do not know in advance how many rounds you need.'),
    C('while', 'do ... while', `
do
{
    c = read_key();
} while (c != 'q');`, 'The body runs at least once; the check comes after it.'),
    C('while', 'break and continue', `
while (1)
{
    if (x == 0) break;   // leave
    if (x < 0) continue; // next
    x--;
}`, 'break leaves the loop. continue jumps to the next round.'),

    // ---------------------------------------------------------------- func
    C('func', 'A function', `
int add(int a, int b)
{
    return (a + b);
}
int s = add(2, 3);  // 5`, 'Return type, name, parameters, body. void means: returns nothing.'),
    C('func', 'Prototype first', `
int add(int a, int b); // prototype

int main(void)
{
    return (add(1, 2));
}
int add(int a, int b) { ... }`, 'C reads top to bottom. A prototype tells it the function exists further down.'),
    C('func', 'Arguments are copies', `
void grow(int x) { x = x + 1; }

int n = 5;
grow(n);
// n is still 5`, 'A function gets a copy of the value. To change the caller variable, pass a pointer.'),
    C('func', 'Recursion', `
int fact(int n)
{
    if (n <= 1)
        return (1);     // stop!
    return (n * fact(n - 1));
}`, 'A function may call itself, but it needs a stop case or it never ends.'),

    // ---------------------------------------------------------------- arrays
    C('arrays', 'Arrays', `
int t[5] = {4, 8, 15, 16, 23};
t[0]          // 4 (first)
t[4]          // 23 (last)
t[5]          // OUT of the array!
sizeof(t)     // 20 bytes`, 'Indexes go from 0 to size - 1. C never checks them for you.'),
    C('arrays', 'Loop over an array', `
int sum = 0;
for (int i = 0; i < 5; i++)
    sum += t[i];`, 'An array is a row of boxes side by side in memory.'),
    C('arrays', 'Arrays to functions', `
int sum(int *t, int n)
{
    int s = 0;
    while (n--) s += t[n];
    return (s);
}
sum(t, 5);  // pass the size too`, 'A function gets only the address of the array, never its size.'),

    // ---------------------------------------------------------------- strings
    C('strings', 'A string is a char array', `
char s[] = "Hi";   // 'H' 'i' '\\0'
sizeof(s)          // 3
s[0] = 'h';        // "hi"
char *p = "Hi";    // read-only!`, 'Every string ends with \\0. That is how functions know where it stops.'),
    C('strings', 'ft_strlen', `
int ft_strlen(char *s)
{
    int i = 0;
    while (s[i])
        i++;
    return (i);
}`, 'Count until \\0. The \\0 itself is not counted.'),
    C('strings', 'Copy a string', `
char *ft_strcpy(char *d, char *s)
{
    int i = -1;
    while (s[++i]) d[i] = s[i];
    d[i] = '\\0';
    return (d);
}`, 'dest must be big enough for every char AND the \\0.'),

    // ---------------------------------------------------------------- putnbr
    C('putnbr', 'Digit <-> char', `
'0' + 7     // '7'
'7' - '0'   // 7
n % 10      // last digit
n / 10      // drop the last digit`, 'These four lines are the whole secret of ft_putnbr and ft_atoi.'),
    C('putnbr', 'ft_putnbr', `
void ft_putnbr(int n)
{
    if (n < 0)
        { put_char('-'); n = -n; }
    if (n > 9) ft_putnbr(n / 10);
    put_char(n % 10 + '0');
}`, 'Careful: -2147483648 cannot be made positive in an int. Handle it first.'),
    C('putnbr', 'ft_atoi', `
int r = 0, sign = 1;
while (*s == ' ') s++;
if (*s == '-' || *s == '+')
    if (*s++ == '-') sign = -1;
while (*s >= '0' && *s <= '9')
    r = r * 10 + (*s++ - '0');
return (r * sign);`, 'Skip spaces, read one sign, then digits until something else.'),

    // ---------------------------------------------------------------- printf
    C('printf', 'printf formats', `
%d  int        %u  unsigned
%c  char       %s  string
%x  hex        %p  pointer
%f  double     %%  a % sign`, 'The format must match the type of the value, or the output is garbage.'),
    C('printf', 'Width and precision', `
printf("[%5d]", 42);   // [   42]
printf("[%-5d]", 42);  // [42   ]
printf("[%05d]", 42);  // [00042]
printf("%.2f", 3.14159); // 3.14`, 'A number after % is the minimum width. .2 is the precision.'),
    C('printf', 'printf returns a count', `
int n = printf("Hi %d\\n", 42);
// n == 6`, 'printf returns how many characters it printed. Rarely used, sometimes handy.'),

    // ---------------------------------------------------------------- structs
    C('structs', 'Define and use a struct', `
struct s_point { int x; int y; };

struct s_point p = {3, 4};
p.x = 10;
put_nbr(p.y);     // 4`, 'A struct groups several variables under one name. face is a struct!'),
    C('structs', 'typedef', `
typedef struct s_point
{
    int x;
    int y;
}   t_point;
t_point p;        // shorter`, 'typedef gives a type a new, shorter name.'),
    C('structs', 'Pointer to a struct: ->', `
t_point *pp = &p;
pp->x = 7;        // same as (*pp).x
void move(t_point *q) { q->x++; }
move(&p);`, 'Pass structs by pointer: no copy, and the function can change them.'),

    // ---------------------------------------------------------------- pointers
    C('pointers', '& and *', `
int x = 5;
int *p = &x;   // p holds x's address
*p = 9;        // x is now 9
// &x  "address of x"
// *p  "the box p points to"`, 'A pointer is a variable that holds an address.'),
    C('pointers', 'Change the caller', `
void ft_swap(int *a, int *b)
{
    int t = *a;
    *a = *b;
    *b = t;
}
ft_swap(&x, &y);`, 'Pass the address and the function can change the original variables.'),
    C('pointers', 'Pointer arithmetic', `
int t[3] = {10, 20, 30};
int *p = t;      // = &t[0]
*(p + 1)         // 20, same as p[1]
p++;             // next int: +4 bytes`, 'p + 1 moves by one ELEMENT, not by one byte.'),
    C('pointers', 'NULL', `
int *p = NULL;
if (p != NULL)
    *p = 5;
*p = 5;   // NULL: crash!`, 'NULL means: points nowhere. Check before you use a pointer you did not make.'),

    // ---------------------------------------------------------------- reader
    C('reader', 'The lexer is greedy', `
a+++b     // a++ + b   (fine)
a+++++b   // a++ ++ +b (error)
x=y/*p    // /* starts a comment!
a - -b    // a minus (-b)
a--b      // error: a-- b`, 'C takes the longest token it can, from the left. Spaces end a token: add them.'),
    C('reader', 'Look-alikes', `
0      // int zero      4 bytes
'0'    // char 48       1 byte
'\\0'   // char 0: end  1 byte
"0"    // '0' + '\\0'    2 bytes
NULL   // address of nothing`, 'Single quotes: one char. Double quotes: a string, always ending with \\0.'),
    C('reader', 'Reading an error message', `
main.c:6:5: error: expected ';'
  before 'return'
// file : line : column : kind
// a missing ; shows up on the
// NEXT line: look one line up`, 'Fix the FIRST error, compile again. Later errors are often echoes of the first.'),
    C('reader', 'gcc messages decoded', `
undeclared        -> typo / no decl
implicit decl.    -> #include?
undefined ref.    -> linker: missing
unknown type name -> Int vs int
lvalue required   -> a++ ++ ...`, 'Each message has a usual cause. Meet it once, recognise it forever.'),

    // ---------------------------------------------------------------- bases
    C('bases', 'Same value, 4 spellings', `
42          // decimal
0b101010    // binary  (base 2)
052         // octal   (base 8)
0x2A        // hex     (base 16)
'*'         // ASCII 42`, 'The base only changes how a number is written, never its value.'),
    C('bases', 'Binary places', `
128 64 32 16  8  4  2  1
  0  0  1  0  1  0  1  0  = 42
// add the places with a 1
// 10 -> 2: divide by 2, read
//          the rests upwards`, 'One bit = one place. Eight bits = one byte, 0 to 255.'),
    C('bases', 'Hex = 4 bits per digit', `
0 0000  4 0100  8 1000  C 1100
1 0001  5 0101  9 1001  D 1101
2 0010  6 0110  A 1010  E 1110
3 0011  7 0111  B 1011  F 1111
0x2A = 0010 1010 = 42`, 'One byte is always two hex digits. 0xFF = 255 is the biggest byte.'),
    C('bases', 'Traps and tricks', `
010          // 8: octal!
09           // error: not octal
-1 in a byte // 0xFF
'a' - 'A'    // 0x20 = 32
0x12345678   // memory: 78 56 34 12`, "Two's complement: flip the bits, add 1. ShifraBot is little-endian: low byte first."),

    // ---------------------------------------------------------------- idioms
    C('idioms', 'Truth shortcuts', `
if (n)        // n != 0
if (!n)       // n == 0
if (!p)       // p == NULL
while (s[i])  // s[i] != '\\0'
while (*s)    // *s != '\\0'`, '0 is false, anything else is true. Short and long compile to the same code.'),
    C('idioms', '*p++ and its cousins', `
*p++     // read, then move p
(*p)++   // read, then value + 1
*++p     // move p, then read
++*p     // value + 1, then read`, 'p++ binds tighter than *. Parentheses make it clear.'),
    C('idioms', 'The copy loop', `
char *d = dest;
while ((*d++ = *src++))
    ;
// copies every char AND the \\0
// (( )) = yes, I mean =`, 'All the work is in the condition: it stops right after copying the 0.'),
    C('idioms', 'Two ways to hold text', `
char s[] = "hi"; // array: 3 bytes
s[0] = 'H';      // ok
char *p = "hi";  // literal
p[0] = 'H';      // undefined!
p = "bye";       // ok`, 'Change text in an array. String literals are read-only.'),

    // ---------------------------------------------------------------- strings
    C('strings', 'Compare text: strcmp', `
if (a == b)            // same ARRAY?
if (strcmp(a, b) == 0) // same TEXT
strcmp("ab", "ac") < 0 // ab first
strcmp("b", "a") > 0   // a first`, 'strcmp returns 0 when the text is equal: test == 0.'),

    // ---------------------------------------------------------------- heap
    C('heap', 'malloc and free', `
int *t = malloc(10 * sizeof(int));
if (t == NULL)
    return (1);
t[0] = 42;
free(t);
t = NULL;`, 'malloc asks for memory that lives until YOU free it. Always check for NULL.'),
    C('heap', 'Room for a string copy', `
char *d = malloc(ft_strlen(s) + 1);
// +1 for the '\\0' !`, 'Forgetting the +1 for \\0 is the most common heap bug.'),
    C('heap', 'Heap bugs', `
free(p); free(p);   // double free
free(p); *p = 1;    // use after free
p = malloc(8);
p = malloc(8);      // leak: lost
                    //  the first one`, 'One malloc = exactly one free, and never touch memory after free.'),

    // ---------------------------------------------------------------- args
    C('args', 'argc and argv', `
int main(int argc, char **argv)
// ./prog hello 42
// argc    = 3
// argv[0] = "./prog"
// argv[1] = "hello"
// argv[2] = "42"   (a string!)`, 'argv[argc] is always NULL.'),
    C('args', 'Use the arguments', `
if (argc != 2)
{
    write(2, "usage: prog N\\n", 14);
    return (1);
}
int n = ft_atoi(argv[1]);`, 'Arguments are text. Convert numbers yourself with ft_atoi.'),

    // ---------------------------------------------------------------- bits
    C('bits', 'Bit operators', `
a & b    // AND: 1 if both 1
a | b    // OR:  1 if one is 1
a ^ b    // XOR: 1 if different
~a       // NOT: flip every bit
a << 1   // x2     a >> 1   // /2`, 'These work on each bit of the number separately.'),
    C('bits', 'Flags: set, test, clear', `
#define FX_BLUSH 0x01
#define FX_WINK  0x04
face.effect |= FX_BLUSH;   // set
if (face.effect & FX_WINK) // test
face.effect &= ~FX_BLUSH;  // clear
face.effect ^= FX_WINK;    // toggle`, 'One byte can hold 8 on/off switches.'),
    C('bits', 'Read bit i', `
(n >> i) & 1        // bit i: 0 or 1
n | (1 << i)        // bit i set to 1
0x0F                // 0000 1111
0xF0                // 1111 0000`, 'Bit 0 is the rightmost (lowest) bit.'),

    // ---------------------------------------------------------------- memory
    C('memory', 'Buffer overflow', `
char name[8];
ft_strcpy(name, "Mohammad!");
// that is 10 bytes into 8:
// 2 bytes land on whatever
// lives next to name`, 'C does not stop you writing past an array. The bytes after it get destroyed.'),
    C('memory', 'Safe copy: strlcpy', `
char d[8];
ft_strlcpy(d, src, sizeof(d));
// copies at most 7 chars
// always ends d with '\\0'`, 'Always give the size of the destination.'),
    C('memory', 'Stack vs heap', `
int a;            // stack: freed
                  //  at the }
int *h = malloc(4); // heap: lives
                    //  until free
return (&a);      // BUG: a is gone`, 'Never return the address of a local variable.'),

    // ---------------------------------------------------------------- files
    C('files', 'Header + source', `
// face.h
#ifndef FACE_H
# define FACE_H
void smile(void);
#endif
// face.c: void smile(void) { ... }`, 'The .h says what exists, the .c says how it works. Include the .h where you call it.'),
    C('files', 'Compile many files', `
cc -c main.c     // -> main.o
cc -c face.c     // -> face.o
cc main.o face.o -o shifrabot`, '-c compiles only. The last line links the .o files into one program.'),
    C('files', 'A Makefile', `
NAME = shifrabot
SRC  = main.c face.c
all: $(NAME)
$(NAME): $(SRC)
    cc -Wall -Werror $(SRC) -o $@
clean:
    rm -f $(NAME)`, 'make rebuilds only what changed. Commands start with a TAB.'),
  ];

  // Unit names for the robot's screen, in course order (ids match lessons.js).
  var UNITS = [
    ['hello', 'Hello, Program'], ['syntax', 'The Grammar of C'], ['robot', 'Meet ShifraBot'], ['build', 'Code to Robot'],
    ['reader', 'Tokens & Errors'], ['vars', 'Variables'], ['types', 'Data Types'], ['bases', 'Number Bases'],
    ['ops', 'Operators'], ['casts', 'Conversions & Casts'],
    ['decide', 'Decisions'], ['for', 'Loops: for'], ['while', 'Loops: while'], ['func', 'Functions'],
    ['arrays', 'Arrays'], ['strings', 'Strings'], ['putnbr', 'Numbers & Text'], ['printf', 'printf'],
    ['structs', 'Structs'], ['pointers', 'Pointers'], ['idioms', 'C Shortcuts'], ['heap', 'The Heap'], ['args', 'Program Arguments'],
    ['bits', 'Bits'], ['memory', 'Memory & Safety'], ['files', 'Many Files & make'],
  ];

  SH.Cheatsheet = { CARDS: CARDS, UNITS: UNITS };
  if (typeof module !== 'undefined') module.exports = SH.Cheatsheet;
})();
