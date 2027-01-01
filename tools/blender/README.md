# Shapes made in Blender

Both scripts need Blender as a Python module: `pip install bpy`. The game itself does not need it.

- `python tools/blender/gear.py site/play/gear.js` builds all the equipment from scratch.
- `python tools/blender/body.py <in> site/play/bodies.js` refines the race kit. Its input is the `bodies.js` from version 1.0.0. Never run it on its own output.
