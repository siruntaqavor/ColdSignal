# Cold Signal

**Relay Yard** is the first playable environment for the standalone game. Explore a wet industrial yard, try the bolt-action rifle and follow the amber diamond to reconnect a field radio. This is a single-player environment review. No multiplayer server, matchmaking or simulated online players are running.

See the [desktop](docs/screenshots/desktop.png) and [touch](docs/screenshots/mobile.png) views from the second visual pass.

The original [Dust Pass game](game/DustPass.html) is preserved, byte for byte, with its own bot matches. It runs separately from Relay Yard.

## Run locally

Use Node.js 24, npm and a WebGL 2 browser. From the project directory, run the following commands.

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. For the production build with offline caching, use `npm run build` followed by `npm run preview`. Give the assets time to finish downloading on the first visit. Use a separate origin for development and production previews to keep the service worker out of development.

## Play

| Action | PC | Touch |
| --- | --- | --- |
| Move and sprint | WASD, hold Shift to sprint | Move stick, push to edge to sprint |
| Look | Click to capture the mouse, drag or use arrow keys | Look stick or swipe the view |
| Fire | Left click with mouse captured, or F | Fire |
| Aim | Hold right mouse button | Tap Aim to toggle |
| Reload | R | Tap Load after five shots |
| Jump | Space | ↑ |
| Crouch or slide | C, or C while sprinting | ↓, or ↓ while sprinting |
| Restore uplink | E near the radio | Tap Connect radio |
| Pause and restart | Esc or settings icon | Settings icon |

Move within two metres of the radio, on the side facing the yard. The weapon lowers and the connect prompt appears. Restart task returns you to the original spawn.

## Rendering

Three.js loads textured glTF models, Poly Haven surface scans and a Radiance sky. Six ambientCG materials add road, verge, brick, concrete and steel detail. The moving player shadow uses rendered poses of a Mixamo soldier. Wind affects grass, shrubs and close trees. On High and Ultra, shadow maps and pooled reflections refresh when frame time allows. High and Ultra use a mirrored camera to render local reflections in puddles. Repeated meshes grouped into spatial cells reduce repeat work. At rest, smoke, firelight and embers update at a lower rate. On slow frames the game prioritizes input and can suspend idle effects. The distant forest uses transparent tree images baked from the full fir model. Foreground trees use mesh geometry on Medium and above.

| Setting | Pixel cap | Shadow map | Local puddle reflection |
| --- | ---: | ---: | --- |
| Low | 0.8 MP | 1024 | Off |
| Medium | 1.25 MP | 1536 | Off |
| High | 2.3 MP | 2048 | 46% of CSS width |
| Ultra | 4.8 MP | 4096 | 83% of CSS width |

Resolution is also limited by device pixel ratio and the selected preset. The reflection target is capped at 1280 pixels wide. Coarse-pointer devices load compact models and surfaces even on Ultra. The controls menu saves graphics and sensitivity preferences locally. On touch devices it also adjusts the size and side of the controls.

## Scope for review

The walkable yard measures about 28 × 30 metres. The factory facades, fence, gates and outer scenery are the boundary. The test contains a single light and weather setup, one rifle with a textured support glove, recoil, muzzle flash, bolt animation and impact marks, and a short radio objective. No first-person arm rig, enemies or damage simulation is included in this scene. Jumping changes eye height but cannot vault the collision footprints. Shots pass through perimeter fencing and foliage.

The proposed next map targets about 400 × 400 metres with a road, forest, accessible interiors, rooftops and an abandoned facility. Expansion and Colyseus work await visual approval. Future stages include player and bot combat, loadouts, authoritative match rules, invitations, lobbies, network and device performance tests. The standalone build is the only current target.

- [Asset sources, licensing and reuse](docs/ASSETS.md)
- [Deployment and installation](docs/DEPLOYMENT.md)
- [Testing and limitations](docs/TESTING.md)
