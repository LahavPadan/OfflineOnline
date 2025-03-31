# 🎧 OfflineOnline Audio Jack Detection
 **Audio Jack Agent** — a lightweight service that reports audio plug-in/plug-out events to a central Node.js server.

## 🛠️ Setup Guide: DetectAudioJack Script

Open **PowerShell as Administrator**.

## 1. 🔧 Set Environment Variables

```powershell
# Set a stable, permanent directory for the script
$env:CHOSEN_DIR = "$HOME\Documents\DetectAudioJack"

$env:NAME_ENV = "YOUR_NAME_ON_THE_SCREEN"
$env:SERVER_IP_ENV = "THE_IP"
```

## 2. 📥 Clone the Script

```powershell

New-Item -Path $CHOSEN_DIR -ItemType Directory -Force

# Clone the specific file (not entire repo)
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/LahavPadan/OfflineOnline/main/windows_code/DetectAudioJack.ps1" -OutFile "$env:CHOSEN_DIR\DetectAudioJack.ps1"
```

## 3. 🚀 Run Service Installation Command

Open PowerShell as Administrator and run:

```powershell
powershell -ExecutionPolicy Bypass -File "$CHOSEN_DIR\DetectAudioJack.ps1" -BaseUrl "http://$env:SERVER_IP_ENV:3000" -UserId $env:NAME_ENV -Action Install
```

## ✅ Verify It’s Running

To verify the installation:
```powershell
# Check installed service
Get-Service -Name "OfflineOnline"
```
