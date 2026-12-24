# K Suite site and K Library

```bash
npm install && npm run dev
```

- **Write a page:** open `content/library/`. Amber "Ken writes" boxes are gaps for you. The facts inside are sourced; the sentence is yours. Replace the whole `<Write>` block.
- **New page:** `npm run page "Aim a turret"`, then add its name to `content/library/meta.json`.
- **Finish a page:** set `status: ready`. The build stops if a gap or its proof is missing.
- **Public build:** `PUBLIC=1 npm run build` leaves out every draft.
- **Math:** `$$ ... $$`. **Diagrams:** `<FlywheelFit />`, `<StepResponse />`, `<PidLoop />`, `<HeadingMiss />`, `<PodArc />`, `<TagDistance />`, `<RezeroGates />`, `<SensorLies />`, `<FiveChecks />`. They live in `components/figures.tsx`.
- **Robot model:** `public/robot.glb` stays out of git. A build without it draws the plain robot in `components/simple-robot.ts`.
- **K Dash on the front page** is a copy. After changing K Dash, run `npm run dash`.
