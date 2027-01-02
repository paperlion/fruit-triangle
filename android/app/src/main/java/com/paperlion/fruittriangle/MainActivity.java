package com.paperlion.fruittriangle;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

public class MainActivity extends Activity {
    private WebView webView;
    private boolean pageLoaded;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setTextZoom(100);

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });
        webView.addJavascriptInterface(new NativeBridge(), "FruitTriangleNative");
        loadWhenSized();
    }

    private void loadWhenSized() {
        if (webView == null || pageLoaded) return;
        if (webView.getWidth() > 0 && webView.getHeight() > 0) {
            pageLoaded = true;
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
            return;
        }
        webView.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
            @Override
            public void onGlobalLayout() {
                if (webView == null || pageLoaded) return;
                if (webView.getWidth() <= 0 || webView.getHeight() <= 0) return;
                pageLoaded = true;
                webView.getViewTreeObserver().removeOnGlobalLayoutListener(this);
                webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
            }
        });
    }

    @Override
    protected void onPause() {
        persistWebSave();
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    public void onBackPressed() {
        persistWebSave();
        if (webView != null) {
            webView.evaluateJavascript(
                "window.dispatchEvent(new Event('fruit-triangle-back'));",
                null
            );
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        persistWebSave();
        if (webView != null) {
            webView.removeJavascriptInterface("FruitTriangleNative");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void persistWebSave() {
        if (webView == null) return;
        webView.evaluateJavascript(
            "window.dispatchEvent(new Event('fruit-triangle-persist'));",
            null
        );
    }

    private class NativeBridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> {
                persistWebSave();
                finish();
            });
        }
    }
}
