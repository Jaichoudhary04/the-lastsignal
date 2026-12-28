# NEXORA — The Last Signal

Created and directed by Jai Choudhary · Edition 3.0

## Play

Open dist/index.html in Chrome or Edge for offline solo play. WebGL and hardware acceleration are required. For online co-op, use the hosted Node game server described below.

## The ORION encounter

Recover equipment beacons in each district. The signal lens speeds scanning, the field projector reduces guardian interference, and the resonance suit restores stamina faster. The flight pack in district 4 enables flight. The final choice opens a cinematic encounter. Follow the highlighted seal relay in each required reality. The elevated relay requires flight. Complete all three phases to see the ending.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse / touch drag | Look |
| Space | Jump, or climb while flying |
| Shift | Sprint |
| C | Crouch / slide |
| Q | Switch reality |
| E | Interact |
| F | Scan |
| J | Toggle flight after recovering the pack |
| Space / left Ctrl | Climb / descend while flying |
| M / P / H | Map / team ping / guide |
| Escape | Pause |

Touch controls appear automatically on supported devices. FLY toggles the pack, and RISE / DOWN control altitude. Portrait players can request fullscreen and landscape where supported, rotate manually, or continue in portrait. Browsers may decline orientation locking.

## Online co-op

Run the server using Node.js 20.11 or later:

```text
node tools/build.mjs
node tools/serve.mjs
```

Open http://127.0.0.1:4173 on the host computer. Choose Online Co-op and host a lobby. Friends open the same hosted game address, select Join Game, and enter the five-character code. Lobbies support 2–4 players. For internet play, deploy the Node server to a host supporting long-lived HTTP event streams. Lobbies live in server memory and end when the server restarts.

## Deploy to Render

Upload this source folder to your GitHub repository. Set the Render Root Directory to the folder containing package.json, tools, src, server and vendor. Leave it blank when those files are at the repository root.

Use a Web Service with these commands.

```text
Build: node tools/build.mjs
Start: node tools/serve.mjs
```

The server reads the host-provided PORT. The included render.yaml is also available for a Render Blueprint. Share the service's HTTPS URL with all players. Free instances may take time to wake up. A static Netlify upload of dist can serve solo play, but cannot run the co-op server.

## Source and tests

Procedural game modules are in src, the shared lobby service is in server, and the bundled Three.js library is in vendor. Three.js is MIT licensed. Voice clips are included in src/voices.js. Music and sound effects use Web Audio.

```text
npm ci
npm test
node tools/build.mjs
```

Tests cover movement routes through all four districts, shared lobby progression, seal ordering, flight, controls and local records. Progress and personal records are stored in the browser. Co-op progress belongs to the live lobby.
