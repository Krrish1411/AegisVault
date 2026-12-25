package io.aegisvault.app.autofill;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

import androidx.annotation.RequiresApi;

/**
 * Quick Settings Tile for one-tap biometric vault search and 30s sensitive clipboard copy.
 */
@RequiresApi(api = Build.VERSION_CODES.N)
public class AegisQuickFillTileService extends TileService {

    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setLabel("AegisVault");
            tile.setState(Tile.STATE_ACTIVE);
            tile.updateTile();
        }
    }

    @Override
    public void onClick() {
        super.onClick();
        Intent intent = new Intent(this, QuickFillTileActivity.class);
        intent.putExtra(AutofillAuthActivity.EXTRA_PICKER_MODE, true);
        intent.putExtra(AutofillAuthActivity.EXTRA_CLIPBOARD_MODE, true);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            PendingIntent pi = PendingIntent.getActivity(
                    this,
                    4401,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            startActivityAndCollapse(pi);
        } else {
            @SuppressWarnings("deprecation")
            Intent legacyIntent = intent;
            startActivityAndCollapse(legacyIntent);
        }
    }
}
