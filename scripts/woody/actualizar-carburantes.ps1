#Requires -Version 5.1
<#
  Actualiza los precios de los carburantes desde Woody y los sube a main (OD-53).

  La API del Ministerio no responde desde GitHub Actions (parece que bloquea las IP de fuera de
  España), así que lo hace una tarea programada de Windows en Woody. La instala
  instalar-tarea-carburantes.ps1, que también prepara el clon propio en el que trabaja este script.

  Pasos, con las mismas garantías que tenía .github/workflows/carburantes.yml:
    1. Pone el clon igual que origin/main, sin cambios locales (es solo de esta tarea: no se trabaja en él).
    2. Si ya están los precios de hoy, no hace nada (corre dos veces al día y al encender el PC).
    3. npm ci, solo si ha cambiado package-lock.json.
    4. npm run carburantes, rellenando los días que falten del histórico. El script conserva los
       precios anteriores si el Ministerio falla o trae datos raros (findProblem): entonces se
       publica solo lo rellenado del histórico y aquí se da por fallido.
    5. Commit solo de los tres JSON de carburantes y push a main. El hook pre-push pasa lint,
       tests y build. Si el push choca con otro, git pull --rebase y otra vez, hasta 3 intentos.
       Nunca --force ni --no-verify.
  Si algo falla, sale con 1, lo apunta en el log y muestra un aviso de Windows.

  Log: %USERPROFILE%\.opendata-carburantes\carburantes.log (al pasar de 1 MB pasa a .log.1).
  Uso a mano: powershell -ExecutionPolicy Bypass -File actualizar-carburantes.ps1 [-Forzar]
  (-Forzar: vuelve a descargar aunque ya estén los precios de hoy).
#>
param([switch]$Forzar)

$ErrorActionPreference = 'Stop'
$Base = Join-Path $env:USERPROFILE '.opendata-carburantes'
$Log = Join-Path $Base 'carburantes.log'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Ficheros = @('public/data/carburantes.json', 'public/data/carburantes-gasolineras.json', 'public/data/carburantes-historico.json')
$Intentos = 3
# Identificador de aplicación de Windows PowerShell, para que el aviso salga sin registrar nada.
$AppId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'

New-Item -ItemType Directory -Force $Base | Out-Null
if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 1MB) { Move-Item -Force $Log "$Log.1" }
# Node escribe en UTF-8: sin esto, los acentos salen mal en el log.
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
# Corre sin ventana: si faltaran las credenciales de git, que falle en vez de quedarse esperando.
$env:GIT_TERMINAL_PROMPT = '0'

function Write-Log([string]$Texto) {
  Add-Content -Path $Log -Encoding UTF8 -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Texto)
}

