# amoter1 新版 · Agent 工作指南

> 本文件是这个工作区写给所有 AI agent（Antigravity、Codex、Claude Code、Cursor 等）的唯一入口与事实来源。
> 涉及旧数据库与存储桶时再读 [notes/data.md](notes/data.md)。

## 1. 项目与整体状态

重做个人网站 **amoter1.com**。旧版是一个私人动态门户，新版**只保留旧数据**，代码从零开始写。

**已确定的大方向：**
- **整体结构**：公开主页 + 若干入口；“动态”是其中一个私人入口（需要登录，稍后再做），其他入口按兴趣陆续加。
- **技术栈**：Next.js + TypeScript + Supabase（直接复用旧数据的 Supabase 项目）。
- **主页方向**：简约、有高级感，背景采用「雪泥鸿爪」互动效果（细雪 + 鼠标/手指划过留爪印，文字区域避让不遮挡），但**主页的具体内容、布局和有哪些入口还没定**。logo 已定：涟漪标（墨点落水）+「amoter」字标，见 `web/src/components/wordmark.tsx` 与 `web/src/app/icon.svg`。

**大阶段进度：**
- [x] **0. 起步**：在 `web/` 新建 Next.js 项目，本机跑起来
- [x] **1. 主页**：定下主页内容并实现，已部署到云服务器（主页对应 `amoter1.com`，动态入口直通 `timeline.amoter1.com`）
- [x] **2. 连上旧数据**：已成功接通 Supabase 旧数据库与 17 条历史动态及 34 条回复
- [ ] **3. 能发帖**：发帖、删除，做到即时反馈
- [ ] **4. 自由发挥**

## 2. 怎么和所有者合作

- 所有者代码基础薄弱（学过一点 C 语言），做这个项目**主要是为了学习项目整体结构、图好玩**。
- **用简体中文、大白话交流**，少用术语。每做完一步，简要说明改了哪些文件、各自负责什么。
- **具体细节由 agent 自主决定**，不要事事请示。只有明显改变外观方向、功能范围、隐私安全、费用或不可恢复数据的决定才问他。
- 区分提问、检查和实施请求，不要把提问自动升级成改代码。

## 3. 目录结构

```text
amoter1/                  ← 工作区根目录
├─ AGENTS.md              ← 本文件（agent 必读，唯一事实来源）
├─ CLAUDE.md              ← 引用 AGENTS.md
├─ README.md              ← 工作区简要说明
├─ notes/
│  ├─ data.md             ← 旧数据（Supabase 表与存储桶）结构说明
│  └─ old-project-map.md  ← 旧项目代码结构说明（仅供参考）
└─ web/                   ← 新网站源代码（阶段 0 创建）
```

## 4. 不可破坏的边界

1. **旧项目只读。** `C:\Users\a3098\Documents\Codex\2026-08-31\x20\outputs\amoter1-portal` 是线上旧站代码，可参考，**禁止修改或部署**。
2. **旧数据只增不改。** 新旧共用同一个 Supabase。禁止删数据、改表名/列名/RLS/Storage 路径。确需改表结构时须先经所有者同意、先备份，且只做添加式迁移。
3. **密钥不外泄。** 密码、密钥、会话、私有图片链接不写进代码、文档或聊天；`.env.local` 不提交；`service_role` 密钥绝不进浏览器代码。
4. **私人内容服务端把关。** 主页公开；“动态”等私人入口必须在服务端校验登录与白名单邮箱。

## 5. 技术与体验要求

- **写代码前先查当前安装的 Next.js 版本文档**（`web/node_modules/next/dist/docs/`），不凭旧记忆写过时 API。
- **流畅优先**：交互尽量先更新画面、后台同步（乐观更新，永久删除等不可逆操作除外）；图片预留尺寸；动画只用 `transform`/`opacity` 并尊重 `prefers-reduced-motion`；减少串行网络请求。

## 6. 文档原则（保持克制）

- **不写流水账日志，不频繁改文档。** 当前状态直接看代码和 Git 状态，不需要每次对话都更新文档。
- **只有整体方向变化、或完成了上面的大阶段时**，才更新本文件第 1 节。具体实现细节由 agent 自己看代码和自主决定。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
