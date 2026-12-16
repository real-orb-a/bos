# Beginner's Guide

This guide explains how to get SLC running, how its pieces fit together, and where to look when you want to change something. You do not need to read every file before using the application.

## 1. What SLC does

SLC has three main parts:

1. **Operator dashboard** — an Electron window where the production team sets up a session and controls scores, clocks, graphics, replay, and event results.
2. **Application services** — Node.js modules that hold session and match state, talk to OBS, and send graphic updates.
3. **Browser graphics** — standalone HTML, CSS, and JavaScript pages. OBS loads these pages as Browser Sources; a regular browser can also open the authenticated remote.

Most screens update through events instead of reloading. For example, a score button in the dashboard calls the exposed SLC API, the main process changes the score, and the graphics server broadcasts the new score to connected OBS Browser Sources.

```text
Operator dashboard ── window.slcAPI / IPC ── Electron main process
                                                   │
                                ┌──────────────────┼──────────────────┐
                                ▼                  ▼                  ▼
                           Match/session         OBS client      Graphics engine
                                                                    │
                                                         HTTP + WebSocket :8088
                                                          ┌─────────┴─────────┐
                                                          ▼                   ▼
                                                     OBS graphics      /remote/ browser
```

## 2. Install and run

You need Node.js 22.12.0 or newer. OBS Studio 28 or newer is needed for production controls such as scene switching and replay capture.

In a terminal, change to the folder containing `package.json`, then run:

```sh
npm ci
npm start
```

`npm ci` installs the versions recorded in `package-lock.json` and runs the setup script. The script creates `config/bos.json` from `config/bos.example.json` and `config/teams.json` from `config/teams.example.json` only when they are missing. It prints whether each file was created or already existed, and never overwrites an existing file. Use `npm install` for a normal install; both install commands run this initialization unless lifecycle scripts are disabled. Use `npm run dev` when you need Chromium DevTools. Use `npm test` to run the repository's test script.

If the application does not open, check that your Node version is new enough and that the terminal is in the project root. For OBS connection trouble, first make sure the OBS WebSocket server is enabled and that the host, port, and password in SLC match it.

## 3. First broadcast setup

1. Open OBS and enable its WebSocket server in **Tools → WebSocket Server Settings**. Note the port and password.
2. Launch SLC. In **Settings → OBS WebSocket**, enter the OBS connection details. A disconnected status does not stop the graphics server, but OBS commands will fail until OBS reconnects.
3. Check the names in `config/teams.json`; add or update teams, their short names, colors, and logos as needed.
4. Choose a mode from the launch screen, enter the team/event information it requests, and select **CREATE SESSION**.
5. In OBS, add the browser graphics you need using the URLs in the README. Put those sources in the appropriate scene and above the video sources.
6. Before going live, test one score or message change and make sure the corresponding Browser Source updates.

The graphics landing page at `http://localhost:8088/` lists the graphics routes and browser remote. If another local process is using port 8088, change the graphics server port in SLC Settings and update the OBS Browser Source URLs.

## 4. How to operate a session

### Sessions and sport modes

Select a mode during session setup. The project supports Football, Basketball, Cricket, Netball, Volleyball, Table Tennis, Badminton, and Athletics. Team sports use home/away teams; Athletics uses houses, a schedule, and result lists.

The active session decides which controls and graphics appear. The session manager validates setup, stores the active session, and supports recovery after a restart. A resumed session restores saved match and score state.

### Match controls and substitutions

Match Controls contain the session's clock and sport controls. The Substitutions card sits directly below the period label in Match Controls. Select a team, choose its long or short name, choose the player display mode, enter each outgoing and incoming player, and optionally set the number of substitutions remaining. Choose a screen position and on-air duration, then take the graphic live. The default duration is 10 seconds; `0` means keep it visible until it is hidden.

Incomplete player pairs are highlighted so they can be corrected before the overlay is shown. The on-air overlay shows the team logo and color, with animated up/down arrows for the player change.

### Messages and other graphics

The graphics area controls notices, lower thirds, presets, and queued messages. An item can be put directly on air or queued, depending on the control. The graphics engine publishes the active state to browser clients, and a graphic's own page handles its visual animation.

### Judge panel and browser remote

