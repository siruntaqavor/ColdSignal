# Relay Yard verification

## Gameplay captures

These are PNG captures of the running Three.js game in headless Chromium on Linux. The mobile capture uses touch emulation. Each link opens the image at its original resolution.

- [Desktop, High, 1440 × 810](screenshots/desktop.png)
- [Touch layout, Low, 896 × 414](screenshots/mobile.png)
- [Radio objective completed with mouse and keyboard, Low, 860 × 484](screenshots/radio.png)

## Checks performed

| Area | Evidence |
| --- | --- |
| Node.js 24 | Seven passing tests for collision subdivision, rotated barriers and bounds, sprint and slide, crouch and jump, prop files and textured geometry, mobile assets, and normalized movement. |
| Production build | Vite completed. The main script is about 688 kB minified and 178 kB gzip. This exceeds Vite's default 500 kB chunk warning threshold. |
| Asset integrity | All 61 shipped asset files matched the SHA-256 register. |
| Desktop controls | Dragged the mouse to turn from 347° to north. Used Shift and W to cross the yard and E to restore the uplink. The task completion text appeared. |
| Touch controls | Changed side, size and sensitivity in settings, resumed, moved from 16 m to 13 m, turned the camera, crouched, jumped and fired one shot. The count fell from 05 to 04. Aim hid the reticle. Restart restored 05. |
| Graphics menu | Switched between Medium, High, Ultra and Low in one 650 × 350 touch session. Captured a rendered scene at each preset. Low reduced the drawing buffer width to 507 pixels. |
| Offline reload | After the first load, the service worker controlled the page and 42 requests were cached. With Chromium offline, a reload reached the playable scene again. |

The browser checks used Playwright with Chromium and the SwiftShader software renderer. In one Low touch session the initial scene took 23 seconds to appear on this host. Software rendering was slow, especially at High. These timings do not measure iPhone or PC GPU performance. The app loads the entire small yard in one asset tier. Streaming the larger map in sections is future work.

## Repeating the checks

After `npm ci`, run the following from the project root.

```sh
npm test
sha256sum -c docs/checksums.sha256
npm run build
npm run preview
```

The browser checks use Python 3 and Playwright. In a separate shell, with the preview running on port 4173, use the following commands. Pass `--port` if Vite selected a different port. The script prefers the system Chromium binary when available.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py desktop
python3 tests/browser.py touch
python3 tests/browser.py presets
```

## Remaining validation

- Test installation from a stable HTTPS origin, offline launches, cache updates and storage eviction in iOS Safari and Android Chrome.
- Measure loading, frame time, GPU memory use and sustained play on a physical iPhone 11, other phones and desktop GPUs. Check safe areas, orientation changes and simultaneous multi-touch input.
- Verify weapon alignment and audio on hardware, the full five-shot reload cycle, impact placement, every prop boundary and input loss during interruptions.
- The larger map, live multiplayer, bots and hosting infrastructure await approval. No network, lobby, anti-cheat or two-client results exist for this build.
