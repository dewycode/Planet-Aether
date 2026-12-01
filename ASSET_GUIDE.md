# AETHER — External 3D Asset Guide

This guide explains how to drop your own `.glb` 3D models into **AETHER — Beyond the Horizon** without editing any scene code or rebuilding the website.

---

## 1. Where to Upload Your GLB Files

Place all `.glb` files inside this exact folder in your project:

```text
public/assets/models/
```

Expected folder layout:

```text
public/
└── assets/
    └── models/
        ├── planet.glb
        ├── landscape.glb
        ├── artifact.glb
        ├── floating_rocks.glb
        └── horizon.glb
```

> **Note:** Filenames must be lowercase and match the exact spelling above.

---

## 2. Asset Roster & Chapters

| Filename | Used In | What AETHER Does Automatically |
| :--- | :--- | :--- |
| `planet.glb` | **Chapter 01 (Origin)** & **Chapter 02 (Descent)** | Centers and scales the planet, rotates it smoothly on its axis, applies camera approach and fade transitions, and keeps the atmospheric rim glow and ring. |
| `landscape.glb` | **Chapter 03 (The Unknown)** & **Chapter 04–06 Basin** | Scales and places the terrain along the expedition flight path, enables shadows and atmospheric fog, and keeps valley mist. |
| `floating_rocks.glb` | **Chapter 03 (The Unknown)** | Distributes your rock mesh (or multiple rock meshes if your GLB contains several) across the sky anchors with subtle floating bobbing and slow spin. |
| `artifact.glb` | **Chapter 04 (The Signal)** & **Chapter 05 (Exploration)** | Grounds the monument in the central basin, connects click/hover activation, orbit rotation, resonance pulse ring, and vertical light beam. If your GLB has named parts like `ring` or `core`, they animate independently; otherwise the whole model floats subtly. |
| `horizon.glb` | **Chapter 06 (Horizon)** *(Optional)* | Places a distant horizon landscape behind the terrain during the final sunrise while keeping the rising sun and camera ascent intact. |

---

## 3. How to Add or Replace an Asset

1. Export or save your 3D model in binary **`.glb`** format (with textures packed inside the `.glb`).
2. Upload or copy the file into `public/assets/models/` using the exact filename from the table above.
   - To **replace** an existing model, simply overwrite the file with the same name.
3. Reload the webpage in your browser. AETHER automatically loads any `.glb` present in `public/assets/models/`—you do not need to edit paths in source code.

---

## 4. Partial Uploads & Automatic Fallbacks

You do **not** need to upload all five files at once:

- If **only** `planet.glb` and `artifact.glb` are uploaded, AETHER uses your `planet.glb` and `artifact.glb`, and automatically keeps the built-in procedural 3D versions for `landscape`, `floating_rocks`, and `horizon`.
- If a file is **missing**, **corrupted**, or **disabled**, AETHER silently falls back to the built-in procedural 3D scene so no section ever breaks or looks empty.

---

## 5. Adjusting Size, Position, or Rotation (No Scene Code Needed)

Every model's size, offset, and orientation can be adjusted from one central settings file:

**`src/config/assets.ts`**

Inside `EXTERNAL_ASSETS`, find the section matching your model (`planet`, `landscape`, `artifact`, `floatingRocks`, or `horizon`) and adjust these simple numbers:

- **Model looks too large or too small:**
  - Change `scale: [1, 1, 1]` (for example `[1.5, 1.5, 1.5]` makes it 50% larger; `[0.6, 0.6, 0.6]` makes it 40% smaller).
  - Or change `autoFitSize` (or set `autoFitSize: null` to use the exact raw dimensions from your 3D editor).
- **Model is rotated sideways or facing the wrong direction:**
  - Change `rotationDeg: [0, 0, 0]` using degrees `[X, Y, Z]` (for example `[0, 90, 0]` turns it 90° horizontally; `[-90, 0, 0]` tilts it upright).
- **Model sits too high, too low, or off-center:**
  - Change `position: [x, y, z]` to nudge it left/right (`x`), up/down (`y`), or forward/backward (`z`).
  - Toggle `groundToBase: true` to rest the bottom of the model on `y = 0`, or `false` to center it vertically.
- **Temporarily switch back to the built-in procedural version:**
  - Set `enabled: false` on that model without even deleting the `.glb` file.

---

## 6. Tips for Smooth Performance (Especially on Mobile)

- Export **`.glb`** with embedded textures (`1024×1024` or `2048×2048` max is ideal; avoid giant `4K/8K` textures when possible).
- Keep polygon counts reasonable (ideally under ~50k triangles for hero models like `artifact.glb` or `planet.glb`, and lighter meshes for `floating_rocks.glb`).
- Compressed `.glb` files using **Draco** (`KHR_draco_mesh_compression`), **Meshopt** (`EXT_meshopt_compression`), or **KTX2/Basis** (`KHR_texture_basisu`) are supported automatically using built-in local decoders in `public/assets/decoders/`.
