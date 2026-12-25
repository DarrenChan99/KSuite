/* Your team's changes. K Suite updates never overwrite this file.
   Add a component under any branch (its id is in core/data.js, or in the address bar):
     nodes: [{ parent: 'swing', id: 'ourarm', name: 'Our arm', what: '...', how: '...', see: '...', scene: 'pivot', calc: 'arm',
               gain: ['...'], pay: ['...'], breaks: ['...'], parts: ['...'], lib: ['arms'] }]
   scene and calc reuse a drawing or calculator. Leave them out for text only; the picture is then a plain block.
   short: 'Our arm' sets the label under the picture (three words at most).
   Add a source: sources: { ours: ['Our build notes', 'https://...'] }, then src: ['ours'] on a node.
   Start the sliders at your numbers: values: { load: 0.8, spool: 40, mass: 13 }
   Run  node check.mjs  after an edit. */
globalThis.KD_TEAM = {};
