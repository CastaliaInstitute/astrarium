#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <vector>
#include <zlib.h>
// From the repository root on a little-endian host
// clang++ -std=c++17 -O3 scripts/bake_chambers.cpp -lz -o /tmp/chambers
// node scripts/pack_flight.mjs /tmp/flight.bin && /tmp/chambers /tmp/flight.bin
//
// Rasterize masonry alone with a wider field of view. Omitting the vehicle
// and sculptures allows more wall surfaces to survive the bake.
using namespace std;
struct V {
  float x, y, z;
  V operator-(V a) const { return {x - a.x, y - a.y, z - a.z}; }
  V operator+(V a) const { return {x + a.x, y + a.y, z + a.z}; }
  V operator*(float f) const { return {x * f, y * f, z * f}; }
  float dot(V a) const { return x * a.x + y * a.y + z * a.z; }
  V norm() const { return *this * (1 / sqrt(dot(*this))); }
  V cross(V a) const {
    return {y * a.z - z * a.y, z * a.x - x * a.z, x * a.y - y * a.x};
  }
};
struct Tri {
  V a, b, c;
  int id;
};
const int w = 160, h = 90;
float zbuf[w * h];
int ids[w * h];
V project(V a) {
  float d = 1 / a.z;
  return {w * .5f + 61 * d * a.x, h * .5f + 61 * d * a.y, d};
}
void paint(V a, V b, V c, int id) {
  a = project(a);
  b = project(b);
  c = project(c);
  int l = max(0, int(min({a.x, b.x, c.x}))),
      r = min(w - 1, int(max({a.x, b.x, c.x})));
  int t = max(0, int(min({a.y, b.y, c.y}))),
      u = min(h - 1, int(max({a.y, b.y, c.y})));
  if (l > r || t > u)
    return;
  b = b - a;
  c = c - a;
  float det = b.x * c.y - b.y * c.x;
  if (abs(det) < 1e-8)
    return;
  for (int y = t; y <= u; y++)
    for (int x = l; x <= r; x++) {
      float i = ((x + .5f - a.x) * c.y - (y + .5f - a.y) * c.x) / det;
      float j = ((y + .5f - a.y) * b.x - (x + .5f - a.x) * b.y) / det;
      if (i < 0 || j < 0 || i + j > 1)
        continue;
      float z = a.z + b.z * i + c.z * j;
      int k = y * w + x;
      if (z > zbuf[k]) {
        zbuf[k] = z;
        ids[k] = id;
      }
    }
}
uint32_t checksum(const char *file) {
  ifstream stream(file, ios::binary);
  char buf[65536];
  uint32_t result = 0;
  while (stream) {
    stream.read(buf, sizeof buf);
    result = crc32(result, (Bytef *)buf, stream.gcount());
  }
  return result;
}
int main(int argc, char **argv) {
  if (argc != 2)
    return 1;
  ifstream in("player/projectorlauncher/src/main/assets/scene/terrain.bin",
              ios::binary);
  int count;
  in.read((char *)&count, 4);
  if (!in || count < 1 || count > 4096)
    return 1;
  vector<Tri> mesh;
  vector<uint32_t> mask(count, ~0u);
  uint32_t covered = 0;
  for (int i = 0; i < count; i++) {
    int k, v, n;
    float box[4];
    in.read((char *)&k, 4);
    in.read((char *)&v, 4);
    in.read((char *)&n, 4);
    in.read((char *)box, 16);
    if (!in || v < 0 || v > 10000000 || n < 0 || n > 30000000 || n % 3)
      return 1;
    if (k != 2 || hypot(box[0], box[2]) > box[3] + 65) {
      in.seekg(36 * v + 4 * n, ios::cur);
      continue;
    }
    mask[i] = 0;
    vector<V> p(v * 3);
    in.read((char *)p.data(), 36 * v);
    for (int j = 0; j < n; j += 3) {
      int f[3];
      in.read((char *)f, 12);
      if (!in || *min_element(f, f + 3) < 0 || *max_element(f, f + 3) >= v)
        return 1;
      mesh.push_back({p[3 * f[0]], p[3 * f[1]], p[3 * f[2]], i});
    }
  }
  ifstream track(argv[1], ios::binary);
  track.seekg(12);
  float row[15];
  int step = 0;
  while (track.read((char *)row, 60)) {
    if (row[1] > -49 || step++ % 4)
      continue;
    V eye{row[5], row[6], row[7]}, target{row[8], row[9], row[10]};
    V f = (target - eye).norm(), right = f.cross({0, 1, 0}).norm(),
      up = right.cross(f);
    auto view = [&](V p) {
      V d = p - eye;
      return V{right.dot(d), up.dot(d), f.dot(d)};
    };
    fill_n(zbuf, w * h, 1.f / 36);
    fill_n(ids, w * h, -1);
    for (auto tri : mesh) {
      V p[] = {view(tri.a), view(tri.b), view(tri.c)}, q[5];
      int n = 0;
      for (int i = 0; i < 3; i++) {
        V a = p[(i + 2) % 3], b = p[i];
        if ((a.z < .035f) != (b.z < .035f))
          q[n++] = a + (b - a) * ((.035f - a.z) / (b.z - a.z));
        if (b.z >= .035f)
          q[n++] = b;
      }
      for (int i = 2; i < n; i++)
        paint(q[0], q[i - 1], q[i], tri.id);
    }
    // Union the visible meshes over neighboring metres on either side
    // of the eye. The lateral turn shares the same longitudinal bin.
    int bin = int(.406737f * eye.x - .913545f * eye.z);
    uint32_t nearby = 0;
    for (int b = max(0, bin - 2); b <= min(30, bin + 2); b++)
      nearby |= 1u << b;
    covered |= nearby;
    for (int id : ids)
      if (id >= 0)
        mask[id] |= nearby;
  }
  if (!in || !track.eof() || step < 1000 || (covered & 0x7ffffff) != 0x7ffffff)
    return 1;
  ofstream out("player/projectorlauncher/src/main/assets/scene/chambers.bin",
               ios::binary);
  auto write = [&](uint32_t n) {
    for (int i = 0; i < 4; i++)
      out.put((n >> (8 * i)) & 255);
  };
  write(checksum("player/projectorlauncher/src/main/assets/scene/terrain.bin"));
  write(checksum(argv[1]));
  write(count);
  for (auto bits : mask) {
    // Keep the whole stair crest in the sanctuary. Thin edges of the
    // landing can appear between samples as the camera turns to the statues.
    if (bits & 0x700u)
      bits |= 0xffu;
    write(bits | ~covered);
  }
  out.close();
  return out ? 0 : 1;
}
