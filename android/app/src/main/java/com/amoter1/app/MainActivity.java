package com.amoter1.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RectF;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.appcompat.app.AppCompatActivity;
import java.util.Random;

public class MainActivity extends AppCompatActivity {
    private static final String PREFS_NAME = "amoter_prefs";
    private static final String KEY_THEME = "theme";
    private static final String KEY_LAST_SPLASH = "last_splash_variant";
    private static final String KEY_SESSION_COOKIE = "session_cookie";
    private static final String SITE_ORIGIN = "https://amoter1.com";
    private static final String SESSION_COOKIE_NAME = "amoter_session";
    private static final int COLOR_DAY = Color.parseColor("#F5F3EF");
    private static final int COLOR_NIGHT = Color.parseColor("#18191D");

    private FrameLayout rootLayout;
    private WebView webView;
    private SplashOverlayView splashView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean initialNight = "night".equals(prefs.getString(KEY_THEME, "day"));
        int lastSplash = prefs.getInt(KEY_LAST_SPLASH, -1);
        int splashVariant = pickNextSplashVariant(lastSplash);
        prefs.edit().putInt(KEY_LAST_SPLASH, splashVariant).apply();

        rootLayout = new FrameLayout(this);
        webView = new WebView(this);
        splashView = new SplashOverlayView(this, initialNight, splashVariant);

