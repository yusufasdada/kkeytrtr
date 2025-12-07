# PS1 script to create API key
param(
    [string]$base = 'http://localhost:3000',
    [string]$idToken = ''
)

if (-not $idToken) { Write-Host 'Please provide -idToken (Firebase ID token)'; exit 1 }

$payload = @{ name = 'test-key'; admin = $true } | ConvertTo-Json
$headers = @{"Authorization" = "Bearer $idToken"}
Invoke-RestMethod -Method Post -ContentType 'application/json' -Headers $headers -Body $payload -Uri "$base/api/apikeys/create" | ConvertTo-Json -Depth 4
