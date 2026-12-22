package com.pru3bad0s.homedroidbrowser;

import android.app.Activity;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.content.Intent;
import android.net.Uri;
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

import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

public class MainActivity extends Activity {
    private WebView web;
    private EditText address;
    private TextView status;
    private boolean desktop = false;
    private String mobileAgent;
    private static final String DESKTOP_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    private static final String HOME_URL = "https://www.senamhi.gob.pe/?p=pronostico-lima";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(16, 24, 32));
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(16, 24, 32));

        LinearLayout bar = new LinearLayout(this);
        bar.setPadding(6, 6, 6, 6);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        Button back = button("‹");
        Button forward = button("›");
        Button reload = button("↻");
        Button mode = button("Escritorio");
        Button go = button("Ir");
        address = new EditText(this);
        address.setSingleLine(true);
        address.setTextColor(Color.WHITE);
        address.setHintTextColor(0xffa8b8c4);
        address.setHint("Dirección o búsqueda");
        address.setImeOptions(EditorInfo.IME_ACTION_GO);
        bar.addView(back);
        bar.addView(forward);
        bar.addView(reload);
        bar.addView(address, new LinearLayout.LayoutParams(0, -2, 1));
        bar.addView(go);
        bar.addView(mode);
        root.addView(bar);

        web = new WebView(this);
        root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        status = new TextView(this);
        status.setTextColor(0xffd7e2e8);
        status.setPadding(8, 5, 8, 5);
        root.addView(status);
        setContentView(root);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        mobileAgent = settings.getUserAgentString();

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            WebSettingsCompat.setSafeBrowsingEnabled(settings, true);
        }
        WebViewCompat.startSafeBrowsing(this, success -> {
            if (status != null) status.setText(success
                ? "Chromium WebView · Safe Browsing activo"
                : "Chromium WebView · Safe Browsing no disponible");
        });

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                    status.setText("No hay una aplicación disponible para abrir este enlace.");
                }
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                address.setText(url);
                status.setText("Cargando " + url);
            }

            @Override public void onPageFinished(WebView view, String url) {
                address.setText(url);
                status.setText("Página cargada · Android System WebView (Chromium)");
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request,
                                                   android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    status.setText("No se pudo cargar la página. Comprueba la conexión o vuelve a intentarlo.");
                }
            }
        });

        View.OnClickListener goAction = v -> navigate(address.getText().toString());
        go.setOnClickListener(goAction);
        address.setOnEditorActionListener((v, action, event) -> {
            if (action == EditorInfo.IME_ACTION_GO ||
                (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                navigate(address.getText().toString());
                return true;
            }
            return false;
        });
        back.setOnClickListener(v -> { if (web.canGoBack()) web.goBack(); });
        forward.setOnClickListener(v -> { if (web.canGoForward()) web.goForward(); });
        reload.setOnClickListener(v -> web.reload());
        mode.setOnClickListener(v -> {
            desktop = !desktop;
            WebSettings currentSettings = web.getSettings();
            currentSettings.setUserAgentString(desktop ? DESKTOP_AGENT : mobileAgent);
            currentSettings.setUseWideViewPort(true);
            currentSettings.setLoadWithOverviewMode(desktop);
            mode.setText(desktop ? "Móvil" : "Escritorio");
            web.reload();
        });

        if (state != null) {
            if (web.restoreState(state) == null) web.loadUrl(HOME_URL);
        } else {
            web.loadUrl(HOME_URL);
        }
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextColor(Color.WHITE);
        return button;
    }

    private void navigate(String value) {
        String target = value.trim();
        if (target.isEmpty()) return;
        if (!target.matches("(?i)^https?://.*")) {
            if (target.matches("^[\\w.-]+\\.[a-z]{2,}([/:?#].*)?$")) {
                target = "https://" + target;
            } else {
                target = "https://www.google.com/search?q=" + Uri.encode(target);
            }
        }
        web.loadUrl(target);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
