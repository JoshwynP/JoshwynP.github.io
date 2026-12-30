# Making the mountain

These scripts turn survey data into the files in `public/mountain/`. You only need them to change the mountain itself, the run, the trees or the skier.

They need Python 3 with `numpy scipy numba pillow rasterio`, plus `bpy` (Blender as a Python package) for the trees and skier. Run them from an empty folder with these scripts copied in, because they leave several large files behind.

```bash
python fetch.py            # download the elevation data
python terrain.py          # near, middle and far height grids
python peaks.py            # the peak seen from each stop
python bake.py             # sunlight, shade and trees
python mesh.py             # meshes for computers
python maps.py             # pictures the shaders read, trees, ground beside the run
mkdir -p out/small
python mesh.py small       # lighter set for phones
python small.py
```

`tree.py` draws the snowy firs and `atlas.py` packs them into `pines.webp`. `skier.py` models the skier in six poses. Copy everything in `out/` to `public/mountain/` when it's done.

- The run is the list of points in `path.py`, and the sun is `SUN` in the same file.
- `maps.py` reads `src/mountain/stops.ts` to keep trees out of the way of each stop, so run it again after moving one. Copied elsewhere, it needs that path changed.
- `python frame.py <stop id>` lists peaks that fit in a picture with the skier near that stop.

## Formats

Positions are metres from the origin at easting -1,499,500 and northing 451,000 in EPSG:3979, with x east, y up and z south.

| File | Contents |
|---|---|
| `N.bin`, `M.bin`, `O.bin` | Near, middle and far ground. Gzipped, delta-coded vertices and triangles |
| `*_nx`, `*_nz` | Slope of the ground, square-root coded so gentle slopes keep their detail |
| `*_sun`, `*_sky`, `*_for` | How much sun reaches the ground, how much sky it sees, and how dense the woods are |
| `trees.bin` | Position, height, a random number and sunlight for each tree, nearest the run first |
| `strip.bin` | Ground height every 4 m along and across the run, for the skier and camera |
| `world.json` | Sizes, the run and the direction of the sun |
| `skier.bin`, `skier.json` | The skier's six poses, colours and triangles |

Elevation data: Natural Resources Canada, HRDEM (2 m) and MRDEM (30 m), Open Government Licence – Canada.