        FrameLayout.LayoutParams matchParent = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        );
        rootLayout.addView(webView, matchParent);
        rootLayout.addView(splashView, matchParent);

        setContentView(rootLayout);
        applySystemBarsTheme(initialNight);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(webView, true);
        restoreSessionCookieIfMissing(cm, prefs);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new AmoterBridge(), "AmoterBridge");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if (host != null && (host.equalsIgnoreCase("amoter1.com") || host.equalsIgnoreCase("www.amoter1.com"))) {
                    return false;
                }
                try {
                    Intent external = new Intent(Intent.ACTION_VIEW, uri);
                    startActivity(external);
                } catch (Exception ignored) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                super.onPageCommitVisible(view, url);
                markSplashReady();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                markSplashReady();
                String path = url != null ? Uri.parse(url).getPath() : null;
                if (path != null && path.startsWith("/login")) {
                    clearSavedSession();
                } else {
                    syncCookiesToPrefs();
                }
                view.evaluateJavascript(
                    "(function(){try{return localStorage.getItem('amoter_theme')||(document.documentElement.dataset.theme==='night'?'night':'day');}catch(e){return 'day';}})()",
                    value -> {
                        boolean isNight = value != null && value.contains("night");
                        saveThemePref(isNight);
                        applySystemBarsTheme(isNight);
                    }
                );
            }
        });

        String shareUrl = buildShareUrlFromIntent(getIntent());
        webView.loadUrl(shareUrl != null ? shareUrl : "https://amoter1.com");
    }

    private void markSplashReady() {
        if (splashView != null) {
            splashView.notifyPageReady();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String shareUrl = buildShareUrlFromIntent(intent);
        if (shareUrl != null && webView != null) {
            webView.loadUrl(shareUrl);
        }
    }

    private String buildShareUrlFromIntent(Intent intent) {
        if (intent == null) return null;
        String action = intent.getAction();
        String type = intent.getType();
        if (!Intent.ACTION_SEND.equals(action) || type == null || !type.startsWith("text/")) {
            return null;
        }
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if ((subject == null || subject.trim().isEmpty()) && (text == null || text.trim().isEmpty())) {
            return null;
        }
        Uri.Builder builder = Uri.parse("https://amoter1.com/share").buildUpon();
        if (subject != null && !subject.trim().isEmpty()) {
            builder.appendQueryParameter("title", subject.trim());
        }
        if (text != null && !text.trim().isEmpty()) {
            builder.appendQueryParameter("text", text.trim());
        }
        return builder.build().toString();
    }

    private void saveThemePref(boolean isNight) {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .edit()
            .putString(KEY_THEME, isNight ? "night" : "day")
            .apply();
    }

    private void applySystemBarsTheme(boolean isNight) {
        Window window = getWindow();
        int bgColor = isNight ? COLOR_NIGHT : COLOR_DAY;

        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                  | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;

        if (!isNight) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        window.getDecorView().setSystemUiVisibility(flags);
        window.setStatusBarColor(bgColor);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            window.setNavigationBarColor(bgColor);
        }
        if (webView != null) {
            webView.setBackgroundColor(bgColor);
        }
        if (splashView != null) {
            splashView.setNightMode(isNight);
        }
    }

    private String extractCookieValue(String rawCookies, String name) {
        if (rawCookies == null || rawCookies.isEmpty()) return null;
        String prefix = name + "=";
        for (String part : rawCookies.split(";")) {
            String trimmed = part.trim();
            if (trimmed.startsWith(prefix)) {
                return trimmed.substring(prefix.length());
            }
        }
        return null;
    }

    private void restoreSessionCookieIfMissing(CookieManager cm, SharedPreferences prefs) {
        String saved = prefs.getString(KEY_SESSION_COOKIE, null);
        if (saved == null || saved.isEmpty()) return;
        String current = extractCookieValue(cm.getCookie(SITE_ORIGIN), SESSION_COOKIE_NAME);
        if (current == null || current.isEmpty()) {
            cm.setCookie(
                SITE_ORIGIN,
                SESSION_COOKIE_NAME + "=" + saved + "; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax"
            );
            cm.flush();
        }
    }

    private void syncCookiesToPrefs() {
        CookieManager cm = CookieManager.getInstance();
        String val = extractCookieValue(cm.getCookie(SITE_ORIGIN), SESSION_COOKIE_NAME);
        if (val != null && !val.isEmpty()) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(KEY_SESSION_COOKIE, val)
                .commit();
        }
        cm.flush();
    }

    private void clearSavedSession() {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .edit()
            .remove(KEY_SESSION_COOKIE)
            .commit();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onPause() {
        super.onPause();
        syncCookiesToPrefs();
    }

    @Override
    protected void onStop() {
        super.onStop();
        syncCookiesToPrefs();
    }

    private class AmoterBridge {
        @JavascriptInterface
        public void setTheme(String theme) {
            boolean isNight = "night".equals(theme);
            saveThemePref(isNight);
            runOnUiThread(() -> applySystemBarsTheme(isNight));
        }

        @JavascriptInterface
        public void syncAuthCookies() {
            syncCookiesToPrefs();
        }

        @JavascriptInterface
        public void clearAuthCookies() {
            clearSavedSession();
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    private int pickNextSplashVariant(int lastVariant) {
        int[] pool = new int[2];
        int count = 0;
        for (int i = 0; i < 3; i++) {
            if (i != lastVariant && count < 2) {
                pool[count++] = i;
            }
        }
        if (count == 0) {
            return new Random().nextInt(3);
        }
        return pool[new Random().nextInt(count)];
    }

    /**
     * 原生「三式随机」启动遮罩层：
     * 0 = 方胜交映 / 1 = 月洞远岫 / 2 = 海棠花窗
     * 每次启动随机演绎其一（避开上一次），页面就绪后丝滑淡出销毁。
     */
    private final class SplashOverlayView extends View {
        private static final long START_DELAY_MS = 100L;
        private static final long INTRO_MS = 1100L;
        private static final long MIN_HOLD_MS = 1380L;
        private static final long MAX_WAIT_MS = 3800L;
        private static final long FADE_MS = 380L;

        private static final int INK_DAY = Color.parseColor("#26231F");
        private static final int INK_NIGHT = Color.parseColor("#E8E4DC");
        private static final int SEAL_DAY = Color.parseColor("#A8382B");
        private static final int SEAL_NIGHT = Color.parseColor("#C24638");

        private final int variant;
        private final Paint inkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint sealPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint haloPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        private final Path leftDiamond = new Path();
        private final Path rightDiamond = new Path();
        private final Path sealDiamond = new Path();
        private final Path moonClipPath = new Path();
        private final Path hillFarPath = new Path();
        private final Path hillNearPath = new Path();
        private final Path begoniaHalf = new Path();
        private final Path segPath = new Path();
        private final RectF moonOval = new RectF(22f, 22f, 98f, 98f);
        private final RectF begoniaSealRect = new RectF(-8.4f, -8.4f, 8.4f, 8.4f);
        private final PathMeasure leftMeasure;
        private final PathMeasure rightMeasure;
        private final PathMeasure begoniaMeasure;
        private final float leftLen;
        private final float rightLen;
        private final float begoniaHalfLen;

        private final long startMs;
        private long fadeStartMs = -1L;
        private boolean pageReady = false;
        private boolean detached = false;
        private boolean nightMode;

        SplashOverlayView(Context context, boolean initialNight, int variant) {
            super(context);
            this.nightMode = initialNight;
            this.variant = variant;
            this.startMs = SystemClock.uptimeMillis();
            setLayerType(LAYER_TYPE_HARDWARE, null);

            inkPaint.setStyle(Paint.Style.STROKE);
            inkPaint.setStrokeWidth(5.2f);
            inkPaint.setStrokeCap(Paint.Cap.ROUND);
            inkPaint.setStrokeJoin(Paint.Join.ROUND);

            fillPaint.setStyle(Paint.Style.FILL);
            sealPaint.setStyle(Paint.Style.FILL);

            haloPaint.setStyle(Paint.Style.STROKE);
            haloPaint.setStrokeWidth(1.5f);
            haloPaint.setStrokeJoin(Paint.Join.ROUND);

            // 0: 方胜交映
            leftDiamond.moveTo(54.6f, 77.9f);
            leftDiamond.lineTo(48.5f, 84.0f);
            leftDiamond.lineTo(24.5f, 60.0f);
            leftDiamond.lineTo(48.5f, 36.0f);
            leftDiamond.lineTo(72.5f, 60.0f);
            leftDiamond.lineTo(65.4f, 67.1f);

            rightDiamond.moveTo(65.4f, 42.1f);
            rightDiamond.lineTo(71.5f, 36.0f);
            rightDiamond.lineTo(95.5f, 60.0f);
            rightDiamond.lineTo(71.5f, 84.0f);
            rightDiamond.lineTo(47.5f, 60.0f);
            rightDiamond.lineTo(54.6f, 52.9f);

            sealDiamond.moveTo(0f, -6.0f);
            sealDiamond.lineTo(6.0f, 0f);
            sealDiamond.lineTo(0f, 6.0f);
            sealDiamond.lineTo(-6.0f, 0f);
            sealDiamond.close();

            // 1: 月洞远岫
            moonClipPath.addCircle(60f, 60f, 38f, Path.Direction.CW);

            hillFarPath.moveTo(10f, 75f);
            hillFarPath.cubicTo(34f, 60f, 54f, 61f, 74f, 71f);
            hillFarPath.cubicTo(86f, 66f, 98f, 63f, 112f, 65f);
            hillFarPath.lineTo(112f, 108f);
            hillFarPath.lineTo(10f, 108f);
            hillFarPath.close();

            hillNearPath.moveTo(8f, 84f);
            hillNearPath.cubicTo(44f, 76f, 68f, 63f, 112f, 71f);
            hillNearPath.lineTo(112f, 108f);
            hillNearPath.lineTo(8f, 108f);
            hillNearPath.close();

            // 2: 海棠花窗（由顶部花冠 (60,23.8) 顺时针至底部 (60,96.2) 的半瓣对称轮廓）
            begoniaHalf.arcTo(new RectF(46.2f, 23.8f, 73.8f, 51.4f), -90f, 90f, true);
            begoniaHalf.arcTo(new RectF(55.54f, 36.86f, 83.14f, 64.46f), -71.14f, 52.28f, false);
            begoniaHalf.arcTo(new RectF(68.6f, 46.2f, 96.2f, 73.8f), -90f, 180f, false);
            begoniaHalf.arcTo(new RectF(55.54f, 55.54f, 83.14f, 83.14f), 18.86f, 52.28f, false);
            begoniaHalf.arcTo(new RectF(46.2f, 68.6f, 73.8f, 96.2f), 0f, 90f, false);

            leftMeasure = new PathMeasure(leftDiamond, false);
            rightMeasure = new PathMeasure(rightDiamond, false);
            begoniaMeasure = new PathMeasure(begoniaHalf, false);
            leftLen = leftMeasure.getLength();
            rightLen = rightMeasure.getLength();
            begoniaHalfLen = begoniaMeasure.getLength();
        }

        void setNightMode(boolean night) {
            if (this.nightMode != night) {
                this.nightMode = night;
                invalidate();
            }
        }

        void notifyPageReady() {
            this.pageReady = true;
            postInvalidateOnAnimation();
        }

        private void detachSelf() {
            if (detached) return;
            detached = true;
            if (rootLayout != null) {
                rootLayout.removeView(this);
            }
            splashView = null;
        }

        private float clamp01(float t) {
            return Math.max(0f, Math.min(1f, t));
        }

        private float easeOutCubic(float t) {
            float inv = 1f - clamp01(t);
            return 1f - (inv * inv * inv);
        }

        private float easeOutQuart(float t) {
            float inv = 1f - clamp01(t);
            return 1f - (inv * inv * inv * inv);
        }

        private float easeOutQuint(float t) {
            float inv = 1f - clamp01(t);
            return 1f - (inv * inv * inv * inv * inv);
        }

        private float easeOutSeal(float t) {
            float p = clamp01(t);
            float pm1 = p - 1f;
            float c1 = 1.15f;
            float c3 = c1 + 1f;
            return 1f + c3 * pm1 * pm1 * pm1 + c1 * pm1 * pm1;
        }

        @Override
        protected void onDraw(Canvas canvas) {
            if (detached) return;

            long now = SystemClock.uptimeMillis();
            long elapsed = Math.max(0L, now - startMs);

            if (fadeStartMs < 0L && ((pageReady && elapsed >= MIN_HOLD_MS) || elapsed >= MAX_WAIT_MS)) {
                fadeStartMs = now;
            }

            float fp = fadeStartMs >= 0L ? Math.min(1f, (now - fadeStartMs) / (float) FADE_MS) : 0f;
            if (fp >= 1f) {
                post(this::detachSelf);
                return;
            }

            float eExit = easeOutCubic(fp);
            if (fp > 0f) {
                setAlpha(1f - eExit);
            }

            int bg = nightMode ? COLOR_NIGHT : COLOR_DAY;
            int inkColor = nightMode ? INK_NIGHT : INK_DAY;
            int sealColor = nightMode ? SEAL_NIGHT : SEAL_DAY;
            canvas.drawColor(bg);

            float breathe = (!pageReady && fadeStartMs < 0L && elapsed > INTRO_MS)
                ? (float) Math.sin(((elapsed - INTRO_MS) / 900.0) * Math.PI * 2.0)
                : 0f;

            long animElapsed = Math.max(0L, elapsed - START_DELAY_MS);
            float density = getResources().getDisplayMetrics().density;
            float unit = (86f * density) / 120f;
            float introZoom = 0.94f + 0.06f * easeOutQuart(animElapsed / 1000f);
            float exitZoom = 1f + 0.06f * eExit;
            float exitLift = -3.5f * eExit;

            canvas.save();
            canvas.translate(getWidth() * 0.5f, getHeight() * 0.5f + exitLift * density);
            canvas.scale(unit * introZoom * exitZoom, unit * introZoom * exitZoom);
            canvas.translate(-60f, -60f);

            if (variant == 1) {
                drawMoonGate(canvas, animElapsed, breathe, inkColor, sealColor);
            } else if (variant == 2) {
                drawBegonia(canvas, animElapsed, breathe, inkColor, sealColor);
            } else {
                drawFangsheng(canvas, animElapsed, breathe, inkColor, sealColor);
            }

            canvas.restore();
            postInvalidateOnAnimation();
        }

        private void drawFangsheng(Canvas canvas, long animElapsed, float breathe, int inkColor, int sealColor) {
            float eSlide = easeOutQuint(animElapsed / 900f);
            float eDraw = easeOutCubic(animElapsed / 820f);
            float offset = 13.5f * (1f - eSlide) + breathe * 0.55f;
            float drawFrac = 0.22f + 0.78f * eDraw;

            inkPaint.setColor(inkColor);
            inkPaint.setStrokeWidth(5.2f);
            inkPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(animElapsed / 260f))));

            canvas.save();
            canvas.translate(-offset, 0f);
            segPath.rewind();
            leftMeasure.getSegment(0f, leftLen * drawFrac, segPath, true);
            canvas.drawPath(segPath, inkPaint);
            canvas.restore();

            canvas.save();
            canvas.translate(offset, 0f);
            segPath.rewind();
            rightMeasure.getSegment(0f, rightLen * drawFrac, segPath, true);
            canvas.drawPath(segPath, inkPaint);
            canvas.restore();

            if (animElapsed > 500L && animElapsed < 1140L) {
                float pr = clamp01((animElapsed - 500f) / 620f);
                float er = easeOutCubic(pr);
                float haloScale = 1f + 1.15f * er;
                canvas.save();
                canvas.translate(60f, 60f);
                canvas.scale(haloScale, haloScale);
                haloPaint.setColor(sealColor);
                haloPaint.setAlpha(Math.round(255f * 0.36f * (1f - er)));
                canvas.drawPath(sealDiamond, haloPaint);
                canvas.restore();
            }

            if (animElapsed > 420L) {
                float pSeal = clamp01((animElapsed - 420f) / 560f);
                float sScale = Math.max(0f, easeOutSeal(pSeal)) * (1f + breathe * 0.03f);
                float sRotDeg = -26f * (1f - easeOutQuart(pSeal));
                canvas.save();
                canvas.translate(60f, 60f);
                canvas.rotate(sRotDeg);
                canvas.scale(sScale, sScale);
                sealPaint.setColor(sealColor);
                sealPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(pSeal * 2.2f))));
                canvas.drawPath(sealDiamond, sealPaint);
                canvas.restore();
            }
        }

        private void drawMoonGate(Canvas canvas, long animElapsed, float breathe, int inkColor, int sealColor) {
            float eRing = easeOutQuart(animElapsed / 800f);

            canvas.save();
            canvas.clipPath(moonClipPath);

            if (animElapsed > 260L) {
                float pSun = clamp01((animElapsed - 260f) / 720f);
                float eSun = easeOutQuart(pSun);
                float sunY = 66f - 22f * eSun + breathe * 0.5f;
                float sunR = 9.4f * (0.76f + 0.24f * eSun);
                sealPaint.setColor(sealColor);
                sealPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(pSun * 1.9f))));
                canvas.drawCircle(46f, sunY, sunR, sealPaint);
            }

            if (animElapsed > 100L) {
                float pFar = clamp01((animElapsed - 100f) / 780f);
                float eFar = easeOutQuart(pFar);
                canvas.save();
                canvas.translate(7f * (1f - eFar) - breathe * 0.7f, 22f * (1f - eFar));
                fillPaint.setColor(inkColor);
                fillPaint.setAlpha(Math.round(255f * 0.34f * clamp01(pFar * 1.8f)));
                canvas.drawPath(hillFarPath, fillPaint);
                canvas.restore();
            }

            if (animElapsed > 180L) {
                float pNear = clamp01((animElapsed - 180f) / 780f);
                float eNear = easeOutQuart(pNear);
                canvas.save();
                canvas.translate(-6f * (1f - eNear) + breathe * 0.5f, 26f * (1f - eNear));
                fillPaint.setColor(inkColor);
                fillPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(pNear * 2.0f))));
                canvas.drawPath(hillNearPath, fillPaint);
                canvas.restore();
            }

            canvas.restore();

            if (eRing > 0.005f) {
                inkPaint.setColor(inkColor);
                inkPaint.setStrokeWidth(4.4f);
                inkPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(animElapsed / 220f))));
                canvas.drawArc(moonOval, -130f, 360f * eRing, false, inkPaint);
            }
        }

        private void drawBegonia(Canvas canvas, long animElapsed, float breathe, int inkColor, int sealColor) {
            float eWin = easeOutQuart(animElapsed / 860f);
            float winScale = (0.89f + 0.11f * eWin) * (1f + breathe * 0.008f);

            inkPaint.setColor(inkColor);
            inkPaint.setStrokeWidth(5.0f);
            inkPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(animElapsed / 240f))));

            canvas.save();
            canvas.translate(60f, 60f);
            canvas.scale(winScale, winScale);
            canvas.translate(-60f, -60f);

            segPath.rewind();
            begoniaMeasure.getSegment(0f, begoniaHalfLen * eWin, segPath, true);
            canvas.drawPath(segPath, inkPaint);

            canvas.rotate(180f, 60f, 60f);
            canvas.drawPath(segPath, inkPaint);
            canvas.restore();

            if (animElapsed > 460L && animElapsed < 1100L) {
                float pr = clamp01((animElapsed - 460f) / 620f);
                float er = easeOutCubic(pr);
                float haloScale = 1f + 0.9f * er;
                canvas.save();
                canvas.translate(60f, 60f);
                canvas.rotate(45f);
                canvas.scale(haloScale, haloScale);
                haloPaint.setColor(sealColor);
                haloPaint.setAlpha(Math.round(255f * 0.32f * (1f - er)));
                canvas.drawRoundRect(begoniaSealRect, 3.2f, 3.2f, haloPaint);
                canvas.restore();
            }

            if (animElapsed > 380L) {
                float pSeal = clamp01((animElapsed - 380f) / 560f);
                float sScale = Math.max(0f, easeOutSeal(pSeal)) * (1f + breathe * 0.032f);
                float rotDeg = 45f * easeOutQuart(pSeal);
                canvas.save();
                canvas.translate(60f, 60f);
                canvas.rotate(rotDeg);
                canvas.scale(sScale, sScale);
                sealPaint.setColor(sealColor);
                sealPaint.setAlpha(Math.min(255, Math.round(255f * clamp01(pSeal * 2.2f))));
                canvas.drawRoundRect(begoniaSealRect, 3.2f, 3.2f, sealPaint);
                canvas.restore();
            }
        }
    }
}
