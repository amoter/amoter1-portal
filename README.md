# amoter1.com

一个只供本人使用的 Next.js 私人动态门户。支持邮箱密码登录、密码恢复、按月发布图文动态、单层回复、回收站和完整 ZIP 备份。首页以“雪泥鸿爪”为主题，并支持明暗主题切换。

## 内容功能

- 主帖最多 1000 字和 4 张图片；回复最多 500 字和 1 张图片。
- 文字和图片至少填写一种；帖子按上海时区归档，编辑不会改变发布时间。
- JPEG、PNG、WebP 会在浏览器中压缩为长边不超过 1920 像素、最大 4MB 的 WebP；不保存原图。
- 首页显示每帖最近 3 条回复，详情页展示完整单层讨论。
- 主帖和回复使用软删除；回收站不会自动清空，永久删除需要二次确认。
- `/api/export` 下载含 JSON、清单和全部存储图片的 ZIP 备份，包括回收站内容。
- 顶部导航使用纯图标操作，并提供明亮/夜间模式切换；首次访问跟随系统，手动选择后保存在当前浏览器。
- 登录页和动态卡片使用带四色环的个人头像；顶部导航和浏览器 Favicon 使用统一的羽毛站点图标。
- `/transfer` 提供临时原图传输：仅支持 JPEG、PNG、WebP，单张最大 10MB，保留原始格式和元数据，上传后 24 小时过期。

## 本地运行

1. 复制 `.env.example` 为 `.env.local`，填入 Supabase URL、publishable key 和唯一允许访问的邮箱。
2. 在 Supabase SQL Editor 依次执行 `supabase/migrations/20260901000000_private_timeline.sql` 和 `supabase/migrations/20260903000000_image_transfers.sql`，创建业务表、RLS 策略及私有图片 bucket。
3. 保持 Authentication 的公开注册关闭，并将最小密码长度设为 10。
4. 在 URL Configuration 中保留 Site URL `https://amoter1.com`，并添加：
   - `http://localhost:3000/auth/confirm`
   - `https://amoter1.com/auth/confirm`
5. Reset Password 邮件模板链接保持为：

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">重置密码</a>
   ```

6. 执行 `npm install` 和 `npm run dev`，访问 `http://localhost:3000`。

## 工程与质量检查

- 页面入口负责鉴权、首屏取数和组合；共享布局位于 `components/layout`，通用组件位于 `components/common`，业务按 `timeline`、`transfer` 分区。
- 设计变量和全局基础样式位于 `src/styles`；共享组件使用 CSS Modules，新功能不再堆入单个全局样式文件。
- 图标统一通过 Lucide 适配层使用，外部请求参数在 API 边界进行类型和 Zod 校验。
- 删除、恢复等操作在服务器确认后只更新当前项目；后台刷新不会清空已经加载的旧动态。
- 完整规范见 [`docs/ENGINEERING.md`](docs/ENGINEERING.md)。

常用命令：

```bash
npm run format       # 统一格式
npm run check        # ESLint + TypeScript + 单元/组件测试
npm run build        # Next.js 生产构建
npm run test:e2e     # Chrome 桌面与移动尺寸烟雾测试
```

## 上线检查

- 在 Vercel 的 Production、Preview 和 Development 环境保留 Supabase 连接变量及 `PRIVATE_EMAIL`。
- 先应用添加式 SQL migration，再部署依赖新表的应用版本。
- 验证发帖、图片、回复、月份切换、软删除、恢复、永久删除和 ZIP 导出。
- 验证 `/transfer` 的原图上传、跨设备下载、手动删除和 24 小时过期清理。
- 执行 `npm run check` 与 `npm run build`。
- 上线重要内容前下载 ZIP 并确认 `posts.json` 与图片可正常打开。

## 安全说明

- 应用层和数据库层都会限制 `amoter1119@gmail.com`，所有业务表按 `auth.uid()` 启用 RLS。
- 图片 bucket 为私有，页面只使用短期签名地址，不生成公开 URL。
- 浏览器使用现有用户会话直传压缩图片；仓库和前端不使用 `service_role` key。
- 临时传输使用独立的私有 `image-transfers` bucket，不改变动态区的 4MB WebP 压缩限制。将 `supabase/functions/cleanup-transfers` 部署为 Supabase Edge Function，并配置定时任务每小时调用；`SUPABASE_SERVICE_ROLE_KEY` 只保存在 Edge Function 环境变量中。
- 登录失败和密码恢复请求不泄露允许邮箱或账户是否存在。
- 密码仅由 Supabase 安全处理，不要写入源码、环境变量、文档或聊天记录。
