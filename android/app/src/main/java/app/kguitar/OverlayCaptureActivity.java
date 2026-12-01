package app.kguitar;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;

/**
 * Tiny transparent Activity launched from OverlayService so the user can grant Android's 1-tap
 * MediaProjection consent for internal audio capture (Songsterr, YouTube, Spotify) without leaving their app.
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
            startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CAPTURE);
        } catch (Exception e) {
            OverlayService.onProjectionResult(RESULT_CANCELED, null);
            finish();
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
