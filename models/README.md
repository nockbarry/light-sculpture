# 3D models

Each folder is one design, as the text source of a "3D Builds" artifact on claude.ai: `*.part.txt` are the parts, `main.asm.txt` puts them together and moves them, and `build_it.tab.txt` holds the shopping list and build steps (Trefoil has `order.tab.txt` instead). The `*.mesh.txt` files are ready-made meshes for the viewer. To view, change or export print files, open the design as a 3D Builds artifact; nothing here opens on its own.

| Folder | What it is |
|---|---|
| `test-rig` | Five strips of Aurora on the flat gear drive |
| `reed` | The full ten-strip Reed, same drive |
| `shoal` | Shoal, a kinetic mirror panel |
| `trefoil` | Trefoil, a kinetic mirror knot |
| `aurora-clock-upright` | Weight-driven Aurora, upright slats. 3D prints and bought parts, minimal tools. **The current clock** |
| `aurora-clock-flat` | Weight-driven Aurora, flat slats. Older parts |
| `older/aurora-clock-upright-metal` | The upright clock before it was rebuilt from prints and bought parts |
| `older/aurora-clock-first` | The first weight-driven version, in a tall case |

![The upright clock](../renders/clock-upright-front.png)

## Before you build a clock

None of these has been built. The figures are calculations and simulations, and friction, braking and the safety catch are unproven.

- **Upright clock:** the 4.5 kg weight and its cord have no guard, so keep them away from children and pets. Nothing locks the clock onto its wall screws. Winding fast with a slack cord could break the cord. Pass every bench test in `build_it.tab.txt` before hanging the brass weight.
- **Flat clock and the older clocks:** don't build these yet. In the flat and metal versions the cord has no proper anchorage, the ratchet and catch screws hold in about 2 mm of plastic, and the take-up spring's core can slip. The first version has not had the same safety review.
- Have someone qualified check the wall fixing, cord and catch before use.
