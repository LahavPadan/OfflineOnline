# 🖥️ OfflineOnline Server Setup

**OfflineOnline** — a real-time presence dashboard that tracks audio jack plug-in/plug-out events across your team. The server hosts the web dashboard and broadcasts its address on the LAN via **UDP**, so agents discover it automatically with zero IP configuration.

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)

## 1. Clone the repository

```bash
git clone https://github.com/LahavPadan/OfflineOnline.git
cd OfflineOnline
```

## 2. Install dependencies

```bash
npm install
```

## 3. Configure users

Copy the example environment file and edit it with your team's names:

```bash
cp .env.example .env
```

Edit `.env` with your user roster as a JSON array:

```env
USERS_INFO='[{"name":"Alice","bio":"Loves coding"},{"name":"Bob","bio":"Loves music"}]'
```

Each entry needs a `name` (required) and `bio` (optional). The `name` is lowercased to create the user ID and must match what the agent sends. If `bio` is omitted it defaults to blank.

## 4. Start the server

```bash
npm start
```

You should see:

```
UDP Discovery: Broadcasting on port 41234 every 5s

╔═══════════════════════════════════════════════════════╗
║  Retro Avatars Dashboard Running                      ║
╠═══════════════════════════════════════════════════════╣
║  Local:      http://localhost:3000                    ║
║  Network:    http://192.168.x.x:3000                  ║
║  Discovery:  UDP broadcast on port 41234              ║
╚═══════════════════════════════════════════════════════╝
```

The dashboard is now live. Open `http://192.168.x.x:3000` in any browser on the LAN (use the IP shown in the Network line).

The server broadcasts its IP and port every 5 seconds on UDP port 41234. If the server's IP changes, agents pick up the new address automatically on the next broadcast cycle.

## 5. Set up the agent on this machine

If the person using the server machine is also a tracked user (i.e., they have headphones and want their status on the dashboard), follow the agent setup guide in [SETUP.md](./SETUP.md) to install the detection service on this machine as well.

---

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/` | GET | Dashboard web page |
| `/status` | GET | Health check |
| `/api/users` | GET | Returns all users as JSON |
| `/api/status-updates` | GET | SSE stream for real-time status updates |
| `/api/users/:userId/toggle-status` | POST | Toggle a user's online/offline status |
| `/api/users/:userId/status` | POST | Set status explicitly (`{"status":"online"}` or `{"status":"offline"}`) |

## Stopping the server

Press `Ctrl+C` in the terminal. The server will stop broadcasting and shut down cleanly.

## Troubleshooting

**Dashboard loads but no status updates come through**
- Verify agents are installed and running on client machines (see [SETUP.md](./SETUP.md))
- Check that agents are receiving the UDP broadcast (port 41234)
- Verify the scheduled task is running: `Get-ScheduledTask -TaskName "AudioJackStatusMonitor"`

**Agents can't discover the server**
- Ensure all machines are on the same subnet (UDP broadcast doesn't cross subnets)
- Check that no firewall is blocking UDP port 41234
- Verify the server is running and showing the "Broadcasting on port 41234" message