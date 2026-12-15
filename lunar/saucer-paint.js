export const saucerPaintPresets = {
  red: {
    label: 'Red', hull: 0xd91d25, underside: 0x571b24, trim: 0xadb7be, fittings: 0x8a1925,
    metalness: .12, roughness: .28
  },
  yellow: {
    label: 'Yellow Submarine', hull: 0xffd21a, underside: 0xd87b19, trim: 0xffedb2, fittings: 0xf0542e,
    metalness: .08, roughness: .34
  },
  nautilus: {
    label: 'Nautilus', hull: 0xe6ac36, underside: 0x513727, trim: 0xc2944f, fittings: 0x96583a,
    metalness: .38, roughness: .39
  },
  'sand-beige': {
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
