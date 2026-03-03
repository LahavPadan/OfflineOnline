# 🎧 OfflineOnline Agent Setup

The agent is a PowerShell script that detects audio jack plug-in/unplug events and reports them to the OfflineOnline server.

## Prerequisites

- Windows 10 or later
- PowerShell 5+ (built into Windows)
- The OfflineOnline server must be running on the network (see [README.md](./README.md))

## 1. Set environment variables

Open **PowerShell as Administrator** and run:

```powershell
# Set a stable, permanent directory for the script
$env:CHOSEN_DIR = "$HOME\Documents\DetectAudioJack"

# Your display name — must match a name in the server's .env file
$env:NAME_ENV = "YOUR_NAME_HERE"
```

## 2. Download the script

```powershell
New-Item -Path $env:CHOSEN_DIR -ItemType Directory -Force

Invoke-WebRequest -Uri "https://raw.githubusercontent.com/LahavPadan/OfflineOnline/main/windows_code/DetectAudioJack.ps1" -OutFile "$env:CHOSEN_DIR\DetectAudioJack.ps1"
```

## 3. Install the agent

```powershell
powershell -ExecutionPolicy Bypass -File "$env:CHOSEN_DIR\DetectAudioJack.ps1" -BaseUrl "http://offlineonline-server.local:3000" -UserId $env:NAME_ENV -Action Install
```

Replace `YOUR_NAME_HERE` with your name as it appears in the server's `.env` file (case-insensitive).

The `-BaseUrl` uses the mDNS hostname `offlineonline-server.local`. Windows resolves this to the server's current IP automatically via mDNS — no IP address needed.

## Verify installation

```powershell
# Check the scheduled task is running
Get-ScheduledTask -TaskName "AudioJackStatusMonitor"
```

Plug in headphones — your avatar on the dashboard should turn online. Unplug — it goes offline.

## Uninstall

```powershell
powershell -ExecutionPolicy Bypass -File "$env:CHOSEN_DIR\DetectAudioJack.ps1" -Action Uninstall
```

## Troubleshooting

**Agent can't reach the server**
- Verify the server is running and showing the "mDNS Responder" message
- Test resolution: `ping -4 offlineonline-server.local`
- If ping fails, try using the direct IP as a fallback: `-BaseUrl "http://10.0.0.32:3000"`
- Check that no firewall is blocking UDP port 5353

**Task installed but status doesn't update**
- Confirm your `NAME_ENV` matches a name in the server's `.env` file (case-insensitive)
- Check the task is running: `Get-ScheduledTask -TaskName "AudioJackStatusMonitor"`
- Restart the task: `Stop-ScheduledTask -TaskName "AudioJackStatusMonitor"; Start-ScheduledTask -TaskName "AudioJackStatusMonitor"`
