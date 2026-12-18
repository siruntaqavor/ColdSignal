# Relay Yard verification

## Gameplay captures

These are PNG captures of the running Three.js game in headless Chromium on Linux. The mobile capture uses touch emulation. Each link opens the image at its original resolution.

- [Desktop, High, 1440 × 810](screenshots/desktop.png)
- [Firing frame, High, 1440 × 810](screenshots/fire.png)
- [Sight picture through the rifle optic, Low, 860 × 484](screenshots/scope.png)
- [Moving player shadow and verge material, Low, 860 × 484](screenshots/shadow.png)
- [Touch layout, Low, 896 × 414](screenshots/mobile.png)
- [Radio objective completed with mouse and keyboard, Low, 860 × 484](screenshots/radio.png)

The firing capture was taken by pressing F and pausing animation on the first frame with four rounds left. The smoke, light and muzzle flash come from the live renderer. The HUD is the same one used in the previous review.

## Checks performed

| Area | Evidence |
| --- | --- |
| Node.js 24 | Twelve passing tests for collision subdivision, rotated barriers and bounds, sprint and slide, crouch and jump, prop files and textured geometry, mobile assets, normalized movement, clearance between the new barriers animation of smoke and fire, shadow pose selection, the baked texture tiers and weapon state. |
| Rifle state | A CPU test loaded the real glove and weapon meshes and stepped the rifle through five shots, bolt lockout, an empty reload, zoom, lowering near the radio and reset. It used stand-ins for browser images, canvas and DOM elements. |
| Production build | Vite completed. The main script is about 710 kB minified and 186 kB gzip. This exceeds Vite's default 500 kB chunk warning threshold. |
| Asset integrity | All 79 shipped asset files matched the SHA-256 register. |
| Scope and shadow | Held the right mouse button and saw the scene through the lens. Turned toward the ground and verified the projected player shadow and the material transition across the road. |
| Desktop controls | Dragged the mouse to turn from 347° to north. Used Shift and W to cross the yard and E to restore the uplink. The task completion text appeared. |
| Touch controls | Changed side, size and sensitivity in settings, resumed, moved toward the objective, turned the camera, crouched, jumped and fired one shot. The count fell from 05 to 04. Aim hid the reticle. Restart restored 05. |
| Graphics menu | Switched between Medium, High, Ultra and Low in one 650 × 350 touch session. Low reduced the drawing buffer width to 507 pixels. |
| Offline reload | After the first load, the service worker cached the scene. With Chromium offline, a reload reached the playable scene again. |

The smoke, firing, aim and shadow views were checked directly. An initial WebGL compile error hid barriers and railings. After correcting a missing line break in the material shader, those meshes appeared in the captured game.

The browser checks used Playwright with Chromium and the SwiftShader software renderer. The initial scene appeared after about 45 seconds in one Low touch session and 111 seconds in one High desktop session on this host. Other tests were running at the same time. Software rendering was slow, especially at High. These timings do not measure iPhone or PC GPU performance. The app loads the entire small yard in one asset tier. Streaming the larger map in sections is future work.

## Resource budget

Summing local model, surface and sky file sizes gives about 15.4 MiB for the touch asset set and 48.1 MiB for the standard desktop set before HTTP compression. The production directory contains both sets. The browser requests one set per load.

As a planning estimate, decoding every model and surface image into RGBA8, including normal mip chains where used, takes about 272 MiB on the smaller tier and 1,071 MiB on the desktop tier. This estimate uses decoded width and height and four bytes per pixel, with a 4/3 multiplier for mipmapped images. It excludes HDR lighting, renderer targets, geometry and temporary decoding buffers. Actual memory residency depends on the device and driver. Profile on hardware before adding another district.

## Repeating the checks

After `npm ci`, run the following from the project root.

```sh
npm test
sha256sum -c docs/checksums.sha256
npm run build
npm run preview
```

The browser checks use Python 3 and Playwright. In a separate shell, with the preview running on port 4173, use the following commands. Pass `--port` if Vite selected a different port. The script prefers the system Chromium binary when available. Add `--captures path/to/folder` to the desktop and touch commands to save PNG files.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py desktop
python3 tests/browser.py touch
python3 tests/browser.py presets
```

## Visual and performance limits

The new fires and smoke use transparent layers that face the camera. Up close, their flat edges or intersections with scenery may be visible. When frame time exceeds 42 ms, the reflection in pooled water reuses the last mirrored view until the camera moves. The wind and its directional shadow refresh independently. The player shadow lands on the ground only. Low and Medium use environment lighting for specular highlights. The left hand follows the weapon as a posed mesh. The scope uses the live zoomed scene with a circular aperture and crosshair. These effects still need device testing and further tuning.

## Remaining validation

- Test installation from a stable HTTPS origin, offline launches, cache updates and storage eviction in iOS Safari and Android Chrome.
- Measure loading, frame time, GPU memory use and sustained play on a physical iPhone 11, other phones and desktop GPUs. Check safe areas, orientation changes and simultaneous multi-touch input.
- Verify weapon alignment and audio on hardware, the visible reload animation, impact placement, every prop boundary and input loss during interruptions.
- The larger map, live multiplayer, bots and hosting infrastructure await approval. No network, lobby, anti-cheat or two-client results exist for this build.
