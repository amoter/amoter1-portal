# amoter1 网站开发与部署指南

> 本指南用于后续网站的独立更新与维护。后续所有网站前端开发均在此目录下推进，无需依赖云服务器对话。

---

## 一、 项目架构与生产环境

1. **主域名 (`https://amoter1.com`)**：
   - 对应本项目（Next.js 16 + Tailwind CSS v4 Standalone 模式）。
   - 部署在阿里云新加坡轻量服务器（IP: `8.219.135.20`），由系统服务 `amoter1-web`（端口 3005）与 Nginx 443（Let's Encrypt 证书托管）对外服务。
2. **二级域名 (`https://timeline.amoter1.com`)**：
   - 对应旧版动态系统与管理后台（Vercel 托管，GitHub 仓库 `amoter/amoter1-portal`）。
   - 本项目页面顶部的「动态」按钮已直接跳转至 `https://timeline.amoter1.com`。

---

## 二、 日常更新与一键发布步骤

> [!WARNING]
> **绝对禁忌**：云服务器仅 2GB 内存，**严禁在服务器上执行 `npm run build`**（会引发 Swap 假死）。必须在 Windows 本地完成编译，通过轻量 Standalone 包同步。

### 自动化一键发布（推荐）

每次修改代码后，在项目根目录（PowerShell）直接执行：

```powershell
.\deploy.ps1
```

该脚本会在 10 秒内自动完成：
1. 本地 Next.js Standalone 生产构建；
2. 整合 `public/` 与 `.next/static/` 资源；
3. 打包生成 ~4MB 的部署压缩包；
4. 通过 SCP 上传至新加坡服务器 `/var/www/amoter1-web`；
5. 远程解压并触发 `systemctl restart amoter1-web` 完成平滑上线。

---

## 三、 给新对话/新 AI 助手的提示词模板

当你在新的对话窗口需要优化或修改网站功能时，直接将以下内容发给 AI：

```text
你好！我们要维护 amoter1 个人网站。项目架构与部署规范如下：
1. 本地源码路径：c:\Users\a3098\Desktop\amoter1\web（Next.js 16 + Tailwind CSS v4，开启 output: 'standalone'）。
2. 云服务器环境：阿里云新加坡 VPS（8.219.135.20，SSH 别名 aliyun），运行端口 3005，服务名 amoter1-web。
3. 部署规范：严禁在云服务器上执行 npm run build。本地修改后，直接在 c:\Users\a3098\Desktop\amoter1\web 执行 .\deploy.ps1 即可 10 秒自动编译打包并部署上线。
4. 域名架构：主域名 amoter1.com 对应新主页；二级域名 timeline.amoter1.com 对应 Vercel 托管的旧版动态系统。
请在此基础上下推进我的需求。
```
