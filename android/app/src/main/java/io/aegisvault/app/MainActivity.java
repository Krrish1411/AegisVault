package io.aegisvault.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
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

        // Enforce safe-area padding on Android 15/16 edge-to-edge so camera notch, status bar,
        // and gesture navigation bar never overlap app headers or bottom nav.
        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
                Insets systemBars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                int bottomPadding = Math.max(systemBars.bottom, ime.bottom);
                v.setPadding(systemBars.left, systemBars.top, systemBars.right, bottomPadding);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootView);
        }
    }

    @Override
    public void onStop() {
        super.onStop();
        // Auto-lock on app switch is controlled by WebView settings (lockOnVisibilityHidden & autoLockMinutes)
    }
}
