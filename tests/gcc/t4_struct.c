typedef struct { char c; int i; short s; } Mixed;
struct Point { int x, y; };
typedef struct Point Point;
struct Node { int v; struct Node *next; };
void move(Point *p, int dx) { p->x += dx; (*p).y -= dx; }
int sumPt(Point p) { p.x = 1000; return p.x + p.y; }
void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }
int main() {
  printf("%d\n", (int)sizeof(Mixed));
  Point p = {3, 4};
  move(&p, 2);
  printf("%d %d\n", p.x, p.y);
  printf("%d %d\n", sumPt(p), p.x);
  Point q = p; q.x = 99; printf("%d %d\n", p.x, q.x);
  Point pts[3] = {{1, 2}, {3, 4}, {.y = 6}};
  printf("%d %d %d\n", pts[1].x, pts[2].x, pts[2].y);
  Point *pp = pts; pp++; printf("%d\n", pp->y);
  printf("%d\n", (int)(&pts[2] - &pts[0]));
  int a = 1, b = 2; swap(&a, &b); printf("%d %d\n", a, b);
  struct Node n3 = {3, 0}, n2 = {2, &n3}, n1 = {1, &n2};
  for (struct Node *n = &n1; n; n = n->next) printf("%d ", n->v);
  printf("\n");
  int arr[4] = {10, 20, 30, 40};
  int *ip = arr + 1;
  printf("%d %d %d\n", *ip, ip[1], *(ip + 2));
  int **ipp = &ip; **ipp = 21; printf("%d\n", arr[1]);
  Mixed m = {'x', 7, 3};
  printf("%c %d %d\n", m.c, m.i, m.s);
  uint8_t *raw = (uint8_t *)&face;
  printf("%d %d\n", raw[19], raw[21]);
  face.look_x = -20;
  printf("%d %u\n", face.look_x, raw[17]);
  return 0;
}
