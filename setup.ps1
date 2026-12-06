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
$NgrokCmd = Get-Command ngrok.exe -ErrorAction SilentlyContinue
if (-not $NgrokCmd) {
    $WingetCmd = Get-Command winget.exe -ErrorAction SilentlyContinue
    if ($WingetCmd) {
        Write-Host '未检测到 ngrok，尝试通过 winget 自动安装...' -ForegroundColor Yellow
        & winget install -e --id Ngrok.Ngrok --accept-source-agreements --accept-package-agreements
        if ($LASTEXITCODE -ne 0) {
            Write-Host 'winget 自动安装 ngrok 未完成，请手动安装：https://ngrok.com/download' -ForegroundColor Yellow
        }
    } else {
        Write-Host '未检测到 ngrok，请手动安装后再启动隧道：https://ngrok.com/download' -ForegroundColor Yellow
    }
} else {
    Write-Host "已检测到 ngrok：$($NgrokCmd.Source)" -ForegroundColor Green
}

Write-Step '安装项目依赖'
if (Test-Path (Join-Path $Root 'package-lock.json')) {
    & npm ci
} else {
    & npm install
}
if ($LASTEXITCODE -ne 0) { throw '项目依赖安装失败' }

Write-Step '安装全局 MCP 服务依赖 (@wonderwhy-er/desktop-commander, supergateway)'
& npm install -g @wonderwhy-er/desktop-commander supergateway
if ($LASTEXITCODE -ne 0) { throw '全局 MCP 依赖安装失败' }

Write-Step '构建前端静态资源'
& npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }

New-DesktopShortcut

Write-Host "`n环境构建完成！" -ForegroundColor Green
Write-Host '首次使用请先在终端绑定 ngrok 令牌：'
Write-Host '  ngrok config add-authtoken <你的_NGROK_TOKEN>' -ForegroundColor Yellow
Write-Host '随后双击桌面上的 AiMcp 快捷方式即可启动管理台。'