The Browser Remote card shows the URL/network information and remote password. Password access is on by default. Enable **NO PASSWORD REQUIRED FOR THE REMOTE** to let anyone who can reach the remote control a match. The score checkbox controls immediate score changes. Judges submit substitutions from the browser remote. **APPLY SUBSTITUTIONS IMMEDIATELY** is off by default; when it is off, choose **OPERATOR · MAIN PROGRAM** to send the request to the operator's approval list in SLC, or **JUDGES · REMOTE** to put it in the judges' approval queue in the remote browser. Turn **APPLY SUBSTITUTIONS IMMEDIATELY** on to skip approval.

The browser remote is at `http://localhost:8088/remote/`. Authenticate with the password from the Browser Remote card unless no-password access is enabled. The page places score controls first, clock controls and adjustments next, and substitutions at the bottom. It changes its controls for the active sport:

- **Football and Netball:** team score, match clock, and period controls.
- **Basketball:** direct +1, +2, and +3 score buttons, match clock, period, and offense timer.
- **Cricket:** direct +1, +2, +3, +4, and +6 run buttons, wickets, overs, and innings controls.
- **Volleyball:** points, set score, and set period.
- **Table Tennis and Badminton:** points, game count, and game period.
- **Athletics:** race order and relay baton controls for the active event.

Substitutions are available in team match sessions. The remote is intended for judges and authorized remote operators on trusted production devices. To use it from another computer, enable network access deliberately and restrict the client IP list and firewall as described in the README.

### Replay

The replay panel talks to OBS; it does not edit video. A capture button triggers the configured Source Record hotkey. To air a clip, select its file, load it into the configured OBS Media Source, and switch to the replay scene. Stop the replay to return to live. The Source Record hotkey/context, media source name, and scene names must agree with the OBS setup.

## 5. Folder map

| Path | What lives there |
| --- | --- |
| `package.json` | App metadata, Electron entry point, dependency list, and npm scripts. |
| `package-lock.json` | Locked dependency versions used by `npm ci`. |
| `electron/main.js` | Starts the app and creates the Electron window and core services. |
| `electron/preload.js` | Exposes the limited `window.slcAPI` bridge to the dashboard. |
| `electron/ipc/handlers.js` | Handles requests from the renderer and calls the appropriate service. |
| `electron/config.js` | Loads, validates, and saves application configuration. |
| `electron/sessionManager.js` | Creates, updates, saves, and recovers broadcast sessions. |
| `electron/match/` | Score, clock, sport-specific state, events, and goal-workflow logic. |
| `electron/obs/` | OBS WebSocket connection, scene, source, and transition operations. |
| `electron/replay/` | Source Record triggers and OBS replay playback control. |
| `electron/graphics/` | HTTP/WebSocket graphics server, payload formatting, overlays, and message queue. |
| `renderer/index.html` | Operator dashboard markup and session setup interface. |
| `renderer/js/` | Dashboard behavior, split into app, session, match, graphics, replay, settings, and navigation modules. |
| `renderer/css/` | Dashboard layout and component styles. |
| `graphics/` | Standalone pages that OBS or a browser loads. Each feature generally has an `index.html`, `.css`, and `.js`. |
| `graphics/remote/` | Browser remote interface. The graphics server also publishes it at `/remote/`. |
| `config/teams.json` | Team/house catalog and logo references. |
| `config/logos/` | Bundled logo images. |
| `config/bos.example.json` | Example settings structure without the local machine's saved credentials. |
| `config/bos.json` | Local runtime configuration; may contain passwords. Keep it private. |
| `packages/` | Example/custom animation package assets. |
| `docs/screenshots/` | Screenshots for project documentation. |
| `test.js` | The script run by `npm test`. |

## 6. Follow a feature through the code

Most changes fit one of these paths:

### Change dashboard behavior

1. Find the markup/control in `renderer/index.html`.
2. Find its event listener and behavior in the matching `renderer/js/*.js` file.
3. Find the corresponding `window.slcAPI` method in `electron/preload.js`.
4. Follow its IPC channel into `electron/ipc/handlers.js`.
5. The handler usually calls a service under `electron/`.

The renderer has no direct Node.js access (`nodeIntegration` is off). New renderer features should use the preload API rather than importing Node modules or reaching into Electron internals.

### Change a broadcast graphic

