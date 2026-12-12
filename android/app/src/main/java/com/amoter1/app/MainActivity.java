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

public class MainActivity extends AppCompatActivity {
    private static final String PREFS_NAME = "amoter_prefs";
    private static final String KEY_THEME = "theme";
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

        rootLayout = new FrameLayout(this);
        webView = new WebView(this);
        splashView = new SplashOverlayView(this, initialNight);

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

    /**
     * 原生「方胜交映（双菱穿扣 · 朱心落印）」启动遮罩层：
     * 左右双菱运笔相向穿插咬合，正心朱砂菱印轻旋落定并漾开微晕；页面就绪后丝滑淡出销毁。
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

        private final Paint inkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint sealPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint haloPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        private final Path leftDiamond = new Path();
        private final Path rightDiamond = new Path();
        private final Path sealDiamond = new Path();
        private final Path segPath = new Path();
        private final PathMeasure leftMeasure;
        private final PathMeasure rightMeasure;
        private final float leftLen;
        private final float rightLen;

        private final long startMs;
        private long fadeStartMs = -1L;
        private boolean pageReady = false;
        private boolean detached = false;
        private boolean nightMode;

        SplashOverlayView(Context context, boolean initialNight) {
            super(context);
            this.nightMode = initialNight;
            this.startMs = SystemClock.uptimeMillis();
            setLayerType(LAYER_TYPE_HARDWARE, null);

            inkPaint.setStyle(Paint.Style.STROKE);
            inkPaint.setStrokeWidth(5.2f);
            inkPaint.setStrokeCap(Paint.Cap.ROUND);
            inkPaint.setStrokeJoin(Paint.Join.ROUND);

            sealPaint.setStyle(Paint.Style.FILL);

            haloPaint.setStyle(Paint.Style.STROKE);
            haloPaint.setStrokeWidth(1.5f);
            haloPaint.setStrokeJoin(Paint.Join.ROUND);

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

            leftMeasure = new PathMeasure(leftDiamond, false);
            rightMeasure = new PathMeasure(rightDiamond, false);
            leftLen = leftMeasure.getLength();
            rightLen = rightMeasure.getLength();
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
            float eSlide = easeOutQuint(animElapsed / 900f);
            float eDraw = easeOutCubic(animElapsed / 820f);
            float offset = 13.5f * (1f - eSlide) + breathe * 0.55f;
            float drawFrac = 0.22f + 0.78f * eDraw;

            float density = getResources().getDisplayMetrics().density;
            float unit = (86f * density) / 120f;
            float introZoom = 0.94f + 0.06f * easeOutQuart(animElapsed / 1000f);
            float exitZoom = 1f + 0.06f * eExit;
            float exitLift = -3.5f * eExit;

            canvas.save();
            canvas.translate(getWidth() * 0.5f, getHeight() * 0.5f + exitLift * density);
            canvas.scale(unit * introZoom * exitZoom, unit * introZoom * exitZoom);
            canvas.translate(-60f, -60f);

            // 左右双菱相向运笔穿扣
            inkPaint.setColor(inkColor);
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

            // 落印瞬间朱砂微晕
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

            // 正心朱砂菱印轻旋归位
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

            canvas.restore();
            postInvalidateOnAnimation();
        }
    }
}
