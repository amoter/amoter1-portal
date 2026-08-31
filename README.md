# amoter1.com

一个只供本人使用的 Next.js 私人门户。首版提供邮箱一次性验证码登录和受保护的欢迎页，为后续知识库预留基础。

## 本地运行

1. 复制 `.env.example` 为 `.env.local`，填入 Supabase Connect 面板提供的 URL、publishable key，以及唯一允许访问的邮箱。
2. 在 Supabase Authentication 中关闭 **Allow new users to sign up**，然后在 Users 中手动创建该邮箱对应的用户。
3. 在 Supabase 的 Magic Link 邮件模板中使用 `{{ .Token }}`，使邮件发送六位验证码。
4. 在 Supabase URL Configuration 中添加 `http://localhost:3000`、`https://amoter1.com` 与 `https://www.amoter1.com`。
5. 执行 `npm run dev`，访问 `http://localhost:3000`。

首次测试时，Supabase 内置 SMTP 只会向项目组织成员发送邮件；请确保 `PRIVATE_EMAIL` 对应的邮箱是组织成员。它目前还有较低的发送额度（约每小时 2 封），长期使用请在 Authentication > Emails > SMTP Settings 配置自己的 SMTP 服务。

## 部署到 Vercel

1. 将此目录推送到**私有** GitHub 仓库。
2. 在 Vercel 导入仓库，添加三个环境变量（Production、Preview、Development）。
3. 在 Vercel 添加 `amoter1.com` 和 `www.amoter1.com`，按提示在注册商处配置 DNS；应用会把 `www` 重定向至主域名。
4. 在生产域名上测试验证码登录、退出和未登录跳转。

## 安全说明

- `PRIVATE_EMAIL` 只在服务器端使用；发送验证码接口不会泄露允许登录的邮箱是否存在。
- 应用同时依赖 Supabase 禁止自动注册和 `PRIVATE_EMAIL` 双重限制。
- 不要把 Supabase `service_role` key 放入前端变量或仓库。
- 加入知识库时为每张表启用 Row Level Security，并按 `auth.uid()` 隔离数据。
