# Quicktextures

A static, browser-only generator for tileable architectural textures: planks and
tiles for simple 3D renderings. Set the bond, pick wood or stone, tune the grain
or veining, check the repeat, and download. No server, no uploads, no build step.

Live at <https://quicktextures.1pagetool.com/> — GitHub Pages served through
Cloudflare (proxied, SSL mode Full). Part of the same 1page tool family as
Quicktiles and JPG Converter.

## What it does

- **Pattern** — square or rectangular modules of any size (width × height),
  laid as **Stack** (rows and columns), **Staggered** (brick bond, every other row
  shifted by half a module) or **Random** (each course cut into random plank
  lengths that add up to the full width). A **Metric · cm / Imperial · in**
  switch sets the units: metric steps in 0.5 cm, imperial in 0.1 in, and the
  pattern readout gives imperial sizes in inches with feet in parentheses.
  Switching units converts the module sizes of both families, and the header
  specimens load sensible inch dimensions (72 × 9 in oak, 24 × 24 in Carrara,
  24 × 12 in Nero) when imperial is active.
- **Count** — *Across* and *Down* set how many modules the tile contains; the
  texture always closes on whole pieces. In random mode *Across* is the nominal
  number of planks per course.
- **Joints** — divider (grout) colour and width. The width is shown at 1024 px
  and scales with the output size; `0` removes the divider.
- **Wood** — five grain structures (Oak cathedral rings, Ash straight fine grain,
  Walnut flowing waves, Pine broad bands, Cedar weathered fibre), with grain
  intensity, knotting, colour variation and horizontal/vertical grain direction.
  Every plank gets its own seed, tone shift, ring placement and optional knots.
  Wood is rendered with 4-sample rotated-grid supersampling (and grout-edge
  blending) so thin ring lines and knots stay smooth instead of stair-stepped.
- **Stone & tile** — five veining structures (Flowing veins, Fine network,
  Brecciated, Vein-cut travertine, Cleft slate) and colour mixes including
  Calacatta, Carrara, Nero Marquina, Verde Alpi, Rosso Levanto, Travertine and
  Bluestone. Set the base colour, vein colour, vein intensity, vein thickness and
  per-tile colour variation. **Specular edge** adds a polished bevel highlight
  (light on the top and left rims, shadow on the bottom and right) with an
  adjustable edge shine.
- **Size** — the texture defaults to **1024 px on its longest side**. The shorter
  side follows the pattern's aspect ratio (`cols × width : rows × height`), so a
  4 × 4 grid of 60 × 60 cm tiles is 1024 × 1024 px while two 180 cm planks in
  eight 20 cm courses come out at 1024 × 455 px. Output sizes are 512, 1024 and
  2048 px; the live preview stays at up to 1024 px and the full resolution is
  drawn when you download.
- **Seed** — the same seed always reproduces the exact same planks, veins and
  tone shifts. Shuffle picks a new one.
- **Preview** — 1×1, 2×2 or 3×3 repeats on a dark stage to check the seams.
  Click one of the three specimen cards in the header to load an example.
- **Layout** — the preview is pinned on the left while the settings rail (pattern,
  joints, surface and download) scrolls on the right; on tablets and phones the
  preview sticks to the top of the screen and settings scroll beneath it. On
  those small screens the preview slides out of the way once the download panel
  comes into reach (or when you tap the chevron in the stage header), and a
  **Show preview** pill brings it back; scrolling up shows it again automatically.
- **Download** — PNG (lossless), JPG or WebP (with a quality slider). Files are
  named with the real-world size of one module and of the whole pattern in the
  active unit, e.g. `quicktextures-stone-network-24x12in - 72x48in-seed12.jpg`
  for a 24 × 12 in tile with 3 across and 4 down. The export panel shows the
  exact filename before you download.

Everything runs on the visitor's machine with the Canvas API. The only network
requests are the two Google Fonts stylesheets.

## How the tile stays seamless

The pattern is defined in logical units: `pattern = (cols × tileW) × (rows × tileH)`.
The output width and height scale that rectangle uniformly so its longest side is
the chosen size. Each piece has a logical position in the pattern; pieces that
cross the right edge are drawn again on the left with the same seed and local
coordinates, and vertical joints get half a divider from each neighbouring row.
Rows and columns therefore sum to the exact pattern size, and every element is
drawn — grain, veins, knots, edge bevel — from its own local coordinates, so
nothing is cut mid-stroke at the wrap.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup: hero specimens, control schedule, stage and export panel |
| `styles.css` | All styling (1page palette, pinned preview, scrolling settings rail) |
| `engine.js` | Seeded noise, wood and stone shaders, pattern geometry, `renderTexture` |
| `app.js` | State, control wiring, preview drawing, downloads and hero samples |
| `favicon.svg` | Icon |
| `CNAME` | Custom domain for GitHub Pages |
| `.nojekyll` | Tells Pages to publish the files as-is |

## Run locally

```bash
python3 -m http.server 8125
```

Then open <http://localhost:8125>. Any static server works; the app uses ES
modules, so opening `index.html` from `file://` will not work.

## Deploy to GitHub Pages

The site is plain static files at the repository root, so Pages serves it directly:
Settings → Pages → Deploy from a branch → `main` / `/ (root)`.

Custom domain: `quicktextures.1pagetool.com` is set in Settings → Pages and in
`CNAME`. In Cloudflare (zone `1pagetool.com`) it is a proxied `CNAME` for
`quicktextures` pointing to `themrfoxjr.github.io`, with SSL/TLS mode **Full** —
the same setup as `quicktiles.1pagetool.com` and `jpg.1pagetool.com`.

Cloudflare caches `.css` and `.js` per edge location for hours, so each release
bumps the `?v=` query on `styles.css` and `app.js` in `index.html` (and on the
`engine.js` import in `app.js`). Bump it whenever any of those files changes.

## Notes and limits

- Output is a flat colour texture (no normal/roughness maps yet). The specular
  edge is painted into the albedo as a highlight and shadow bevel.
- The random bond gives each course the same number of planks as *Across*, with
  randomised lengths; every course sums to the full texture width.
- Previews never exceed 1024 px on the long side; choosing a 2048 px export draws
  the full-size tile at download time (about 2–3 seconds on a laptop, mostly the
  wood supersampling).
- Stone keeps a single sample per pixel (its veins are soft gradients); wood uses
  four, so a 1024 px wood preview takes roughly 150 ms to draw.
- At 0 px divider, adjacent pieces meet directly. Their tone shifts still make
  the joints between pieces visible, just without grout.

## Possible next steps

- Chevron / herringbone and quarter-offset brick bonds
- Normal and roughness maps alongside the colour texture
- More stone families (terrazzo chips, split-face travertine, concrete)
- Save and share presets through the URL
