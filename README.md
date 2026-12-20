# Museum of selves

A personal website where past versions of me stand as figurines in a 3D gallery.

- `/` is the hallway, with a door for each section of my resume. Click a door to go in.
- `/?section=education` and `/?section=experience` are the exhibits behind the doors. Click a
  figurine to walk up to it, drag to turn it, and press Escape to step back. The arrow keys move
  to the next figurine. `/?section=all` shows every figurine in one room.
- `/?outfit=<name>` shows one outfit on its own, and `/?outfit=base` shows the plain figure.

Built with TypeScript, React, Vite and React Three Fiber (three.js).

## Run it

```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # type-check and build to dist/
npm run typecheck  # type-check only
```

## How the figure is made

The body and hair aren't modelled in Blender. Each is a *signed-distance field*: a function
that says how far any point is from the surface. Simple shapes (ellipsoids, capsules) are
blended together with a smooth union, so the wrists, ankles and neck flow into each other.
A surface-nets mesher turns each field into a triangle mesh, in a Web Worker so the page
stays responsive.

| File | What it does |
| --- | --- |
| `src/figure/sdf.ts` | Distance helpers: capsule, ellipsoid, smooth union and cut |
| `src/figure/body.ts` | Body shape and proportions; tags each surface point with a body part |
| `src/figure/hair.ts` | Hair shape: crown, back, face-framing pieces, curtain bangs, middle part |
| `src/figure/surfaceNets.ts` | Turns a distance field into a mesh |
| `src/figure/mesh.worker.ts` | Builds the meshes off the main thread |
| `src/figure/look.ts` | Colours, eye styles, and painting clothes onto the body |
| `src/components/Figure.tsx` | The figure: body, hair, eyes, blush |
| `src/components/Eyes.tsx` | Eye styles |
| `src/outfits/MichiganGraduate.tsx` | Sample outfit: cap, gown, stole, tassel and diploma. View it at `/?outfit=michigan-graduate` |
| `src/outfits/AmazonIntern.tsx` | Outfit: hoodie, jeans, badge, backpack, iced latte and banana. View it at `/?outfit=amazon-intern` |
| `src/outfits/DatadogIntern.tsx` | Outfit: purple tee, trousers, badge, laptop and iced coffee. View it at `/?outfit=datadog-intern` |
| `src/outfits/StrykerMdp.tsx` | Outfit: sweater, jeans, headphones, scalpel, instrument tray, Raspberry Pi camera and tablet. View it at `/?outfit=stryker-mdp` |
| `src/outfits/HarvardMasters.tsx` | Outfit: cream sweater with a crimson H, backpack and laptop. View it at `/?outfit=harvard-masters` |
| `src/outfits/SledLabResearcher.tsx` | Outfit: navy sweater with a maize M, a paper, and three robot agents solving an Einstein puzzle. View it at `/?outfit=sled-lab-researcher` |
| `src/outfits/shared.tsx` | Sweater, trousers, sneakers, backpack, iced drinks and helpers used by several outfits |
| `src/outfits/index.ts` | The outfits, with the title, caption and arch colour of each. Add new outfits here, then to a section in `src/sections.ts` |
| `src/figure/sculpt.ts` | Builds each outfit piece once and reuses it |
| `src/sections.ts` | The resume sections: each door's title, its gallery colour, the figurine on show, and who stands behind it. Add new doors here |
| `src/components/Hallway.tsx` | The hallway: walls, glass doors, lettering, and the walk through a door |
| `src/components/theme.ts` | Every colour and light in the building |
| `src/components/common.ts` | Small helpers |
| `src/components/Floor.tsx` | The oak floor and its soft reflection |
| `src/components/Plant.tsx` | The potted plant |
| `src/components/Glass.tsx` | The clear glass of the doors and cases |
| `src/components/Lobby.tsx` | One exhibit: figures, signs, camera moves, clicks and keys |
| `src/components/LobbyRoom.tsx` | The exhibit's curved hall: wall, arches, title and lights |
| `src/components/Studio.tsx` | The single-figure page: scene, lighting, turntable and drag-to-turn |

To change proportions, edit the numbers in `body.ts` (units: feet at y = 0, head centre at y = 1.68).
To restyle the hair, edit `hair.ts`.
