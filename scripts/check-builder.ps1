$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'build-windows.ps1')

# Exercise download decisions without network access or changes to installed tools.
function Read-Host { return $answers.Dequeue() }
foreach ($answer in 'y','YES','n','no','','invalid') {
    $answers = [Collections.Queue]::new()
    $answers.Enqueue($answer)
    if ($answer -eq 'invalid') { $answers.Enqueue('yes') }
    if ((Ask 'Test prompt') -ne ($answer -in 'y','YES','invalid')) { throw 'Incorrect consent decision.' }
}
if (!(Test-OfflineDependencies cmd.exe @('/d','/c','exit /b 0') 'ENOTCACHED')) { throw 'Valid cache rejected.' }
if (Test-OfflineDependencies cmd.exe @('/d','/c','echo ENOTCACHED & exit /b 1') 'ENOTCACHED') { throw 'Missing cache accepted.' }
try {
    Test-OfflineDependencies cmd.exe @('/d','/c','echo Access denied & exit /b 5') 'ENOTCACHED'
    throw 'Unexpected download fallback.'
} catch {
    if ($_.Exception.Message -notlike '*exit 5*') { throw }
}
Write-Host 'PASS builder consent, offline success, missing cache and local failure.'
