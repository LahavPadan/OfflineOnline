################################################################################
# DetectAudioJack_UserStatus_Silent.ps1
#
# DESCRIPTION:
#   A PowerShell script that silently listens for audio jack plug-in/unplug events
#   and sends an HTTP POST request to a Node.js endpoint of the form:
#   
#     POST /api/users/:userId/status
#     { "status": "online" | "offline" }
#
#   The script can install/uninstall itself as a persistent scheduled task.
#
# PREREQUISITES:
#   - Windows PowerShell 5+ (or compatible).
#   - The Node.js server with the matching endpoint.
#
# USAGE EXAMPLE:
#   # To run normally:
#   .\DetectAudioJack_UserStatus_Silent.ps1 -BaseUrl "http://localhost:3000" -UserId "12345"
#   
#   # To install as a scheduled task:
#   .\DetectAudioJack_UserStatus_Silent.ps1 -BaseUrl "http://localhost:3000" -UserId "12345" -Action Install
#   
#   # To uninstall:
#   .\DetectAudioJack_UserStatus_Silent.ps1 -Action Uninstall
#
################################################################################

[CmdletBinding()]
param(
    # Base URL to your Node.js server, e.g. "http://localhost:3000"
    [string]$BaseUrl = "http://localhost:3000",

    # The user ID segment for /api/users/:userId/status
    [string]$UserId = "12345",
    
    # Action to perform: Run (default), Install, or Uninstall
    [ValidateSet("Run", "Install", "Uninstall")]
    [string]$Action = "Run"
)

# Task name for the scheduled task
$TaskName = "AudioJackStatusMonitor"

# Handle Install action
function Install-AudioJackMonitor {
    param (
        [string]$ScriptPath,
        [string]$BaseUrl,
        [string]$UserId
    )
    
    # Get the full path to the script
    $fullScriptPath = (Resolve-Path $ScriptPath).Path
    
    # Create the action to run the PowerShell script
    $actionArgument = "-ExecutionPolicy Bypass -WindowStyle Hidden -File `"$fullScriptPath`" -BaseUrl `"$BaseUrl`" -UserId `"$UserId`""
    $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $actionArgument
    
    # Create the trigger for logon
    $trigger = New-ScheduledTaskTrigger -AtLogon
    
    # Settings to allow running the task on demand and not stop if it runs long
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -Hidden -RunOnlyIfNetworkAvailable
    
    # Register the task (remove if exists first)
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Description "Monitors audio jack plug events and sends status updates" | Out-Null
    
    # Start the task immediately
    Start-ScheduledTask -TaskName $TaskName
}

# Handle Uninstall action
function Uninstall-AudioJackMonitor {
    # Stop and unregister the task
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
}

# Process the command-line action
if ($Action -eq "Install") {
    Install-AudioJackMonitor -ScriptPath $MyInvocation.MyCommand.Path -BaseUrl $BaseUrl -UserId $UserId
    exit
}
elseif ($Action -eq "Uninstall") {
    Uninstall-AudioJackMonitor
    exit
}

# Validate parameters for normal run
if (-not $BaseUrl -or $BaseUrl.Trim() -eq "") {
    exit 1
}

if (-not $UserId -or $UserId.Trim() -eq "") {
    exit 1
}

# Construct the full endpoint, e.g. http://localhost:3000/api/users/12345/status
$FullEndpoint = "$BaseUrl/api/users/$UserId/status"

# Load types needed for hidden window + HTTP calls in one go
Add-Type -ReferencedAssemblies "System.Windows.Forms","System.Net.Http" -TypeDefinition @"
namespace AudioJackHidden
{
    using System;
    using System.Text;
    using System.Net.Http;
    using System.Windows.Forms;
    using System.Runtime.InteropServices;

    public class HiddenAudioForm : Form
    {
        // Win32 device-change message:
        private const int WM_DEVICECHANGE = 0x0219;

        // Flags for RegisterDeviceNotification
        private const int DEVICE_NOTIFY_WINDOW_HANDLE = 0x00000000;
        private const int DBT_DEVTYP_DEVICEINTERFACE  = 5;
        private const int DBT_DEVICEARRIVAL           = 0x8000;
        private const int DBT_DEVICEREMOVECOMPLETE    = 0x8004;

