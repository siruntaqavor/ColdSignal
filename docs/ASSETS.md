# Relay Yard asset register

All 3D assets, ground scans and the sky in this build are [Poly Haven](https://polyhaven.com/license) assets released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each link below leads to the original source and available full resolution downloads. The GLBs in the project are local derivatives. No runtime requests to Poly Haven are needed.

## Source files

| Asset | Artist credits from Poly Haven | Source resolution |
| --- | --- | --- |
| [Barrel 03](https://polyhaven.com/a/barrel_03) | Serhii Khromov | glTF 1K |
| [Bolt Action Rifle 7.62](https://polyhaven.com/a/bolt_action_rifle_7_62) | Mateusz Sadek | glTF 2K |
| [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02) | Amal Kumar | glTF 1K |
| [Covered Car](https://polyhaven.com/a/covered_car) | MP | glTF 1K |
| [Exterior Aircon Unit](https://polyhaven.com/a/exterior_aircon_unit) | Monsta3D | glTF 1K |
| [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Rob Tuytel, Rico Cilliers | glTF 1K |
| [Flood Lights](https://polyhaven.com/a/flood_lights) | James Ray Cock | glTF 1K |
| [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) | Rob Tuytel, Rico Cilliers | glTF 1K |
| [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce) | Ulan Cabanilla | glTF 1K |
| [Metal Jerrycan Green](https://polyhaven.com/a/metal_jerrycan_green) | Ulan Cabanilla | glTF 1K |
| [Modular Chainlink Fence](https://polyhaven.com/a/modular_chainlink_fence) | James Ray Cock, Amal Kumar | glTF 1K |
| [Modular Electricity Poles](https://polyhaven.com/a/modular_electricity_poles) | James Ray Cock | glTF 1K |
| [Modular Factory Facade](https://polyhaven.com/a/modular_factory_facade) | James Ray Cock | glTF 2K |
| [Modular Industrial Pipes 01](https://polyhaven.com/a/modular_industrial_pipes_01) | Jorge Camacho | glTF 1K |
| [Old Military Compressor](https://polyhaven.com/a/old_military_compressor) | Brian Speight | glTF 1K |
| [Old Tyre](https://polyhaven.com/a/old_tyre) | MP | glTF 1K |
| [Power Box 01](https://polyhaven.com/a/power_box_01) | Rico Cilliers, Yann Kervran | glTF 1K |
| [Rock Face 02](https://polyhaven.com/a/rock_face_02) | Dario Barresi, Rico Cilliers | glTF 1K |
| [Security Camera 01](https://polyhaven.com/a/security_camera_01) | Alexander Otterbeck, Yann Kervran | glTF 1K |
| [Shrub 02](https://polyhaven.com/a/shrub_02) | Rico Cilliers | glTF 1K |
| [Utility Box 01](https://polyhaven.com/a/utility_box_01) | James Ray Cock | glTF 1K |
| [Vintage Radio Transceiver](https://polyhaven.com/a/vintage_radio_transceiver) | Mateusz Sadek | glTF 1K |
| [Wooden Military Crate](https://polyhaven.com/a/wooden_military_crate) | Prabhjinder Singh | glTF 1K |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | PBR 2K |
| [Gravel Road](https://polyhaven.com/a/gravel_road) | Amal Kumar | PBR 2K |
| [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest | HDR 2K |

## Processing and reuse

- Source file downloads were checked against Poly Haven's published MD5 checksums. The matching filenames identify the source asset IDs. The glTF Transform 4.5.1 pipeline selected modular parts, pruned unused meshes, merged compatible rigid parts, simplified selected meshes, compressed textures to WebP with Sharp and encoded geometry with meshoptimizer. Source alpha maps were joined into the foliage and fence materials.
- The two fir images in the surfaces directory are distance renders of the original Fir Sapling Medium models generated in Blender 4.3.2. Close trees use actual geometry on Medium through Ultra. Electrical spans are generated along curves between imported utility poles. The 07 stencil, UI, app icon and contact mask are original to this build.
- The standard GLBs are under `public/assets/models`. Compact copies and lower-resolution ground scans live under `public/assets/mobile`. The physically based surface sets contain sRGB diffuse, linear OpenGL normals and packed ambient occlusion, roughness and metalness. The sky is Radiance HDR.
- Positions in `src/world/layout.js` are in metres with Y up. For another engine, start from the linked sources or decompress the Meshopt GLBs and convert the WebP images if required. These assets have no Roblox-specific dependency. No Roblox import has been tested.
- [checksums.sha256](checksums.sha256) records the shipped asset bytes. Run `sha256sum -c docs/checksums.sha256` from the repository root to verify them.

## Code and fonts

The npm lockfile pins runtime and build packages. Three.js and the included meshoptimizer decoder are MIT licensed. Barlow Condensed and IBM Plex Mono are bundled by Fontsource under OFL 1.1. The corresponding license notices are under [public/licenses](../public/licenses). Vite is MIT licensed and used at build time. The supplied Dust Pass HTML includes its original Three.js notice. This register makes no new license grant over the game code.
