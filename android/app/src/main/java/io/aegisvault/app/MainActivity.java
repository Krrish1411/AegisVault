package io.aegisvault.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import io.aegisvault.app.biometric.AegisBiometricPlugin;
import io.aegisvault.app.security.AegisClipboardPlugin;
import io.aegisvault.app.storage.AegisFileSharePlugin;
import io.aegisvault.app.storage.AegisSqlitePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AegisSqlitePlugin.class);
        registerPlugin(AegisBiometricPlugin.class);
        registerPlugin(AegisClipboardPlugin.class);
        registerPlugin(AegisFileSharePlugin.class);
        super.onCreate(savedInstanceState);

        // FLAG_SECURE: Prevents screenshots, screen recording, and blanks preview in app switcher
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        );

        // Match default Light theme backdrop so cold launch has zero black flash
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#F8FAFC"));

        // Android 13-16 predictive Back handler: delegate to WebView first, then minimize
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){ return window.__aegisHandleBackPress ? window.__aegisHandleBackPress() : 'exit'; })()",
                        result -> {
                            if (result == null || !result.contains("handled")) {
                                moveTaskToBack(true);
                            }
                        }
                    );
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    public void onStop() {
        super.onStop();
        // Auto-lock on app switch is controlled by WebView settings (lockOnVisibilityHidden & autoLockMinutes)
    }
}