1. Find the page under `graphics/<feature>/`.
2. Update HTML structure in `index.html`, appearance in the CSS file, and animation/state handling in the JS file.
3. Find the payload producer in `electron/graphics/` and the place where the engine broadcasts it.
4. Check initial-sync handling as well as live updates. A Browser Source opened after a graphic is already active needs initial state too.
5. If a new route is needed, confirm that the HTTP server serves its files and add it to the landing page/documentation.

Graphics are transparent overlays sized to the OBS canvas. Avoid adding opaque full-screen backgrounds unless the design calls for one.

### Change match/session rules

Look in `electron/match/engine.js` for general match clock state, `electron/match/score.js` for score state, and sport-specific modules or `electron/sessionManager.js` for sport and event rules. Update the IPC path and renderer control as needed. Session behavior is stateful, so consider how a change affects both a newly created session and a recovered session.

### Change remote controls

The page is in `/remote/`. Its WebSocket client sends remote commands to `electron/graphics/engine.js`, where authentication and command validation occur. The server-side command handler is authoritative: validate inputs there instead of trusting the browser form alone. Keep judge approval behavior consistent with the existing action policy.

## 7. Main communication patterns

### Dashboard to main process

The dashboard calls methods on `window.slcAPI`. The preload maps those methods to named IPC channels. `electron/ipc/handlers.js` handles the request, calls a controller/manager, and returns a result. Services emit events when state changes; handlers forward those events to the renderer, where the UI updates.

### Main process to browser graphics

`GraphicsEngine` serves files over HTTP and pushes JSON updates over WebSocket on the configured graphics port (8088 by default). Browser pages connect to the same host and port. They should process both the initial sync message and subsequent update messages. The remote also receives the active session mode and sport state so it can show the correct clock, scoring, and event controls.

### Main process to OBS

The OBS client uses `obs-websocket-js` to connect to OBS's WebSocket server, normally on port 4455. The OBS scene, source, transition, and replay modules wrap OBS operations so the dashboard can call them through the app's API.

## 8. Configuration and private data

The checked-in `config/bos.example.json` describes default settings. The local `config/bos.json` is read and written by the configuration manager and can contain credentials. Do not paste its contents into an issue or commit it. If it is missing, start from the example. If it contains an invalid JSON edit, correct the syntax or restore from a backup before launching.

Use `config/teams.json` to maintain team names, short names, colors, active state, and logo paths. If you add a logo, put the image in `config/logos/` and set its relative path in the matching team entry. Keep short names brief so they fit in score graphics.

The current session recovery record is stored in Electron's user-data folder, not alongside the source files. Do not delete that directory to solve a normal UI issue; it contains local session data and preferences.

## 9. Troubleshooting

| Symptom | What to check |
| --- | --- |
| `npm start` says Electron or a module is missing | Run `npm ci` from the project root. Use Node.js 22.12.0 or newer. |
| OBS shows disconnected | Enable OBS WebSocket, confirm host/port/password, and allow the connection through the firewall. |
| Browser Source shows 404 | Confirm SLC is running and use the exact route, including the trailing slash, from the README. |
| Browser Source is blank or stale | Refresh the Browser Source in OBS. Check that it uses the same port shown in SLC settings. |
| Graphics server cannot start | Check whether another program occupies the configured port. Change the graphics port and update Browser Source URLs. |
| Remote refuses the password | Use the current password from SLC's Browser Remote card. Changing the password invalidates existing remote sessions. |
| Remote works on this computer but not another | Confirm both devices are on the same network, use the production computer's local IP, and allow SLC through the computer's firewall. Some guest Wi-Fi networks block device-to-device connections. |
| Team logo does not appear | Confirm the path in `config/teams.json` points to an existing supported image file. |
| Replay capture fails | Confirm Source Record is installed/configured and its exact hotkey/context is set in SLC replay settings. |

## 10. A few safe development habits

- Keep OBS passwords and remote access keys out of source control, screenshots, and bug reports.
- When adding a new renderer-to-main-process feature, expose only the specific operation needed through `preload.js` and validate its data in the main process.
- When adding a graphic, test it both when it connects before the state changes and when it connects after the state is already active.
- Keep user data and runtime output out of source changes unless the feature explicitly needs to migrate it.
- Run `npm test` after changes when you want to check the test script. The project also uses Node's `--check` behavior for quick syntax checks on individual JavaScript files.
