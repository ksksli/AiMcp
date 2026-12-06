$ErrorActionPreference = 'Stop'
$Url = 'http://127.0.0.1:3002'
$Healthy = $false
try {
    $Response = Invoke-WebRequest -UseBasicParsing -Uri "$Url/api/status" -Headers @{'X-MCP-Manager'='1'} -TimeoutSec 3
    $Healthy = ($Response.StatusCode -eq 200 -and ($Response.Content | ConvertFrom-Json).endpoint -eq 'http://127.0.0.1:3001/mcp')
} catch {}
if (-not $Healthy) {
    if (Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 3002 is occupied by another application.'
    }
    $Node = (Get-Command node.exe -ErrorAction Stop).Source
    $Server = Join-Path $PSScriptRoot 'server.mjs'
    $Runtime = Join-Path $PSScriptRoot 'runtime'
    New-Item -ItemType Directory -Path $Runtime -Force | Out-Null
    Start-Process -FilePath $Node -ArgumentList @('"' + $Server + '"') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $Runtime 'manager.stdout.log') -RedirectStandardError (Join-Path $Runtime 'manager.stderr.log') | Out-Null
    for ($i=0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 400
        try {
            $Response = Invoke-WebRequest -UseBasicParsing -Uri "$Url/" -TimeoutSec 2
            if ($Response.StatusCode -eq 200) { $Healthy = $true; break }
        } catch {}
    }
    if (-not $Healthy) { throw "Manager did not start. Check $Runtime\manager.stderr.log" }
}
Start-Process $Url
