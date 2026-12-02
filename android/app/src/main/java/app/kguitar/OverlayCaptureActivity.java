package app.kguitar;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;

/**
 * Tiny transparent Activity launched from OverlayService so the user can grant Android's 1-tap
 * MediaProjection consent for internal audio & Tab Eye capture without leaving their app.
 * On Android 14+ (API 34+), requests default full-display config so YouTube/Songsterr tabs capture cleanly.
 */
public class OverlayCaptureActivity extends Activity {
    private static final int REQ_CAPTURE = 4109;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < 29) {
            OverlayService.onProjectionResult(RESULT_CANCELED, null);
            finish();
            return;
        }
        MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (mpm == null) {
            OverlayService.onProjectionResult(RESULT_CANCELED, null);
            finish();
            return;
        }
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= 34) {
                intent = mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay());
            } else {
                intent = mpm.createScreenCaptureIntent();
            }
            startActivityForResult(intent, REQ_CAPTURE);
        } catch (Exception e) {
            try {
                startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CAPTURE);
            } catch (Exception ignored) {
                OverlayService.onProjectionResult(RESULT_CANCELED, null);
                finish();
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CAPTURE) {
            OverlayService.onProjectionResult(resultCode, data);
        }
        finish();
    }
}
