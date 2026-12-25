# K Suite site and K Library

## Write in K Library

```bash
npm install
npm run write
```

It opens the editor in your browser. Click and type, as in GitBook.

- **`/`** adds a heading, list, equation, diagram, table, picture, code or note. Markdown works too: `## `, `- `, `$x$`, `$$ `, and pasted Markdown.
- **Select text** for bold, links, code and inline math. Hover left of a block for **+** and a grip that moves, copies or deletes it.
- **Pages** on the left: drag to reorder, or press Alt with an arrow key. The amber dot means draft.
- **Sections** have an icon and a hue. Click the icon in the page list to change it.
- **It saves as you type** into `content/library`. Nothing is uploaded and there's no login: commit and push when you're happy. Older copies and deleted pages stay in `.history` on your computer.
- **Amber boxes** are gaps for you. The facts inside are sourced, the sentence is yours. Press **Filled in** to drop the box.
- **Pictures** go to `public/img/library` and into the repo, so they become public when you push.
- **View page** opens the real site in another tab and starts it the first time. Each library page there has an **Edit** button.
- The editor only runs on your computer. The site you upload doesn't contain it.

The same files can be edited by hand. If one changes while it's open in the editor, you're asked which version to keep.

## Questions and moving figures

All three go in a page's `.mdx`. Leave a blank line around the figure or the explanation.

```mdx
<Guess ask="A question?" options={["One", "Two"]} answer={1} hints={["What picking One gets wrong", ""]}>

The explanation.

</Guess>

<Auto moves={{ "Loop time": [8, 95] }}>
  <LoopGap />
</Auto>

<Try ask="Set the loop time so the robot moves under 2 cm between looks." slider="Loop time" goal={[5, 13]} why="1.5 m/s for 13 ms is 1.95 cm." high="The robot goes further than 2 cm before it looks again.">
  <LoopGap />
</Try>
```

- **Guess** asks before it tells. Keep the opening tag on one line.
- **Auto** plays the figure's sliders until the reader touches it. Without `moves` it redraws a still figure piece by piece.
- **Try** is answered on the figure: the reader sets one slider and presses Check. `slider` is the slider's exact name, `goal` the range that is right in the slider's own units. Work the range out, don't eyeball it. Don't put it inside `Auto`.
- `npm run check` fails on a slider name the figure doesn't have, or an answer number past the options.

## Drawing kit

In `components/sketch.tsx`. For a figure that plays over time, not only with sliders:

```tsx
const { ref, w } = useWidth(), clock = useClock(ref, 4, 2);   // loops 0 to 4 s; rests at 2 with reduced motion
return <Figure svg={ref} w={w} h={240} label="…" controls={<><PlayPause clock={clock} /><Slide name="Time" value={clock.t} set={clock.set} min={0} max={4} step={0.05} unit=" s" digits={1} /></>}>
  <Tags w={w} h={240} at={[{ x, y, text: 'where it is', color: REAL }, { x: gx, y, text: 'target', color: TARGET }]} />
</Figure>;
```

- **Colors** mean the same everywhere: `REAL` blue, `TARGET` amber, `GOOD` green, `WRONG` coral.
- **Tags** puts each name next to its spot and moves it if it would cover another. Keep to about four.
- **useClock** plays only while on screen. Call `clock.stop()` when the reader drags something. A clocked figure needs no `<Auto>`.

## What readers can do

- **Find a page** by problem ("my lift falls down") or by idea (SOTM). Every page has `aliases:`, the words people type. Problems and their causes are in `lib/problems.mjs`, and `scripts/search.test.mjs` holds search to real queries.
- **Copy an equation** as LaTeX or as a picture, and a diagram as a picture. Selecting text copies the LaTeX of any equation in it.
- **How it was tested** is a section at the end of each page, with a link under the title. Leave a line empty and it isn't shown.

## The rest

`node design/marks.mjs` (from the repo root) writes every icon file.


`npm run dev` runs the whole site.

- **Finish a page:** set `status: ready`. The build stops if a gap or its proof is missing.
- **Public build:** `PUBLIC=1 npm run build` leaves out every draft. With no ready pages, the site says the library isn't open yet.
- **Snippets, not programs.** One idea in each, 8 lines at most, a title in the fence (```` ```java title="Read the speed" ````), then a few words on what it does. The check warns about drafts and stops a ready page.
- **Page icons** are picked from the words in the title. To choose another, add `icon: camera` at the top of the file. Names are in `lib/icons.json`, drawings in `components/icons.tsx`.
- **Topics** are headings in `content/library/meta.json`: `---[key]Topic---` with an icon, `---Subtopic---` without. A new page has to be listed under one, or the check fails. The files stay flat, so moving a page between topics never changes its address.
- **Page ideas** are in `lib/ideas.json`. They are folded away at the bottom of the front page of the draft site and never in the public build. `npm run page "Learn from the last run"` starts one with its icon and question filled in, then add it to `content/library/meta.json`.
- **Diagrams** live in `components/figures.tsx` and `components/concepts.tsx`. A new one shows up in the `/` menu by itself.
- **The sums behind them:** `lib/physics.ts`. `npm run check` works each one out a second way.
- **Robot model:** `public/robot.glb` stays out of git. A build without it draws the plain robot in `components/simple-robot.ts`, which also stands in while the model downloads.
- **K Dash on the front page** is a copy. After changing K Dash, run `npm run dash`.
