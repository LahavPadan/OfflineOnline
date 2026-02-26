# 🎧 OfflineOnline Audio Jack Detection
 **Audio Jack Agent** — a lightweight service that reports audio plug-in/plug-out events to a central Node.js server.

The server advertises itself on the local network via **mDNS** — agents discover it automatically with zero IP configuration.

## 🛠️ Setup Guide: DetectAudioJack Script

Open **PowerShell as Administrator**.

## 1. 🔧 Set Environment Variables

```powershell
# Set a stable, permanent directory for the script
$env:CHOSEN_DIR = "$HOME\Documents\DetectAudioJack"

# Only your display name is needed — no server IP required!
$env:NAME_ENV = "YOUR_NAME_ON_THE_SCREEN"
```

## 2. 📥 Clone the Script

```powershell
New-Item -Path $env:CHOSEN_DIR -ItemType Directory -Force

# Clone the specific file (not entire repo)
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/LahavPadan/OfflineOnline/main/windows_code/DetectAudioJack.ps1" -OutFile "$env:CHOSEN_DIR\DetectAudioJack.ps1"
```

## 3. 🚀 Run Service Installation Command

Open PowerShell as Administrator and run:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:CHOSEN_DIR\DetectAudioJack.ps1" -UserId $env:NAME_ENV -Action Install
```

> **Note:** No `-BaseUrl` needed. The agent discovers the server automatically via mDNS at `offlineonline-server.local`.

## ✅ Verify It's Running

To verify the installation:
```powershell
# Check installed service
Get-Service -Name "OfflineOnline"

# Verify the server is discoverable on the network
ping offlineonline-server.local
```

## 🔍 Troubleshooting

If `ping offlineonline-server.local` fails:
- Ensure the server is running (`npm start` on the server machine)
- Verify both machines are on the same subnet
- Check that multicast traffic is not blocked on your network