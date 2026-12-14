# Starts the .NET Framework API (MISReports_Api_new) in 32-bit IIS Express for local development.
# By default it expects the API repo next to this one:
#   <folder>/CEBReport-Frontend-main   (this repo)
#   <folder>/MISReports_Api_new
# Elsewhere: pass -ApiRoot <path>, or set the MIS_API_ROOT environment variable.
param(
    [ValidateRange(1, 65535)][int]$Port = 44381,
    [string]$ApiRoot = $env:MIS_API_ROOT
)

$ErrorActionPreference = 'Stop'
if (-not $ApiRoot) {
    $ApiRoot = Join-Path $PSScriptRoot '../../MISReports_Api_new'
}
if (-not (Test-Path -LiteralPath $ApiRoot)) {
    throw "MISReports_Api_new not found at '$ApiRoot'. Clone it next to this repo, or pass -ApiRoot / set MIS_API_ROOT."
}
$apiRoot = (Resolve-Path -LiteralPath $ApiRoot).Path
# The installed Informix OLE DB provider requires a 32-bit host.
$iisExpress = Join-Path ${env:ProgramFiles(x86)} 'IIS Express/iisexpress.exe'
if (-not (Test-Path -LiteralPath $iisExpress)) {
    throw 'Install 32-bit IIS Express before starting the local MISReports API.'
}
if (-not (Test-Path -LiteralPath (Join-Path $apiRoot 'bin/MISReports_Api.dll'))) {
    throw 'Build MISReports_Api_new/MISReports_Api.sln before starting the API.'
}

Write-Host "Starting 32-bit MISReports API at http://localhost:$Port. Keep this terminal open."
& $iisExpress "/path:$apiRoot" "/port:$Port" '/clr:v4.0' '/systray:false'
exit $LASTEXITCODE
