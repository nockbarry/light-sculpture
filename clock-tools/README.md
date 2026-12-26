# Clock tools

The working scripts that generated and checked the Aurora clocks in `models/`. They are kept as a record more than as a finished tool.

- `upright/`: the current upright clock. `gen3.py` writes the parts, `asm3.py` the assembly, `tabs3.py` the tabs.
- `flat/`: the flat-slat clock and the older metal upright one. `gen.py`, `asm.py v|h`, `tabs.py`.
- In both: `boundary.py` measures that only the weight passes the mirrors' outline, `full.sh` checks the whole machine for collisions at one position, `budget*.py` works out drive and run time, `tol*.py` tolerances, `render.py` the pictures. `upright/loads.py` covers strength and `upright/phys.py` the contact simulation of cams driving slats.

They expect to run in a folder that holds the design as `v/project` or `h/project` plus an empty `t/`, so copy a design there first. They need Python with numpy, shapely, mitsuba and mujoco, plus Node and the 3D Builds command line tool, which isn't included: set `CAD_CLI` to its `cli.mjs`.
