enum Color { RED, GREEN = 5, BLUE };
typedef unsigned char byte;
static int counter = 3;
const int LIMIT = 4;
int next_id(void) { static int id = 100; return id++; }
float avg(int a, int b) { return (a + b) / 2.0f; }
int main() {
  printf("%d %d %d\n", RED, GREEN, BLUE);
  byte b = 300 - 44; printf("%d\n", b);
  printf("%d %d %d\n", next_id(), next_id(), counter);
  printf("%d\n", next_id());
  float f = 3.7f; int i = f; printf("%d\n", i);
  double d = 10 / 4; printf("%.2f\n", d);
  d = 10 / 4.0; printf("%.2f %.1f\n", d, avg(3, 4));
  printf("%.3f %e %g\n", 3.14159, 12345.678, 0.5);
  int neg = -3.9; printf("%d\n", neg);
  printf("%d\n", LIMIT * 2);
  bool ok = 5; printf("%d\n", ok);
  bool no = 0; printf("%d\n", !no);
  int v = (int)3.99 + (int)-2.5; printf("%d\n", v);
  unsigned int big = 4000000000u; printf("%u\n", big);
  printf("%d\n", (int)(char)200);
  printf("%%done\n");
  return 0;
}
