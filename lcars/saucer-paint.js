export const saucerPaintPresets = {
  red: {
    cabin: { walls: 0x992d3c, frame: 0xc53c46, rim: 0xb33842, seats: 0xf4e8dd, base: 0x372831, console: 0xcd3942 },
    label: 'Red', hull: 0xd91d25, underside: 0x571b24, trim: 0xadb7be, fittings: 0x8a1925,
    metalness: .12, roughness: .28
  },
  yellow: {
    cabin: { walls: 0xe7a724, frame: 0xffd446, rim: 0xe77628, seats: 0xfff2cf, base: 0x26384a, console: 0xf9ce62 },
    label: 'Yellow Submarine', hull: 0xffd21a, underside: 0xd87b19, trim: 0xffedb2, fittings: 0xf0542e,
    metalness: .08, roughness: .34
  },
  nautilus: {
    cabin: { walls: 0x75452e, frame: 0xc2944f, rim: 0x9a5c34, seats: 0xc88d54, base: 0x302622, console: 0xd4a966 },
    label: 'Nautilus', hull: 0xe6ac36, underside: 0x513727, trim: 0xc2944f, fittings: 0x96583a,
    metalness: .38, roughness: .39
  },
  'sand-beige': {
    cabin: { walls: 0xb29a79, frame: 0xe1ceb0, rim: 0x994439, seats: 0x854b3e, base: 0x453d37, console: 0xcfba98 },
    label: 'Sand Beige Metallic', hull: 0xc2ae89, underside: 0x574e44, trim: 0x8c7662, fittings: 0x9d4136,
    metalness: .48, roughness: .36, stripe: 0xb21b25
  }
};

export const defaultSaucerPaint = 'red';

const preference = 'astrarium-nautilus-paint';

export function bindSaucerPaint(select, apply) {
  for (const [value, { label }] of Object.entries(saucerPaintPresets)) {
    select.add(new Option(label, value));
  }
  function choose(value) {
    const preset = Object.hasOwn(saucerPaintPresets, value) ? value : defaultSaucerPaint;
    select.value = preset;
    apply(preset);
  }
  let saved;
  try { saved = localStorage.getItem(preference); } catch {}
  choose(saved);
  select.disabled = false;
  select.addEventListener('change', () => {
    choose(select.value);
    try { localStorage.setItem(preference, select.value); } catch {}
  });
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) choose(event.newValue);
  });
}
