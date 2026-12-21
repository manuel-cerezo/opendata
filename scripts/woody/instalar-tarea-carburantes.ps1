#Requires -Version 5.1
<#
  Instala (o reinstala) en Woody la tarea programada que actualiza los carburantes (OD-53).

  - Clona el repositorio en %USERPROFILE%\.opendata-carburantes\opendata, un clon normal y solo
    para la tarea: ni el checkout de trabajo de Documents\projects ni un worktree, para no pisar
    trabajo de nadie y para que la limpieza automática de worktrees no se lo lleve.
  - Lo marca con opendata.carburantes=clon: actualizar-carburantes.ps1 solo corre en un clon así.
  - Registra la tarea «OpenData carburantes» para el usuario actual, solo con la sesión iniciada
    (usa sus credenciales de git y NODE_AUTH_TOKEN): cada día a las 8:17 y a las 13:17 (la segunda
    no hace nada si la primera ya publicó), y lo antes posible si el PC estaba apagado a esa hora.
    Se lanza con wscript y carburantes-oculto.vbs, sin ventanas.

  Uso (PowerShell, sin permisos de administrador):
    powershell -ExecutionPolicy Bypass -File scripts\woody\instalar-tarea-carburantes.ps1
    powershell -ExecutionPolicy Bypass -File scripts\woody\instalar-tarea-carburantes.ps1 -Desinstalar
  -Desinstalar quita la tarea; el clon y el log se quedan (bórralos a mano si quieres).
  Para pararla un tiempo: Disable-ScheduledTask 'OpenData carburantes' (y Enable-ScheduledTask).
#>
param([switch]$Desinstalar)

$ErrorActionPreference = 'Stop'
$Tarea = 'OpenData carburantes'
$Base = Join-Path $env:USERPROFILE '.opendata-carburantes'
$Clon = Join-Path $Base 'opendata'
$Origen = 'https://github.com/manuel-cerezo/opendata.git'

if (Get-ScheduledTask -TaskName $Tarea -ErrorAction SilentlyContinue) {
  Unregister-ScheduledTask -TaskName $Tarea -Confirm:$false
  Write-Host "Tarea «$Tarea» quitada."
}
if ($Desinstalar) { exit 0 }

New-Item -ItemType Directory -Force $Base | Out-Null
if (-not (Test-Path (Join-Path $Clon '.git'))) {
  git clone --quiet $Origen $Clon
  if ($LASTEXITCODE -ne 0) { throw "No se ha podido clonar $Origen en $Clon." }
  Write-Host "Clonado en $Clon."
}
git -C $Clon config opendata.carburantes clon
if ($LASTEXITCODE -ne 0) { throw "No se ha podido marcar $Clon como clon de la tarea." }

$lanzador = Join-Path $Clon 'scripts\woody\carburantes-oculto.vbs'
if (-not (Test-Path $lanzador)) {
  # Un clon antiguo, de antes de este script: lo pone al día.
  git -C $Clon pull --quiet --ff-only origin main
  if (-not (Test-Path $lanzador)) { throw "Falta $lanzador en el clon." }
}

$accion = New-ScheduledTaskAction -Execute (Join-Path $env:SystemRoot 'System32\wscript.exe') `
  -Argument "//B //NoLogo `"$lanzador`"" -WorkingDirectory $Clon
$disparadores = @(
  New-ScheduledTaskTrigger -Daily -At '08:17'
  New-ScheduledTaskTrigger -Daily -At '13:17'
)
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
$usuario = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) `
  -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $Tarea -Action $accion -Trigger $disparadores -Settings $ajustes `
  -Principal $usuario -Description ('Actualiza los precios de los carburantes de OpenData y los sube a main (OD-53). ' +
  "Log: $Base\carburantes.log. Se instala con scripts\woody\instalar-tarea-carburantes.ps1.") | Out-Null

Write-Host "Tarea «$Tarea» instalada: cada día a las 8:17 y a las 13:17, o al encender el PC si no pudo."
Write-Host "Para probarla ahora: Start-ScheduledTask '$Tarea'. Log: $Base\carburantes.log"
