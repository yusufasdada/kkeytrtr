# PS1 script to verify a license
param(
    [string]$base = 'http://localhost:3000',
    [string]$key = '',
    [string]$hwid = ''
)

if (-not $key) { Write-Host 'Please provide -key'; exit 1 }

$payload = @{ key = $key; hwid = $hwid } | ConvertTo-Json
Invoke-RestMethod -Method Post -ContentType 'application/json' -Body $payload -Uri "$base/api/licenses/verify" | ConvertTo-Json -Depth 4
