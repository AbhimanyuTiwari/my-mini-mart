package com.yoursmallapp.freshcartmart;

import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onPause() {
        super.onPause();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.evaluateJavascript(
                "window.__FRESHCART__ && window.__FRESHCART__.setAppPaused && window.__FRESHCART__.setAppPaused(true);",
                null
            );
            webView.onPause();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.onResume();
            webView.evaluateJavascript(
                "window.__FRESHCART__ && window.__FRESHCART__.setAppPaused && window.__FRESHCART__.setAppPaused(false);",
                null
            );
        }
    }
}
