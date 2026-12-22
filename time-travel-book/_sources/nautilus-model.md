# Nautilus model

Edit [the shared model](../parent-pwa/models/aluminum-saucer.js) to change the ship. Each scene calls `createNautilus()` to get an independent instance. The older `createAluminumSaucer` name is an alias for the same function.

```js
const model = createNautilus({ animateBoarding: true })
model.setPaint('nautilus')
model.setGlassTransparency(.7)
const { ship } = model
const { cockpit, controls, helmDisplays } = model.cabin
```

The first read of `model.cabin` builds the interior. Subsequent reads return the same cockpit and live instruments. Attach the cockpit to the ship for a fitted model, or give the hull and cabin separate scene parents for pilot cameras. Apply the longitudinal scale once. Local +X points forward, +Y up and +Z starboard. Rear camera locations and the side console position share [the cabin layout](../parent-pwa/models/nautilus-layout.js).

## Derived formats

- [The workshop](../scripts/nautilus_workshop.mjs) sets the flight pose and units for the viewer and GLB. The viewer uses the model's glass and thrust controls directly.
- [The print builder](../scripts/build_nautilus_model.py) reads `geometrySpec` from the model. The bed, raised windows, reinforced details and suspension holes are fabrication adaptations. The separate puppet stage has its own seat and connector dimensions.
- [The native exporter](../player/nautilusgl/export-ship.mjs) generates the simplified opaque exterior for Safari and UNESCO. Their Android builds choose the paint and whether to include the parked pose.

## Checks and regeneration

Run from the repository root.

```sh
node scripts/check_nautilus_common.mjs
node scripts/check_nautilus_rear.mjs
node scripts/check_nautilus_gimbals.mjs
uv run scripts/build_nautilus_model.py
node scripts/nautilus_view.cjs
node scripts/check_nautilus_model.cjs
```

The viewer also uses the existing puppet-stage GLB. Rebuild distributed HTML, ZIP and Android packages after changing the source. Slice revised prints before relying on existing print estimates.
