# Abre o jogo e, antes, baixa do GitHub só o que mudou (o pacote do jogo; o motor só quando muda).
# Sem internet abre a versão que já está no PC.
$ErrorActionPreference = 'Stop'
$Nome   = 'Trampo'
$Base   = 'https://raw.githubusercontent.com/patrickDjesus/plataforma_de_estudos/jogo'
$Pasta  = Join-Path $env:LOCALAPPDATA $Nome
$Exe    = Join-Path $Pasta "$Nome.exe"
$Pck    = Join-Path $Pasta "$Nome.pck"
$Local  = Join-Path $Pasta 'versao.json'
New-Item -ItemType Directory -Force -Path $Pasta | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$form = $null; $bar = $null; $lbl = $null
function Mostrar([string]$texto) {
  if ($script:form -eq $null) {
    $script:form = New-Object Windows.Forms.Form
    $form.Text = $Nome; $form.Width = 420; $form.Height = 130
    $form.FormBorderStyle = 'FixedDialog'; $form.StartPosition = 'CenterScreen'
    $form.MaximizeBox = $false; $form.MinimizeBox = $false
    $form.BackColor = [Drawing.Color]::FromArgb(15, 23, 42)
    $script:lbl = New-Object Windows.Forms.Label
    $lbl.ForeColor = [Drawing.Color]::White; $lbl.Font = New-Object Drawing.Font('Segoe UI', 10)
    $lbl.Left = 16; $lbl.Top = 14; $lbl.Width = 380; $lbl.Height = 24
    $script:bar = New-Object Windows.Forms.ProgressBar
    $bar.Left = 16; $bar.Top = 46; $bar.Width = 372; $bar.Height = 20
    $form.Controls.Add($lbl); $form.Controls.Add($bar); $form.Show()
  }
  $lbl.Text = $texto; [Windows.Forms.Application]::DoEvents()
}

function Baixar([string]$arq, [string]$destino, [string]$texto) {
  $tmp = "$destino.baixando"
  $wc = New-Object Net.WebClient
  $wc.Headers.Add('Cache-Control', 'no-cache')
  $global:pct = 0; $global:fim = $false; $global:erro = $null
  Register-ObjectEvent $wc DownloadProgressChanged -Action { $global:pct = $EventArgs.ProgressPercentage } | Out-Null
  Register-ObjectEvent $wc DownloadFileCompleted -Action { $global:erro = $EventArgs.Error; $global:fim = $true } | Out-Null
  Mostrar $texto
  $wc.DownloadFileAsync([Uri]"$Base/${arq}?t=$([DateTime]::Now.Ticks)", $tmp)
  while (-not $global:fim) { $bar.Value = [Math]::Min(100, $global:pct); [Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 80 }
  Get-EventSubscriber | Unregister-Event
  if ($global:erro) { throw $global:erro }
  Move-Item -Force $tmp $destino
}

try {
  $remoto = Invoke-RestMethod -TimeoutSec 6 -Uri "$Base/versao.json?t=$([DateTime]::Now.Ticks)"
  $local = if (Test-Path $Local) { Get-Content $Local -Raw | ConvertFrom-Json } else { $null }
  $novoMotor = ($local -eq $null) -or ($local.motor -ne $remoto.motor) -or -not (Test-Path $Exe)
  $novoJogo  = $novoMotor -or ($local.versao -ne $remoto.versao) -or -not (Test-Path $Pck)
  if ($novoMotor -or $novoJogo) { Get-Process $Nome -ErrorAction SilentlyContinue | Stop-Process -Force }
  if ($novoMotor) {
    Baixar $remoto.exe $Exe 'Baixando o motor do jogo (só desta vez)...'
    Baixar 'libgdsqlite.windows.template_release.x86_64.dll' (Join-Path $Pasta 'libgdsqlite.windows.template_release.x86_64.dll') 'Baixando o banco de dados...'
  }
  if ($novoJogo) {
    Baixar $remoto.pck $Pck "Atualizando o $Nome..."
    try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 -Uri "$Base/Jogar.ps1?v=$($remoto.versao)" -OutFile (Join-Path $Pasta 'Jogar.ps1') } catch {}
  }
  if ($novoMotor -or $novoJogo) { $remoto | ConvertTo-Json | Set-Content $Local -Encoding UTF8 }
} catch {
  if (-not (Test-Path $Exe) -or -not (Test-Path $Pck)) {
    if ($form) { $form.Close() }
    [Windows.Forms.MessageBox]::Show("Não consegui baixar o jogo. Confira a internet e tente de novo.`n`n$($_.Exception.Message)", $Nome) | Out-Null
    exit 1
  }
}
if ($form) { $form.Close() }

# atalho da área de trabalho sempre com o ícone do jogo
try {
  $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) "$Nome.lnk"
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = 'powershell.exe'
  $s.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Pasta\Jogar.ps1`""
  $s.WorkingDirectory = $Pasta; $s.IconLocation = "$Exe,0"; $s.WindowStyle = 7; $s.Save()
} catch {}

Start-Process -FilePath $Exe -WorkingDirectory $Pasta
