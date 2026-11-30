import { NextResponse } from "next/server";
import api from "@neteasecloudmusicapienhanced/api";
import QRCode from "qrcode";
import { clearNeteaseCookie, saveNeteaseCookie } from "@/lib/netease";
import { canAccessModule } from "@/lib/seal/vault";

export async function GET() {
  if (!(await canAccessModule("sound"))) {
    return NextResponse.json({ error: "听雪已封印" }, { status: 403 });
  }
  try {
    const keyRes = await api.login_qr_key({});
    const unikey = (keyRes.body as { data?: { unikey?: string } })?.data?.unikey;
    if (!unikey) {
      return NextResponse.json({ error: "生成登录二维码失败" }, { status: 502 });
    }

    const qrRes = await api.login_qr_create({ key: unikey, qrimg: false });
    const qrurl = (qrRes.body as { data?: { qrurl?: string } })?.data?.qrurl;
    if (!qrurl) {
      return NextResponse.json({ error: "生成二维码链接失败" }, { status: 502 });
    }

    const qrDataUrl = await QRCode.toDataURL(qrurl, {
      width: 220,
      margin: 1,
      color: { dark: "#26231f", light: "#f5f3ef" },
    });

    return NextResponse.json({ unikey, qrDataUrl });
  } catch (err) {
    console.error("Netease QR create error:", err);
    return NextResponse.json({ error: "生成二维码失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await canAccessModule("sound"))) {
    return NextResponse.json({ error: "听雪已封印" }, { status: 403 });
  }
  try {
    const { key } = (await request.json().catch(() => ({}))) as { key?: string };
    if (!key) {
      return NextResponse.json({ error: "缺少 key" }, { status: 400 });
    }

    const checkRes = await api.login_qr_check({ key });
    const body = checkRes.body as {
      code?: number;
      message?: string;
      cookie?: string;
    };

    if (body.code === 803 && body.cookie) {
      const accountRes = await api
        .user_account({ cookie: body.cookie })
        .catch(() => null);
      const nickname =
        (
          accountRes?.body as
            | { profile?: { nickname?: string } | null }
            | undefined
        )?.profile?.nickname || "已绑定";
      await saveNeteaseCookie(body.cookie, nickname);
      return NextResponse.json({ code: 803, nickname, message: "登录成功" });
    }

    return NextResponse.json({
      code: body.code ?? 801,
      message: body.message ?? "",
    });
  } catch (err) {
    console.error("Netease QR check error:", err);
    return NextResponse.json({ error: "检查扫码状态失败" }, { status: 500 });
  }
}

export async function DELETE() {
  if (!(await canAccessModule("sound"))) {
    return NextResponse.json({ error: "听雪已封印" }, { status: 403 });
  }
  await clearNeteaseCookie();
  return NextResponse.json({ ok: true });
}
