---
name: k-draw
description: Draw Excalidraw diagrams that pass a strict check. Use for any diagram in K Library, docs, READMEs or slides, or when asked for an Excalidraw visual.
---

# K Draw

You write a small JSON spec. The script draws it with the real Excalidraw library and checks it. A drawing is done only when both gates pass. Never hand over one that fails, and never loosen a rule to get a pass.

## Setup (once)
`npm run setup` in this folder. Needs Node 20 or newer.

## Workflow
1. Write the `message` first: the one thing a reader should learn. If you need two, make two drawings.
2. Copy the closest file in `examples/` and edit it.
3. **Gate 1, the checker:** `node scripts/kdraw.mjs my.json --out out`. Fix every line and run again.
4. Open the PNG and look at it. The checker can't see bad taste: big empty areas, uneven spacing, labels far from what they describe.
5. **Gate 2, the blind reader:** give a new agent only the PNG, never the spec or your explanation. Ask: "What is this drawing telling you? Then list anything unclear, wrong or ambiguous." If its answer doesn't match `message`, redraw. Don't argue with the reader.
6. Commit the `.json` and the `.excalidraw`. Anyone can open the `.excalidraw` file at excalidraw.com and edit it.

## Spec
```json
{"message": "...", "sources": {"0.97": {"file": "run.md", "find": "0.968"}},
 "elements": [
  {"type":"rectangle","id":"a","x":0,"y":0,"width":160,"height":80,"backgroundColor":"#e4dcff","label":{"text":"Target\nspeed"}},
  {"type":"arrow","id":"a1","from":"a","to":"b","sides":["right","left"],"via":[[300,40]]},
  {"type":"text","id":"t","x":0,"y":120,"text":"note","fontSize":20,"on":["a"]},
  {"type":"math","id":"m","x":80,"y":200,"center":true,"tex":"k_S + k_V\\,\\omega","size":24}]}
```
- Shapes: `rectangle`, `ellipse`, `diamond`. Set `zone: true` on a box that is a background area.
- `on`: this text or math is meant to sit on that shape.
- `free: true`: an arrow that isn't attached, such as a dimension line.
- `over`: ids an arrow may cross. Rarely right. Reroute first.
- `sources`: every decimal, and every number of three or more digits, needs one. `file` plus `find` (the exact text in that file), or `calc`, or `note`. The checker opens the file. If you can't source a number, take it out.

## Look
- All words in Excalifont. Math is the only exception, and must be a `math` element.
- Ink `#1e1e1e`, violet `#5f4bb0`, violet fill `#e4dcff`, gray fill `#f1f3f5`, red `#c92a2a` for errors only.
- Violet marks the one thing to notice. If everything is violet, nothing is.
- Title 32, labels 20, never under 18. Keep it under about 1000 wide.
- Draw the real thing when there is one (a wheel, a field, a path). Boxes are for ideas and systems.
- Say so on the drawing if something isn't to scale.

## When you change a rule
Add a case to `scripts/test.mjs` that fails without it, then run `npm test`.
