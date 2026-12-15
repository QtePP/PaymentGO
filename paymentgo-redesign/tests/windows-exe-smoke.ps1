param(
  [Parameter(Mandatory=$true)][string]$Exe,
  [int]$Port = 9223
)
$ErrorActionPreference = 'Stop'
$exePath = (Resolve-Path -LiteralPath $Exe).Path
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$Port"
$env:PG_SMOKE_CDP_PORT = "$Port"
$cdp = "http://127.0.0.1:$Port"
Write-Output "CDP args env: $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"
$runtimeKeys = @(
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
  'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
  'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
foreach ($key in $runtimeKeys) {
  if (Test-Path $key) { $item = Get-ItemProperty -Path $key; Write-Output "WebView2 runtime: $($item.pv) $($item.name)" }
}
$proc = Start-Process -FilePath $exePath -WorkingDirectory (Split-Path $exePath) -PassThru
$sleepReached = $false
try {
  $ready = $false
  for ($i = 0; $i -lt 45; $i++) {
    if ($i -eq 5 -and -not $sleepReached) {
      $sleepReached = $true
      $proc.Refresh()
      Write-Output "After ~8s: exited=$($proc.HasExited) title=$($proc.MainWindowTitle) hwnd=$($proc.MainWindowHandle)"
      Get-CimInstance Win32_Process -Filter "ParentProcessId=$($proc.Id)" -ErrorAction SilentlyContinue |
        ForEach-Object { Write-Output "child: $($_.ProcessId) $($_.Name)" }
      Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Select-Object -First 8 |
        ForEach-Object { Write-Output "webview2 process: $($_.Id) $($_.Path)" }
      try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
        $shot = Join-Path $PSScriptRoot 'exe-startup-diagnostics.png'
        $bmp.Save($shot, [System.Drawing.Imaging.ImageFormat]::Png)
        $g.Dispose(); $bmp.Dispose()
        Write-Output "screenshot: $shot"
      } catch { Write-Output "screenshot failed: $_" }
    }
    if ($proc.HasExited) { throw "PaymentGo.exe exited early with code $($proc.ExitCode)" }
    try {
      $version = Invoke-RestMethod -Uri "$cdp/json/version" -TimeoutSec 1
      $ready = $true
      break
    } catch {
      Start-Sleep -Milliseconds 1000
    }
  }
  if (-not $ready) { throw "WebView2 CDP did not become ready on $cdp" }
  $proc.Refresh()
  Write-Output "CDP ready: $($version.Browser)"
  Write-Output "Window: $($proc.MainWindowTitle)"
  if ($proc.MainWindowTitle -notmatch 'PaymentGo') { throw "unexpected main window title: $($proc.MainWindowTitle)" }

  $env:PG_CDP_URL = $cdp
  $env:PG_CDP_WAIT_MS = '90000'
  $env:PG_EXE_SCREENSHOT = (Join-Path $PSScriptRoot 'exe-redesign-smoke.png')
  node (Join-Path $PSScriptRoot 'exe-cdp-smoke.cjs')
  if ($LASTEXITCODE -ne 0) { throw "exe-cdp-smoke.cjs failed with exit code $LASTEXITCODE" }
  Write-Output 'PASS: packaged exe · real WebView2 · redesign loaded'
}
finally {
  if ($proc -and -not $proc.HasExited) {
    $closed = $proc.CloseMainWindow()
    if (-not $closed -or -not $proc.WaitForExit(8000)) {
      try { $proc.Kill(); $proc.WaitForExit(5000) | Out-Null } catch { }
    }
  }
  Remove-Item Env:\WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
}
