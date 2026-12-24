# Robot model

Turns the Fusion STEP export into `site/public/robot.glb`. Keep the STEP file out of the repo.

```bash
pip install cadquery-ocp numpy
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
python3 1_tag_colors.py robot.step tagged.step colors.json   # keeps colour names, which the CAD kernel drops
python3 2_read_step.py tagged.step robot.pkl                 # about 4 minutes, 5 GB of memory
python3 3_group.py robot.pkl colors.json raw                 # what each part is, what moves, its colour
node 4_pack.mjs raw robot.glb 0.35                           # simplify to 0.35 mm, compress
```

To change a colour, edit `MAT` in `3_group.py`. To make a part move, edit `group()` there and `AWAY` in `site/components/robot.ts`.
