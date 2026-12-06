param(
    [switch]$ShortcutOnly
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
Set-Location $Root

function Write-Step([string]$Text) {
    Write-Host "`n==> $Text" -ForegroundColor Cyan
}

function New-DesktopShortcut {
    Write-Step '创建桌面快捷方式'
    $Desktop = [Environment]::GetFolderPath('Desktop')
    $ShortcutPath = Join-Path $Desktop 'AiMcp.lnk'
    $VbsPath = Join-Path $Root 'open-manager.vbs'
    $IconPath = Join-Path $Root 'app.ico'

    $WshShell = New-Object -ComObject WScript.Shell
    $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
    $Shortcut.TargetPath = (Get-Command wscript.exe -ErrorAction Stop).Source
    $Shortcut.Arguments = '"' + $VbsPath + '"'
    $Shortcut.WorkingDirectory = $Root
    $Shortcut.Description = 'AiMcp 本地管理台'
    if (Test-Path $IconPath) {
        $Shortcut.IconLocation = "$IconPath,0"
    }
    $Shortcut.Save()
    Write-Host "已创建桌面快捷方式：$ShortcutPath" -ForegroundColor Green
}

if ($ShortcutOnly) {
    New-DesktopShortcut
    exit 0
}

Write-Step '检查 Node.js 环境'
$NodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $NodeCmd) {
    throw '未检测到 Node.js，请先安装 Node.js 22.12 或更高版本：https://nodejs.org/'
}
$NodeVersionText = (& node -v).Trim().TrimStart('v')
$NodeVersion = [version]$NodeVersionText
if ($NodeVersion -lt [version]'22.12.0') {
    throw "当前 Node.js 版本为 v$NodeVersionText，需要 22.12.0 或更高版本。"
}
Write-Host "Node.js v$NodeVersionText 满足要求" -ForegroundColor Green

Write-Step '检查 ngrok'
$LocalNgrok = Join-Path $env:LOCALAPPDATA 'ngrok\ngrok.exe'
$WingetLinkNgrok = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\ngrok.exe'
$NgrokCmd = Get-Command ngrok.exe -ErrorAction SilentlyContinue
$FoundNgrok = if ($NgrokCmd) { $NgrokCmd.Source } elseif (Test-Path $WingetLinkNgrok) { $WingetLinkNgrok } elseif (Test-Path $LocalNgrok) { $LocalNgrok } else { $null }
if (-not $FoundNgrok) {
    $WingetCmd = Get-Command winget.exe -ErrorAction SilentlyContinue
    if (-not $WingetCmd) {
        Write-Host '未检测到 winget，尝试自动安装 winget...' -ForegroundColor Yellow
        try { Add-AppxPackage -RegisterByFamilyName -MainPackage Microsoft.DesktopAppInstaller_8wekyb3d8bbwe -ErrorAction Stop } catch {}
        $WingetCmd = Get-Command winget.exe -ErrorAction SilentlyContinue
        if (-not $WingetCmd) {
            $Bundle = Join-Path $env:TEMP 'Microsoft.DesktopAppInstaller.msixbundle'
            try {
                Invoke-WebRequest -UseBasicParsing -Uri 'https://aka.ms/getwinget' -OutFile $Bundle
                Add-AppxPackage -Path $Bundle -ErrorAction Stop
            } catch {} finally {
                Remove-Item -Path $Bundle -Force -ErrorAction SilentlyContinue
            }
            $WingetCmd = Get-Command winget.exe -ErrorAction SilentlyContinue
        }
    }
    $InstalledViaWinget = $false
    if ($WingetCmd) {
        Write-Host '正在通过 winget 安装 ngrok...' -ForegroundColor Yellow
        & winget install -e --id Ngrok.Ngrok --accept-source-agreements --accept-package-agreements
        if ($LASTEXITCODE -eq 0) { $InstalledViaWinget = $true }
    }
    if (-not $InstalledViaWinget) {
        Write-Host '改用官方压缩包自动下载安装 ngrok...' -ForegroundColor Yellow
        $Arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'amd64' }
        $ZipUrl = "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-$Arch.zip"
        $TargetDir = Join-Path $env:LOCALAPPDATA 'ngrok'
        New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
        $ZipFile = Join-Path $env:TEMP 'ngrok-v3-windows.zip'
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $ZipUrl -OutFile $ZipFile
            Expand-Archive -LiteralPath $ZipFile -DestinationPath $TargetDir -Force
            Remove-Item -Path $ZipFile -Force -ErrorAction SilentlyContinue
            Write-Host "已安装 ngrok 到：$LocalNgrok" -ForegroundColor Green
            $FoundNgrok = $LocalNgrok
        } catch {
            Write-Host "自动下载 ngrok 失败：$($_.Exception.Message)，请手动安装：https://ngrok.com/download" -ForegroundColor Yellow
        }
    } else {
        $NgrokCmd = Get-Command ngrok.exe -ErrorAction SilentlyContinue
        $FoundNgrok = if ($NgrokCmd) { $NgrokCmd.Source } elseif (Test-Path $WingetLinkNgrok) { $WingetLinkNgrok } else { $null }
    }
} else {
    Write-Host "已检测到 ngrok：$FoundNgrok" -ForegroundColor Green
}
if ($FoundNgrok -and (Test-Path $FoundNgrok)) {
    Write-Host '检查并更新 ngrok 到最新版本...' -ForegroundColor Yellow
    try { & $FoundNgrok update } catch {}
}

