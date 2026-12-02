package com.amoter1.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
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
     * 原生「02 · 折纸飞帆（破空展帆）」启动遮罩层：
     * 主帆先破空上扬，副翼随即展开定格；遮挡首屏加载空白，页面就绪后丝滑淡出销毁。
     */
    private final class SplashOverlayView extends View {
        private static final long INTRO_MS = 680L;
        private static final long SUB_DELAY_MS = 95L;
        private static final long MIN_HOLD_MS = 820L;
        private static final long MAX_WAIT_MS = 3200L;
        private static final long FADE_MS = 260L;

        private static final int SAIL_DAY = Color.parseColor("#16171A");
        private static final int SAIL_NIGHT = Color.parseColor("#F5F6F8");

        private final Paint sailPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path mainPath = new Path();
        private final Path subPath = new Path();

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

            sailPaint.setStyle(Paint.Style.FILL);

            mainPath.moveTo(-2.18f, -38.51f);
            mainPath.quadTo(-2.18f, -42.33f, -0.33f, -38.95f);
            mainPath.lineTo(35.43f, 27.65f);
            mainPath.quadTo(37.28f, 31.03f, 33.57f, 29.83f);
            mainPath.lineTo(0.87f, 18.71f);
            mainPath.quadTo(-2.18f, 17.62f, -2.18f, 14.35f);
            mainPath.close();

            subPath.moveTo(-9.26f, -20.31f);
            subPath.quadTo(-9.26f, -24.02f, -11.34f, -20.86f);
            subPath.lineTo(-36.19f, 27.65f);
            subPath.quadTo(-38.15f, 31.03f, -34.55f, 29.39f);
            subPath.lineTo(-12.21f, 18.93f);
            subPath.quadTo(-9.26f, 17.62f, -9.26f, 14.35f);
            subPath.close();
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

        private float easeOutQuart(float t) {
            float clamped = Math.max(0f, Math.min(1f, t));
            float inv = 1f - clamped;
            return 1f - (inv * inv * inv * inv);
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

            if (fp > 0f) {
                setAlpha(1f - fp);
            }

            int bg = nightMode ? COLOR_NIGHT : COLOR_DAY;
            canvas.drawColor(bg);

            float eMain = easeOutQuart(elapsed / (float) INTRO_MS);
            float eSub = easeOutQuart((elapsed - SUB_DELAY_MS) / (float) INTRO_MS);
            float floatY = (!pageReady && fadeStartMs < 0L && elapsed > 780L)
                ? (float) Math.sin((elapsed - 780L) / 360.0) * 2.4f
                : 0f;

            float density = getResources().getDisplayMetrics().density;
            float unit = (86f * density) / 120f;
            float zoom = 1f + 0.05f * fp;
            float exitLift = -4f * fp;

            sailPaint.setColor(nightMode ? SAIL_NIGHT : SAIL_DAY);

            canvas.save();
            canvas.translate(getWidth() * 0.5f, getHeight() * 0.5f + floatY * density + exitLift * density);
            canvas.scale(unit * zoom, unit * zoom);

            // 主帆
            canvas.save();
            sailPaint.setAlpha(Math.min(255, Math.round(255f * Math.min(1f, elapsed / 260f))));
            canvas.translate(0f, 18f * (1f - eMain));
            canvas.rotate(3.5f * (1f - eMain));
            canvas.drawPath(mainPath, sailPaint);
            canvas.restore();

            // 副翼（轻微滞后展开）
            if (elapsed > 70L) {
                canvas.save();
                sailPaint.setAlpha(Math.min(255, Math.round(255f * Math.min(1f, (elapsed - 70L) / 280f))));
                canvas.translate(7f * (1f - eSub), 15f * (1f - eSub));
                canvas.rotate(-6.3f * (1f - eSub));
                canvas.drawPath(subPath, sailPaint);
                canvas.restore();
            }

            canvas.restore();
            postInvalidateOnAnimation();
        }
    }
}
