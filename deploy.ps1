# amoter1 极简主页一键编译与发布脚本
$ErrorActionPreference = "Stop"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  amoter1 Web 生产部署自动化脚本" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. 编译
Write-Host "`n>>> [1/5] 执行 Next.js Standalone 生产编译..." -ForegroundColor Yellow
npm run build

# 2. 拷贝静态静态资源与公共文件至 standalone 目录
Write-Host "`n>>> [2/5] 整合 public 与 static 静态资产..." -ForegroundColor Yellow
if (Test-Path "public") {
    Copy-Item -Path "public" -Destination ".next\standalone\public" -Recurse -Force
}
if (Test-Path ".next\static") {
    Copy-Item -Path ".next\static" -Destination ".next\standalone\.next\static" -Recurse -Force
}

# 3. 压缩打包
Write-Host "`n>>> [3/5] 打包 standalone 产物..." -ForegroundColor Yellow
if (Test-Path "standalone.tar.gz") {
    Remove-Item "standalone.tar.gz" -Force
}
tar -czf standalone.tar.gz -C .next\standalone .

$fileSize = (Get-Item "standalone.tar.gz").Length / 1MB
Write-Host ("打包完成，压缩包体积: {0:N2} MB" -f $fileSize) -ForegroundColor Green

# 4. 上传至新加坡服务器
Write-Host "`n>>> [4/5] 上传部署包至新加坡 VPS (8.219.135.20)..." -ForegroundColor Yellow
scp -o StrictHostKeyChecking=no standalone.tar.gz root@8.219.135.20:/var/www/amoter1-web/standalone.tar.gz

# 5. 解压并平滑重启服务
Write-Host "`n>>> [5/5] 远程解压并重启 amoter1-web.service..." -ForegroundColor Yellow
$remoteCmd = 'cd /var/www/amoter1-web && rm -rf .next && tar -xzf standalone.tar.gz && rm -f standalone.tar.gz && systemctl restart amoter1-web && systemctl is-active amoter1-web'
ssh -o StrictHostKeyChecking=no root@8.219.135.20 $remoteCmd

Write-Host "`n==========================================" -ForegroundColor Green
Write-Host "  部署完成！已成功上线！" -ForegroundColor Green
Write-Host "  主页验证: https://amoter1.com" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
