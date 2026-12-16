#define N 5
int g[N] = {1, 2, 3};
char name[] = "ShifraBot";
int grid[3][4];
int total(int *a, int n) { int s = 0; for (int i = 0; i < n; i++) s += a[i]; return s; }
void upper(char *s) { while (*s) { if (*s >= 'a' && *s <= 'z') *s -= 32; s++; } }
int main() {
  printf("%d %d %d %d %d\n", g[0], g[1], g[2], g[3], g[4]);
  printf("%d\n", total(g, N));
  printf("%s %d %d\n", name, (int)sizeof(name), (int)strlen(name));
  for (int r = 0; r < 3; r++) for (int c = 0; c < 4; c++) grid[r][c] = r * 10 + c;
  printf("%d %d %d\n", grid[1][2], grid[2][3], (int)sizeof(grid));
  char buf[32];
  strcpy(buf, "hello");
  strcat(buf, " robot");
  upper(buf);
  printf("%s (%d)\n", buf, (int)strlen(buf));
  printf("%d %d %d\n", strcmp("abc", "abd") < 0, strcmp("b", "a") > 0, strcmp("same", "same"));
  char msg[16];
  int n = sprintf(msg, "n=%03d!", 7);
  printf("%s %d\n", msg, n);
  snprintf(msg, 6, "%s", "abcdefghij");
  printf("%s\n", msg);
  int arr[] = {5, 3, 9, 1, 7};
  int len = sizeof(arr) / sizeof(arr[0]);
  for (int i = 0; i < len - 1; i++)
    for (int j = 0; j < len - 1 - i; j++)
      if (arr[j] > arr[j + 1]) { int t = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = t; }
  for (int i = 0; i < len; i++) printf("%d ", arr[i]);
  printf("\n");
  int z[4] = {[2] = 8};
  printf("%d %d %d %d\n", z[0], z[1], z[2], z[3]);
  char s2[8] = "ab";
  printf("%d %d %d\n", s2[2], s2[7], s2[1]);
  memset(z, 0, sizeof(z)); printf("%d\n", z[2]);
  int src[3] = {4, 5, 6}, dst[3];
  memcpy(dst, src, sizeof(src));
  printf("%d%d%d\n", dst[0], dst[1], dst[2]);
  printf("[%s][%10s][%-6s][%.3s]\n", "x", "right", "left", "truncate");
  puts("puts works");
  putchar('!'); putchar('\n');
  char tmp[10];
  strncpy(tmp, "hi", 5);
  printf("%d %d %d\n", tmp[0], tmp[2], tmp[4]);
  return 0;
}
