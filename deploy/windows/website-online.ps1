# Puts the website online from this Windows server, on your own domain, and
# updates it when run again. website-online.cmd runs this as an administrator.
#
#  - It builds the website and runs it in the background, from the moment
#    Windows starts, whoever is signed in. If it stops, it starts again
#    within a minute.
#  - Caddy (caddyserver.com) answers for the domain and gets its https://
#    certificate by itself, from Let's Encrypt.
#  - Both run as Windows' own "Local Service", which has no rights over the
#    server, and is kept out of Arena's folder when Arena is on this server.
#  - The Windows firewall is opened for the website alone (ports 80 and 443).
#  - Another website on this server (WAMP, IIS) keeps port 80 and is left
#    alone: this one then takes another port for http, usually 8080, and the
#    router brings port 80 of the domain's address to that.
#  - When Arena is on this server too, it is connected to the website.
#
# It uses the folders of website-test.cmd, next to this one: what Arena sent
# and the orders stay in ..\arena-wear-website-data. Its own settings, the
# certificate and the logs are in C:\ProgramData\ArenaWebsite.
param([string]$Domain = '')

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$site = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$parent = Split-Path $site
$data = Join-Path $parent 'arena-wear-website-data'
$arena = Join-Path $parent 'arena-wear-backend'
$base = Join-Path $env:ProgramData 'ArenaWebsite'
$logs = Join-Path $base 'logs'
$caddy = Join-Path $base 'caddy.exe'
$newCaddy = Join-Path $base 'caddy-new.exe'
$certificates = Join-Path $base 'certificates'
$domainFile = Join-Path $base 'domain.txt'
$httpFile = Join-Path $base 'http-port.txt'
$hostsFile = Join-Path $env:SystemRoot 'System32/drivers/etc/hosts'
$mark = '# Arena Wear website'
$port = 3000
$websiteTask = 'Arena Wear website'
$httpsTask = 'Arena Wear website https'
$firewallRule = 'Arena Wear website'
$localService = '*S-1-5-19'
$stopped = $false

function Step($text) { Write-Host ''; Write-Host "== $text" -ForegroundColor Cyan }
function Note($text) { Write-Host $text -ForegroundColor Yellow }
function Run($what, [scriptblock]$command) {
  & $command
  if ($LASTEXITCODE -ne 0) { throw "$what did not work: the error is above." }
}
function Save($file, [string[]]$lines) { [IO.File]::WriteAllLines($file, $lines) }

# The programs that listen on a port.
function Listening($number) {
  @(Get-NetTCPConnection -LocalPort $number -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
}
# The program other than Caddy that has a port, or nothing.
function OtherOn($number) {
  foreach ($id in (Listening $number)) {
    if ($id -eq 4) { return 'Windows itself, usually IIS' }
    $program = (Get-Process -Id $id -ErrorAction SilentlyContinue).ProcessName
    if ($program -ne 'caddy') { return "$program" }
  }
}
function CloseOn($number, $program) {
  foreach ($id in (Listening $number)) {
    if ((Get-Process -Id $id -ErrorAction SilentlyContinue).ProcessName -eq $program) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
  }
}

function Stop-Website {
  foreach ($name in $websiteTask, $httpsTask) {
    if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
      Disable-ScheduledTask -TaskName $name | Out-Null
      Stop-ScheduledTask -TaskName $name
    }
  }
  # The test copy's window (website-test.cmd), and anything left running.
  Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'cmd.exe' -and $_.CommandLine -like '*website-test.cmd*' } |
    ForEach-Object { taskkill /PID $_.ProcessId /T /F | Out-Null }
  CloseOn $port 'node'
  CloseOn 443 'caddy'
  Start-Sleep -Seconds 2
}
function Start-Website {
  foreach ($name in $websiteTask, $httpsTask) {
    if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
      Enable-ScheduledTask -TaskName $name | Out-Null
      Start-ScheduledTask -TaskName $name
    }
  }
}

