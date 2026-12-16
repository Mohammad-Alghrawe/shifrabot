int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }
int fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }
void count(int n) { for (int i = 0; i < n; i++) { if (i == 2) continue; if (i == 5) break; printf("%d,", i); } printf("\n"); }
int main(void) {
  for (int i = 0; i < 10; i++) printf("%d ", fib(i));
  printf("\n%d\n", fact(10));
  count(9);
  int n = 0;
  while (1) { n++; if (n > 6) break; }
  printf("%d\n", n);
  int m = 10;
  do { m -= 3; } while (m > 0);
  printf("%d\n", m);
  for (int k = 0; k < 6; k++) {
    switch (k) {
      case 0: printf("zero "); break;
      case 1:
      case 2: printf("small "); 
      case 3: printf("three-ish "); break;
      default: printf("big ");
    }
  }
  printf("\n");
  int a = 3, b = 4;
  int mx = a > b ? a : b;
  printf("%d\n", mx);
  int c = (a++, b++, a + b);
  printf("%d\n", c);
  int sum = 0;
  for (int i = 0, j = 10; i < j; i++, j--) sum += i * j;
  printf("%d\n", sum);
  int x = 0;
  if (x == 0 && (x = 5)) printf("x=%d\n", x);
  if (x != 5 || (x = 9)) printf("x=%d\n", x);
  for (;;) { x++; if (x > 12) break; }
  printf("%d\n", x);
  return 0;
}
