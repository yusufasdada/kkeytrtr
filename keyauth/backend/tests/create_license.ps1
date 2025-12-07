# PS1 script to create a license as admin
param(
    [string]$base = 'http://localhost:3000',
    [string]$idToken = ''
)

if (-not $idToken) { Write-Host 'Please provide -idToken (Firebase ID token)'; exit 1 }

$payload = @{ expiresAt = (Get-Date).AddDays(30).ToString('s') + 'Z'; allowHwidBinding = $true; maxHwids = 1 } | ConvertTo-Json
$headers = @{"Authorization" = "Bearer $idToken"}
Invoke-RestMethod -Method Post -ContentType 'application/json' -Headers $headers -Body $payload -Uri "$base/api/licenses/create" | ConvertTo-Json -Depth 4
