param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')
$toolchain = 'stable-x86_64-pc-windows-msvc'
$vsInstaller = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer'

function Ask($description) {
    Write-Host $description
    while ($true) {
        switch -Regex (([string](Read-Host 'Allow this download and setup? [y/N]')).Trim()) {
            '^(y|yes)$' { return $true }
            '^(n|no)?$' { return $false }
            default { Write-Host 'Please enter yes or no.' }
        }
    }
}
function Test-OfflineDependencies($program, [string[]]$arguments, $cacheError) {
    # Windows PowerShell wraps redirected native stderr in ErrorRecord objects.
    $ErrorActionPreference = 'Continue'
    $output = & $program @arguments 2>&1
    $code = $LASTEXITCODE
    $lines = @($output | ForEach-Object { $_.ToString() })
    $lines | ForEach-Object { Write-Host $_ }
    if ($code -eq 0) { return $true }
    if ($lines -match $cacheError) { return $false }
    throw "$program failed offline (exit $code). See the error above."
}
function Run($program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program exited with code $LASTEXITCODE." }
}
function Refresh-Path {
    $env:Path = @([Environment]::GetEnvironmentVariable('Path','Machine'),
        [Environment]::GetEnvironmentVariable('Path','User'), $env:Path) -join ';'
}
function Install-Package($id, $official, [string[]]$extra) {
    if (!(Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        throw "WinGet is unavailable. Install $id from $official and run builder.bat again."
    }
    Run winget.exe (@('install','--exact','--source','winget','--id',$id) + $extra)
    Refresh-Path
}
function NodeReady {
    if (!(Get-Command node.exe -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { return $false }
    & node.exe -e "let [a,b]=process.versions.node.split('.').map(Number);process.exit(process.arch==='x64' && ((a===22 && b>=13)||a===24||a>=26)?0:1)"
    return ($LASTEXITCODE -eq 0)
}
function RustReady {
    if (!(Get-Command rustup.exe -ErrorAction SilentlyContinue)) { return $false }
    $installed = & rustup.exe toolchain list
    if (!($installed -match "^$toolchain( |$)")) { return $false }
    foreach ($tool in 'cargo','rustc') {
        if (!(Get-Command "$tool.exe" -ErrorAction SilentlyContinue)) { return $false }
        $versionText = & $tool "+$toolchain" --version
        if ($LASTEXITCODE -ne 0) { return $false }
        if ($tool -eq 'rustc' -and ($versionText -notmatch '^rustc (\d+\.\d+\.\d+)' -or [version]$Matches[1] -lt [version]'1.89.0')) { return $false }
    }
    return $true
}
function VisualStudioPath([switch]$WithCompiler) {
    $where = Join-Path $vsInstaller 'vswhere.exe'
    if (Test-Path -LiteralPath $where) {
        $options = @('-latest','-products','*','-property','installationPath')
        if ($WithCompiler) { $options += @('-requires','Microsoft.VisualStudio.Component.VC.Tools.x86.x64') }
        & $where @options
    }
}
function CppReady {
    $vs = VisualStudioPath -WithCompiler
    if (!$vs -or !(Test-Path "$vs\VC\Tools\MSVC\*\bin\Hostx64\x64\cl.exe")) { return $false }
    $sdk = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows Kits\Installed Roots' -ErrorAction SilentlyContinue).KitsRoot10
    foreach ($root in @($sdk,(Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10'))) {
        if (!$root) { continue }
        foreach ($v in (Get-ChildItem "$root\Lib" -Directory -ErrorAction SilentlyContinue)) {
            if ((Test-Path "$($v.FullName)\um\x64\kernel32.lib") -and (Test-Path "$root\Include\$($v.Name)\um\Windows.h") -and (Test-Path "$root\bin\$($v.Name)\x64\rc.exe")) { return $true }
        }
    }
    return $false
}
function WebViewReady {
    foreach ($base in @(${env:ProgramFiles(x86)},$env:LOCALAPPDATA,$env:ProgramFiles)) {
        if (Test-Path "$base\Microsoft\EdgeWebView\Application\*\msedgewebview2.exe") { return $true }
    }
    return $false
}
function Require-Tool($name, $check, $install) {
    if (& $check) { Write-Host "[OK] $name"; return }
    Write-Host "[Missing or incompatible] $name"
    if ($CheckOnly) { $script:incomplete = $true; return }
    if (!(Ask "Download and install ${name}?")) { throw "Stopped before installing $name." }
    & $install
    if (!(& $check)) { throw "$name is still unavailable. Finish any requested Windows restart and rerun builder.bat." }
}
if ($MyInvocation.InvocationName -eq '.') { return }
try {
    if (![Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'Run this builder from 64-bit Windows on an x64 PC.' }
    foreach ($file in 'package-lock.json','src-tauri/Cargo.lock','scripts/portable.mjs') {
        if (!(Test-Path -LiteralPath $file)) { throw "Missing $file. Extract the complete Margin source first." }
    }
    Require-Tool 'Node.js x64 and npm (OpenJS LTS)' ${function:NodeReady} {
        Install-Package 'OpenJS.NodeJS.LTS' 'https://nodejs.org/en/download' @()
    }
    Require-Tool 'Microsoft C++ Build Tools and Windows SDK' ${function:CppReady} {
        $vs = VisualStudioPath -WithCompiler
        if (!$vs) { $vs = VisualStudioPath }
        if ($vs) {
            $workload = 'Microsoft.VisualStudio.Workload.NativeDesktop'
            $buildTools = & (Join-Path $vsInstaller 'vswhere.exe') -products Microsoft.VisualStudio.Product.BuildTools -property installationPath
            if ($vs -in $buildTools) { $workload = 'Microsoft.VisualStudio.Workload.VCTools' }
            $proc = Start-Process -FilePath (Join-Path $vsInstaller 'setup.exe') -ArgumentList ('modify --installPath "' + $vs + '" --add ' + $workload + ' --includeRecommended --passive --norestart') -Verb RunAs -Wait -PassThru
            if ($proc.ExitCode -notin 0,3010) { throw "Visual Studio Installer exited with code $($proc.ExitCode). In Visual Studio Installer select Modify, then Desktop development with C++ and Windows SDK." }
        } else {
            Install-Package 'Microsoft.VisualStudio.2022.BuildTools' 'https://visualstudio.microsoft.com/visual-cpp-build-tools/' @('--override','--wait --passive --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended')
        }
    }
    Require-Tool 'Rustup and stable Rust for Windows x64 MSVC' ${function:RustReady} {
        if (!(Get-Command rustup.exe -ErrorAction SilentlyContinue)) { Install-Package 'Rustlang.Rustup' 'https://rustup.rs/' @() }
        Run rustup.exe @('toolchain','install',$toolchain,'--profile','minimal')
    }
    Require-Tool 'Microsoft Edge WebView2 Runtime' ${function:WebViewReady} {
        Install-Package 'Microsoft.EdgeWebView2Runtime' 'https://developer.microsoft.com/microsoft-edge/webview2/' @()
    }
    if ($CheckOnly) { if ($script:incomplete) { exit 1 }; exit 0 }
    $env:RUSTUP_TOOLCHAIN = $toolchain
    $env:CARGO_NET_OFFLINE = 'true'
    Write-Host 'Preparing locked npm and Cargo dependencies from local caches (OCR, PDF, Tauri and SQLite).'
    if (!(Test-OfflineDependencies npm.cmd @('ci','--offline','--ignore-scripts','--no-audit','--no-fund') '\bENOTCACHED\b')) {
        if (!(Ask 'Fetch the JavaScript packages in package-lock.json from npm, including OCR models and PDF libraries?')) { throw 'Dependency download declined.' }
        Run npm.cmd @('ci','--ignore-scripts','--no-audit','--no-fund')
    }
    $fetch = @('fetch','--locked','--target','x86_64-pc-windows-msvc','--manifest-path','src-tauri/Cargo.toml')
    if (!(Test-OfflineDependencies cargo.exe ($fetch + '--offline') '(attempting to make an HTTP request|can.t checkout|no matching package named.*found).*offline|using offline mode.*--offline')) {
        if (!(Ask 'Fetch the Rust packages in Cargo.lock from crates.io, including Tauri and SQLite?')) { throw 'Dependency download declined.' }
        $env:CARGO_NET_OFFLINE = 'false'
        Run cargo.exe $fetch
        $env:CARGO_NET_OFFLINE = 'true'
    }
    Run node.exe @('scripts/portable.mjs')
    Write-Host "Built successfully: $((Resolve-Path 'Windows/Margin.exe').Path)"
} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }
