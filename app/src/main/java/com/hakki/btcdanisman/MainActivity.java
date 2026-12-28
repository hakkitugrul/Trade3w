package com.hakki.btcdanisman;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.widget.Toast;
import java.io.OutputStream;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** APK içindeki arayüzü açan tek ekran. Analiz motoru assets/www/index.html içindedir. */
public class MainActivity extends Activity {
    // Gerçek bir sunucu değil: bu adrese gelen istek APK içindeki dosyadan karşılanır.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";

    private WebView web;
    private String pendingExport;
    private ValueCallback<Uri[]> pendingImport;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(10, 18, 32));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 18, 32));
        root.addView(web);
        // Android 15 kenardan kenara ekran: içerik sistem çubuklarının altında kalmasın.
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets i = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(i.left, i.top, i.right, i.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
        }
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        web.addJavascriptInterface(new Store(getSharedPreferences("btc_danisman", Context.MODE_PRIVATE)),
                "AndroidStore");
        web.addJavascriptInterface(new Files(), "AndroidFiles");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingImport != null) pendingImport.onReceiveValue(null);
                pendingImport = callback;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                startActivityForResult(i, 2);
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // Uygulama başka sayfaya gitmez.
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if (HOST.equals(host)) {
                    String path = request.getUrl().getPath();
                    if ("/index.html".equals(path) || "/engine.js".equals(path) || "/journal.js".equals(path)) {
                        try {
                            String type = path.endsWith(".js") ? "text/javascript" : "text/html";
                            String asset = path.endsWith(".js") ? path.substring(1) : "www/index.html";
                            return new WebResourceResponse(type, "UTF-8", getAssets().open(asset));
                        } catch (IOException e) {
                            return empty();
                        }
                    }
                    return empty();
                }
                if ("api.binance.com".equals(host)) return null; // Ağdan normal şekilde alınır.
                return empty(); // Diğer tüm adresler engellenir.
            }
        });
        web.loadUrl(START);
    }

    private static WebResourceResponse empty() {
        return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
    }

    public final class Files {
        @JavascriptInterface
        public void save(final String name, final String type, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingExport = text;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(type).putExtra(Intent.EXTRA_TITLE, name);
                    startActivityForResult(i, 1);
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == 2 && pendingImport != null) {
            pendingImport.onReceiveValue(uri == null ? null : new Uri[]{uri});
            pendingImport = null;
        } else if (request == 1 && uri != null && pendingExport != null) {
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                out.write(pendingExport.getBytes("UTF-8"));
                Toast.makeText(this, "Dosya kaydedildi", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Dosya kaydedilemedi", Toast.LENGTH_LONG).show();
            }
            pendingExport = null;
        }
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Geçmiş ve ayarlar uygulamaya özel Android depolamasında tutulur. */
    public static final class Store {
        private final SharedPreferences prefs;

        Store(SharedPreferences prefs) {
            this.prefs = prefs;
        }

        @JavascriptInterface
        public String get(String key) {
            return prefs.getString(key, "");
        }

        @JavascriptInterface
        public void set(String key, String value) {
            prefs.edit().putString(key, value).apply();
        }
    }
}
