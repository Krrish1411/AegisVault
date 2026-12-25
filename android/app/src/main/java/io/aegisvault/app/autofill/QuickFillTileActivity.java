package io.aegisvault.app.autofill;

/**
 * Isolated translucent overlay activity launched exclusively by AegisQuickFillTileService.
 * Uses an empty taskAffinity + singleInstance in AndroidManifest so tapping the Quick Settings
 * tile NEVER brings MainActivity or the full AegisVault app to the foreground.
 */
public class QuickFillTileActivity extends AutofillAuthActivity {
}
