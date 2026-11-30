package com.amoter1.app;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    private static final String PREFS_NAME = "amoter_prefs";
    private static final String KEY_THEME = "theme";
    private static final int COLOR_DAY = Color.parseColor("#F5F3EF");
    private static final int COLOR_NIGHT = Color.parseColor("#18191D");

    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Edge-to-edge layout & cutout for iQOO Neo 8 Pro
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean initialNight = "night".equals(prefs.getString(KEY_THEME, "day"));

        webView = new WebView(this);
        setContentView(webView);
        applySystemBarsTheme(initialNight);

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
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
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
    }

    private class AmoterBridge {
        @JavascriptInterface
        public void setTheme(String theme) {
            boolean isNight = "night".equals(theme);
            saveThemePref(isNight);
            runOnUiThread(() -> applySystemBarsTheme(isNight));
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
}
