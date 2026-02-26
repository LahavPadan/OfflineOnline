# 🛠️ OfflineOnline Agent Setup

The **DetectAudioJack** agent is a Windows service that monitors audio jack plug-in/plug-out events and reports them to the OfflineOnline server. It discovers the server automatically by listening for UDP broadcasts — no IP configuration needed.

> **Note:** This guide applies to every machine that should be tracked on the dashboard, including the machine hosting the server.

---

## Prerequisites

- Windows 10 or higher
- PowerShell (run as Administrator)
- The OfflineOnline server must be running on the network (see [README.md](./README.md))

## 1. Set environment variables

Open **PowerShell as Administrator** and run:

```powershell
# Set a stable, permanent directory for the script
$env:CHOSEN_DIR = "$HOME\Documents\DetectAudioJack"

# Your display name — must match a name in the server's user list
$env:NAME_ENV = "YOUR_NAME_ON_THE_SCREEN"
```

## 2. Download the script

```powershell
New-Item -Path $env:CHOSEN_DIR -ItemType Directory -Force

Invoke-WebRequest -Uri "https://raw.githubusercontent.com/LahavPadan/OfflineOnline/main/windows_code/DetectAudioJack.ps1" -OutFile "$env:CHOSEN_DIR\DetectAudioJack.ps1"
```

## 3. Install the service

```powershell
powershell -ExecutionPolicy Bypass -File "$env:CHOSEN_DIR\DetectAudioJack.ps1" -UserId $env:NAME_ENV -Action Install
```

No `-BaseUrl` parameter is needed. The agent listens for the server's UDP broadcast on port 41234 and connects automatically.

---

## How discovery works

1. The server broadcasts a UDP packet every 5 seconds on port 41234 containing its current IP and port
2. The agent listens on this port and extracts the server address
3. When an audio jack event occurs, the agent POSTs to the discovered address
4. If the server's IP changes, the agent picks up the new address on the next broadcast

---

## Verify installation

```powershell
# Check the scheduled task is running
Get-ScheduledTask -TaskName "AudioJackStatusMonitor"
```

Plug in headphones — your avatar on the dashboard should turn online. Unplug — it goes offline.

## Troubleshooting

**Agent doesn't discover the server**
- Ensure the server is running (`npm start` on the server machine)
- Verify both machines are on the same subnet
- Check that no firewall is blocking UDP port 41234 on either machine

**Task installed but status doesn't update**
- Confirm your `NAME_ENV` matches a name in the server's `USERS_INFO` list (case-insensitive)
- Check the task is running: `Get-ScheduledTask -TaskName "AudioJackStatusMonitor"`
- Restart the task: `Stop-ScheduledTask -TaskName "AudioJackStatusMonitor"; Start-ScheduledTask -TaskName "AudioJackStatusMonitor"`