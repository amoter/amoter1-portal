# amoter1.com

一个只供本人使用的 Next.js 私人门户。当前版本提供邮箱密码登录、密码恢复、受保护首页和服务器端唯一邮箱限制，为后续知识库预留基础。

## 本地运行

1. 复制 `.env.example` 为 `.env.local`，填入 Supabase URL、publishable key 和唯一允许访问的邮箱。
2. 在 Supabase Authentication 中关闭 **Allow new users to sign up**，并保留该邮箱对应的用户。
3. 在 Authentication 的密码安全设置中将最小密码长度设为 10。
4. 在 URL Configuration 中保留 Site URL `https://amoter1.com`，并添加：
   - `http://localhost:3000/auth/confirm`
   - `https://amoter1.com/auth/confirm`
5. 将 Supabase 的 Reset Password 邮件模板链接配置为：

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">重置密码</a>
   ```

6. 执行 `npm run dev`，访问 `http://localhost:3000`。

现有用户如果还没有密码，在登录页点击“忘记密码”，通过恢复邮件设置首次密码。密码只由 Supabase 处理，不要将密码写入源码、环境变量或文档。

## 部署到 Vercel

1. 将此目录推送到私有 GitHub 仓库。
2. 在 Vercel 中继续为 Production、Preview 和 Development 配置 Supabase 连接变量及 `PRIVATE_EMAIL`。
3. 部署前确认 Supabase 恢复邮件模板和生产回调地址已经配置。
4. 先测试恢复邮件与首次密码设置，再测试新密码登录、退出和未登录跳转。

## 安全说明

- 公开注册保持关闭；登录和密码恢复接口都会在服务器端检查 `PRIVATE_EMAIL`。
- 登录失败和密码恢复请求不泄露允许邮箱或账户是否存在。
- Resend 只用于发送密码恢复邮件，并继续通过 Supabase 自定义 SMTP 集成。
- 不要把 Supabase `service_role` key 放入前端变量或仓库。
- 加入知识库时，为每张表启用 Row Level Security，并按 `auth.uid()` 隔离数据。
