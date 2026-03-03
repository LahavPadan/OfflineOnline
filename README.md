# 🖥️ OfflineOnline Server Setup

**OfflineOnline** — a real-time presence dashboard that tracks audio jack plug-in/plug-out events across your team. The server hosts the web dashboard and registers itself as `offlineonline-server.local` on the network via a custom mDNS responder, so the dashboard and agents can reach it by name instead of IP.

---

## Dashboard Preview

**All users offline:**

![Dashboard Offline](images/dashboard_offline.png)

**Users online (headphones plugged in):**

![Dashboard Online](images/dashboard_online.png)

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
mDNS Responder: offlineonline-server.local on 224.0.0.251:5353

╔═══════════════════════════════════════════════════════╗
║  Retro Avatars Dashboard Running                      ║
╠═══════════════════════════════════════════════════════╣
║  Local:      http://localhost:3000                    ║
║  Network:    http://192.168.x.x:3000                  ║
║  mDNS:       http://offlineonline-server.local:3000   ║
╚═══════════════════════════════════════════════════════╝
```

The dashboard is now live. You can access it via:
- `http://offlineonline-server.local:3000` — the mDNS hostname (works from any machine on the LAN)
- `http://192.168.x.x:3000` — the direct IP (shown in the Network line)

## 5. How mDNS discovery works

The server runs a custom mDNS A-record responder on port 5353 (the standard mDNS port). It responds to DNS queries for `offlineonline-server.local` with the server's current IPv4 address. This is the same mechanism Windows uses to resolve `COMPUTERNAME.local` — our responder simply claims an additional hostname on the network.

The responder also sends periodic unsolicited announcements (every 60 seconds) to proactively update caches on the network. When the server shuts down, it sends a "goodbye" packet (TTL=0) to tell clients to flush the cached record.

No external dependencies are required — the responder uses only Node.js built-in `dgram` module and raw DNS packet construction.

## 6. Set up the agent on this machine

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

Press `Ctrl+C` in the terminal. The server will send an mDNS goodbye packet and shut down cleanly.

## Troubleshooting

**`offlineonline-server.local` doesn't resolve in the browser**
- Verify the server is running and showing the "mDNS Responder" message
- Try `ping -4 offlineonline-server.local` from the client machine
- If ping fails, check that no firewall is blocking UDP port 5353
- As a fallback, use the direct IP shown in the Network line

**Dashboard loads but no status updates come through**
- Verify agents are installed and running on client machines (see [SETUP.md](./SETUP.md))
- Verify the scheduled task is running: `Get-ScheduledTask -TaskName "AudioJackStatusMonitor"`

**Port 5353 already in use**
- The responder uses `SO_REUSEADDR` to share port 5353 with other mDNS processes (Chrome, Spotify, etc.)
- If it still fails, check for processes bound to 5353: `netstat -anob | findstr "5353"`