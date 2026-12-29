param(
  [string]$Url = "http://localhost:5173",
  [int]$X = 1920,
  [int]$Y = 0,
  [int]$Width = 1280,
  [int]$Height = 1080,
  [switch]$NoServer
)

$ErrorActionPreference = "Stop"

function Test-ServerReady {
  param([string]$TargetUrl)
  try {
    $null = Invoke-WebRequest -Uri $TargetUrl -Method Head -TimeoutSec 2 -UseBasicParsing
    return $true
  } catch {
    return $false
  }
}

$ProjectRoot = Split-Path -Parent $PSScriptRoot

if (-not $NoServer -and -not (Test-ServerReady -TargetUrl $Url)) {
  Write-Host "[FIDS] Starting local Vite server in $ProjectRoot..."
  Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev", "--", "--port", "5173" `
    -WorkingDirectory $ProjectRoot `
    -WindowStyle Minimized

  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    if (Test-ServerReady -TargetUrl $Url) { break }
    Start-Sleep -Milliseconds 500
  }
}

if (-not (Test-ServerReady -TargetUrl $Url)) {
  Write-Warning "[FIDS] Could not reach $Url yet; launching window anyway."
}

$BrowserCandidates = @(
  "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)

$BrowserPath = $BrowserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $BrowserPath) {
  throw "Neither Microsoft Edge nor Google Chrome was found in standard Windows paths."
}

$ProfileDir = Join-Path $env:TEMP "sports-fids-profile"
$ArgsList = @(
  "--app=$Url",
  "--user-data-dir=$ProfileDir",
  "--window-position=$X,$Y",
  "--window-size=$Width,$Height",
  "--class=SportsFIDS",
  "--no-first-run",
  "--no-default-browser-check"
)

Write-Host "[FIDS] Launching frameless window on ($X,$Y) ${Width}x${Height} via $BrowserPath"
Start-Process -FilePath $BrowserPath -ArgumentList $ArgsList
