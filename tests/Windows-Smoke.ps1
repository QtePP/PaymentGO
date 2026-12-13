# Runs the local service with a new test state file. No installation or user profile changes.
param([Parameter(Mandatory=$true)][string]$Executable,[int]$Port=48696)
$ErrorActionPreference = 'Stop'
$application = (Resolve-Path -LiteralPath $Executable).Path
if ([System.IO.Path]::GetFileName($application) -match "Setup|Uninstall") {throw "Supply the standalone PaymentGo executable"}
$root = "http://127.0.0.1:$Port"
$state = Join-Path ([IO.Path]::GetTempPath()) ("paymentgo-" + [guid]::NewGuid().ToString('N') + ".json")
function Start-PaymentGoFixture {
    $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
    try { $probe.Start() } finally { $probe.Stop() }
    $process = Start-Process -FilePath $application -ArgumentList @('-serve','-port',$Port,'-state',('"' + $state + '"')) -PassThru
    for($i=0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 250
        if ($process.HasExited) {throw "The test server exited early"}
        try { $ready = Invoke-RestMethod -Uri "$root/api/live" -TimeoutSec 1 } catch {continue}
        if ($ready -eq 'PaymentGo-Review/3') {return $process}
    }
    if (!$process.HasExited) {$process.Kill()}
    throw "Service unavailable on the selected test port"
}
function Enter-PaymentGoDemo {
    $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $null = Invoke-RestMethod -WebSession $session -Uri "$root/api/demo-members" -Method Post -ContentType 'application/json' -Headers @{Origin=$root} -Body '{"Action":"enter","ID":"lead"}'
    return $session
}
function Submit-PaymentGoCommand([string]$Json) {
    Invoke-RestMethod -Method Post -Uri "$root/api/command" -ContentType 'application/json' -Headers @{Origin=$root;'X-PaymentGo-Member'='lead'} -WebSession $session -Body $Json
}
$testServer = $null
try {
    $testServer = Start-PaymentGoFixture
    $session = Enter-PaymentGoDemo
    $cmd = '{"ID":"test-win-01","Run":0,"Version":0,"Action":"start","Scenario":"receipt"}'
    $a = Submit-PaymentGoCommand $cmd
    $b = Submit-PaymentGoCommand $cmd
    if ($a.Snapshot.Seq -ne 1 -or $b.Snapshot.Seq -ne 1) {throw "Duplicate request not suppressed"}
    $c = Submit-PaymentGoCommand '{"ID":"test-win-02","Run":301,"Version":1,"Action":"next"}'
    if ($c.Snapshot.Seq -ne 2) {throw "Unexpected step"}
    $testServer.Kill()
    $testServer.WaitForExit()
    $testServer = Start-PaymentGoFixture
    $session = Enter-PaymentGoDemo
    $recovered = Invoke-RestMethod -WebSession $session -Uri "$root/api/state"
    if ($recovered.Runs[0].Version -ne 2) {throw "Restart failed"}
    Write-Output "PASS - loopback, duplicate request and recovery. Setup and Edge window checks remain manual."
} finally {
    if ($null -ne $testServer -and !$testServer.HasExited) {$testServer.Kill(); $testServer.WaitForExit()}
    if (Test-Path -LiteralPath $state) {Remove-Item -LiteralPath $state}
}
