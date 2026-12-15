// Retain compressed imagery, leaving GPU textures and decoded bitmaps to each renderer.
const capacity = 32 * 1024 * 1024;
const recent = new Map();
let used = 0;

export async function landscapeImage(url, signal, priority = 'auto') {
  signal?.throwIfAborted?.();
  const hit = recent.get(url);
  if (hit) {
    recent.delete(url);
    recent.set(url, hit);
    if (hit.expires > Date.now()) return hit.blob;
    recent.delete(url);
    used -= hit.blob.size;
  }
  const response = await fetch(url, { signal, priority });
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) throw new Error('Landscape HTTP ' + response.status);
  const blob = await response.blob();
  const control = response.headers.get('cache-control') || '';
  const maxAge = Number(control.match(/\bmax-age=(\d+)/i)?.[1] ?? 600);
  const remaining = maxAge - Number(response.headers.get('age') || 0);
  if (remaining > 0 && !/no-cache|no-store/i.test(control) && blob.size && blob.size <= capacity &&
      blob.type.startsWith('image/') && !recent.has(url)) {
    while (used + blob.size > capacity) {
      const oldest = recent.keys().next().value;
      used -= recent.get(oldest).blob.size;
      recent.delete(oldest);
    }
    recent.set(url, { blob, expires: Date.now() + Math.min(remaining, 1800) * 1000 });
    used += blob.size;
  }
  return blob;
}
