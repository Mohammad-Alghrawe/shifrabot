// ShifraBot — exercises and their Grader.
//
// After the guided Practice, every unit has exercises written like a strict subject: a file name, the allowed
// functions, a prototype and a short description — and no hints. You turn in only the function (no main):
// the Grader adds its own main, runs every test on your code AND on a reference solution, and compares
// the output byte for byte. One difference = KO. Warnings count as errors (-Wall -Wextra -Werror).
// No DOM here: tests/test-exercises.js checks every exercise in Node.
//
// Exercise: { n: '00', name, kind: 'func' | 'prog', proto, allowed: [...], text, example,
//             ref: reference solution, tests: [[test code for main, expected output], …] (func)
//                                       or [{ args: [...], want: expected output }, …] (prog),
//             face: true → the final face must match too, rules: [{ require | forbid: RegExp, msg }],
//             wrong: [wrong solutions that must be KO — only for the Node test] }
(function () {
  'use strict';
  var SH = window.ShifraBot, MS = SH.Missions;
  function code(s) { return s.replace(/^\n/, ''); }
  var HARNESS_HEAD = '\n\n/* ---- grader ---- */\n#include <unistd.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nint main(void)\n{\n';
  var FORBID_LOOPS = { forbid: /\b(for|while|do)\b/, msg: 'This one must be recursive: no for, while or do.' };

  var SETS = {

    // ---------------------------------------------------------------- 1 · hello
    hello: [
      { n: '00', name: 'hello_world', kind: 'prog', allowed: ['write'],
        text: 'Write a program that displays `Hello, World!` followed by a newline.',
        example: '$> ./hello_world\nHello, World!\n$>',
        ref: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "Hello, World!\n", 14);
    return (0);
}
`), tests: [{ want: 'Hello, World!\n' }] },
      { n: '01', name: 'box', kind: 'prog', allowed: ['write'],
        text: 'Write a program that displays exactly this box (3 lines, each followed by a newline):\n\n`+---+`\n`|42 |`\n`+---+`',
        ref: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "+---+\n|42 |\n+---+\n", 18);
    return (0);
}
`), tests: [{ want: '+---+\n|42 |\n+---+\n' }],
        wrong: ['#include <unistd.h>\nint main(void)\n{\n    write(1, "+---+\\n|42|\\n+---+\\n", 17);\n    return (0);\n}\n'] }
    ],

    // ---------------------------------------------------------------- 2 · robot
    robot: [
      { n: '00', name: 'happy_face', kind: 'prog', allowed: ['strcpy'], face: true,
        text: 'Write a program that leaves ShifraBot happy, with green eyes, looking straight ahead, and the message `42`. Every other field keeps its default.',
        ref: code(String.raw`
#include <string.h>

int main(void)
{
    face.mood = MOOD_HAPPY;
    face.eye_color = COLOR_GREEN;
    strcpy(face.message, "42");
    return (0);
}
`), tests: [{ want: '' }],
        wrong: ['int main(void)\n{\n    face.mood = MOOD_HAPPY;\n    face.eye_color = COLOR_GREEN;\n    return (0);\n}\n'] },
      { n: '01', name: 'sleepy', kind: 'prog', allowed: ['strcpy', 'sleep_ms'], face: true,
        text: 'Write a program that leaves ShifraBot asleep: mood `MOOD_SLEEP`, eyes open 10, brightness 60, purple eyes, message `zzz`.',
        ref: code(String.raw`
#include <string.h>

int main(void)
{
    face.mood = MOOD_SLEEP;
    face.eye_open = 10;
    face.brightness = 60;
    face.eye_color = COLOR_PURPLE;
    strcpy(face.message, "zzz");
    return (0);
}
`), tests: [{ want: '' }] }
    ],

    // ---------------------------------------------------------------- 3 · syntax
    syntax: [
      { n: '00', name: 'four_ways', kind: 'prog', allowed: ['write'],
        text: 'Write a program that displays `42` and a newline **four times**, with four `write` calls. The byte count of every write is 3 — but write it as **four different literals**: one hexadecimal, one octal, one binary and one character literal (`\'\\3\'`). A plain `3` is not allowed.',
        rules: [{ require: /0[xX]0*3\b/, msg: 'Use a hexadecimal literal (0x…).' }, { require: /\b00*3\b/, msg: 'Use an octal literal (03).' },
          { require: /0[bB]0*11\b/, msg: 'Use a binary literal (0b…).' }, { forbid: /,\s*3\s*\)/, msg: 'No plain 3 as a byte count.' }],
        charLiteral: true,
        ref: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "42\n", 0x3);
    write(1, "42\n", 03);
    write(1, "42\n", 0b11);
    write(1, "42\n", '\3');
    return (0);
}
`), tests: [{ want: '42\n42\n42\n42\n' }] }
    ],

    // ---------------------------------------------------------------- 6 · types
    types: [
      { n: '00', name: 'ft_putchar', proto: 'void ft_putchar(char c);', allowed: ['write'],
        text: 'Write a function that displays the character passed as a parameter.',
        example: 'ft_putchar(\'a\');   →   a',
        ref: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}
`), tests: [["ft_putchar('a');", 'a'], ["ft_putchar('Z');", 'Z'], ["ft_putchar('\\n');", '\n'], ["ft_putchar('0'); ft_putchar('4'); ft_putchar('2');", '042']] }
    ],

    // ---------------------------------------------------------------- 7 · ops
    ops: [
      { n: '00', name: 'ft_average', proto: 'int ft_average(int a, int b);', allowed: [],
        text: 'Write a function that returns the average of a and b, as an integer division (C rounds towards zero).',
        ref: code(String.raw`
int ft_average(int a, int b)
{
    return ((a + b) / 2);
}
`), tests: [['printf("%d\\n", ft_average(7, 9));', '8\n'], ['printf("%d\\n", ft_average(7, 8));', '7\n'], ['printf("%d\\n", ft_average(-3, -4));', '-3\n'], ['printf("%d\\n", ft_average(0, 0));', '0\n']],
        wrong: ['int ft_average(int a, int b)\n{\n    return (a + b / 2);\n}\n'] },
      { n: '01', name: 'ft_is_even', proto: 'int ft_is_even(int n);', allowed: [],
        text: 'Write a function that returns 1 if n is even, 0 otherwise. Negative numbers too.',
        ref: code(String.raw`
int ft_is_even(int n)
{
    return (n % 2 == 0);
}
`), tests: [['printf("%d\\n", ft_is_even(4));', '1\n'], ['printf("%d\\n", ft_is_even(7));', '0\n'], ['printf("%d\\n", ft_is_even(0));', '1\n'], ['printf("%d\\n", ft_is_even(-3));', '0\n'], ['printf("%d\\n", ft_is_even(-8));', '1\n']],
        wrong: ['int ft_is_even(int n)\n{\n    return (n % 2);\n}\n'] },
      { n: '02', name: 'ft_swap_digits', proto: 'int ft_swap_digits(int n);', allowed: [],
        text: 'n is a number from 10 to 99. Return the number with its two digits swapped: 42 → 24, 10 → 1.',
        ref: code(String.raw`
int ft_swap_digits(int n)
{
    return ((n % 10) * 10 + n / 10);
}
`), tests: [['printf("%d\\n", ft_swap_digits(42));', '24\n'], ['printf("%d\\n", ft_swap_digits(10));', '1\n'], ['printf("%d\\n", ft_swap_digits(99));', '99\n'], ['printf("%d\\n", ft_swap_digits(17));', '71\n']] }
    ],

    // ---------------------------------------------------------------- 8 · casts
    casts: [
      { n: '00', name: 'ft_char_to_digit', proto: 'int ft_char_to_digit(char c);', allowed: [],
        text: 'If c is a digit character (`\'0\'` … `\'9\'`), return its value (0 … 9). Otherwise return -1.',
        ref: code(String.raw`
int ft_char_to_digit(char c)
{
    if (c >= '0' && c <= '9')
        return (c - '0');
    return (-1);
}
`), tests: [["printf(\"%d\\n\", ft_char_to_digit('7'));", '7\n'], ["printf(\"%d\\n\", ft_char_to_digit('0'));", '0\n'], ["printf(\"%d\\n\", ft_char_to_digit('a'));", '-1\n'], ["printf(\"%d\\n\", ft_char_to_digit('/'));", '-1\n'], ["printf(\"%d\\n\", ft_char_to_digit(':'));", '-1\n']] },
      { n: '01', name: 'ft_digit_to_char', proto: 'char ft_digit_to_char(int d);', allowed: [],
        text: 'd is a number from 0 to 9. Return the matching character (`\'0\'` … `\'9\'`).',
        ref: code(String.raw`
char ft_digit_to_char(int d)
{
    return (d + '0');
}
`), tests: [['printf("%c\\n", ft_digit_to_char(7));', '7\n'], ['printf("%c\\n", ft_digit_to_char(0));', '0\n'], ['printf("%d\\n", ft_digit_to_char(9));', '57\n']] },
      { n: '02', name: 'ft_round', proto: 'int ft_round(float f);', allowed: [],
        text: 'Return f rounded to the nearest integer. Halves go away from zero: 2.5 → 3, −2.5 → −3.',
        ref: code(String.raw`
int ft_round(float f)
{
    if (f >= 0)
        return ((int)(f + 0.5f));
    return ((int)(f - 0.5f));
}
`), tests: [['printf("%d\\n", ft_round(2.4f));', '2\n'], ['printf("%d\\n", ft_round(2.5f));', '3\n'], ['printf("%d\\n", ft_round(-2.5f));', '-3\n'], ['printf("%d\\n", ft_round(-2.4f));', '-2\n'], ['printf("%d\\n", ft_round(0.0f));', '0\n']],
        wrong: ['int ft_round(float f)\n{\n    return ((int)(f + 0.5f));\n}\n', 'int ft_round(float f)\n{\n    return ((int)f);\n}\n'] }
    ],

    // ---------------------------------------------------------------- 9 · decide
    decide: [
      { n: '00', name: 'ft_is_negative', proto: 'void ft_is_negative(int n);', allowed: ['write'],
        text: 'Write a function that displays `N` if n is negative, and `P` if n is positive or zero.',
        ref: code(String.raw`
#include <unistd.h>

void ft_is_negative(int n)
{
    if (n < 0)
        write(1, "N", 1);
    else
        write(1, "P", 1);
}
`), tests: [['ft_is_negative(-1);', 'N'], ['ft_is_negative(0);', 'P'], ['ft_is_negative(42);', 'P'], ['ft_is_negative(-2147483648);', 'N']],
        wrong: ['#include <unistd.h>\nvoid ft_is_negative(int n)\n{\n    if (n <= 0)\n        write(1, "N", 1);\n    else\n        write(1, "P", 1);\n}\n'] },
      { n: '01', name: 'ft_max3', proto: 'int ft_max3(int a, int b, int c);', allowed: [],
        text: 'Return the largest of a, b and c.',
        ref: code(String.raw`
int ft_max3(int a, int b, int c)
{
    int max = a;

    if (b > max)
        max = b;
    if (c > max)
        max = c;
    return (max);
}
`), tests: [['printf("%d\\n", ft_max3(1, 2, 3));', '3\n'], ['printf("%d\\n", ft_max3(3, 2, 1));', '3\n'], ['printf("%d\\n", ft_max3(2, 3, 1));', '3\n'], ['printf("%d\\n", ft_max3(-5, -9, -7));', '-5\n'], ['printf("%d\\n", ft_max3(4, 4, 4));', '4\n']] },
      { n: '02', name: 'ft_grade', proto: 'char ft_grade(int score);', allowed: [],
        text: 'Return the grade of a score: 90–100 → `A`, 80–89 → `B`, 70–79 → `C`, 60–69 → `D`, 0–59 → `F`. Any score outside 0–100 → `?`.',
        ref: code(String.raw`
char ft_grade(int score)
{
    if (score < 0 || score > 100)
        return ('?');
    if (score >= 90)
        return ('A');
    if (score >= 80)
        return ('B');
    if (score >= 70)
        return ('C');
    if (score >= 60)
        return ('D');
    return ('F');
}
`), tests: [['printf("%c%c%c%c%c\\n", ft_grade(100), ft_grade(90), ft_grade(89), ft_grade(70), ft_grade(69));', 'AABCD\n'], ['printf("%c%c%c\\n", ft_grade(60), ft_grade(59), ft_grade(0));', 'DFF\n'], ['printf("%c%c\\n", ft_grade(-1), ft_grade(101));', '??\n']] }
    ],

    // ---------------------------------------------------------------- 10 · for
    for: [
      { n: '00', name: 'ft_print_alphabet', proto: 'void ft_print_alphabet(void);', allowed: ['write'],
        text: 'Write a function that displays the lowercase alphabet in ascending order, on a single line, by ascending ASCII value, starting from `a`.',
        ref: code(String.raw`
#include <unistd.h>

void ft_print_alphabet(void)
{
    char c;

    c = 'a';
    while (c <= 'z')
    {
        write(1, &c, 1);
        c++;
    }
}
`), tests: [['ft_print_alphabet();', 'abcdefghijklmnopqrstuvwxyz']] },
      { n: '01', name: 'ft_print_reverse_alphabet', proto: 'void ft_print_reverse_alphabet(void);', allowed: ['write'],
        text: 'Write a function that displays the lowercase alphabet in descending order, on a single line, starting from `z`.',
        ref: code(String.raw`
#include <unistd.h>

void ft_print_reverse_alphabet(void)
{
    char c;

    c = 'z';
    while (c >= 'a')
    {
        write(1, &c, 1);
        c--;
    }
}
`), tests: [['ft_print_reverse_alphabet();', 'zyxwvutsrqponmlkjihgfedcba']] },
      { n: '02', name: 'ft_print_numbers', proto: 'void ft_print_numbers(void);', allowed: ['write'],
        text: 'Write a function that displays all digits, on a single line, in ascending order.',
        ref: code(String.raw`
#include <unistd.h>

void ft_print_numbers(void)
{
    char c;

    c = '0';
    while (c <= '9')
    {
        write(1, &c, 1);
        c++;
    }
}
`), tests: [['ft_print_numbers();', '0123456789']] },
      { n: '03', name: 'ft_print_comb', proto: 'void ft_print_comb(void);', allowed: ['write'],
        text: 'Write a function that displays all different combinations of three different digits in ascending order, listed by ascending order — yes, repetition is voluntary.\n\n`012, 013, 014, 015, 016, 017, 018, 019, 023, ..., 789`\n\n`987` isn’t there because `789` already is. `999` isn’t there because the digit 9 is present more than once.',
        ref: code(String.raw`
#include <unistd.h>

void ft_print_comb(void)
{
    char d[3];

    d[0] = '0';
    while (d[0] <= '7')
    {
        d[1] = d[0] + 1;
        while (d[1] <= '8')
        {
            d[2] = d[1] + 1;
            while (d[2] <= '9')
            {
                write(1, d, 3);
                if (d[0] != '7')
                    write(1, ", ", 2);
                d[2]++;
            }
            d[1]++;
        }
        d[0]++;
    }
}
`), tests: [['ft_print_comb();', null]] }
    ],

    // ---------------------------------------------------------------- 11 · while
    while: [
      { n: '00', name: 'ft_count_digits', proto: 'int ft_count_digits(int n);', allowed: [],
        text: 'Return how many digits n has (the minus sign is not a digit). 0 has one digit.',
        ref: code(String.raw`
int ft_count_digits(int n)
{
    int count = 1;

    while (n >= 10 || n <= -10)
    {
        n = n / 10;
        count++;
    }
    return (count);
}
`), tests: [['printf("%d\\n", ft_count_digits(0));', '1\n'], ['printf("%d\\n", ft_count_digits(42));', '2\n'], ['printf("%d\\n", ft_count_digits(-305));', '3\n'], ['printf("%d\\n", ft_count_digits(2147483647));', '10\n'], ['printf("%d\\n", ft_count_digits(-2147483648));', '10\n']] },
      { n: '01', name: 'ft_sqrt', proto: 'int ft_sqrt(int nb);', allowed: [],
        text: 'Return the square root of nb if it is a whole number; otherwise return 0.',
        ref: code(String.raw`
int ft_sqrt(int nb)
{
    int i = 1;

    if (nb <= 0)
        return (0);
    while (i <= nb / i)
    {
        if (i * i == nb)
            return (i);
        i++;
    }
    return (0);
}
`), tests: [['printf("%d\\n", ft_sqrt(16));', '4\n'], ['printf("%d\\n", ft_sqrt(15));', '0\n'], ['printf("%d\\n", ft_sqrt(1));', '1\n'], ['printf("%d\\n", ft_sqrt(-4));', '0\n'], ['printf("%d\\n", ft_sqrt(2147395600));', '46340\n'], ['printf("%d\\n", ft_sqrt(2147483647));', '0\n']] },
      { n: '02', name: 'ft_is_prime', proto: 'int ft_is_prime(int nb);', allowed: [],
        text: 'Return 1 if nb is a prime number, 0 otherwise. 0 and 1 are not prime.',
        ref: code(String.raw`
int ft_is_prime(int nb)
{
    int i = 2;

    if (nb < 2)
        return (0);
    while (i <= nb / i)
    {
        if (nb % i == 0)
            return (0);
        i++;
    }
    return (1);
}
`), tests: [['printf("%d%d%d%d\\n", ft_is_prime(0), ft_is_prime(1), ft_is_prime(2), ft_is_prime(3));', '0011\n'], ['printf("%d%d%d\\n", ft_is_prime(4), ft_is_prime(17), ft_is_prime(49));', '010\n'], ['printf("%d\\n", ft_is_prime(-7));', '0\n'], ['printf("%d\\n", ft_is_prime(2147483647));', '1\n']] }
    ],

    // ---------------------------------------------------------------- 12 · func
    func: [
      { n: '00', name: 'ft_iterative_factorial', proto: 'int ft_iterative_factorial(int nb);', allowed: [],
        text: 'Write an iterative function that returns nb! (the factorial). For a negative nb, return 0. (0! is 1.)',
        ref: code(String.raw`
int ft_iterative_factorial(int nb)
{
    int result = 1;

    if (nb < 0)
        return (0);
    while (nb > 1)
    {
        result *= nb;
        nb--;
    }
    return (result);
}
`), tests: [['printf("%d\\n", ft_iterative_factorial(5));', '120\n'], ['printf("%d\\n", ft_iterative_factorial(0));', '1\n'], ['printf("%d\\n", ft_iterative_factorial(-3));', '0\n'], ['printf("%d\\n", ft_iterative_factorial(12));', '479001600\n']] },
      { n: '01', name: 'ft_recursive_factorial', proto: 'int ft_recursive_factorial(int nb);', allowed: [], rules: [FORBID_LOOPS],
        text: 'The same, but **recursive**: no loops.',
        ref: code(String.raw`
int ft_recursive_factorial(int nb)
{
    if (nb < 0)
        return (0);
    if (nb <= 1)
        return (1);
    return (nb * ft_recursive_factorial(nb - 1));
}
`), tests: [['printf("%d\\n", ft_recursive_factorial(5));', '120\n'], ['printf("%d\\n", ft_recursive_factorial(0));', '1\n'], ['printf("%d\\n", ft_recursive_factorial(-1));', '0\n'], ['printf("%d\\n", ft_recursive_factorial(10));', '3628800\n']] },
      { n: '02', name: 'ft_iterative_power', proto: 'int ft_iterative_power(int nb, int power);', allowed: [],
        text: 'Return nb to the power of power. A negative power returns 0. 0 to the power 0 is 1.',
        ref: code(String.raw`
int ft_iterative_power(int nb, int power)
{
    int result = 1;

    if (power < 0)
        return (0);
    while (power > 0)
    {
        result *= nb;
        power--;
    }
    return (result);
}
`), tests: [['printf("%d\\n", ft_iterative_power(2, 10));', '1024\n'], ['printf("%d\\n", ft_iterative_power(-3, 3));', '-27\n'], ['printf("%d\\n", ft_iterative_power(0, 0));', '1\n'], ['printf("%d\\n", ft_iterative_power(5, -1));', '0\n']] },
      { n: '03', name: 'ft_fibonacci', proto: 'int ft_fibonacci(int index);', allowed: [], rules: [FORBID_LOOPS],
        text: 'Return the element at position index of the Fibonacci sequence (0, 1, 1, 2, 3, 5, 8…), starting at index 0. A negative index returns -1. **Recursive**, no loops.',
        ref: code(String.raw`
int ft_fibonacci(int index)
{
    if (index < 0)
        return (-1);
    if (index < 2)
        return (index);
    return (ft_fibonacci(index - 1) + ft_fibonacci(index - 2));
}
`), tests: [['printf("%d\\n", ft_fibonacci(0));', '0\n'], ['printf("%d\\n", ft_fibonacci(1));', '1\n'], ['printf("%d\\n", ft_fibonacci(10));', '55\n'], ['printf("%d\\n", ft_fibonacci(-5));', '-1\n']] }
    ],

    // ---------------------------------------------------------------- 13 · arrays
    arrays: [
      { n: '00', name: 'ft_rev_int_tab', proto: 'void ft_rev_int_tab(int *tab, int size);', allowed: [],
        text: 'Reverse the order of the elements of the array (in place). size is the number of elements.',
        ref: code(String.raw`
void ft_rev_int_tab(int *tab, int size)
{
    int i = 0;
    int tmp;

    while (i < size / 2)
    {
        tmp = tab[i];
        tab[i] = tab[size - 1 - i];
        tab[size - 1 - i] = tmp;
        i++;
    }
}
`), tests: [['int t[5] = {1, 2, 3, 4, 5};\n    ft_rev_int_tab(t, 5);\n    for (int i = 0; i < 5; i++) printf("%d ", t[i]);', '5 4 3 2 1 '], ['int t[4] = {1, 2, 3, 4};\n    ft_rev_int_tab(t, 4);\n    for (int i = 0; i < 4; i++) printf("%d ", t[i]);', '4 3 2 1 '], ['int t[1] = {7};\n    ft_rev_int_tab(t, 1);\n    printf("%d", t[0]);', '7']] },
      { n: '01', name: 'ft_sort_int_tab', proto: 'void ft_sort_int_tab(int *tab, int size);', allowed: [],
        text: 'Sort the array in ascending order (in place).',
        ref: code(String.raw`
void ft_sort_int_tab(int *tab, int size)
{
    int i;
    int j;
    int tmp;

    i = 0;
    while (i < size - 1)
    {
        j = 0;
        while (j < size - 1 - i)
        {
            if (tab[j] > tab[j + 1])
            {
                tmp = tab[j];
                tab[j] = tab[j + 1];
                tab[j + 1] = tmp;
            }
            j++;
        }
        i++;
    }
}
`), tests: [['int t[6] = {5, -3, 9, 0, 9, -8};\n    ft_sort_int_tab(t, 6);\n    for (int i = 0; i < 6; i++) printf("%d ", t[i]);', '-8 -3 0 5 9 9 '], ['int t[3] = {1, 2, 3};\n    ft_sort_int_tab(t, 3);\n    for (int i = 0; i < 3; i++) printf("%d ", t[i]);', '1 2 3 '], ['int t[1] = {42};\n    ft_sort_int_tab(t, 0);\n    printf("%d", t[0]);', '42']] },
      { n: '02', name: 'ft_max', proto: 'int ft_max(int *tab, unsigned int len);', allowed: [],
        text: 'Return the largest number of the array. If the array is empty (len is 0), return 0.',
        ref: code(String.raw`
int ft_max(int *tab, unsigned int len)
{
    unsigned int i = 1;
    int          max;

    if (len == 0)
        return (0);
    max = tab[0];
    while (i < len)
    {
        if (tab[i] > max)
            max = tab[i];
        i++;
    }
    return (max);
}
`), tests: [['int t[4] = {3, 9, -2, 7};\n    printf("%d\\n", ft_max(t, 4));', '9\n'], ['int t[3] = {-5, -2, -9};\n    printf("%d\\n", ft_max(t, 3));', '-2\n'], ['int t[1] = {0};\n    printf("%d\\n", ft_max(t, 0));', '0\n']],
        wrong: ['int ft_max(int *tab, unsigned int len)\n{\n    unsigned int i = 0;\n    int max = 0;\n    while (i < len)\n    {\n        if (tab[i] > max)\n            max = tab[i];\n        i++;\n    }\n    return (max);\n}\n'] }
    ],

    // ---------------------------------------------------------------- 14 · strings
    strings: [
      { n: '00', name: 'ft_putstr', proto: 'void ft_putstr(char *str);', allowed: ['write'],
        text: 'Write a function that displays a string of characters on the standard output.',
        ref: code(String.raw`
#include <unistd.h>

void ft_putstr(char *str)
{
    int i = 0;

    while (str[i])
        i++;
    write(1, str, i);
}
`), tests: [['ft_putstr("Hello");', 'Hello'], ['ft_putstr("");', ''], ['ft_putstr("tab\\there\\n");', 'tab\there\n']] },
      { n: '01', name: 'ft_strlen', proto: 'int ft_strlen(char *str);', allowed: [],
        text: 'Write a function that counts and returns the number of characters in a string.',
        ref: code(String.raw`
int ft_strlen(char *str)
{
    int i = 0;

    while (str[i])
        i++;
    return (i);
}
`), tests: [['printf("%d\\n", ft_strlen("ShifraBot"));', '9\n'], ['printf("%d\\n", ft_strlen(""));', '0\n'], ['printf("%d\\n", ft_strlen("a b\\tc"));', '5\n']] },
      { n: '02', name: 'ft_strcpy', proto: 'char *ft_strcpy(char *dest, char *src);', allowed: [],
        text: 'Reproduce the behaviour of `strcpy`: copy src (with its `\\0`) into dest and return dest.',
        ref: code(String.raw`
char *ft_strcpy(char *dest, char *src)
{
    int i = 0;

    while (src[i])
    {
        dest[i] = src[i];
        i++;
    }
    dest[i] = '\0';
    return (dest);
}
`), tests: [['char d[16];\n    char *r = ft_strcpy(d, "hello");\n    printf("%s %d\\n", d, r == d);', 'hello 1\n'], ['char d[8] = "xxxxxxx";\n    ft_strcpy(d, "ab");\n    printf("%s %d\\n", d, d[3]);', 'ab 120\n'], ['char d[4] = "zzz";\n    ft_strcpy(d, "");\n    printf("[%s]\\n", d);', '[]\n']],
        wrong: ['char *ft_strcpy(char *dest, char *src)\n{\n    int i = 0;\n    while (src[i])\n    {\n        dest[i] = src[i];\n        i++;\n    }\n    return (dest);\n}\n'] },
      { n: '03', name: 'ft_strcmp', proto: 'int ft_strcmp(char *s1, char *s2);', allowed: [],
        text: 'Reproduce `strcmp`: return the difference of the first two characters that differ (as unsigned char values), or 0 if the strings are equal.',
        ref: code(String.raw`
int ft_strcmp(char *s1, char *s2)
{
    int i = 0;

    while (s1[i] && s1[i] == s2[i])
        i++;
    return ((unsigned char)s1[i] - (unsigned char)s2[i]);
}
`), tests: [['printf("%d\\n", ft_strcmp("abc", "abc"));', '0\n'], ['printf("%d\\n", ft_strcmp("abc", "abd"));', '-1\n'], ['printf("%d\\n", ft_strcmp("abz", "ab"));', '122\n'], ['printf("%d\\n", ft_strcmp("", "A"));', '-65\n']] },
      { n: '04', name: 'ft_strupcase', proto: 'char *ft_strupcase(char *str);', allowed: [],
        text: 'Turn every lowercase letter of str into uppercase (in place) and return str.',
        ref: code(String.raw`
char *ft_strupcase(char *str)
{
    int i = 0;

    while (str[i])
    {
        if (str[i] >= 'a' && str[i] <= 'z')
            str[i] = str[i] - 32;
        i++;
    }
    return (str);
}
`), tests: [['char s[] = "Hello, 42 world!";\n    printf("%s\\n", ft_strupcase(s));', 'HELLO, 42 WORLD!\n'], ['char s[] = "{az}";\n    printf("%s\\n", ft_strupcase(s));', '{AZ}\n']] }
    ],

    // ---------------------------------------------------------------- 15 · putnbr
    putnbr: [
      { n: '00', name: 'ft_putnbr', proto: 'void ft_putnbr(int nb);', allowed: ['write'],
        text: 'Write a function that displays the number passed as a parameter. It must handle every possible int.',
        example: 'ft_putnbr(42);   →   42',
        ref: code(String.raw`
#include <unistd.h>

void ft_putnbr(int nb)
{
    char c;

    if (nb == -2147483648)
    {
        write(1, "-2147483648", 11);
        return ;
    }
    if (nb < 0)
    {
        write(1, "-", 1);
        nb = -nb;
    }
    if (nb >= 10)
        ft_putnbr(nb / 10);
    c = nb % 10 + '0';
    write(1, &c, 1);
}
`), tests: [['ft_putnbr(42);', '42'], ['ft_putnbr(0);', '0'], ['ft_putnbr(-7);', '-7'], ['ft_putnbr(2147483647);', '2147483647'], ['ft_putnbr(-2147483648);', '-2147483648']] },
      { n: '01', name: 'ft_atoi', proto: 'int ft_atoi(char *str);', allowed: [],
        text: 'Convert the beginning of str to an int:\n\n- skip white space (`\\t \\n \\v \\f \\r` and space)\n- then any number of `+` and `-`; an odd number of `-` makes the result negative\n- then read the digits, until the first non-digit',
        example: 'ft_atoi(" ---+--+1234ab567")   →   -1234',
        ref: code(String.raw`
int ft_atoi(char *str)
{
    int i = 0;
    int sign = 1;
    int result = 0;

    while (str[i] == ' ' || (str[i] >= 9 && str[i] <= 13))
        i++;
    while (str[i] == '+' || str[i] == '-')
    {
        if (str[i] == '-')
            sign = -sign;
        i++;
    }
    while (str[i] >= '0' && str[i] <= '9')
    {
        result = result * 10 + (str[i] - '0');
        i++;
    }
    return (result * sign);
}
`), tests: [['printf("%d\\n", ft_atoi(" ---+--+1234ab567"));', '-1234\n'], ['printf("%d\\n", ft_atoi("42"));', '42\n'], ['printf("%d\\n", ft_atoi("\\t\\n\\v 7x"));', '7\n'], ['printf("%d\\n", ft_atoi("--+0012"));', '12\n'], ['printf("%d\\n", ft_atoi("abc"));', '0\n'], ['printf("%d\\n", ft_atoi("+-+-5"));', '5\n']] },
      { n: '02', name: 'ft_putnbr_base', proto: 'void ft_putnbr_base(int nbr, char *base);', allowed: ['write'],
        text: 'Display nbr in the base given by the characters of base: `"0123456789"` is decimal, `"01"` binary, `"0123456789ABCDEF"` hex, `"poneyvif"` an octal base with letters.\n\nIf the base is invalid, display nothing. A base is invalid if it has fewer than 2 characters, contains `+` or `-`, or contains the same character twice.',
        ref: code(String.raw`
#include <unistd.h>

int base_len(char *base)
{
    int i = 0;
    int j;

    while (base[i])
    {
        if (base[i] == '+' || base[i] == '-')
            return (0);
        j = i + 1;
        while (base[j])
        {
            if (base[i] == base[j])
                return (0);
            j++;
        }
        i++;
    }
    if (i < 2)
        return (0);
    return (i);
}

void put_u(unsigned int n, char *base, unsigned int len)
{
    if (n >= len)
        put_u(n / len, base, len);
    write(1, &base[n % len], 1);
}

void ft_putnbr_base(int nbr, char *base)
{
    int          len = base_len(base);
    unsigned int u;

    if (len == 0)
        return ;
    if (nbr < 0)
    {
        write(1, "-", 1);
        u = -(unsigned int)nbr;
    }
    else
        u = nbr;
    put_u(u, base, len);
}
`), tests: [['ft_putnbr_base(42, "0123456789");', '42'], ['ft_putnbr_base(255, "0123456789ABCDEF");', 'FF'], ['ft_putnbr_base(-5, "01");', '-101'], ['ft_putnbr_base(13, "poneyvif");', 'ov'], ['ft_putnbr_base(-2147483648, "0123456789");', '-2147483648'],
        ['ft_putnbr_base(10, "0"); ft_putnbr_base(10, ""); ft_putnbr_base(10, "0+1"); ft_putnbr_base(10, "0-1"); ft_putnbr_base(10, "aba");', '']] }
    ],

    // ---------------------------------------------------------------- 16 · printf
    printf: [
      { n: '00', name: 'ft_print_ascii_table', proto: 'void ft_print_ascii_table(char from, char to);', allowed: ['printf'],
        text: 'For every character from `from` to `to` (both included), display one line: its code in decimal in 3 columns, a space, `0x` and its code in 2 uppercase hex digits, a space, the character itself, and a newline.',
        example: 'ft_print_ascii_table(\'A\', \'C\');\n 65 0x41 A\n 66 0x42 B\n 67 0x43 C',
        ref: code(String.raw`
#include <stdio.h>

void ft_print_ascii_table(char from, char to)
{
    while (from <= to)
    {
        printf("%3d 0x%02X %c\n", from, from, from);
        from++;
    }
}
`), tests: [["ft_print_ascii_table('A', 'C');", ' 65 0x41 A\n 66 0x42 B\n 67 0x43 C\n'], ["ft_print_ascii_table(' ', '#');", null], ["ft_print_ascii_table('z', 'a');", '']] },
      { n: '01', name: 'ft_print_money', proto: 'void ft_print_money(int cents);', allowed: ['printf'],
        text: 'Display an amount given in cents as units with exactly 2 decimals, then a newline: 1205 → `12.05`, −50 → `-0.50`, 7 → `0.07`.',
        ref: code(String.raw`
#include <stdio.h>

void ft_print_money(int cents)
{
    if (cents < 0)
    {
        printf("-");
        cents = -cents;
    }
    printf("%d.%02d\n", cents / 100, cents % 100);
}
`), tests: [['ft_print_money(1205);', '12.05\n'], ['ft_print_money(-50);', '-0.50\n'], ['ft_print_money(7);', '0.07\n'], ['ft_print_money(0);', '0.00\n'], ['ft_print_money(-123456);', '-1234.56\n']],
        wrong: ['#include <stdio.h>\nvoid ft_print_money(int cents)\n{\n    printf("%d.%02d\\n", cents / 100, cents % 100);\n}\n'] }
    ],

    // ---------------------------------------------------------------- 17 · structs
    structs: [
      { n: '00', name: 'ft_manhattan', proto: 'int ft_manhattan(t_point a, t_point b);', allowed: [],
        head: 'typedef struct s_point\n{\n    int x;\n    int y;\n}   t_point;\n',
        text: 'With `typedef struct s_point { int x; int y; } t_point;` (keep it in your file), return the Manhattan distance between a and b: |a.x − b.x| + |a.y − b.y|.',
        ref: code(String.raw`
typedef struct s_point
{
    int x;
    int y;
}   t_point;

int ft_manhattan(t_point a, t_point b)
{
    int dx = a.x - b.x;
    int dy = a.y - b.y;

    if (dx < 0)
        dx = -dx;
    if (dy < 0)
        dy = -dy;
    return (dx + dy);
}
`), tests: [['t_point a = {1, 2};\n    t_point b = {4, 6};\n    printf("%d\\n", ft_manhattan(a, b));', '7\n'], ['t_point a = {-3, 5};\n    t_point b = {2, -1};\n    printf("%d\\n", ft_manhattan(a, b));', '11\n'], ['t_point a = {0, 0};\n    printf("%d\\n", ft_manhattan(a, a));', '0\n']] },
      { n: '01', name: 'ft_oldest', proto: 'int ft_oldest(t_person *people, int n);', allowed: [],
        head: 'typedef struct s_person\n{\n    char name[16];\n    int  age;\n}   t_person;\n',
        text: 'With `typedef struct s_person { char name[16]; int age; } t_person;` (keep it in your file), return the **index** of the oldest person among the n in the array. If two are equally old, the first one wins. If n is 0, return -1.',
        ref: code(String.raw`
typedef struct s_person
{
    char name[16];
    int  age;
}   t_person;

int ft_oldest(t_person *people, int n)
{
    int i = 1;
    int best = 0;

    if (n <= 0)
        return (-1);
    while (i < n)
    {
        if (people[i].age > people[best].age)
            best = i;
        i++;
    }
    return (best);
}
`), tests: [['t_person p[3] = {{"Ada", 36}, {"Linus", 54}, {"Grace", 85}};\n    printf("%d\\n", ft_oldest(p, 3));', '2\n'], ['t_person p[3] = {{"A", 50}, {"B", 50}, {"C", 10}};\n    printf("%d\\n", ft_oldest(p, 3));', '0\n'], ['t_person p[1] = {{"x", 1}};\n    printf("%d\\n", ft_oldest(p, 0));', '-1\n']] }
    ],

    // ---------------------------------------------------------------- 18 · pointers
    pointers: [
      { n: '00', name: 'ft_ft', proto: 'void ft_ft(int *nbr);', allowed: [],
        text: 'Write a function that takes a pointer to int as a parameter, and sets the value 42 to that int.',
        ref: code(String.raw`
void ft_ft(int *nbr)
{
    *nbr = 42;
}
`), tests: [['int n = 0;\n    ft_ft(&n);\n    printf("%d\\n", n);', '42\n']] },
      { n: '01', name: 'ft_ultimate_ft', proto: 'void ft_ultimate_ft(int *********nbr);', allowed: [],
        text: 'Write a function that takes a pointer to pointer to pointer … (9 levels) to int, and sets the value 42 to that int.',
        ref: code(String.raw`
void ft_ultimate_ft(int *********nbr)
{
    *********nbr = 42;
}
`), tests: [['int n = 0; int *p1 = &n; int **p2 = &p1; int ***p3 = &p2; int ****p4 = &p3;\n    int *****p5 = &p4; int ******p6 = &p5; int *******p7 = &p6; int ********p8 = &p7;\n    ft_ultimate_ft(&p8);\n    printf("%d\\n", n);', '42\n']] },
      { n: '02', name: 'ft_swap', proto: 'void ft_swap(int *a, int *b);', allowed: [],
        text: 'Swap the values of two integers whose addresses are given as parameters.',
        ref: code(String.raw`
void ft_swap(int *a, int *b)
{
    int tmp;

    tmp = *a;
    *a = *b;
    *b = tmp;
}
`), tests: [['int a = 1;\n    int b = 2;\n    ft_swap(&a, &b);\n    printf("%d %d\\n", a, b);', '2 1\n'], ['int a = -5;\n    int b = -5;\n    ft_swap(&a, &b);\n    printf("%d %d\\n", a, b);', '-5 -5\n']] },
      { n: '03', name: 'ft_div_mod', proto: 'void ft_div_mod(int a, int b, int *div, int *mod);', allowed: [],
        text: 'Divide a by b. Store the result in the int pointed to by div, and the remainder in the int pointed to by mod.',
        ref: code(String.raw`
void ft_div_mod(int a, int b, int *div, int *mod)
{
    *div = a / b;
    *mod = a % b;
}
`), tests: [['int d;\n    int m;\n    ft_div_mod(17, 5, &d, &m);\n    printf("%d %d\\n", d, m);', '3 2\n'], ['int d;\n    int m;\n    ft_div_mod(-17, 5, &d, &m);\n    printf("%d %d\\n", d, m);', '-3 -2\n']] },
      { n: '04', name: 'ft_ultimate_div_mod', proto: 'void ft_ultimate_div_mod(int *a, int *b);', allowed: [],
        text: 'Divide *a by *b. Store the result in *a and the remainder in *b.',
        ref: code(String.raw`
void ft_ultimate_div_mod(int *a, int *b)
{
    int div;

    div = *a / *b;
    *b = *a % *b;
    *a = div;
}
`), tests: [['int a = 17;\n    int b = 5;\n    ft_ultimate_div_mod(&a, &b);\n    printf("%d %d\\n", a, b);', '3 2\n'], ['int a = 42;\n    int b = 1;\n    ft_ultimate_div_mod(&a, &b);\n    printf("%d %d\\n", a, b);', '42 0\n']],
        wrong: ['void ft_ultimate_div_mod(int *a, int *b)\n{\n    *a = *a / *b;\n    *b = *a % *b;\n}\n'] }
    ],

    // ---------------------------------------------------------------- 19 · heap
    heap: [
      { n: '00', name: 'ft_strdup', proto: 'char *ft_strdup(char *src);', allowed: ['malloc'],
        text: 'Reproduce `strdup`: return a new string, allocated with malloc, that is a copy of src. If malloc fails, return NULL.',
        ref: code(String.raw`
#include <stdlib.h>

char *ft_strdup(char *src)
{
    char *dup;
    int  len;
    int  i;

    len = 0;
    while (src[len])
        len++;
    dup = malloc(len + 1);
    if (dup == NULL)
        return (NULL);
    i = 0;
    while (i <= len)
    {
        dup[i] = src[i];
        i++;
    }
    return (dup);
}
`), tests: [['char *s = ft_strdup("ShifraBot");\n    printf("%s\\n", s);\n    s[0] = \'s\';\n    printf("%s\\n", s);\n    free(s);', 'ShifraBot\nshifraBot\n'], ['char *s = ft_strdup("");\n    printf("[%s]\\n", s);\n    free(s);', '[]\n']],
        wrong: ['#include <stdlib.h>\nchar *ft_strdup(char *src)\n{\n    int len = 0;\n    while (src[len])\n        len++;\n    char *d = malloc(len);\n    for (int i = 0; i <= len; i++)\n        d[i] = src[i];\n    return (d);\n}\n',
          'char *ft_strdup(char *src)\n{\n    return (src);\n}\n'] },
      { n: '01', name: 'ft_range', proto: 'int *ft_range(int min, int max);', allowed: ['malloc'],
        text: 'Return a new int array (malloc) with all values from min (included) to max (excluded). If min ≥ max, return NULL.',
        ref: code(String.raw`
#include <stdlib.h>

int *ft_range(int min, int max)
{
    int *tab;
    int i;

    if (min >= max)
        return (NULL);
    tab = malloc((max - min) * sizeof(int));
    if (tab == NULL)
        return (NULL);
    i = 0;
    while (min + i < max)
    {
        tab[i] = min + i;
        i++;
    }
    return (tab);
}
`), tests: [['int *t = ft_range(-2, 3);\n    for (int i = 0; i < 5; i++) printf("%d ", t[i]);\n    free(t);', '-2 -1 0 1 2 '], ['printf("%d\\n", ft_range(5, 5) == NULL);', '1\n'], ['printf("%d\\n", ft_range(7, 2) == NULL);', '1\n']] },
      { n: '02', name: 'ft_ultimate_range', proto: 'int ft_ultimate_range(int **range, int min, int max);', allowed: ['malloc'],
        text: 'Allocate an int array with all values from min to max (excluded), make *range point to it, and return its size. If min ≥ max, set *range to NULL and return 0. If malloc fails, return -1.',
        ref: code(String.raw`
#include <stdlib.h>

int ft_ultimate_range(int **range, int min, int max)
{
    int i;

    if (min >= max)
    {
        *range = NULL;
        return (0);
    }
    *range = malloc((max - min) * sizeof(int));
    if (*range == NULL)
        return (-1);
    i = 0;
    while (min + i < max)
    {
        (*range)[i] = min + i;
        i++;
    }
    return (max - min);
}
`), tests: [['int *r;\n    int n = ft_ultimate_range(&r, 10, 14);\n    printf("%d:", n);\n    for (int i = 0; i < n; i++) printf(" %d", r[i]);\n    free(r);', '4: 10 11 12 13'], ['int *r = (int *)1;\n    int n = ft_ultimate_range(&r, 3, 3);\n    printf("%d %d", n, r == NULL);', '0 1']] }
    ],

    // ---------------------------------------------------------------- 20 · args
    args: [
      { n: '00', name: 'ft_print_program_name', kind: 'prog', allowed: ['write'],
        text: 'Write a program that displays its own name (argv[0]) followed by a newline.',
        example: '$> ./a.out\n./a.out',
        ref: code(String.raw`
#include <unistd.h>

int main(int argc, char **argv)
{
    int i = 0;

    (void)argc;
    while (argv[0][i])
        i++;
    write(1, argv[0], i);
    write(1, "\n", 1);
    return (0);
}
`), tests: [{ args: [], want: './a.out\n' }, { args: ['x', 'y'], want: './a.out\n' }] },
      { n: '01', name: 'ft_print_params', kind: 'prog', allowed: ['write'],
        text: 'Write a program that displays its arguments, one per line, in the order they were given (not argv[0]).',
        ref: code(String.raw`
#include <unistd.h>

void ft_putstr(char *s)
{
    int i = 0;

    while (s[i])
        i++;
    write(1, s, i);
}

int main(int argc, char **argv)
{
    int i = 1;

    while (i < argc)
    {
        ft_putstr(argv[i]);
        write(1, "\n", 1);
        i++;
    }
    return (0);
}
`), tests: [{ args: ['test1', 'test2', 'test3'], want: 'test1\ntest2\ntest3\n' }, { args: [], want: '' }, { args: ['only'], want: 'only\n' }] },
      { n: '02', name: 'ft_rev_params', kind: 'prog', allowed: ['write'],
        text: 'Same, but the arguments in reverse order (last first), one per line.',
        ref: code(String.raw`
#include <unistd.h>

void ft_putstr(char *s)
{
    int i = 0;

    while (s[i])
        i++;
    write(1, s, i);
}

int main(int argc, char **argv)
{
    int i = argc - 1;

    while (i > 0)
    {
        ft_putstr(argv[i]);
        write(1, "\n", 1);
        i--;
    }
    return (0);
}
`), tests: [{ args: ['a', 'b', 'c'], want: 'c\nb\na\n' }, { args: [], want: '' }] },
      { n: '03', name: 'ft_sort_params', kind: 'prog', allowed: ['write'],
        text: 'Display the arguments sorted in ASCII order, one per line.',
        ref: code(String.raw`
#include <unistd.h>

int cmp(char *a, char *b)
{
    int i = 0;

    while (a[i] && a[i] == b[i])
        i++;
    return ((unsigned char)a[i] - (unsigned char)b[i]);
}

int main(int argc, char **argv)
{
    int  i;
    int  j;
    char *tmp;

    i = 1;
    while (i < argc)
    {
        j = i + 1;
        while (j < argc)
        {
            if (cmp(argv[i], argv[j]) > 0)
            {
                tmp = argv[i];
                argv[i] = argv[j];
                argv[j] = tmp;
            }
            j++;
        }
        j = 0;
        while (argv[i][j])
            j++;
        write(1, argv[i], j);
        write(1, "\n", 1);
        i++;
    }
    return (0);
}
`), tests: [{ args: ['pear', 'Apple', 'banana', 'apple'], want: 'Apple\napple\nbanana\npear\n' }, { args: ['b', 'a'], want: 'a\nb\n' }, { args: [], want: '' }] }
    ],

    // ---------------------------------------------------------------- files · headers & make
    files: [
      { n: '00', name: 'ft.h', kind: 'header', allowed: [],
        text: 'Create the header `ft.h`. It contains the prototypes of these functions:\n\n`void\tft_putchar(char c);`\n`void\tft_swap(int *a, int *b);`\n`void\tft_putstr(char *str);`\n`int\tft_strlen(char *str);`\n`int\tft_strcmp(char *s1, char *s2);`\n\nProtect it with an include guard. A header holds no function bodies.',
        support: {
          'ft_funcs.c': code(String.raw`
#include <unistd.h>
#include "ft.h"

void	ft_putchar(char c) { write(1, &c, 1); }
void	ft_swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }
void	ft_putstr(char *str) { while (*str) ft_putchar(*str++); }
int	ft_strlen(char *str) { int i = 0; while (str[i]) i++; return (i); }
int	ft_strcmp(char *s1, char *s2) { while (*s1 && *s1 == *s2) { s1++; s2++; } return ((unsigned char)*s1 - (unsigned char)*s2); }
`),
          'main.c': code(String.raw`
#include "ft.h"
#include "ft.h"

int	main(void)
{
	int	a = 1;
	int	b = 2;

	ft_swap(&a, &b);
	ft_putchar('0' + a);
	ft_putstr(" header\n");
	ft_putchar('0' + ft_strlen("abc"));
	ft_putchar(ft_strcmp("a", "b") < 0 ? '<' : '>');
	ft_putchar('\n');
	return (0);
}
`) },
        ref: code(String.raw`
#ifndef FT_H
# define FT_H

void	ft_putchar(char c);
void	ft_swap(int *a, int *b);
void	ft_putstr(char *str);
int		ft_strlen(char *str);
int		ft_strcmp(char *s1, char *s2);

#endif
`), tests: [{ args: [] }],
        rules: [{ require: /#\s*ifndef\s+FT_H\b/, msg: 'Protect ft.h with an include guard: #ifndef FT_H / # define FT_H / … / #endif.' },
          { require: /#\s*define\s+FT_H\b/, msg: 'The guard needs # define FT_H right after #ifndef FT_H.' },
          { forbid: /\)\s*\{/, msg: 'A header holds prototypes, not function bodies.' }],
        wrong: [
          'void ft_putchar(char c);\nvoid ft_swap(int *a, int *b);\nvoid ft_putstr(char *str);\nint ft_strlen(char *str);\nint ft_strcmp(char *s1, char *s2);\n',
          '#ifndef FT_H\n# define FT_H\nvoid ft_putchar(char c);\nvoid ft_swap(int *a, int *b);\nvoid ft_putstr(char *str);\nint ft_strlen(char *str);\n#endif\n',
          '#ifndef FT_H\n# define FT_H\nvoid ft_putchar(char c);\nvoid ft_swap(int a, int b);\nvoid ft_putstr(char *str);\nint ft_strlen(char *str);\nint ft_strcmp(char *s1, char *s2);\n#endif\n'] },
      { n: '01', name: 'ft_boolean.h', kind: 'header', allowed: ['write'],
        text: 'Create `ft_boolean.h` so that the given `main.c` compiles and works:\n\n- a type `t_bool`, with the values `TRUE` (1) and `FALSE` (0)\n- a macro `EVEN(nbr)`: true when nbr is even\n- `EVEN_MSG`: `"I have an even number of arguments.\\n"`\n- `ODD_MSG`: `"I have an odd number of arguments.\\n"`\n- `SUCCESS`: 0\n\nThe header includes what main.c needs to call write.',
        example: '$> ./ft_boolean\nI have an even number of arguments.\n$> ./ft_boolean toto\nI have an odd number of arguments.',
        support: {
          'main.c': code(String.raw`
#include "ft_boolean.h"

void	ft_putstr(char *str)
{
	while (*str)
		write(1, str++, 1);
}

t_bool	ft_is_even(int nbr)
{
	return ((EVEN(nbr)) ? TRUE : FALSE);
}

int	main(int argc, char **argv)
{
	(void)argv;
	if (ft_is_even(argc - 1) == TRUE)
		ft_putstr(EVEN_MSG);
	else
		ft_putstr(ODD_MSG);
	return (SUCCESS);
}
`) },
        ref: code(String.raw`
#ifndef FT_BOOLEAN_H
# define FT_BOOLEAN_H

# include <unistd.h>

typedef int	t_bool;

# define TRUE 1
# define FALSE 0
# define EVEN(nbr) ((nbr) % 2 == 0)
# define EVEN_MSG "I have an even number of arguments.\n"
# define ODD_MSG "I have an odd number of arguments.\n"
# define SUCCESS 0

#endif
`), tests: [{ args: [] }, { args: ['toto'] }, { args: ['a', 'b'] }, { args: ['a', 'b', 'c'] }],
        rules: [{ require: /#\s*ifndef\s+FT_BOOLEAN_H\b/, msg: 'Protect the header with an include guard: #ifndef FT_BOOLEAN_H.' },
          { require: /#\s*define\s+EVEN\s*\(/, msg: 'EVEN must be a macro with a parameter: # define EVEN(nbr) …' }],
        wrong: [
          '#ifndef FT_BOOLEAN_H\n# define FT_BOOLEAN_H\n# include <unistd.h>\ntypedef int t_bool;\n# define TRUE 1\n# define FALSE 0\n# define EVEN(nbr) ((nbr) % 2 == 1)\n# define EVEN_MSG "I have an even number of arguments.\\n"\n# define ODD_MSG "I have an odd number of arguments.\\n"\n# define SUCCESS 0\n#endif\n',
          '#ifndef FT_BOOLEAN_H\n# define FT_BOOLEAN_H\n# include <unistd.h>\ntypedef int t_bool;\n# define TRUE 1\n# define FALSE 0\n# define EVEN(nbr) ((nbr) % 2 == 0)\n# define EVEN_MSG "I have an even number of arguments."\n# define ODD_MSG "I have an odd number of arguments.\\n"\n# define SUCCESS 0\n#endif\n'] },
      { n: '02', name: 'ft_abs.h', kind: 'header', allowed: [],
        text: 'Create `ft_abs.h` with a macro `ABS` that is replaced by the absolute value of its argument:\n\n`# define ABS(Value) …`\n\nCareful: the argument can be any expression, like `ABS(2 - 5)` or `ABS(n * -1)`.',
        support: {
          'main.c': code(String.raw`
#include "ft_abs.h"

int	main(void)
{
	int	n = 21;

	put_nbr(ABS(-42)); put_char(' ');
	put_nbr(ABS(7)); put_char(' ');
	put_nbr(ABS(0)); put_char(' ');
	put_nbr(ABS(2 - 5)); put_char(' ');
	put_nbr(ABS(n * -1)); put_char(' ');
	put_nbr(ABS(-2147483647)); put_char(' ');
	put_nbr(10 - ABS(-3)); put_char('\n');
	return (0);
}
`) },
        ref: code(String.raw`
#ifndef FT_ABS_H
# define FT_ABS_H

# define ABS(Value) ((Value) < 0 ? -(Value) : (Value))

#endif
`), tests: [{ args: [] }],
        rules: [{ require: /#\s*ifndef\s+FT_ABS_H\b/, msg: 'Protect the header with an include guard: #ifndef FT_ABS_H.' },
          { require: /#\s*define\s+ABS\s*\(\s*Value\s*\)/, msg: 'The macro must be # define ABS(Value) …' }],
        wrong: [
          '#ifndef FT_ABS_H\n# define FT_ABS_H\n# define ABS(Value) Value < 0 ? -Value : Value\n#endif\n',
          '#ifndef FT_ABS_H\n# define FT_ABS_H\n# define ABS(Value) ((Value) < 0 ? -(Value) : (Value)\n#endif\n'] },
      { n: '03', name: 'ft_point.h', kind: 'header', allowed: [],
        text: 'Create `ft_point.h` so that the given `main.c` compiles: it needs a type `t_point`, a struct with two `int` fields `x` and `y`.',
        support: {
          'main.c': code(String.raw`
#include "ft_point.h"

void	set_point(t_point *point)
{
	point->x = 42;
	point->y = 21;
}

int	main(void)
{
	t_point	point;

	set_point(&point);
	put_nbr(point.x); put_char(' ');
	put_nbr(point.y); put_char(' ');
	put_nbr(sizeof(t_point)); put_char('\n');
	return (0);
}
`) },
        ref: code(String.raw`
#ifndef FT_POINT_H
# define FT_POINT_H

typedef struct s_point
{
	int	x;
	int	y;
}	t_point;

#endif
`), tests: [{ args: [] }],
        rules: [{ require: /#\s*ifndef\s+FT_POINT_H\b/, msg: 'Protect the header with an include guard: #ifndef FT_POINT_H.' }],
        wrong: ['#ifndef FT_POINT_H\n# define FT_POINT_H\ntypedef struct s_point { short x; short y; } t_point;\n#endif\n',
          'typedef struct s_point { int x; int y; } t_point;\n'] },
      { n: '04', name: 'Makefile', kind: 'make', allowed: [],
        text: 'The folder holds `ft.h` and five sources (open their tabs). Write a **Makefile** that builds the library **libft.a** from them.\n\n- `NAME = libft.a`, compile with `cc -Wall -Wextra -Werror`, pack with `ar rcs`\n- rules: `all` (the first one), `$(NAME)`, `clean` (removes the .o files), `fclean` (clean + removes libft.a), `re` (fclean + all)\n- a second `make` must do nothing (no relink)\n- the library works: `cc main.c -L. -lft` links\n\nTest it in the >_ Terminal with make, ls, make clean, make fclean, make re.',
        example: '$> make\ncc -Wall -Wextra -Werror -c ft_putchar.c -o ft_putchar.o\n…\nar rcs libft.a ft_putchar.o ft_swap.o ft_putstr.o ft_strlen.o ft_strcmp.o\n$> make\nmake: Nothing to be done for \'all\'.',
        support: {
          'ft.h': code(String.raw`
#ifndef FT_H
# define FT_H

void	ft_putchar(char c);
void	ft_swap(int *a, int *b);
void	ft_putstr(char *str);
int		ft_strlen(char *str);
int		ft_strcmp(char *s1, char *s2);

#endif
`),
          'ft_putchar.c': '#include <unistd.h>\n#include "ft.h"\n\nvoid\tft_putchar(char c)\n{\n\twrite(1, &c, 1);\n}\n',
          'ft_swap.c': '#include "ft.h"\n\nvoid\tft_swap(int *a, int *b)\n{\n\tint\tt;\n\n\tt = *a;\n\t*a = *b;\n\t*b = t;\n}\n',
          'ft_putstr.c': '#include "ft.h"\n\nvoid\tft_putstr(char *str)\n{\n\twhile (*str)\n\t\tft_putchar(*str++);\n}\n',
          'ft_strlen.c': '#include "ft.h"\n\nint\tft_strlen(char *str)\n{\n\tint\ti;\n\n\ti = 0;\n\twhile (str[i])\n\t\ti++;\n\treturn (i);\n}\n',
          'ft_strcmp.c': '#include "ft.h"\n\nint\tft_strcmp(char *s1, char *s2)\n{\n\twhile (*s1 && *s1 == *s2)\n\t{\n\t\ts1++;\n\t\ts2++;\n\t}\n\treturn ((unsigned char)*s1 - (unsigned char)*s2);\n}\n'
        },
        ref: 'NAME = libft.a\nCC = cc\nCFLAGS = -Wall -Wextra -Werror\nSRCS = ft_putchar.c ft_swap.c ft_putstr.c ft_strlen.c ft_strcmp.c\nOBJS = $(SRCS:.c=.o)\n\nall: $(NAME)\n\n$(NAME): $(OBJS)\n\tar rcs $(NAME) $(OBJS)\n\n%.o: %.c ft.h\n\t$(CC) $(CFLAGS) -c $< -o $@\n\nclean:\n\trm -f $(OBJS)\n\nfclean: clean\n\trm -f $(NAME)\n\nre: fclean all\n\n.PHONY: all clean fclean re\n',
        tests: [],
        wrong: [
          'NAME = libft.a\nSRCS = ft_putchar.c ft_swap.c ft_putstr.c ft_strlen.c ft_strcmp.c\nOBJS = $(SRCS:.c=.o)\nall: $(NAME)\n$(NAME): $(OBJS)\n    ar rcs $(NAME) $(OBJS)\n',
          'NAME = libft.a\nSRCS = ft_putchar.c ft_swap.c ft_putstr.c ft_strlen.c ft_strcmp.c\nOBJS = $(SRCS:.c=.o)\nall: $(NAME)\n$(NAME): $(OBJS)\n\tar rcs $(NAME) $(OBJS)\nclean:\n\trm -f $(OBJS)\nfclean: clean\n\trm -f $(NAME)\nre: fclean all\n',
          'NAME = libft.a\nCFLAGS = -Wall -Wextra -Werror\nSRCS = ft_putchar.c ft_swap.c ft_putstr.c ft_strlen.c ft_strcmp.c\nall: $(NAME)\n$(NAME):\n\tcc $(CFLAGS) -c $(SRCS)\n\tar rcs $(NAME) *.o\nclean:\n\trm -f *.o\nfclean: clean\n\trm -f $(NAME)\nre: fclean all\n.PHONY: all clean fclean re $(NAME)\n',
          'NAME = libft.a\nCFLAGS = -Wall -Wextra -Werror\nSRCS = ft_putchar.c ft_swap.c ft_putstr.c ft_strlen.c ft_strcmp.c\nOBJS = $(SRCS:.c=.o)\nall: $(NAME)\n$(NAME): $(OBJS)\n\tar rcs $(NAME) $(OBJS)\nclean:\n\trm -f $(OBJS)\nfclean:\n\trm -f $(NAME)\nre: fclean all\n.PHONY: all clean fclean re\n'] }
    ],


    // ---------------------------------------------------------------- 21 · bits
    bits: [
      { n: '00', name: 'print_bits', proto: 'void print_bits(unsigned char octet);', allowed: ['write'],
        text: 'Display a byte in binary, without a newline: the 8 bits, from the most significant to the least.',
        example: 'print_bits(2);   →   00000010',
        ref: code(String.raw`
#include <unistd.h>

void print_bits(unsigned char octet)
{
    int  i = 7;
    char c;

    while (i >= 0)
    {
        c = ((octet >> i) & 1) + '0';
        write(1, &c, 1);
        i--;
    }
}
`), tests: [['print_bits(2);', '00000010'], ['print_bits(255);', '11111111'], ['print_bits(0);', '00000000'], ['print_bits(128); print_bits(65);', '1000000001000001']] },
      { n: '01', name: 'reverse_bits', proto: 'unsigned char reverse_bits(unsigned char octet);', allowed: [],
        text: 'Return the byte with its bits in reverse order: `0010 0110` → `0110 0100`.',
        ref: code(String.raw`
unsigned char reverse_bits(unsigned char octet)
{
    unsigned char r = 0;
    int           i = 8;

    while (i--)
    {
        r = (r << 1) | (octet & 1);
        octet >>= 1;
    }
    return (r);
}
`), tests: [['printf("%d\\n", reverse_bits(38));', '100\n'], ['printf("%d\\n", reverse_bits(1));', '128\n'], ['printf("%d\\n", reverse_bits(255));', '255\n'], ['printf("%d\\n", reverse_bits(0));', '0\n']] },
      { n: '02', name: 'swap_bits', proto: 'unsigned char swap_bits(unsigned char octet);', allowed: [],
        text: 'Swap the two halves (4 bits each) of the byte: `0100 0001` → `0001 0100`.',
        ref: code(String.raw`
unsigned char swap_bits(unsigned char octet)
{
    return ((octet >> 4) | (octet << 4));
}
`), tests: [['printf("%d\\n", swap_bits(65));', '20\n'], ['printf("%d\\n", swap_bits(0xF0));', '15\n'], ['printf("%d\\n", swap_bits(0xAB));', '186\n']] },
      { n: '03', name: 'ft_count_bits', proto: 'int ft_count_bits(unsigned int n);', allowed: [],
        text: 'Return how many bits of n are 1.',
        ref: code(String.raw`
int ft_count_bits(unsigned int n)
{
    int count = 0;

    while (n)
    {
        count += n & 1;
        n >>= 1;
    }
    return (count);
}
`), tests: [['printf("%d\\n", ft_count_bits(0));', '0\n'], ['printf("%d\\n", ft_count_bits(7));', '3\n'], ['printf("%d\\n", ft_count_bits(0xFFFFFFFF));', '32\n'], ['printf("%d\\n", ft_count_bits(0x80000000));', '1\n']] }
    ],

    // ---------------------------------------------------------------- 22 · memory
    memory: [
      { n: '00', name: 'ft_strncpy', proto: 'char *ft_strncpy(char *dest, char *src, unsigned int n);', allowed: [],
        text: 'Reproduce `strncpy`: copy at most n characters of src into dest. If src is shorter than n, fill the rest of the n bytes with `\\0`. (If src is n or longer, dest is **not** terminated — that’s why strncpy is dangerous.) Return dest.',
        ref: code(String.raw`
char *ft_strncpy(char *dest, char *src, unsigned int n)
{
    unsigned int i = 0;

    while (i < n && src[i])
    {
        dest[i] = src[i];
        i++;
    }
    while (i < n)
    {
        dest[i] = '\0';
        i++;
    }
    return (dest);
}
`), tests: [['char d[8] = "xxxxxxx";\n    ft_strncpy(d, "ab", 5);\n    printf("%d %d %d %d %d %d\\n", d[0], d[1], d[2], d[4], d[5], d[6]);', '97 98 0 0 120 120\n'], ['char d[8] = "xxxxxxx";\n    char *r = ft_strncpy(d, "hello world", 3);\n    printf("%s %d\\n", d, r == d);', 'helxxxx 1\n']] },
      { n: '01', name: 'ft_strlcpy', proto: 'unsigned int ft_strlcpy(char *dest, char *src, unsigned int size);', allowed: [],
        text: 'Reproduce `strlcpy`, the **safe** copy: copy at most size − 1 characters of src into dest and **always** end dest with `\\0` (if size > 0). Return the length of src — so the caller can see if the text was cut.',
        ref: code(String.raw`
unsigned int ft_strlcpy(char *dest, char *src, unsigned int size)
{
    unsigned int len = 0;
    unsigned int i = 0;

    while (src[len])
        len++;
    if (size == 0)
        return (len);
    while (i < size - 1 && src[i])
    {
        dest[i] = src[i];
        i++;
    }
    dest[i] = '\0';
    return (len);
}
`), tests: [['char d[6];\n    unsigned int n = ft_strlcpy(d, "THIS TEXT IS WAY TOO LONG", 6);\n    printf("%s %u\\n", d, n);', 'THIS  25\n'], ['char d[16];\n    printf("%u %s\\n", ft_strlcpy(d, "ok", 16), d);', '2 ok\n'], ['char d[4] = "abc";\n    printf("%u %s\\n", ft_strlcpy(d, "xyz", 0), d);', '3 abc\n']] }
    ]
  };

  // ---------------- grading ----------------
  function each(fn) { for (var u in SETS) SETS[u].forEach(function (ex) { fn(ex, u); }); }
  each(function (ex, u) { ex.unit = u; ex.id = u + '/' + ex.n; ex.kind = ex.kind || 'func'; ex.file = ex.kind === 'header' || ex.kind === 'make' ? ex.name : ex.name + '.c'; });

  function strip(src) { return MS.strip(src); }
  function lineOf(src, pos) { return src.slice(0, pos).split('\n').length; }
  function show(s) {
    if (s == null) return '(nothing)';
    s = JSON.stringify(s);
    return s.length > 90 ? s.slice(0, 87) + '…"' : s;
  }
  function firstDiff(a, b) { var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }
  function around(s, i) { return show(s.slice(Math.max(0, i - 20), i + 30)); }

  // a starter file for an exercise
  function starter(ex) {
    if (ex.kind === 'make') return '# ' + ex.unit + ' · ex' + ex.n + ' · Makefile — the sources are in the tabs above.\n# Command lines start with a TAB (the Tab key types one here).\n\n';
    if (ex.kind === 'header') return '// ' + ex.unit + ' · ex' + ex.n + ' · ' + ex.file + '\n// ▶ Run builds the given main.c (open its tab) with your header.\n\n';
    var head = '// ' + ex.unit + ' · ex' + ex.n + ' · ' + ex.file + '\n// Allowed functions: ' + (ex.allowed.length ? ex.allowed.join(', ') : 'none') + '\n\n';
    var inc = [];
    ex.allowed.forEach(function (f) { var h = SH.C.HEADER_OF[f]; if (h && inc.indexOf(h) < 0) inc.push(h); });
    head += inc.map(function (h) { return '#include <' + h + '>\n'; }).join('') + (inc.length ? '\n' : '');
    if (ex.kind === 'prog') return head + (ex.tests.some(function (t) { return t.args; }) ? 'int main(int argc, char **argv)\n{\n    (void)argc;\n    (void)argv;\n\n    return (0);\n}\n' : 'int main(void)\n{\n\n    return (0);\n}\n');
    if (ex.head) head += ex.head + '\n';
    var p = ex.proto.replace(/;\s*$/, ''), ret = /^\s*void\s+[a-z_]/.test(p) ? '' : /\*\s*[a-z_]+\s*\(/.test(p) ? '    return (NULL);\n' : '    return (0);\n';
    var t = ex.tests[0][0];
    return head + p + '\n{\n' + (ret ? '\n' + ret : '\n') + '}\n\n' +
      '// Test it yourself: uncomment main, Run, and comment it out again before you submit.\n// The Grader brings its own main.\n' +
      (/printf/.test(t) ? '// #include <stdio.h>\n' : '') + (/free|malloc/.test(t) ? '// #include <stdlib.h>\n' : '') + '// int main(void)\n// {\n' + t.split('\n').map(function (l) { return '//     ' + l.trim(); }).join('\n') + '\n//     return (0);\n// }\n';
  }

  function harness(src, test) { return src + HARNESS_HEAD + '    ' + test + '\n    return (0);\n}\n'; }
  // the files the Grader builds: its own (support) files + yours
  function gradeFiles(ex, src) { var f = {}; for (var k in ex.support) f[k] = ex.support[k]; f[ex.file] = src; return f; }
  function runOne(ex, src, t) {
    if (ex.kind === 'header') return MS.runHeadless('', { files: gradeFiles(ex, src), main: 'main.c', args: t.args, argv0: './' + ex.name.replace(/\.h$/, ''), maxSteps: 3e6 });
    var prog = ex.kind === 'prog';
    return MS.runHeadless(prog ? src : harness(src, t[0]), { args: prog ? t.args : undefined, maxSteps: 3e6 });
  }

  // → { ok, lines: [{k: 'ok'|'ko'|'info'|'head', s}], why }
  function grade(ex, src) {
    var lines = [], why = '', ok = true, code = strip(src);
    function L(k, s) { lines.push({ k: k, s: s }); }
    function ko(s, detail) { ok = false; why = why || s; L('ko', s); (detail || []).forEach(function (d) { L('info', d); }); }
    L('head', '= ' + ex.unit + ' · ex' + ex.n + ' · ' + ex.name + ' ' + '='.repeat(Math.max(4, 40 - ex.name.length)));
    L('info', '$> checking ' + ex.file);

    // 1. a function exercise must not have a main
    if (ex.kind === 'func' && /\bmain\s*\(/.test(code)) { ko('Your file has a main().', ['The Grader brings its own main. Comment yours out before you submit.']); return finish(); }
    // 2. forbidden functions
    var bad = Object.keys(SH.C.BUILTINS).filter(function (f) { return ex.allowed.indexOf(f) < 0 && new RegExp('\\b' + f + '\\s*\\(').test(code); });
    if (bad.length) { ko('Forbidden function: ' + bad.join(', '), ['Allowed functions: ' + (ex.allowed.length ? ex.allowed.join(', ') : 'none') + '.']); return finish(); }
    L('ok', 'forbidden functions ......... none');
    // 3. subject rules
    var broken = (ex.rules || []).filter(function (r) { return r.require ? !r.require.test(code) : r.forbid.test(code); });
    if (ex.charLiteral && !/'(\\.|[^'\\])'/.test(src.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, ''))) broken.push({ msg: 'Use a character literal.' });
    if (broken.length) { ko('The subject isn’t respected: ' + broken[0].msg); return finish(); }
    if (ex.kind === 'make') return gradeMake();
    // 4. compile with -Wall -Wextra -Werror (only your file counts)
    if (ex.kind === 'header') {
      var hb = SH.Linker.build(gradeFiles(ex, src), 'main.c');
      if (!hb.ok) { var he = hb.errors[0]; ko('Compilation error', [(he.kind === 'link' ? 'linker: ' : (he.file || '?') + ':' + (he.line || '?') + ': ') + he.message]); return finish(); }
      if ((hb.warnings || []).length) { var hw = hb.warnings[0]; ko('-Werror: a warning counts as an error', [(hw.file || '?') + ':' + (hw.line || '?') + ': ' + hw.message]); return finish(); }
      L('ok', 'cc -Wall -Wextra -Werror *.c ... OK');
    }
    var alone = ex.kind === 'prog' ? src : src + '\n\nint main(void)\n{\n    return (0);\n}\n';
    var res = ex.kind === 'header' ? { ok: true, warnings: [] } : SH.C.compile(alone);
    if (!res.ok) { var e = res.errors[0]; ko('Compilation error', ['line ' + (e.line || '?') + ': ' + e.message]); return finish(); }
    var w = (res.warnings || []).filter(function (x) { return x.pos == null || x.pos < src.length; });
    if (w.length) { ko('-Werror: a warning counts as an error', ['line ' + (w[0].line || '?') + ': ' + w[0].message]); return finish(); }
    if (ex.kind !== 'header') L('ok', 'cc -Wall -Wextra -Werror .... OK');
    // 5. the tests: your code against the reference, byte by byte
    var n = ex.tests.length;
    for (var i = 0; i < n; i++) {
      var t = ex.tests[i], label = ex.kind === 'header' ? './' + ex.name.replace(/\.h$/, '') + (t.args && t.args.length ? ' ' + t.args.join(' ') : '') : ex.kind === 'prog' ? './' + ex.name + (t.args && t.args.length ? ' ' + t.args.map(function (a) { return /\s/.test(a) ? '"' + a + '"' : a; }).join(' ') : '') : t[0].split('\n').map(function (l) { return l.trim(); }).join(' ');
      var mine = runOne(ex, src, t), want = runOne(ex, ex.ref, t);
      var tag = 'test ' + (i + 1) + '/' + n + '  ' + (label.length > 60 ? label.slice(0, 57) + '…' : label);
      if (mine.compileError) { ko(tag, ['does not compile with the Grader’s main: ' + mine.compileError.message]); break; }
      if (mine.timeout) { ko(tag, ['Timeout: your code ran too long (an infinite loop?)']); break; }
      if (mine.waiting) { ko(tag, ['Your code waits for a touch — not allowed here.']); break; }
      if (mine.error) {
        var at = mine.error.file ? ' (' + mine.error.file + ':' + mine.error.line + ')' : mine.error.pos != null && mine.error.pos < src.length ? ' (your line ' + mine.error.line + ')' : '';
        ko(tag, ['Crash' + at + ': ' + mine.error.message]); break;
      }
      if (mine.out !== want.out) {
        var d = firstDiff(mine.out, want.out);
        ko(tag, ['expected: ' + show(want.out), 'got:      ' + show(mine.out)].concat(want.out.length > 60 ? ['first difference at byte ' + d + ': expected ' + around(want.out, d) + ', got ' + around(mine.out, d)] : []));
        break;
      }
      if (ex.face) {
        var fa = mine.frames[mine.frames.length - 1].b, fb = want.frames[want.frames.length - 1].b, diff = [];
        SH.Face.FIELDS.forEach(function (f) {
          var A = mine.frames[mine.frames.length - 1].f[f.name], B = want.frames[want.frames.length - 1].f[f.name];
          if (String(A) !== String(B)) diff.push('face.' + f.name + ': expected ' + JSON.stringify(B) + ', got ' + JSON.stringify(A));
        });
        if (diff.length) { ko(tag, diff); break; }
        void fa; void fb;
      }
      if (mine.leaks && mine.leaks.length && !(want.leaks && want.leaks.length)) L('info', '   (note: ' + mine.leaks.length + ' block(s) still allocated at the end — a leak)');
      L('ok', tag);
    }
    return finish();
    // a Makefile: run make for real in a terminal without a screen, and look at what it did
    function gradeMake() {
      var M;
      try { M = SH.Make.parse(src, 'Makefile'); } catch (e) { ko('make: the Makefile can\'t be read', [e.message].concat(e.hint ? [e.hint] : [])); return finish(); }
      var need = ['all', 'clean', 'fclean', 're'].filter(function (n) { return !M.rules.some(function (r) { return SH.Make.expand(r.targets.join(' '), M.vars, {}, []).split(/\s+/).indexOf(n) >= 0; }); });
      if (need.length) { ko('Missing rule: ' + need[0]); return finish(); }
      if (M.first !== 'all') { ko('all must be the first rule (a plain make builds the first rule).'); return finish(); }
      L('ok', 'rules all clean fclean re ... OK');
      var files = gradeFiles(ex, src), T = SH.Terminal.headless(files), lib = 'libft.a';
      var srcs = Object.keys(files).filter(function (f) { return /\.c$/.test(f); });
      var r = T.run('make');
      if (r.status) { ko('$> make  failed', r.out.trim().split('\n').slice(-4)); return finish(); }
      if (!T.libs[lib]) { ko('$> make  did not create ' + lib); return finish(); }
      var members = Object.keys(T.libs[lib].objs), miss = srcs.map(function (f) { return f.replace(/\.c$/, '.o'); }).filter(function (o) { return members.indexOf(o) < 0; });
      if (miss.length) { ko(lib + ' is missing ' + miss[0], ['ar t ' + lib + ': ' + members.join(' ')]); return finish(); }
      var ccs = r.out.split('\n').filter(function (l) { return /^(cc|gcc|clang)\s/.test(l); });
      var noFlags = ccs.filter(function (l) { return !(/-Wall/.test(l) && /-Wextra/.test(l) && /-Werror/.test(l)); });
      if (!ccs.length || noFlags.length) { ko('Every compilation must use -Wall -Wextra -Werror', noFlags.slice(0, 1).map(function (l) { return 'make ran: ' + l; })); return finish(); }
      L('ok', '$> make ...................... ' + lib + ' (' + members.length + ' objects)');
      r = T.run('make');
      var again = r.out.split('\n').filter(function (l) { return /^(cc|gcc|clang|ar)\s/.test(l); });
      if (again.length) { ko('$> make  again rebuilds (relink)', ['nothing changed, but make ran: ' + again[0]]); return finish(); }
      L('ok', '$> make ...................... nothing to do (no relink)');
      files['test_main.c'] = '#include "ft.h"\n\nint\tmain(void)\n{\n\tft_putstr("libft works\\n");\n\treturn (ft_strlen("") + ft_strcmp("a", "a"));\n}\n';
      r = T.run('cc -Wall -Wextra -Werror test_main.c -L. -lft -o test_libft');
      if (r.status) { ko('cc test_main.c -L. -lft  does not link', r.out.trim().split('\n').slice(0, 2)); return finish(); }
      delete files['test_main.c']; delete T.bins.test_libft;
      L('ok', '$> cc main.c -L. -lft ........ OK');
      r = T.run('make clean');
      var leftO = Object.keys(T.objs);
      if (r.status || leftO.length) { ko('$> make clean  must remove the .o files', leftO.length ? ['still there: ' + leftO.join(' ')] : r.out.trim().split('\n').slice(-2)); return finish(); }
      if (!T.libs[lib]) { ko('$> make clean  removed ' + lib + ' too: only fclean removes it'); return finish(); }
      L('ok', '$> make clean ................ OK');
      T.run('make');
      r = T.run('make fclean');
      if (r.status || T.libs[lib] || Object.keys(T.objs).length) { ko('$> make fclean  must remove the .o files and ' + lib, ['left: ' + Object.keys(T.objs).concat(T.libs[lib] ? [lib] : []).join(' ')]); return finish(); }
      L('ok', '$> make fclean ............... OK');
      r = T.run('make re');
      if (r.status || !T.libs[lib]) { ko('$> make re  must rebuild ' + lib, r.out.trim().split('\n').slice(-2)); return finish(); }
      L('ok', '$> make re ................... OK');
      return finish();
    }
    function finish() {
      L(ok ? 'grade-ok' : 'grade-ko', 'Grade: ' + (ok ? '100' : '0') + ' / 100' + (ok ? '  ✓' : ''));
      return { ok: ok, lines: lines, why: why };
    }
  }

  var ALL = [];
  each(function (ex) { ALL.push(ex); });
  SH.Exercises = {
    sets: SETS, all: ALL,
    of: function (unit) { return SETS[unit] || []; },
    byId: function (id) { return ALL.filter(function (e) { return e.id === id; })[0]; },
    starter: starter, grade: grade, harness: harness
  };
})();
