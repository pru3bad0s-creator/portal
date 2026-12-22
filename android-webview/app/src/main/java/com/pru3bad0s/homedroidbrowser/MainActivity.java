package com.pru3bad0s.homedroidbrowser;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.KeyEvent;
import android.view.inputmethod.EditorInfo;
import android.graphics.Bitmap;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

public class MainActivity extends Activity {
    private WebView web;
    private EditText address;
    private TextView status;
    private boolean desktop = false;
    private String mobileAgent;\n    private static final String DESKTOP_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(16,24,32));
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.rgb(16,24,32));
        LinearLayout bar = new LinearLayout(this); bar.setPadding(6,6,6,6); bar.setOrientation(LinearLayout.HORIZONTAL);
        Button back = button("‹"), forward = button("›"), reload = button("↻"), mode = button("Escritorio"), go = button("Ir");
        address = new EditText(this); address.setSingleLine(true); address.setTextColor(Color.WHITE); address.setHintTextColor(0xffa8b8c4); address.setHint("Dirección web"); address.setImeOptions(EditorInfo.IME_ACTION_GO);
        bar.addView(back); bar.addView(forward); bar.addView(reload);
        bar.addView(address, new LinearLayout.LayoutParams(0, -2, 1)); bar.addView(go); bar.addView(mode);
        root.addView(bar);
        web = new WebView(this); root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        status = new TextView(this); status.setTextColor(0xffd7e2e8); status.setPadding(8,5,8,5); root.addView(status);
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setLoadsImagesAutomatically(true); s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(true); s.setBuiltInZoomControls(true); s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true);
        mobileAgent = s.getUserAgentString();
        CookieManager cookies = CookieManager.getInstance(); cookies.setAcceptCookie(true); cookies.setAcceptThirdPartyCookies(web, true);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) WebSettingsCompat.setSafeBrowsingEnabled(s, true);
        WebViewCompat.startSafeBrowsing(this, success -> status.setText(success ? "Chromium WebView · Safe Browsing activo" : "Chromium WebView · Safe Browsing no disponible"));
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl(); String scheme = uri.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                return true;
            }
            @Override public void onPageStarted(WebView view, String url, Bitmap icon) { address.setText(url); status.setText("Cargando " + url); }
            @Override public void onPageFinished(WebView view, String url) { address.setText(url); status.setText("Página cargada · Motor Chromium del sistema"); }
        });
        View.OnClickListener goAction = v -> navigate(address.getText().toString());
        go.setOnClickListener(goAction); address.setOnEditorActionListener((v, action, event) -> { if (action == EditorInfo.IME_ACTION_GO || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) { navigate(address.getText().toString()); return true; } return false; });
        back.setOnClickListener(v -> { if (web.canGoBack()) web.goBack(); });
        forward.setOnClickListener(v -> { if (web.canGoForward()) web.goForward(); });
        reload.setOnClickListener(v -> web.reload());
        mode.setOnClickListener(v -> { desktop = !desktop; WebSettings settings = web.getSettings(); settings.setUserAgentString(desktop ? DESKTOP_AGENT : mobileAgent); settings.setUseWideViewPort(true); settings.setLoadWithOverviewMode(desktop); mode.setText(desktop ? "Móvil" : "Escritorio"); web.reload(); });
        if (state != null) web.restoreState(state); else web.loadUrl("https://www.senamhi.gob.pe/?p=pronostico-lima");
    }

    private Button button(String label) { Button b = new Button(this); b.setText(label); b.setTextColor(Color.WHITE); return b; }
    private void navigate(String value) {
        String target = value.trim(); if (target.isEmpty()) return;
        if (!target.matches("(?i)^https?://.*")) {
            if (target.matches("^[\\w.-]+\\.[a-z]{2,}([/:?#].*)?$")) target = "https://" + target;
            else target = "https://www.google.com/search?q=" + Uri.encode(target);
        }
        web.loadUrl(target);
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() { if (web != null) { web.stopLoading(); web.destroy(); } super.onDestroy(); }
}
