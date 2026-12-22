package com.yoursmallapp.freshcartmart;

import android.os.Bundle;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private long lastNativeBackAt = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.evaluateJavascript(
                        "(function(){ return (window.__FRESHCART__ && window.__FRESHCART__.handleBackPress) ? window.__FRESHCART__.handleBackPress() : 'fallback'; })()",
                        value -> {
                            if ("\"exit\"".equals(value)) {
                                finish();
                            } else if ("\"handled\"".equals(value) || "\"warned\"".equals(value)) {
                                // Handled in JS (closed modal or showed double-back toast)
                            } else {
                                handleNativeDoubleBack();
                            }
                        }
                    );
                } else {
                    handleNativeDoubleBack();
                }
            }
        });
    }

    private void handleNativeDoubleBack() {
        long now = System.currentTimeMillis();
        if (now - lastNativeBackAt < 2000L) {
            finish();
        } else {
            lastNativeBackAt = now;
            Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show();
        }
    }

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