        // The GUID for "audio render" endpoints: e6327cad-dcec-4949-ae8a-991e976a79d2
        private static Guid AUDIO_RENDER_GUID = new Guid("e6327cad-dcec-4949-ae8a-991e976a79d2");

        [DllImport("user32.dll", CharSet=CharSet.Auto, SetLastError=true)]
        private static extern IntPtr RegisterDeviceNotification(
            IntPtr hRecipient,
            IntPtr notificationFilter,
            int flags
        );

        [DllImport("user32.dll", SetLastError=true)]
        private static extern bool UnregisterDeviceNotification(IntPtr handle);

        [StructLayout(LayoutKind.Sequential)]
        private struct DEV_BROADCAST_DEVICEINTERFACE
        {
            public int dbcc_size;
            public int dbcc_devicetype;
            public int dbcc_reserved;
            public Guid dbcc_classguid;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)]
            public string dbcc_name;
        }

        private IntPtr notificationHandle = IntPtr.Zero;

        // Keep a single, static HttpClient to avoid overhead of multiple instantiations
        private static HttpClient httpClient = new HttpClient();

        // We'll store the endpoint from PowerShell in a static field
        private static string eventEndpoint = "";

        public static void SetEndpoint(string endpoint)
        {
            eventEndpoint = endpoint;
        }

        public HiddenAudioForm()
        {
            // Make the window truly hidden: no border, no taskbar, invisible
            this.FormBorderStyle = FormBorderStyle.None;
            this.ShowInTaskbar   = false;
            this.WindowState     = FormWindowState.Minimized;
            this.Visible         = false;
        }

        // Called once the window handle is created
        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);

            // Prepare a device interface struct for audio render class GUID
            DEV_BROADCAST_DEVICEINTERFACE dbdi = new DEV_BROADCAST_DEVICEINTERFACE();
            dbdi.dbcc_size       = Marshal.SizeOf(dbdi);
            dbdi.dbcc_devicetype = DBT_DEVTYP_DEVICEINTERFACE;
            dbdi.dbcc_reserved   = 0;
            dbdi.dbcc_classguid  = AUDIO_RENDER_GUID;
            dbdi.dbcc_name       = "";

            IntPtr buffer = Marshal.AllocHGlobal(dbdi.dbcc_size);
            Marshal.StructureToPtr(dbdi, buffer, false);

            // Register for device notifications
            notificationHandle = RegisterDeviceNotification(this.Handle, buffer, DEVICE_NOTIFY_WINDOW_HANDLE);
        }

        // Capture and handle device-change events
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_DEVICECHANGE)
            {
                int wParamVal = m.WParam.ToInt32();
                if (wParamVal == DBT_DEVICEARRIVAL)
                {
                    // Plugged in
                    SendEventToServer("online");
                }
                else if (wParamVal == DBT_DEVICEREMOVECOMPLETE)
                {
                    // Unplugged
                    SendEventToServer("offline");
                }
            }
            base.WndProc(ref m);
        }

        // Clean up resources
        protected override void Dispose(bool disposing)
        {
            if (notificationHandle != IntPtr.Zero)
            {
                UnregisterDeviceNotification(notificationHandle);
                notificationHandle = IntPtr.Zero;
            }
            base.Dispose(disposing);
        }

        // POST { "status": "online" | "offline" } to eventEndpoint
        private void SendEventToServer(string statusValue)
        {
            if (string.IsNullOrWhiteSpace(eventEndpoint)) return;

            // Minimal JSON payload (avoids external JSON libraries for simplicity)
            string jsonPayload = "{ \"status\": \"" + statusValue + "\" }";

            try
            {
                using (var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json"))
                {
                    // Block synchronously for simplicity; audio events are rare
                    var response = httpClient.PostAsync(eventEndpoint, content).Result;
                }
            }
            catch (Exception)
            {
                // Silent operation - no logging
            }
        }
    }
}
"@

# Give the hidden form class our computed endpoint
[AudioJackHidden.HiddenAudioForm]::SetEndpoint($FullEndpoint)

# Create and run the hidden form
$form = New-Object AudioJackHidden.HiddenAudioForm
[System.Windows.Forms.Application]::Run($form)