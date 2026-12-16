# SLC — Sports Livestream Controller

SLC is a desktop control room for school sports broadcasts. It combines an Electron operator app, OBS Studio controls, match and event state, replay triggers, and browser-based broadcast graphics. The graphics server also provides a password-protected browser remote for judges and other authorized operators.

## Start here

### Requirements

- Node.js 22.12.0 or newer
- OBS Studio 28 or newer, with its WebSocket server enabled, for OBS control
- A computer running macOS, Windows, or Linux that Electron supports

### Install and launch

Run these commands from the project folder:

```sh
npm ci
npm start
```

The install step runs a setup script. It creates `config/bos.json` from `config/bos.example.json` and `config/teams.json` from `config/teams.example.json` only when each local file is missing. The terminal reports whether each file was created or already existed; existing configuration is never replaced. These generated local files are excluded from Git by `.gitignore`.

Use `npm run dev` to launch with Chromium developer tools enabled. SLC can open without OBS, but scene switching, replay capture, and other OBS actions need a working OBS connection.

### Connect OBS

In OBS, open **Tools → WebSocket Server Settings**, enable the server, and set its password. The default OBS WebSocket port is `4455`. In SLC, open **Settings → OBS WebSocket** and enter the same host, port, and password. SLC reconnects automatically when enabled.

### Create a session

Select a broadcast mode on the launch screen, fill in its setup fields, then choose **CREATE SESSION**. Available modes are Football, Basketball, Cricket, Netball, Volleyball, Table Tennis, Badminton, and Athletics. Session-specific match controls appear after setup. An unfinished session can be resumed when SLC starts again.

## Connect the graphics to OBS

The graphics server normally listens at `http://localhost:8088`. For a match, add these five **Browser Sources** to the match scene and set each to `1920 × 1080` (or your production canvas size).

| Graphic | Browser Source URL |
| --- | --- |
| Score bug | `http://localhost:8088/graphics/score/` |
| Center score bug | `http://localhost:8088/graphics/screen-center-scorebug/` |
| Lower third message | `http://localhost:8088/graphics/lower-third/` |
| Top message | `http://localhost:8088/graphics/top-message/` |
| Substitutions | `http://localhost:8088/graphics/substitutions/` |

Keep these sources above camera/video sources in the OBS source list. They are transparent overlays and receive live updates from SLC. Separate basketball and volleyball score overlays are not part of the match setup; the standard score bug changes to the active sport automatically.

Replay-mode sources are optional and are not usually needed for a standard match scene:

| Replay graphic | Browser Source URL |
| --- | --- |
| Replay overlay | `http://localhost:8088/graphics/replay/` |
| Transitions | `http://localhost:8088/graphics/transitions/` |
| Goal celebration | `http://localhost:8088/graphics/goal/` |

See the [operator guide](operators.md) for SLC setup, OBS connection, source setup, scene organization, and finding the Mac's local IP address for iPhone/iPad access.

## Browser remote and judge controls

Open `http://localhost:8088/remote/` on the control computer, or use the network address shown in SLC's **Browser Remote** panel from another device on the same trusted network. Enter the remote password shown in that panel. Password access is on by default; enable **NO PASSWORD REQUIRED FOR THE REMOTE** in the main program to let anyone who can reach the remote control a match. The remote changes its controls to match the active sport: basketball has direct +1, +2, and +3 score buttons and its offense timer; cricket has direct +1, +2, +3, +4, and +6 run buttons, wickets, overs, and innings; volleyball, table tennis, and badminton show point and set/game controls; football and netball show their match clock and period; Athletics provides live race-order and relay controls. The remote also provides score and substitution controls when those apply to the session. The remote page orders controls as score, clocks and clock adjustments, then substitutions.

The **APPLY SCORE CHANGES IMMEDIATELY** checkbox controls remote scoring. Judges submit substitutions from the `/remote/` browser. **APPLY SUBSTITUTIONS IMMEDIATELY** is off by default; when it is off, choose where approval happens: **OPERATOR · MAIN PROGRAM** sends the request to the operator's approval list in SLC, while **JUDGES · REMOTE** sends it to the judge approval queue in the browser remote. Turn **APPLY SUBSTITUTIONS IMMEDIATELY** on to take substitutions live without approval. Keep the graphics server on a trusted, firewall-restricted network. Remote access is not encrypted, and its password should not be shared outside the production team. See the [operator guide](operators.md) for connecting devices on the local network.

## Substitutions

The **Substitutions** card sits directly below the period label in Match Controls. Choose the team and long or short display name, then choose **Name + Jersey Number**, **Name Only**, or **Jersey Number Only**. Add one outgoing/incoming pair per substitution, and optionally set substitutions remaining, the on-screen position, and duration. The default on-air duration is 10 seconds; enter `0` to keep the overlay on air until hidden manually. **TAKE LIVE** displays the animated, semi-transparent team-colored graphic with its logo and player movement arrows. The same details can be entered from the authenticated browser remote; remote requests follow the immediate/approval setting above.

## Configure teams and settings

- `config/teams.json` is the team and house catalog. Each entry can include an ID, full name, short name, colors, logo path, and active flag.
- `config/logos/` contains the bundled team-logo images. Team setup and session setup select from the active catalog.
- `config/bos.json` stores local OBS, graphics, match, replay, and application settings. It may contain secrets such as the OBS and remote passwords; do not commit or share it.
- `config/bos.example.json` is a safe starting template. Copy it to `config/bos.json` if needed, then edit it in SLC Settings or with a text editor while SLC is closed.

Use forward-slash relative logo paths such as `config/logos/garnet.png`. If you replace a logo, keep the path in the team catalog pointed at the new image.

## Replay capture

Replay capture is triggered through OBS's Source Record plugin. Configure the Source Record save hotkey and context in SLC's replay settings, and configure the replay media source and scene names to match OBS. Operators can trigger a capture, select a clip, air it through the configured OBS media source, and return to live. SLC does not copy or delete replay video files.

## Data and recovery

Session recovery files are kept in Electron's user-data directory, outside the project. The current session is saved as it changes, and completed session records are retained there. `config/bos.json` and those session files are local runtime data; they are not a substitute for a separate production backup.

## Development

- `npm start` — launch SLC
- `npm run dev` — launch with DevTools
- `npm test` — run the project's Node-based test script

For the architecture, folder map, and guidance on changing the application, read [beginner.md](beginner.md).

## Network access

The graphics HTTP and WebSocket server listens on port `8088` and can be reached by other devices on the local network using the production computer's local IP address. Allow SLC through the macOS firewall if prompted. Some managed or guest Wi-Fi networks block connections between devices. The server does not enforce `graphics.allowedClients`; do not expose it directly to the public internet, and keep remote password protection on unless password-free access is needed on a trusted network.

## License

This project declares the ISC license in `package.json`.
