# Astrarium public catalog API

This Cloudflare Worker serves the packed Gaia tile catalog from the private
R2 bucket `astrarium-gaia-catalog`, and star and black hole naming registries
from Cloudflare D1. The public root page remains the existing GitHub Pages site;
Cloudflare routes only `/api/v1/*` to this Worker.

The bucket contents mirror `astrarium-stars/`: `manifest.json`, then each
`L0`–`L11` directory with its binary data and index objects. Tile responses
are uncompressed bytes in the existing `StarStore` wire format.

Deploy with `wrangler deploy` after the R2 bucket is populated. Cloudflare
DNS must proxy `astrarium.castalia.institute` for the Worker route to match.

## Star naming registry

The D1 database `astrarium-star-registry` stores both registries. Apply new
schema migrations with `wrangler d1 migrations apply astrarium-star-registry
--remote`, then deploy the Worker. Registry routes are:

- `GET /api/v1/star-names` — list approved proposals.
- `POST /api/v1/star-names` — submit `{ name, ra, dec, distanceLy?, proposer?, story? }`.
- `GET /api/v1/star-names?status=all` — list entries for curator review.
- `GET /api/v1/black-hole-names` — list approved black hole name proposals.
- `POST /api/v1/black-hole-names` — submit `{ name, ra, dec, distanceLy?, massSolar?, type?, proposer?, story? }`.
- `GET /api/v1/black-hole-names?status=all` — list entries for curator review.

New proposals are pending and never appear in the public listing until a
curator approves them directly in D1, for example:
`wrangler d1 execute astrarium-star-registry --remote --command "UPDATE star_name_proposals SET status='approved' WHERE id='…'"`.
For black holes, update `black_hole_name_proposals` in the same way.
Names are unique among pending and approved entries. This is a community
registry of names attached to sky coordinates, not a claim of official
astronomical naming or ownership. Black hole types are `stellar`, `intermediate`,
`supermassive`, `candidate`, or `unknown`.
