# Bullseye

A private, real-time, four-player board game. First pawn to the centre wins.
React, TypeScript, Vite, Tailwind and Zustand on the front; Node, Express and Socket.IO on the back.
No database, accounts or match history. Rooms live in the server's memory.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 LTS (20.19 or newer works).

```bash
unzip bullseye.zip
cd bullseye
npm install
npm run dev
```

Open <http://localhost:5173>. Run `npm install` in the top folder only.

**Trying it alone:** open four tabs. Create a room in the first, then join with the code in the other three.

**Friends on the same Wi-Fi:** Vite prints a `Network:` address such as `http://192.168.1.20:5173`.
Open that on the phones. Allow Node through your firewall if asked.

### Production mode (one server, one port)

```bash
npm run build
npm start
```

Open <http://localhost:3001>.

## Deploy it

Put the project in a GitHub repository first:

```bash
git init
git add .
git commit -m "Bullseye"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/bullseye.git
git push -u origin main
```

### Option A (recommended): everything on Render

One service, one URL, no CORS setup.

1. In [Render](https://render.com), choose **New > Blueprint** and select the repository.
2. Render reads `render.yaml`. Leave `CORS_ORIGINS` empty and apply.
3. When the build finishes, share the `https://….onrender.com` URL with your friends.

On the free plan the service sleeps after 15 minutes without traffic and takes about a minute to wake.
Open the link a little before you play. Messages on an open game connection keep it awake.
See [Render's free plan limits](https://render.com/docs/free).

### Option B: web app on Vercel, server on Render

1. Deploy the server as in option A and note its URL.
2. In [Vercel](https://vercel.com), import the same repository. Keep the root directory as the
   repository root (`vercel.json` sets the build).
3. Add the environment variable `VITE_SERVER_URL=https://your-server.onrender.com`, then deploy.
4. In Render, set `CORS_ORIGINS=https://your-app.vercel.app` (no trailing slash) and redeploy.

`VITE_SERVER_URL` is built into the web app, so redeploy Vercel after changing it.
The browser upgrades an `https` server URL to secure WebSockets (WSS) automatically.

### Option C: Railway

1. Create a project from the GitHub repository (root directory).
2. Build command `npm run build`, start command `npm start`.
3. Variables: `NODE_ENV=production`, `TRUST_PROXY=1`.
4. Generate a public domain under the service's networking settings.

Keep app sleeping/serverless off. Railway's trial is limited; check
[current pricing](https://docs.railway.com/pricing/plans).

### Do not

- Do not run the server as a serverless function. It must be one long-running process.
- Do not run more than one server instance. Each would have its own separate rooms.

Restarting or redeploying the server clears all active games. This is by design.

## Settings

Server settings are environment variables (or `backend/.env`, copied from `backend/.env.example`).

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3001 | Server port (hosts set this for you) |
| `CORS_ORIGINS` | empty | Extra web origins allowed to connect, comma separated |
| `RECONNECT_GRACE_SECONDS` | 120 | How long before a disconnected player counts as gone |
| `TRUST_PROXY` | 0 | Set to 1 behind a hosting proxy |
| `MAX_ROOMS` | 500 | Cap on simultaneous rooms |

Web app: `VITE_SERVER_URL` (see `frontend/.env.example`). No session secret is needed; each seat gets a
random token held in the browser.

## Playing on a phone

- **Move:** tap your pawn, then a highlighted square.
- **Walls:** drag the horizontal or vertical wall from the tray onto the board, adjust it, then press
  **Place wall**. Drop it off the board to put it back.
- **Install:** press **Download app** on the home screen. Android and desktop Chrome or Edge show an install
  dialog; iPhone users get the "Add to Home Screen" steps, because Apple does not allow one-tap installs.

Installing needs the deployed `https` address (or `localhost`); a `http://192.168…` Wi-Fi address cannot be
installed. The installed app still needs the internet to play.

## How the game handles the awkward cases

- **Jumping two pawns:** not allowed. Diagonal jumps open only when a wall or the board edge stops the
  straight jump, not when a second pawn is behind.
- **Disconnect:** the seat, pawn and walls are kept and the match waits on that player's turn. Refreshing
  the tab reclaims the seat. From a new tab, use **Rejoin** on the home screen.
- **Player never returns:** after the grace period the host can end the match and go back to the lobby.
  In the lobby, the empty seat is freed automatically.
- **Player presses Exit:** the match ends and everyone returns to the lobby.
- **Everyone disconnects:** the room is deleted after the grace period.
- **Host disconnects:** the next connected player clockwise becomes host.
- **Two or three players:** the host can start once everyone in the room is ready (minimum two). Turn order
  stays clockwise and empty seats are skipped. Nobody can join after the match has started.
- **Play again** starts a new match straight away; **Return to lobby** asks everyone to ready up again.

## Tests

```bash
npm test            # game rules and Socket.IO integration (40 tests)
npm run typecheck
npx playwright install chromium   # once
npm run test:e2e    # builds, then plays with four real browsers
```

## Layout

```
shared/     game engine (rules, BFS, turns) and the typed socket protocol
backend/    Express + Socket.IO server, in-memory rooms
frontend/   React app
e2e/        four-browser Playwright tests
```

The engine lives in `shared/` so the server and the browser use the same rules. The server alone decides
what happens; the browser uses the rules only to highlight moves and preview walls.