$NpmMirror = 'https://registry.npmmirror.com'

Write-Step '检查并安装项目依赖'
$LockFile = Join-Path $Root 'package-lock.json'
$InstalledLock = Join-Path $Root 'node_modules\.package-lock.json'
$NeedProjectInstall = $true
if ((Test-Path $InstalledLock) -and (Test-Path (Join-Path $Root 'node_modules\esbuild'))) {
    if (-not (Test-Path $LockFile) -or ((Get-Item $InstalledLock).LastWriteTime -ge (Get-Item $LockFile).LastWriteTime)) {
        $NeedProjectInstall = $false
    }
}
if (-not $NeedProjectInstall) {
    Write-Host '已检测到项目依赖，跳过安装' -ForegroundColor Green
} elseif (Test-Path $LockFile) {
    & npm ci --registry=$NpmMirror
    if ($LASTEXITCODE -ne 0) {
        Write-Host '国内镜像安装失败，回退到默认 npm 源重试...' -ForegroundColor Yellow
        & npm ci
    }
    if ($LASTEXITCODE -ne 0) { throw '项目依赖安装失败' }
} else {
    & npm install --registry=$NpmMirror
    if ($LASTEXITCODE -ne 0) {
        Write-Host '国内镜像安装失败，回退到默认 npm 源重试...' -ForegroundColor Yellow
        & npm install
    }
    if ($LASTEXITCODE -ne 0) { throw '项目依赖安装失败' }
}

Write-Step '检查并安装全局 MCP 服务依赖 (@wonderwhy-er/desktop-commander, supergateway)'
$GlobalRoot = ''
try { $GlobalRoot = (& npm root -g).Trim() } catch {}
if (-not $GlobalRoot) { $GlobalRoot = Join-Path $env:APPDATA 'npm\node_modules' }
$MissingMcp = @()
if (-not (Test-Path (Join-Path $GlobalRoot 'supergateway\dist\index.js')) -and -not (Test-Path (Join-Path $Root 'node_modules\supergateway\dist\index.js'))) {
    $MissingMcp += 'supergateway'
}
if (-not (Test-Path (Join-Path $GlobalRoot '@wonderwhy-er\desktop-commander\dist\index.js')) -and -not (Test-Path (Join-Path $Root 'node_modules\@wonderwhy-er\desktop-commander\dist\index.js'))) {
    $MissingMcp += '@wonderwhy-er/desktop-commander'
}
if ($MissingMcp.Count -eq 0) {
    Write-Host '已检测到 supergateway 与 Desktop Commander，跳过安装' -ForegroundColor Green
} else {
    Write-Host "缺少依赖：$($MissingMcp -join '、')，开始安装..." -ForegroundColor Yellow
    $PrevPuppeteerSkip = $env:PUPPETEER_SKIP_DOWNLOAD
    $env:PUPPETEER_SKIP_DOWNLOAD = 'true'
    try {
        & npm install -g @MissingMcp --registry=$NpmMirror
        if ($LASTEXITCODE -ne 0) {
            Write-Host '国内镜像安装失败，回退到默认 npm 源重试...' -ForegroundColor Yellow
            & npm install -g @MissingMcp
        }
        if ($LASTEXITCODE -ne 0) { throw '全局 MCP 依赖安装失败' }
    } finally {
        if ($null -eq $PrevPuppeteerSkip) { Remove-Item Env:PUPPETEER_SKIP_DOWNLOAD -ErrorAction SilentlyContinue }
        else { $env:PUPPETEER_SKIP_DOWNLOAD = $PrevPuppeteerSkip }
    }
}

Write-Step '构建前端静态资源'
& npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }

New-DesktopShortcut

Write-Host "`n环境构建完成！" -ForegroundColor Green
Write-Host '双击桌面上的 AiMcp 快捷方式即可启动管理台。'
Write-Host '首次使用请进入「配置」页面，填入 ngrok 认证令牌、免费公网域名和授权目录并保存。' -ForegroundColor Yellow