function Show-Aviso([string]$Titulo, [string]$Texto) {
  try {
    $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
    $null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
    $t = [Security.SecurityElement]::Escape($Titulo)
    $x = [Security.SecurityElement]::Escape($Texto)
    $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
    $xml.LoadXml("<toast><visual><binding template='ToastGeneric'><text>$t</text><text>$x</text></binding></visual></toast>")
    [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($AppId).Show(
      (New-Object Windows.UI.Notifications.ToastNotification $xml))
  } catch {
    Write-Log "No se ha podido mostrar el aviso de Windows: $_"
  }
}

# Ejecuta un programa, copia su salida al log y devuelve su código de salida.
function Invoke-Paso([string]$Programa, [string[]]$Argumentos) {
  Write-Log "> $Programa $($Argumentos -join ' ')"
  # Con 'Stop', PowerShell 5.1 toma cualquier línea de stderr (git la usa para todo) como error.
  $ErrorActionPreference = 'Continue'
  & $Programa @Argumentos 2>&1 | ForEach-Object { Write-Log "  $_" }
  return $LASTEXITCODE
}

function Assert-Paso([string]$Programa, [string[]]$Argumentos) {
  $codigo = Invoke-Paso $Programa $Argumentos
  if ($codigo -ne 0) { throw "«$Programa $($Argumentos -join ' ')» ha fallado (código $codigo)." }
}

function Read-Json([string]$Ruta) {
  Get-Content -Raw -Encoding UTF8 (Join-Path $Repo $Ruta) | ConvertFrom-Json
}

# npm ci solo cuando cambia package-lock.json: así un día normal no tarda nada en instalar.
function Update-Dependencias {
  $huella = (Get-FileHash (Join-Path $Repo 'package-lock.json')).Hash
  $marca = Join-Path $Repo 'node_modules\.carburantes-package-lock'
  if ((Test-Path $marca) -and (Get-Content -Raw $marca).Trim() -eq $huella) { return }
  Assert-Paso 'npm.cmd' @('ci', '--no-audit', '--no-fund')
  Set-Content -Path $marca -Value $huella
}

$inicio = Get-Date
try {
  Write-Log "---- Inicio en $Repo"
  Set-Location $Repo
  # Este script deja el clon igual que origin/main: solo se ejecuta en el clon de la tarea,
  # marcado por el instalador, nunca en un checkout de trabajo.
  if ((git config --get opendata.carburantes) -ne 'clon') {
    throw "$Repo no es el clon de la tarea (falta opendata.carburantes=clon en su configuración de git)."
  }

  Assert-Paso 'git' @('fetch', '--quiet', 'origin', 'main')
  Assert-Paso 'git' @('checkout', '--quiet', '--force', '-B', 'main', 'origin/main')

  $hoy = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'Romance Standard Time').ToString('yyyy-MM-dd')
  $antes = (Read-Json $Ficheros[0]).date
  if ($antes -eq $hoy -and -not $Forzar) {
    Write-Log "Ya están los precios de hoy ($hoy). Nada que hacer."
    exit 0
  }

  Update-Dependencias

  # Rellena todos los días que falten del histórico, no solo los de la última semana: así un
  # apagón largo de Woody no deja huecos. Solo se piden al Ministerio los días que faltan.
  $historico = Read-Json $Ficheros[2]
  Assert-Paso 'node' @('scripts/actualizar-carburantes.mjs', '--desde', $historico.dates[0])

  # Si el Ministerio no da los precios de hoy, se publica igualmente lo que se haya rellenado
  # del histórico, y al final se da por fallido.
  $despues = (Read-Json $Ficheros[0]).date
  $fallo = $null
  if ($despues -ne $hoy) {
    $fallo = "No están los precios de hoy ($hoy): los publicados siguen siendo del $despues. El motivo está en el log."
  }

  # Días sin datos en el histórico, desde el primero hasta ayer.
  $historico = Read-Json $Ficheros[2]
  $tiene = @{}
  foreach ($fecha in $historico.dates) { $tiene[$fecha] = $true }
  $huecos = @()
  $dia = [DateTime]::ParseExact($historico.dates[0], 'yyyy-MM-dd', $null)
  $ayer = [DateTime]::ParseExact($hoy, 'yyyy-MM-dd', $null).AddDays(-1)
  for (; $dia -le $ayer; $dia = $dia.AddDays(1)) {
    if (-not $tiene[$dia.ToString('yyyy-MM-dd')]) { $huecos += $dia.ToString('yyyy-MM-dd') }
  }
  if ($huecos.Count) {
    Write-Log "AVISO: faltan en el histórico $($huecos -join ', '). Se reintentan en la próxima ejecución."
    # Se avisa solo de los de la última semana: un día que el Ministerio no tiene (como el
    # 21/12/2026, sin precios) se reintenta siempre, pero no avisa para siempre.
    $semana = $ayer.AddDays(-6).ToString('yyyy-MM-dd')
    $recientes = @($huecos | Where-Object { $_ -ge $semana })
    if ($recientes.Count) {
      Show-Aviso 'Carburantes: huecos en el histórico' "Faltan $($recientes -join ', '). Se reintentan en la próxima ejecución."
    }
  }

  Assert-Paso 'git' (@('add', '--') + $Ficheros)
  if ((Invoke-Paso 'git' @('diff', '--cached', '--quiet')) -eq 0) {
    if ($fallo) { throw $fallo }
    Write-Log "Sin cambios en los ficheros. Nada que subir."
    exit 0
  }
  $mensaje = if ($fallo) { "data(carburantes): histórico hasta el $($historico.dates[-1]) (OD-53)" }
             else { "data(carburantes): precios del $despues (OD-53)" }
  Assert-Paso 'git' @('commit', '--quiet', '-m', $mensaje)

  for ($intento = 1; ; $intento++) {
    # El hook pre-push pasa lint, tests y build con lo que hay en disco.
    if ((Invoke-Paso 'git' @('push', 'origin', 'HEAD:main')) -eq 0) { break }
    if ($intento -ge $Intentos) { throw "El push ha fallado $Intentos veces." }
    Write-Log "El push ha fallado (intento $intento de $Intentos): traigo main y lo vuelvo a intentar."
    Start-Sleep -Seconds (30 * $intento)
    if ((Invoke-Paso 'git' @('pull', '--rebase', '--quiet', 'origin', 'main')) -ne 0) {
      Invoke-Paso 'git' @('rebase', '--abort') | Out-Null
      throw "git pull --rebase ha chocado con otro cambio en los ficheros de carburantes."
    }
    Update-Dependencias
  }

  Write-Log "Publicado: $mensaje ($(git rev-parse --short HEAD))."
  if ($fallo) { throw $fallo }
  Write-Log "---- Hecho en $([int]((Get-Date) - $inicio).TotalSeconds) s."
  exit 0
} catch {
  Write-Log "ERROR: $($_.Exception.Message)"
  Write-Log "---- Fallido"
  Show-Aviso 'Carburantes: no se han actualizado los precios' "$($_.Exception.Message) Log: $Log"
  exit 1
}
