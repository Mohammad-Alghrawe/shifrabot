int main() {
  strcpy(face.message, "0123456789ABCDEF\x03");
  printf("mood=%d\n", face.mood);
  for (int i = 0; i < 23; i++) printf("%02X ", ((uint8_t *)&face)[i]);
  printf("\n");
  face.message[16] = 2;
  printf("mood=%d\n", face.mood);
  face.eye_color = 2;
  face.effect |= FX_BLUSH | FX_WINK_L;
  printf("%d %d\n", face.eye_color, face.effect);
  Face *f = &face;
  f->brightness = 99;
  f->eye_open = f->eye_open / 2;
  printf("%d %d\n", face.brightness, face.eye_open);
  char *p = face.message;
  p[0] = 'H'; p[1] = 'i'; p[2] = 0;
  printf("%s\n", face.message);
  return 0;
}
