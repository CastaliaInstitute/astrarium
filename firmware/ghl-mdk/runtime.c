#include <string.h>
void *memcpy(void *d, const void *s, size_t n) {
  for (size_t i = 0; i < n; i++)
    ((unsigned char *)d)[i] = ((const unsigned char *)s)[i];
  return d;
}
void *memset(void *d, int c, size_t n) {
  for (size_t i = 0; i < n; i++)
    ((unsigned char *)d)[i] = c;
  return d;
}
int memcmp(const void *a, const void *b, size_t n) {
  for (size_t i = 0; i < n; i++) {
    int diff = ((const unsigned char *)a)[i] - ((const unsigned char *)b)[i];
    if (diff)
      return diff;
  }
  return 0;
}
size_t strlen(const char *s) {
  size_t n = 0;
  while (s[n])
    n++;
  return n;
}