# A program that starts with Windows. The second trigger looks every minute
# and starts it if it stopped; while it runs, nothing happens.
function Add-Task($name, $program, $arguments, $folder) {
  $action = New-ScheduledTaskAction -Execute $program -Argument $arguments -WorkingDirectory $folder
  $triggers = @(
    (New-ScheduledTaskTrigger -AtStartup),
    (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1))
  )
  $user = New-ScheduledTaskPrincipal -UserId 'LOCALSERVICE' -LogonType ServiceAccount
  $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -Priority 5 `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $name -Action $action -Trigger $triggers -Principal $user -Settings $settings -Force | Out-Null
}

# On this server the domain is this server itself: many routers can't bring
# a request back in to the address it went out from.
function Set-Hosts([string[]]$names) {
  try {
    $lines = @([IO.File]::ReadAllLines($hostsFile) | Where-Object { $_ -notlike "*$mark" })
    if ($names) { $lines += "127.0.0.1 $($names -join ' ') $mark" }
    Save $hostsFile $lines
    Clear-DnsClientCache
  } catch { Note "The hosts file could not be changed: $($_.Exception.Message)" }
}

# Where a name points, as the internet sees it (not the hosts file).
function AddressesOf($name) {
  foreach ($server in @{ Server = '1.1.1.1' }, @{}) {
    try { return @(Resolve-DnsName -Name $name -Type A -DnsOnly -NoHostsFile @server | Where-Object { $_.Type -eq 'A' } | ForEach-Object { $_.IPAddress }) } catch { }
  }
  return @()
}
function Answers($url, $seconds) {
  for ($i = 0; $i -lt $seconds; $i += 3) {
    try { if ((Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 20).StatusCode -eq 200) { return $true } } catch { }
    Start-Sleep -Seconds 3
  }
  return $false
}

# The newest official Caddy, checked against the fingerprint GitHub gives
# for it. It takes the old one's place once that is stopped. Without an
# answer from GitHub, the one already here stays.
function Get-Caddy {
  $versionFile = Join-Path $base 'caddy-version.txt'
  try {
    $release = Invoke-RestMethod -Uri 'https://api.github.com/repos/caddyserver/caddy/releases/latest' -TimeoutSec 30
  } catch {
    if (Test-Path $caddy) { return }
    throw "Caddy could not be downloaded from GitHub: $($_.Exception.Message)"
  }
  if ((Test-Path $caddy) -and (Test-Path $versionFile) -and ((Get-Content $versionFile -TotalCount 1) -eq $release.tag_name)) { return }
  $file = $release.assets | Where-Object { $_.name -like 'caddy_*_windows_amd64.zip' } | Select-Object -First 1
  if (-not $file -or "$($file.digest)" -notlike 'sha256:*') {
    if (Test-Path $caddy) { return }
    throw "GitHub has no Caddy $($release.tag_name) for Windows that can be checked. Try again later."
  }
  $zip = Join-Path $base 'caddy.zip'
  $folder = Join-Path $base 'caddy-zip'
  Invoke-WebRequest -Uri $file.browser_download_url -OutFile $zip -UseBasicParsing
  if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $file.digest.Substring(7)) { Remove-Item $zip; throw 'Caddy arrived damaged. Run this again.' }
  Expand-Archive -Path $zip -DestinationPath $folder -Force
  Move-Item (Join-Path $folder 'caddy.exe') $newCaddy -Force
  Remove-Item $zip, $folder -Recurse -Force
  Save $versionFile @($release.tag_name)
  Write-Host "Caddy $($release.tag_name)"
}

function Remove-Website {
  Step 'Taking the website off this server'
  Stop-Website
  foreach ($name in $websiteTask, $httpsTask) { Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue }
  Remove-NetFirewallRule -DisplayName $firewallRule -ErrorAction SilentlyContinue
  Set-Hosts @()
  Remove-Item $domainFile, $httpFile, (Join-Path $base 'built.txt') -ErrorAction SilentlyContinue
  Write-Host 'Done. What Arena sent and the orders are still in' $data
  Write-Host 'For the test copy (website-test.cmd): first empty the website address in Arena, Website, Connection.'
}

function Install-Website {
  Step 'Checking this server'
  $node = (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
  if (-not $node) { throw 'Node.js was not found. Install the LTS version from https://nodejs.org, then run this again.' }
  $major = [int](& $node -p 'parseInt(process.versions.node)')
  if ($major -lt 20) { throw "The website needs Node.js 20 or newer; this server has $major. Install the LTS version from https://nodejs.org, then run this again." }

  $name = $Domain
  if (-not $name -and (Test-Path $domainFile)) { $name = Get-Content $domainFile -TotalCount 1 }
  if (-not $name) { $name = Read-Host 'The domain, e.g. arenawear.com' }
  $name = $name.Trim().ToLower() -replace '^https?://', '' -replace '/.*$', '' -replace '^www\.', ''
  if ($name -notmatch '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$') { throw """$name"" doesn't look like a domain (e.g. arenawear.com)." }
  $url = "https://$name"

  $other = OtherOn 443
  if ($other) { throw "Port 443, which the website needs for https, is used by: $other" }
  # The port for http stays the same from run to run: the router points at it.
  $http = 80
  $other = OtherOn 80
  if ($other -or (Test-Path $httpFile)) {
    $choices = @(8080, 8088, 8880)
    if (Test-Path $httpFile) { $choices = @([int](Get-Content $httpFile -TotalCount 1)) + $choices }
    $http = $choices | Where-Object { -not (OtherOn $_) } | Select-Object -First 1
    if (-not $http) { throw "Port 80 is used by $other, and ports 8080, 8088 and 8880 by other programs." }
  }

  $public = ''
  try { $public = "$(Invoke-RestMethod -Uri 'https://api.ipify.org' -TimeoutSec 15)".Trim() } catch { }
  $points = AddressesOf $name
  $www = AddressesOf "www.$name"
  $names = @($name)
  if ($www -and $points -and ($www[0] -eq $points[0])) { $names += "www.$name" }
  Write-Host "Domain: $name, which points at: $(if ($points) { $points -join ', ' } else { 'nothing yet' })"
  Write-Host "This server goes out to the internet as: $(if ($public) { $public } else { 'could not be found' })"

  foreach ($folder in $data, $base, $logs, $certificates) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
  if ($http -ne 80) { Save $httpFile @("$http") }
  Get-Caddy

  # The key Arena and the website share: the test copy's, or a new one.
  $keyFile = Join-Path $data 'sync-key.txt'
  if (-not (Test-Path $keyFile)) { Save $keyFile @(& $node -p "require('crypto').randomBytes(32).toString('hex')") }
  $key = "$(Get-Content $keyFile -TotalCount 1)".Trim()
  if ($key.Length -lt 24) { throw "The key in $keyFile is not right. Delete that file, then run this again." }

  Set-Location $site
  $built = "$(git -c safe.directory=* rev-parse HEAD) $name"
  $builtFile = Join-Path $base 'built.txt'
  $isBuilt = (Test-Path (Join-Path $site '.next/BUILD_ID')) -and (Test-Path $builtFile) -and ((Get-Content $builtFile -TotalCount 1) -eq $built)

  Step 'Stopping the old version'
  Stop-Website
  $script:stopped = $true
  if (Test-Path $newCaddy) { Move-Item $newCaddy $caddy -Force }
  Save (Join-Path $site '.env.local') @(
    '# Written by website-online.ps1 each time it runs.',
    "SITE_URL=$url",
    "SYNC_KEY=$key",
    'STORAGE_DIR=../arena-wear-website-data'
  )
  $env:NEXT_TELEMETRY_DISABLED = '1'
  if ($isBuilt) {
    Step 'The website is already built for this version'
  } else {
    Step 'Installing what the website needs'
    Run 'Installing' { npm.cmd ci --no-audit --no-fund }
    Step 'Building the website (a few minutes)'
    Remove-Item $builtFile, (Join-Path $data 'built-version.txt') -ErrorAction SilentlyContinue
    Run 'Building the website' { npm.cmd run build }
    Save $builtFile @($built)
  }

  Step 'Running it with Windows'
  # Local Service reads the website, writes only what the website keeps, and
  # can't open Arena's folder (its settings and backups).
  Run 'Setting the permissions' { icacls $site /grant "${localService}:(OI)(CI)RX" /Q | Out-Null }
  foreach ($folder in (Join-Path $site '.next'), $data, $logs) {
    Run 'Setting the permissions' { icacls $folder /grant "${localService}:(OI)(CI)M" /Q | Out-Null }
  }
  # The certificate's own key: for Caddy and the administrators alone.
  Run 'Setting the permissions' { icacls $certificates /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' "${localService}:(OI)(CI)M" /Q | Out-Null }
  if ($node -notlike "$env:ProgramFiles*") {
    Run 'Setting the permissions' { icacls (Split-Path $node) /grant "${localService}:(OI)(CI)RX" /Q | Out-Null }
  }
  if (Test-Path $arena) { Run 'Setting the permissions' { icacls $arena /deny "${localService}:(OI)(CI)F" /Q | Out-Null } }

  $forward = $base -replace '\\', '/'
  $caddyfile = @"
# Written by website-online.ps1: run it again rather than editing this.
{
	admin off
	persist_config off
	http_port $http
	servers {
		protocols h1 h2
	}
	storage file_system "$forward/certificates"
	log {
		output file "$forward/logs/https.log" {
			roll_size 5MiB
			roll_keep 3
		}
	}
}

(security) {
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
}

$name {
	import security
	encode zstd gzip
	# Nothing a customer sends is near this; Arena's photos are 12 MB at most.
	@visitors not path /api/sync/*
	request_body @visitors {
		max_size 1MB
	}
	reverse_proxy 127.0.0.1:$port
}
"@
  if ($names.Count -gt 1) {
    $caddyfile += @"


www.$name {
	import security
	redir https://$name{uri} permanent
}
"@
  }
  $caddyfileFile = Join-Path $base 'Caddyfile'
  Save $caddyfileFile ($caddyfile -split "`r?`n")

  $script = Join-Path (Join-Path $site 'deploy') 'windows/website.cjs'
  Add-Task $websiteTask $node """$script"" ""$(Join-Path $logs 'website.log')"" $port" $site
  Add-Task $httpsTask $caddy "run --config ""$caddyfileFile"" --adapter caddyfile" $base
  Remove-NetFirewallRule -DisplayName $firewallRule -ErrorAction SilentlyContinue
  New-NetFirewallRule -DisplayName $firewallRule -Direction Inbound -Action Allow -Protocol TCP -LocalPort $http, 443 | Out-Null
  Set-Hosts $names
  Save $domainFile @($name)
  Start-Website
  $script:stopped = $false
  if (-not (Answers "http://127.0.0.1:$port/en" 60)) { throw "The website did not start. What it said is in $(Join-Path $logs 'website.log')" }
  Write-Host 'The website is running.'

  Step "Waiting for https on $name (up to two minutes)"
  # The certificate only comes when Let's Encrypt reaches this server at the
  # domain, so an answer here means the internet reaches it too.
  if (-not (Answers "$url/en" 120)) {
    $lan = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1).IPv4Address.IPAddress
    Write-Host ''
    Note "The website runs here, but $url doesn't open yet. Check these, in this order:"
    Write-Host "  1. Where the domain was bought, in its DNS, two A records:  @  and  www"
    Write-Host "     both with the address that reaches this server   (now: $(if ($points) { $points -join ', ' } else { 'nothing' }))"
    if ($public -and ($points -notcontains $public)) {
      Write-Host "     This server goes out as $public. That is the address to use, unless the line"
      Write-Host '     has several and the router brings another one in to this server.'
    }
    if ($lan -ne $public) {
      Write-Host '  2. On the router, two TCP ports of that address come to this server:'
      Write-Host "       443  to  $lan port 443"
      Write-Host "       80   to  $lan port $http"
    } else { Write-Host '  2. At the company the server is from, TCP ports 80 and 443 are open.' }
    Write-Host '  3. Then run this again. A change in DNS can take a few hours to arrive.'
    Write-Host "  What https said is in $(Join-Path $logs 'https.log')"
    return
  }

  if (Test-Path (Join-Path $arena 'scripts/connectWebsite.js')) {
    Step 'Connecting Arena to it'
    Set-Location $arena
    Run 'Connecting Arena' { & $node scripts/connectWebsite.js $url $key }
  }
  Step 'Done'
  Write-Host ''
  Write-Host "  The website:   $url"
  Write-Host '                 Open it on a phone with its Wi-Fi off, to see it as customers do.'
  Write-Host '                 Hidden from Google until you open it in Arena, Website, Connection.'
  if ($http -ne 80) {
    Write-Host ''
    Write-Host "  Port 80 here belongs to another program, which stays as it is. For http://$name to"
    Write-Host "  open the website too, the router has to bring port 80 of $($points -join ', ') to port $http here."
  }
  if ($names.Count -eq 1) { Write-Host "                 www.$name doesn't point here yet: once it does, run this again." }
  if (-not (Test-Path $arena)) {
    Write-Host ''
    Write-Host '  In Arena, Website, Connection, enter:'
    Write-Host "     Website address:  $url"
    Write-Host "     Key:              $key"
    Write-Host '  Keep the key private.'
  }
  Write-Host ''
  Write-Host '  It starts with Windows by itself. To update it, run this again.'
}

try {
  if ($Domain -eq 'remove') { Remove-Website } else { Install-Website }
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message -ForegroundColor Red
  if ($stopped) {
    Write-Host 'Starting the website as it was...'
    Start-Website
  }
  exit 1
}
