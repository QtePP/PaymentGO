param(
  [Parameter(Mandatory=$true)][string]$Exe,
  [int]$Port = 9223
)
$ErrorActionPreference = 'Stop'
$exePath = (Resolve-Path -LiteralPath $Exe).Path
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$Port"
$cdp = "http://127.0.0.1:$Port"
$proc = Start-Process -FilePath $exePath -WorkingDirectory (Split-Path $exePath) -PassThru
try {
  $ready = $false
  for ($i = 0; $i -lt 120; $i++) {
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
