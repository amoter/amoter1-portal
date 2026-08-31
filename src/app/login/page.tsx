import { redirect } from "next/navigation";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export default async function LoginPage() { if (isPortalConfigured()) { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (user?.email?.toLowerCase() === getAllowedEmail()) redirect("/"); } return <main className="shell"><section className="card login-card"><p className="eyebrow">amoter1.com</p><h1>进入私人空间</h1><p>输入你的邮箱，我们会发送一枚一次性验证码。</p><LoginForm configured={isPortalConfigured()} /></section></main>; }
