# Notes for teachers

## Links
Add these to `app/index.html` (or to `https://mohammad-alghrawe.github.io/shifrabot/app/`):

| Link | Opens |
|---|---|
| `?unlock=1` | every unit, exercise and mission, without finishing the ones before |
| `?unit=pointers&part=learn` | a unit directly (`part`: `learn` or `practice`) |
| `?ex=putnbr/00` | an exercise (unit id / number) |
| `?mission=radar` | a mission |
| `?virtual=1` | start on the virtual robot |
| `?host=192.168.1.50` | fill in this robot address (the student presses **Connect**) |

Unit ids, in course order: hello, syntax, robot, build, reader, vars, types, bases, ops, casts, decide, for,
while, func, arrays, strings, putnbr, printf, structs, pointers, idioms, heap, args, bits, memory, files.

Mission ids: wake, boxes, battery, radar, tickle, dance, backup, surgeon, signals, overflow.

## Solutions
`node tools/build-solutions.js` writes `teacher/ShifraBot_Solutions.html`: every exercise with its subject, a
reference solution and the grader's tests. Keep it for yourself. The `teacher/` folder is ignored by git and
is never part of a release or of the website.

Practice steps and missions also have model solutions in the app: a student sees them after finishing a
practice, or behind the third hint of a mission.

## Progress
Progress is stored in the browser (localStorage), per unit id, so it survives updates of the course.
The Notebook (📓) collects the *Remember* card of every unit and can be printed.

## Suggested plan (45–60 minute lessons)
1. Hello, Grammar · 2. Meet ShifraBot, From Code to Robot · 3. Read C like the Compiler, Variables, Data Types ·
4. Number Bases, Operators, Casts · 5. Decisions, loops · 6. Functions, Arrays · 7. Strings, Numbers & Text, printf ·
8. Structs, Pointers, C Shortcuts · 9. Heap, Arguments, Bits · 10. Memory & Safety, Many Files & make.

The course is written for ages 18+.
