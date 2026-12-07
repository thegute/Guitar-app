package app.kguitar;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/**
 * Multi-bubble floating KGuitar HUD overlay over ANY Android app (Songsterr, YouTube, Spotify, etc.).
 * Supports up to 4 simultaneous independent floating bubbles (e.g. Fretboard + Hand Fingers + Circle + Licks),
 * each with its own drag bar, corner resize, opacity, Ghost click-through mode, and edge-snapping collapsed pill,
 * all sharing https://localhost localStorage & BroadcastChannel so Live Ear updates every bubble in lockstep!
 */
public class OverlayService extends Service {

    public static final String ACTION_START = "app.kguitar.OVERLAY_START";
    public static final String ACTION_ADD = "app.kguitar.OVERLAY_ADD";
    public static final String ACTION_STOP = "app.kguitar.OVERLAY_STOP";
    public static final String ACTION_EXPAND = "app.kguitar.OVERLAY_EXPAND";
    public static final String ACTION_COLLAPSE = "app.kguitar.OVERLAY_COLLAPSE";
    public static final String EXTRA_START_EXPANDED = "expanded";
    public static final String EXTRA_TAB = "tab";

    private static final int MAX_WINDOWS = 4;
    private static final String CHANNEL_ID = "kguitar-overlay";
    private static final int NOTIF_ID = 14;
    private static final String[] SMART_TABS = { "neck", "hand", "circle", "licks" };

    private static volatile OverlayService instance;

    public static boolean isRunning() {
        return instance != null && !instance.windows.isEmpty();
    }

    public static int windowCount() {
        OverlayService svc = instance;
        return svc == null ? 0 : svc.windows.size();
    }

    public static void updateChordText(String text) {
        OverlayService svc = instance;
        if (svc != null) svc.setAllChordLabels(text);
    }

    static void onProjectionResult(int resultCode, Intent data) {
        OverlayService svc = instance;
        if (svc != null) svc.handleProjectionResult(resultCode, data);
    }

    private WindowManager wm;
    private Handler mainHandler;
    private float density = 1f;
    private int screenW = 1080;
    private int screenH = 1920;

    private final List<OverlayWindow> windows = new ArrayList<>();
    private int nextWinId = 1;
    private String lastChordLabel = "";

    // Android 10+ Internal Audio Capture (AudioPlaybackCapture) + Live Tab Vision (VirtualDisplay)
    private MediaProjection internalProjection;
    private AudioRecord internalAudio;
    private Thread internalAudioThread;
    private volatile boolean internalAudioRunning = false;
    private VirtualDisplay visionDisplay;
    private ImageReader visionReader;
    private HandlerThread visionThread;
    private Handler visionHandler;
    private volatile boolean visionRunning = false;
    private boolean pendingWantAudio = false;
    private boolean pendingWantVision = false;
    private int visionW = 720;
    private int visionH = 1280;

    // Optional draggable/resizable Aim Box crop rect (normalized 0..1 of display)
    private volatile boolean hasAimBox = false;
    private volatile float aimRx = 0.04f;
    private volatile float aimRy = 0.28f;
    private volatile float aimRw = 0.92f;
    private volatile float aimRh = 0.22f;
    private FrameLayout aimBoxRoot;
    private WindowManager.LayoutParams aimBoxParams;

    // Shared tiny unlock pill shown whenever 1+ windows are in Ghost click-through mode
    private TextView ghostUnlockPill;
    private WindowManager.LayoutParams ghostUnlockParams;

    private static class OverlayWindow {
        final int id;
        String tab;
        LinearLayout hudRoot;
        WindowManager.LayoutParams hudParams;
        TextView hudTitleLabel;
        TextView hudChordLabel;
        TextView hudGhostBtn;
        WebView webView;
        LinearLayout bubbleRoot;
        WindowManager.LayoutParams bubbleParams;
        TextView bubbleLabel;
        boolean expanded = true;
        boolean ghostMode = false;
        float alpha = 0.96f;

        OverlayWindow(int id, String tab) {
            this.id = id;
            this.tab = tab;
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        mainHandler = new Handler(Looper.getMainLooper());
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        density = dm.density;
        screenW = dm.widthPixels;
        screenH = dm.heightPixels;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        startOverlayForeground();
        ensureGhostPill();

        String wantTab = intent != null ? intent.getStringExtra(EXTRA_TAB) : null;
        boolean startExp = intent == null || intent.getBooleanExtra(EXTRA_START_EXPANDED, true);

        if (ACTION_ADD.equals(action)) {
            spawnWindow(wantTab, true);
        } else if (windows.isEmpty()) {
            spawnWindow(wantTab != null && !wantTab.isEmpty() ? wantTab : "neck", startExp);
        } else if (ACTION_EXPAND.equals(action)) {
            for (OverlayWindow w : windows) {
                setWindowGhost(w, false);
                setWindowExpanded(w, true);
            }
        } else if (ACTION_COLLAPSE.equals(action)) {
            for (OverlayWindow w : windows) {
                setWindowGhost(w, false);
                setWindowExpanded(w, false);
            }
        } else if (wantTab != null && !wantTab.isEmpty()) {
            spawnWindow(wantTab, true);
        } else {
            // Re-tapping start expands existing bubbles
            for (OverlayWindow w : windows) setWindowExpanded(w, true);
        }
        updateNotification();
        OverlayTileService.refreshTile(this);
        return START_STICKY;
    }

    private Notification buildNotification() {
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent expandPi = PendingIntent.getService(this, 1, new Intent(this, OverlayService.class).setAction(ACTION_EXPAND), piFlags);
        PendingIntent addPi = PendingIntent.getService(this, 3, new Intent(this, OverlayService.class).setAction(ACTION_ADD), piFlags);
        PendingIntent stopPi = PendingIntent.getService(this, 2, new Intent(this, OverlayService.class).setAction(ACTION_STOP), piFlags);
        int count = Math.max(1, windows.size());
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_kguitar)
            .setContentTitle(count > 1 ? "KGuitar (" + count + " floating bubbles)" : "KGuitar Bubble is floating")
            .setContentText("Tap to expand, + Bubble to add another, or Close all")
            .setOngoing(true)
            .setContentIntent(expandPi)
            .addAction(0, "Expand", expandPi)
            .addAction(0, "+ Bubble", addPi)
            .addAction(0, "Close all", stopPi)
            .build();
    }

    private void startOverlayForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "KGuitar Floating Bubble", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Keeps KGuitar fretboard, hand fingers & live chord bubbles floating over other apps");
            nm.createNotificationChannel(ch);
        }
        Notification notif = buildNotification();
        if (Build.VERSION.SDK_INT >= 34) {
            boolean hasMic = ContextCompat.checkSelfPermission(this, android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            int fgsType = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
            if (hasMic) fgsType |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            startForeground(NOTIF_ID, notif, fgsType);
        } else if (Build.VERSION.SDK_INT >= 29) {
            boolean hasMic = ContextCompat.checkSelfPermission(this, android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            if (hasMic) startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            else startForeground(NOTIF_ID, notif);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && !windows.isEmpty()) {
            try { nm.notify(NOTIF_ID, buildNotification()); } catch (Exception ignored) {}
        }
    }

    private int dp(int v) {
        return Math.round(v * density);
    }

    /** Minimum safe top Y coordinate well below Android's status bar & notification pull-down gesture zone. */
    private int safeTopY() {
        int top = 0;
        if (wm != null && Build.VERSION.SDK_INT >= 30) {
            try {
                top = wm.getCurrentWindowMetrics().getWindowInsets()
                    .getInsetsIgnoringVisibility(WindowInsets.Type.statusBars() | WindowInsets.Type.displayCutout()).top;
            } catch (Exception ignored) {}
        }
        if (top <= 0) {
            int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
            if (resId > 0) top = getResources().getDimensionPixelSize(resId);
        }
        return Math.max(dp(40), top + dp(10));
    }

    private int overlayType() {
        return Build.VERSION.SDK_INT >= 26
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
    }

    private void ensureGhostPill() {
        if (ghostUnlockPill != null) return;
        ghostUnlockPill = new TextView(this);
        ghostUnlockPill.setText("Unlock HUD");
        ghostUnlockPill.setTextColor(Color.WHITE);
        ghostUnlockPill.setTextSize(11.5f);
        ghostUnlockPill.setTypeface(Typeface.DEFAULT_BOLD);
        ghostUnlockPill.setPadding(dp(10), dp(5), dp(10), dp(5));
        GradientDrawable gpBg = new GradientDrawable();
        gpBg.setColor(Color.parseColor("#DD5A1FA8"));
        gpBg.setCornerRadius(dp(18));
        gpBg.setStroke(dp(1), Color.parseColor("#FFD35C"));
        ghostUnlockPill.setBackground(gpBg);
        ghostUnlockPill.setOnClickListener(v -> {
            for (OverlayWindow w : windows) setWindowGhost(w, false);
        });

        ghostUnlockParams = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        ghostUnlockParams.gravity = Gravity.TOP | Gravity.END;
        ghostUnlockParams.x = dp(8);
        ghostUnlockParams.y = dp(44);
        wm.addView(ghostUnlockPill, ghostUnlockParams);
        ghostUnlockPill.setVisibility(View.GONE);
    }

    private String pickNextSmartTab() {
        for (String candidate : SMART_TABS) {
            boolean used = false;
            for (OverlayWindow w : windows) {
                if (candidate.equals(w.tab)) { used = true; break; }
            }
            if (!used) return candidate;
        }
        return SMART_TABS[windows.size() % SMART_TABS.length];
    }

    private static String tabShortTitle(String tab) {
        if ("hand".equals(tab)) return "Hand";
        if ("circle".equals(tab)) return "Circle";
        if ("licks".equals(tab)) return "Licks";
        if ("tools".equals(tab)) return "Tools";
        return "Neck";
    }

    @SuppressLint({ "SetJavaScriptEnabled", "ClickableViewAccessibility" })
    private void spawnWindow(String requestedTab, boolean startExpanded) {
        if (windows.size() >= MAX_WINDOWS) {
            // Focus/expand existing windows rather than exceeding safe memory limit
            for (OverlayWindow w : windows) setWindowExpanded(w, true);
            return;
        }
        DisplayMetrics dm = getResources().getDisplayMetrics();
        screenW = dm.widthPixels;
        screenH = dm.heightPixels;

        final String tab = (requestedTab != null && !requestedTab.isEmpty()) ? requestedTab : pickNextSmartTab();
        final int slot = windows.size();
        final OverlayWindow win = new OverlayWindow(nextWinId++, tab);

        // 1. Collapsed Edge Pill (staggered vertically per slot so pills never stack)
        win.bubbleRoot = new LinearLayout(this);
        win.bubbleRoot.setOrientation(LinearLayout.HORIZONTAL);
        win.bubbleRoot.setGravity(Gravity.CENTER_VERTICAL);
        win.bubbleRoot.setPadding(dp(10), dp(6), dp(10), dp(6));
        GradientDrawable pillBg = new GradientDrawable();
        pillBg.setColor(Color.parseColor("#EE1D0B38"));
        pillBg.setCornerRadius(dp(22));
        pillBg.setStroke(dp(2), Color.parseColor("#B66BFF"));
        win.bubbleRoot.setBackground(pillBg);
        win.bubbleRoot.setElevation(dp(8));

        win.bubbleLabel = new TextView(this);
        win.bubbleLabel.setText(formatPillText(win));
        win.bubbleLabel.setTextColor(Color.WHITE);
        win.bubbleLabel.setTextSize(13f);
        win.bubbleLabel.setTypeface(Typeface.DEFAULT_BOLD);
        win.bubbleRoot.addView(win.bubbleLabel);

        win.bubbleParams = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        win.bubbleParams.gravity = Gravity.TOP | Gravity.START;
        win.bubbleParams.x = screenW - dp(96);
        win.bubbleParams.y = Math.min(screenH - dp(90), Math.round(screenH * 0.16f) + slot * dp(50));

        win.bubbleRoot.setOnTouchListener(new View.OnTouchListener() {
            private float downX, downY;
            private int startX, startY;
            private boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startX = win.bubbleParams.x;
                        startY = win.bubbleParams.y;
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - downX;
                        float dy = e.getRawY() - downY;
                        if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                        win.bubbleParams.x = Math.max(0, Math.min(screenW - v.getWidth(), Math.round(startX + dx)));
                        win.bubbleParams.y = Math.max(dp(24), Math.min(screenH - dp(72), Math.round(startY + dy)));
                        safeUpdate(win.bubbleRoot, win.bubbleParams);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            setWindowExpanded(win, true);
                        } else {
                            int mid = win.bubbleParams.x + v.getWidth() / 2;
                            win.bubbleParams.x = mid < screenW / 2 ? dp(6) : Math.max(dp(6), screenW - v.getWidth() - dp(6));
                            safeUpdate(win.bubbleRoot, win.bubbleParams);
                            dodgeAimBox(win.bubbleRoot, win.bubbleParams);
                        }
                        return true;
                }
                return false;
            }
        });

        // 2. Expanded HUD Window (with Smart X/Y Two-Finger Pinch-to-Resize anywhere on the floating box!)
        final TextView[] bottomHintHolder = new TextView[1];
        win.hudRoot = new LinearLayout(this) {
            private boolean pinching = false;
            private float initSpanX, initSpanY, initDist;
            private int startW, startH, startX, startY;

            private void beginPinch(MotionEvent e) {
                if (win.hudParams == null || e.getPointerCount() < 2) return;
                pinching = true;
                initSpanX = Math.abs(e.getX(1) - e.getX(0));
                initSpanY = Math.abs(e.getY(1) - e.getY(0));
                initDist = (float) Math.hypot(initSpanX, initSpanY);
                startW = win.hudParams.width;
                startH = win.hudParams.height;
                startX = win.hudParams.x;
                startY = win.hudParams.y;
                if (bottomHintHolder[0] != null) {
                    float d = getResources().getDisplayMetrics().density;
                    bottomHintHolder[0].setText("⤢ " + Math.round(startW / d) + "×" + Math.round(startH / d));
                }
            }

            private void endPinch() {
                if (!pinching) return;
                pinching = false;
                if (bottomHintHolder[0] != null) {
                    bottomHintHolder[0].setText("⠿ Drag · Pinch to resize");
                }
                if (win.hudParams != null) {
                    String orient = screenW > screenH ? "land" : "port";
                    SharedPreferences sp = getSharedPreferences("kguitar_overlay", MODE_PRIVATE);
                    sp.edit()
                        .putInt("hud_w_" + orient, win.hudParams.width)
                        .putInt("hud_h_" + orient, win.hudParams.height)
                        .apply();
                }
            }

            @Override
            public boolean onInterceptTouchEvent(MotionEvent e) {
                if (e.getActionMasked() == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 2) {
                    beginPinch(e);
                    return true;
                }
                return pinching || super.onInterceptTouchEvent(e);
            }

            @Override
            public boolean onTouchEvent(MotionEvent e) {
                int act = e.getActionMasked();
                if (act == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 2) {
                    beginPinch(e);
                    return true;
                }
                if (pinching) {
                    if (act == MotionEvent.ACTION_MOVE && e.getPointerCount() >= 2 && win.hudParams != null) {
                        float curSpanX = Math.abs(e.getX(1) - e.getX(0));
                        float curSpanY = Math.abs(e.getY(1) - e.getY(0));
                        float curDist = (float) Math.hypot(curSpanX, curSpanY);
                        float dxSpan = curSpanX - initSpanX;
                        float dySpan = curSpanY - initSpanY;
                        float dDiag = curDist - initDist;

                        float targetW = startW;
                        float targetH = startH;
                        if (initSpanY <= dp(26) && Math.abs(dySpan) < dp(20)) {
                            targetW = startW + dDiag * 1.25f;
                        } else if (initSpanX <= dp(26) && Math.abs(dxSpan) < dp(20)) {
                            targetH = startH + dDiag * 1.25f;
                        } else {
                            targetW = startW + dxSpan * 1.25f;
                            targetH = startH + dySpan * 1.25f;
                        }

                        int minW = dp(210);
                        int maxW = Math.round(screenW * 0.98f);
                        int minH = dp(160);
                        int maxH = Math.round(screenH * 0.88f);
                        int nw = Math.max(minW, Math.min(maxW, Math.round(targetW)));
                        int nh = Math.max(minH, Math.min(maxH, Math.round(targetH)));

                        // Center-anchored growth that automatically expands UPWARD when near the bottom of the screen!
                        int topSafe = safeTopY();
                        int nx = Math.max(dp(4), Math.min(screenW - nw - dp(4), startX - (nw - startW) / 2));
                        int maxY = Math.max(topSafe, screenH - nh - dp(8));
                        int ny = Math.max(topSafe, Math.min(maxY, startY - (nh - startH) / 2));

                        win.hudParams.width = nw;
                        win.hudParams.height = nh;
                        win.hudParams.x = nx;
                        win.hudParams.y = ny;
                        safeUpdate(win.hudRoot, win.hudParams);
                        if (bottomHintHolder[0] != null) {
                            float d = getResources().getDisplayMetrics().density;
                            bottomHintHolder[0].setText("⤢ " + Math.round(nw / d) + "×" + Math.round(nh / d));
                        }
                        return true;
                    }
                    if (act == MotionEvent.ACTION_POINTER_UP || act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
                        endPinch();
                        dodgeAimBox(win.hudRoot, win.hudParams);
                        return true;
                    }
                }
                return super.onTouchEvent(e);
            }
        };
        win.hudRoot.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable hudBg = new GradientDrawable();
        hudBg.setColor(Color.parseColor("#F2120824"));
        hudBg.setCornerRadius(dp(14));
        hudBg.setStroke(dp(1), Color.parseColor("#9B5CFF"));
        win.hudRoot.setBackground(hudBg);
        win.hudRoot.setElevation(dp(12));
        win.hudRoot.setClipToOutline(true);

        // Slim native top drag bar
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(8), dp(2), dp(5), dp(2));
        topBar.setBackgroundColor(Color.parseColor("#E6220D42"));

        win.hudTitleLabel = new TextView(this);
        win.hudTitleLabel.setText("⠿ " + tabShortTitle(tab));
        win.hudTitleLabel.setTextColor(Color.parseColor("#E6D4FF"));
        win.hudTitleLabel.setTextSize(11.5f);
        win.hudTitleLabel.setTypeface(Typeface.DEFAULT_BOLD);
        topBar.addView(win.hudTitleLabel);

        win.hudChordLabel = new TextView(this);
        win.hudChordLabel.setText(lastChordLabel);
        win.hudChordLabel.setTextColor(Color.parseColor("#FFD35C"));
        win.hudChordLabel.setTextSize(11.5f);
        win.hudChordLabel.setTypeface(Typeface.DEFAULT_BOLD);
        win.hudChordLabel.setSingleLine(true);
        win.hudChordLabel.setPadding(dp(6), 0, dp(4), 0);
        LinearLayout.LayoutParams chordLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        topBar.addView(win.hudChordLabel, chordLp);

        TextView addBtn = makeBarBtn("+", "Open another bubble");
        addBtn.setOnClickListener(v -> spawnWindow(null, true));
        topBar.addView(addBtn);

        win.hudGhostBtn = makeBarBtn("Ghost", "Click-through mode");
        win.hudGhostBtn.setOnClickListener(v -> setWindowGhost(win, !win.ghostMode));
        topBar.addView(win.hudGhostBtn);

        TextView minBtn = makeBarBtn("–", "Shrink to bubble");
        minBtn.setOnClickListener(v -> setWindowExpanded(win, false));
        topBar.addView(minBtn);

        TextView closeBtn = makeBarBtn("×", "Close this bubble");
        closeBtn.setOnClickListener(v -> removeWindow(win));
        topBar.addView(closeBtn);

        win.hudRoot.addView(topBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Body container with scrollable WebView
        FrameLayout bodyWrap = new FrameLayout(this);
        win.webView = new WebView(this);
        win.webView.setBackgroundColor(Color.TRANSPARENT);
        win.webView.setVerticalScrollBarEnabled(true);
        win.webView.setScrollbarFadingEnabled(false);
        WebSettings ws = win.webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setDatabaseEnabled(true);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        win.webView.setWebViewClient(new OverlayAssetClient(this));
        win.webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                if (ContextCompat.checkSelfPermission(OverlayService.this, android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(request.getResources());
                } else {
                    request.deny();
                }
            }
        });
        win.webView.addJavascriptInterface(new OverlayJsBridge(win), "KGOverlayBridge");
        bodyWrap.addView(win.webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        win.hudRoot.addView(bodyWrap, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Ultra-tidy native bottom bar: drag from bottom + pinch hint + shrink + bottom-right X close
        LinearLayout bottomBar = new LinearLayout(this);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER_VERTICAL);
        bottomBar.setPadding(dp(8), dp(2), dp(5), dp(3));
        bottomBar.setBackgroundColor(Color.parseColor("#E61A0A33"));

        TextView bottomDragHint = new TextView(this);
        bottomDragHint.setText("⠿ Drag · Pinch to resize");
        bottomDragHint.setTextColor(Color.parseColor("#B8A4DF"));
        bottomDragHint.setTextSize(10.5f);
        bottomDragHint.setTypeface(Typeface.DEFAULT_BOLD);
        bottomHintHolder[0] = bottomDragHint;
        bottomBar.addView(bottomDragHint, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView bottomMinBtn = makeBarBtn("–", "Shrink to bubble");
        bottomMinBtn.setOnClickListener(v -> setWindowExpanded(win, false));
        bottomBar.addView(bottomMinBtn);

        TextView bottomCloseBtn = makeBarBtn("×", "Close floating window");
        bottomCloseBtn.setTextColor(Color.parseColor("#FECACA"));
        bottomCloseBtn.setPadding(dp(10), dp(2), dp(10), dp(2));
        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setColor(Color.parseColor("#66EF4444"));
        closeBg.setCornerRadius(dp(6));
        bottomCloseBtn.setBackground(closeBg);
        bottomCloseBtn.setOnClickListener(v -> removeWindow(win));
        bottomBar.addView(bottomCloseBtn);

        win.hudRoot.addView(bottomBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Smart non-overlapping starting position & size per device form-factor (restores user's last pinched size for slot 0!)
        final int minTopY = safeTopY();
        boolean isTablet = Math.min(screenW, screenH) >= dp(600);
        boolean isLandscape = screenW > screenH;
        int initW, initH, initX, initY;
        if (slot == 0) {
            if (isTablet) {
                initW = Math.min(Math.round(screenW * 0.56f), dp(520));
                initH = Math.min(Math.round(screenH * 0.52f), dp(440));
            } else if (isLandscape) {
                initW = Math.min(Math.round(screenW * 0.46f), dp(360));
                initH = Math.min(Math.round(screenH * 0.84f), dp(330));
            } else {
                initW = Math.min(Math.round(screenW * 0.94f), dp(430));
                initH = Math.min(Math.round(screenH * 0.46f), dp(380));
            }
            String orient = isLandscape ? "land" : "port";
            SharedPreferences sp = getSharedPreferences("kguitar_overlay", MODE_PRIVATE);
            int savedW = sp.getInt("hud_w_" + orient, -1);
            int savedH = sp.getInt("hud_h_" + orient, -1);
            if (savedW >= dp(210) && savedH >= dp(160)) {
                initW = Math.max(dp(210), Math.min(Math.round(screenW * 0.98f), savedW));
                initH = Math.max(dp(160), Math.min(Math.round(screenH * 0.88f), savedH));
            }
            if (isTablet) {
                initX = Math.max(dp(12), screenW - initW - dp(16));
                initY = Math.max(minTopY, screenH - initH - dp(48));
            } else if (isLandscape) {
                initX = Math.max(dp(8), screenW - initW - dp(8));
                initY = Math.max(minTopY, (screenH - initH) / 2);
            } else {
                initX = Math.max(dp(6), (screenW - initW) / 2);
                initY = Math.max(minTopY, screenH - initH - dp(56));
            }
        } else if (slot == 1) {
            initW = Math.min(Math.round(screenW * (isTablet ? 0.44f : 0.64f)), dp(isTablet ? 400 : 320));
            initH = Math.min(Math.round(screenH * (isLandscape && !isTablet ? 0.72f : 0.36f)), dp(310));
            initX = dp(10);
            initY = Math.max(minTopY, dp(48));
        } else if (slot == 2) {
            initW = Math.min(Math.round(screenW * (isTablet ? 0.42f : 0.60f)), dp(360));
            initH = Math.min(Math.round(screenH * 0.36f), dp(310));
            initX = dp(10);
            initY = Math.max(minTopY, screenH - initH - dp(48));
        } else {
            initW = Math.min(Math.round(screenW * 0.66f), dp(340));
            initH = Math.min(Math.round(screenH * 0.34f), dp(280));
            initX = Math.max(dp(8), (screenW - initW) / 2);
            initY = Math.max(minTopY, Math.round(screenH * 0.25f));
        }

        win.hudParams = new WindowManager.LayoutParams(
            initW,
            initH,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        win.hudParams.gravity = Gravity.TOP | Gravity.START;
        win.hudParams.x = initX;
        win.hudParams.y = initY;
        win.hudParams.alpha = win.alpha;

        View.OnTouchListener hudDragListener = new View.OnTouchListener() {
            private float downX, downY;
            private int startX, startY;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getPointerCount() >= 2) return false;
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startX = win.hudParams.x;
                        startY = win.hudParams.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int topSafe = safeTopY();
                        win.hudParams.x = Math.max(-win.hudParams.width / 3, Math.min(screenW - dp(60), Math.round(startX + e.getRawX() - downX)));
                        win.hudParams.y = Math.max(topSafe, Math.min(screenH - dp(72), Math.round(startY + e.getRawY() - downY)));
                        safeUpdate(win.hudRoot, win.hudParams);
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        dodgeAimBox(win.hudRoot, win.hudParams);
                        return true;
                }
                return false;
            }
        };
        topBar.setOnTouchListener(hudDragListener);
        bottomBar.setOnTouchListener(hudDragListener);

        wm.addView(win.hudRoot, win.hudParams);
        wm.addView(win.bubbleRoot, win.bubbleParams);
        windows.add(win);
        setWindowExpanded(win, startExpanded);

        win.webView.loadUrl("https://localhost/?overlay=1&wid=" + win.id + "&tab=" + Uri.encode(tab));
        updateNotification();
    }

    private void removeWindow(OverlayWindow win) {
        windows.remove(win);
        if (win.webView != null) {
            try {
                win.webView.loadUrl("about:blank");
                win.webView.destroy();
            } catch (Exception ignored) {}
            win.webView = null;
        }
        removeQuietly(win.hudRoot);
        removeQuietly(win.bubbleRoot);
        refreshGhostUnlockVisibility();
        if (windows.isEmpty()) {
            stopSelf();
        } else {
            updateNotification();
        }
    }

    private TextView makeBarBtn(String text, String desc) {
        TextView b = new TextView(this);
        b.setText(text);
        b.setContentDescription(desc);
        b.setTextColor(Color.WHITE);
        b.setTextSize(11f);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(7), dp(2), dp(7), dp(2));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#33FFFFFF"));
        bg.setCornerRadius(dp(6));
        b.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMarginStart(dp(3));
        b.setLayoutParams(lp);
        return b;
    }

    private void setWindowExpanded(OverlayWindow w, boolean exp) {
        w.expanded = exp;
        if (w.hudRoot != null) w.hudRoot.setVisibility(exp ? View.VISIBLE : View.GONE);
        if (w.bubbleRoot != null) w.bubbleRoot.setVisibility(exp ? View.GONE : View.VISIBLE);
        if (!exp && w.ghostMode) setWindowGhost(w, false);
        // opening or closing a window can put it on the Aim Box: slide it off once it has its size
        mainHandler.postDelayed(() -> {
            if (w.expanded) dodgeAimBox(w.hudRoot, w.hudParams);
            else dodgeAimBox(w.bubbleRoot, w.bubbleParams);
        }, 160);
        if (w.webView != null) {
            final String js = "window.__kgOverlayVisibility && window.__kgOverlayVisibility(" + (exp ? "true" : "false") + ");";
            try { w.webView.evaluateJavascript(js, null); } catch (Exception ignored) {}
        }
    }

    private void setWindowGhost(OverlayWindow w, boolean on) {
        w.ghostMode = on;
        if (w.hudParams == null || w.hudRoot == null) return;
        if (on) {
            w.hudParams.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            w.hudParams.alpha = Math.min(w.alpha, 0.58f);
            if (w.hudGhostBtn != null) w.hudGhostBtn.setTextColor(Color.parseColor("#FFD35C"));
        } else {
            w.hudParams.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
            w.hudParams.alpha = w.alpha;
            if (w.hudGhostBtn != null) w.hudGhostBtn.setTextColor(Color.WHITE);
        }
        safeUpdate(w.hudRoot, w.hudParams);
        refreshGhostUnlockVisibility();
    }

    private void refreshGhostUnlockVisibility() {
        if (ghostUnlockPill == null) return;
        boolean anyGhost = false;
        for (OverlayWindow w : windows) {
            if (w.ghostMode && w.expanded) { anyGhost = true; break; }
        }
        ghostUnlockPill.setVisibility(anyGhost ? View.VISIBLE : View.GONE);
    }

    private void setWindowOpacity(OverlayWindow w, float alpha) {
        w.alpha = Math.max(0.25f, Math.min(1f, alpha));
        if (w.hudParams != null && w.hudRoot != null) {
            w.hudParams.alpha = w.ghostMode ? Math.min(w.alpha, 0.58f) : w.alpha;
            safeUpdate(w.hudRoot, w.hudParams);
        }
    }

    private void setWindowFocusable(OverlayWindow w, boolean focusable) {
        if (w.hudParams == null || w.hudRoot == null || w.ghostMode) return;
        if (focusable) w.hudParams.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        else w.hudParams.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        safeUpdate(w.hudRoot, w.hudParams);
    }

    private String formatPillText(OverlayWindow w) {
        String prefix = tabShortTitle(w.tab);
        return lastChordLabel.isEmpty() ? prefix : prefix + " · " + lastChordLabel.split("·")[0].trim();
    }

    private void setAllChordLabels(String text) {
        final String clean = text == null ? "" : text.trim();
        lastChordLabel = clean;
        mainHandler.post(() -> {
            for (OverlayWindow w : windows) {
                if (w.hudChordLabel != null) w.hudChordLabel.setText(clean);
                if (w.bubbleLabel != null) w.bubbleLabel.setText(formatPillText(w));
            }
        });
    }

    private void setWindowTabLabel(OverlayWindow w, String tab) {
        if (tab == null || tab.isEmpty()) return;
        w.tab = tab;
        mainHandler.post(() -> {
            if (w.hudTitleLabel != null) w.hudTitleLabel.setText("⠿ " + tabShortTitle(tab));
            if (w.bubbleLabel != null) w.bubbleLabel.setText(formatPillText(w));
        });
    }

    // ── The "no-cover zone": KGuitar's windows never sit on the locked Aim Box (the tab under a window can't be seen:
    // Android's screen capture records the window, not what's behind it). A window dropped on it slides just above or
    // below it, whichever is nearer and has room.

    private Rect aimScreenRect() {
        if (!hasAimBox) return null;
        return new Rect(Math.round(aimRx * screenW), Math.round(aimRy * screenH),
            Math.round((aimRx + aimRw) * screenW), Math.round((aimRy + aimRh) * screenH));
    }

    private void dodgeAllWindows() {
        for (OverlayWindow w : new ArrayList<>(windows)) {
            if (w.expanded) dodgeAimBox(w.hudRoot, w.hudParams);
            else dodgeAimBox(w.bubbleRoot, w.bubbleParams);
        }
    }

    private void dodgeAimBox(View root, WindowManager.LayoutParams lp) {
        Rect a = aimScreenRect();
        if (a == null || root == null || lp == null || !root.isAttachedToWindow()) return;
        int w = root.getWidth() > 0 ? root.getWidth() : Math.max(0, lp.width);
        int h = root.getHeight() > 0 ? root.getHeight() : Math.max(0, lp.height);
        if (w <= 0 || h <= 0) return;
        int[] loc = new int[2];
        root.getLocationOnScreen(loc);
        int left = loc[0], top = loc[1];
        if (left + w <= a.left || left >= a.right || top + h <= a.top || top >= a.bottom) return;
        int margin = dp(6);
        int topSafe = safeTopY();
        // lp.y and the screen position differ by a fixed amount (status bar etc.): move by the difference
        int aboveTop = a.top - h - margin;
        int belowTop = a.bottom + margin;
        boolean aboveFits = aboveTop >= topSafe;
        boolean belowFits = belowTop + h <= screenH - dp(8);
        int targetTop;
        if (aboveFits && belowFits) targetTop = Math.abs(top - aboveTop) <= Math.abs(top - belowTop) ? aboveTop : belowTop;
        else if (belowFits) targetTop = belowTop;
        else if (aboveFits) targetTop = aboveTop;
        else {
            // no room above or below for a window this tall: notifyCovered lets the app say so
            notifyAimCovered(true);
            return;
        }
        final int fromY = lp.y;
        final int toY = lp.y + (targetTop - top);
        android.animation.ValueAnimator anim = android.animation.ValueAnimator.ofInt(fromY, toY);
        anim.setDuration(180);
        anim.addUpdateListener(va -> {
            lp.y = (int) va.getAnimatedValue();
            safeUpdate(root, lp);
        });
        anim.start();
        notifyAimCovered(false);
    }

    private void notifyAimCovered(boolean covered) {
        postToWebViews("window.__kgAimCovered&&window.__kgAimCovered(" + (covered ? "true" : "false") + ")");
    }

    private void safeUpdate(View v, WindowManager.LayoutParams lp) {
        if (wm != null && v != null && v.isAttachedToWindow()) {
            try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
        }
    }

    private void openMainApp(String route) {
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (route != null && !route.isEmpty()) {
            i.putExtra("kg_route", route);
            OverlayPlugin.setPendingRoute(route);
        }
        for (OverlayWindow w : windows) setWindowExpanded(w, false);
        startActivity(i);
    }

    private void refreshScreenBounds() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        int physW = dm.widthPixels;
        int physH = dm.heightPixels;
        if (wm != null && Build.VERSION.SDK_INT >= 30) {
            Rect b = wm.getCurrentWindowMetrics().getBounds();
            if (b.width() > 0 && b.height() > 0) {
                physW = b.width();
                physH = b.height();
            }
        }
        screenW = Math.max(320, physW);
        screenH = Math.max(320, physH);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        refreshScreenBounds();
        final int topSafe = safeTopY();
        for (OverlayWindow w : windows) {
            if (w.hudParams != null && w.hudRoot != null) {
                w.hudParams.width = Math.max(dp(210), Math.min(w.hudParams.width, Math.round(screenW * 0.95f)));
                w.hudParams.height = Math.max(dp(150), Math.min(w.hudParams.height, Math.round(screenH * 0.86f)));
                w.hudParams.x = Math.max(0, Math.min(Math.max(0, screenW - w.hudParams.width), w.hudParams.x));
                w.hudParams.y = Math.max(topSafe, Math.min(Math.max(topSafe, screenH - w.hudParams.height - dp(12)), w.hudParams.y));
                safeUpdate(w.hudRoot, w.hudParams);
            }
            if (w.bubbleParams != null && w.bubbleRoot != null) {
                w.bubbleParams.x = Math.max(dp(6), Math.min(screenW - dp(64), w.bubbleParams.x));
                w.bubbleParams.y = Math.max(topSafe, Math.min(screenH - dp(72), w.bubbleParams.y));
                safeUpdate(w.bubbleRoot, w.bubbleParams);
            }
        }
        if (aimBoxRoot != null && aimBoxParams != null) {
            aimBoxParams.width = Math.max(dp(120), Math.min(aimBoxParams.width, Math.round(screenW * 0.96f)));
            aimBoxParams.height = Math.max(dp(64), Math.min(aimBoxParams.height, Math.round(screenH * 0.72f)));
            aimBoxParams.x = Math.max(0, Math.min(Math.max(0, screenW - aimBoxParams.width), aimBoxParams.x));
            aimBoxParams.y = Math.max(topSafe, Math.min(Math.max(topSafe, screenH - aimBoxParams.height), aimBoxParams.y));
            safeUpdate(aimBoxRoot, aimBoxParams);
        }
        // Keep Tab Eye VirtualDisplay matched to new landscape/portrait orientation so YouTube tabs stay sharp!
        if (visionRunning && visionDisplay != null && visionHandler != null) {
            final int dpi = getResources().getDisplayMetrics().densityDpi;
            final float k = Math.min(1f, 1920f / Math.max(screenW, screenH));
            final int nw = Math.max(320, Math.round(screenW * k) & ~1);
            final int nh = Math.max(320, Math.round(screenH * k) & ~1);
            if (nw != visionW || nh != visionH) {
                visionHandler.post(() -> {
                    try {
                        ImageReader oldReader = visionReader;
                        visionW = nw;
                        visionH = nh;
                        visionReader = ImageReader.newInstance(visionW, visionH, PixelFormat.RGBA_8888, 2);
                        visionDisplay.resize(visionW, visionH, dpi);
                        visionDisplay.setSurface(visionReader.getSurface());
                        lastVisionHash = 0L;
                        if (oldReader != null) oldReader.close();
                    } catch (Exception ignored) {}
                });
            }
        }
    }

    private void requestInternalAudio() {
        if (Build.VERSION.SDK_INT < 29) {
            notifyInternalAudioState(false, "App audio capture needs Android 10+.");
            return;
        }
        if (internalAudioRunning) {
            notifyInternalAudioState(true, "");
            return;
        }
        pendingWantAudio = true;
        if (internalProjection != null) {
            startInternalAudioOnProjection();
            return;
        }
        launchProjectionConsent();
    }

    private void requestTabVision() {
        if (Build.VERSION.SDK_INT < 29) {
            notifyTabVisionState(false, "Live Tab Eye needs Android 10+.");
            return;
        }
        if (visionRunning) {
            notifyTabVisionState(true, "");
            return;
        }
        pendingWantVision = true;
        pendingWantAudio = true;
        if (internalProjection != null) {
            if (!internalAudioRunning) startInternalAudioOnProjection();
            startTabVisionOnProjection();
            return;
        }
        launchProjectionConsent();
    }

    private void launchProjectionConsent() {
        try {
            Intent i = new Intent(this, OverlayCaptureActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            notifyInternalAudioState(false, "Could not open capture permission.");
            notifyTabVisionState(false, "Could not open screen capture permission.");
        }
    }

    private void handleProjectionResult(int resultCode, Intent data) {
        if (Build.VERSION.SDK_INT < 29 || resultCode != android.app.Activity.RESULT_OK || data == null) {
            boolean wantedVis = pendingWantVision;
            pendingWantAudio = false;
            pendingWantVision = false;
            notifyInternalAudioState(false, "Permission cancelled — using microphone instead.");
            if (wantedVis) notifyTabVisionState(false, "Screen capture cancelled.");
            return;
        }
        mainHandler.post(() -> startProjectionWithConsent(resultCode, data));
    }

    private void startProjectionWithConsent(int resultCode, Intent data) {
        if (Build.VERSION.SDK_INT < 29) return;
        boolean wantAud = pendingWantAudio;
        boolean wantVis = pendingWantVision;
        stopAllProjection();
        try {
            // Android 14+ requires foreground service type to include MEDIA_PROJECTION before getMediaProjection()
            Notification notif = buildNotification();
            boolean hasMic = ContextCompat.checkSelfPermission(this, android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            if (Build.VERSION.SDK_INT >= 34) {
                int fgsType = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
                if (hasMic) fgsType |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                startForeground(NOTIF_ID, notif, fgsType);
            } else {
                int fgsType = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
                if (hasMic) fgsType |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                startForeground(NOTIF_ID, notif, fgsType);
            }

            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) {
                notifyInternalAudioState(false, "MediaProjection unavailable.");
                if (wantVis) notifyTabVisionState(false, "Screen capture unavailable.");
                return;
            }
            internalProjection = mpm.getMediaProjection(resultCode, data);
            if (internalProjection == null) {
                notifyInternalAudioState(false, "Capture refused.");
                if (wantVis) notifyTabVisionState(false, "Screen capture refused.");
                return;
            }
            internalProjection.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() { mainHandler.post(() -> stopAllProjection()); }
            }, mainHandler);

            if (wantAud) startInternalAudioOnProjection();
            if (wantVis) startTabVisionOnProjection();
        } catch (Exception e) {
            stopAllProjection();
            notifyInternalAudioState(false, "Capture blocked (" + e.getMessage() + ") — using mic.");
            if (wantVis) notifyTabVisionState(false, "Screen capture blocked (" + e.getMessage() + ").");
        }
    }

    private void startInternalAudioOnProjection() {
        if (Build.VERSION.SDK_INT < 29 || internalProjection == null || internalAudioRunning) return;
        try {
            final int sr = 16000;
            AudioPlaybackCaptureConfiguration cfg = new AudioPlaybackCaptureConfiguration.Builder(internalProjection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build();
            AudioFormat fmt = new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(sr)
                .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
                .build();
            int minBuf = AudioRecord.getMinBufferSize(sr, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            int bufBytes = Math.max(minBuf * 2, 4096 * 2);
            internalAudio = new AudioRecord.Builder()
                .setAudioFormat(fmt)
                .setBufferSizeInBytes(bufBytes)
                .setAudioPlaybackCaptureConfig(cfg)
                .build();
            if (internalAudio.getState() != AudioRecord.STATE_INITIALIZED) {
                stopInternalAudioOnly();
                notifyInternalAudioState(false, "Could not start app audio capture.");
                return;
            }
            internalAudio.startRecording();
            internalAudioRunning = true;
            notifyInternalAudioState(true, "");

            internalAudioThread = new Thread(() -> {
                byte[] chunk = new byte[4096]; // 2048 Int16 samples (~128 ms @ 16 kHz)
                int silentChunks = 0;
                boolean alertedSilent = false;
                while (internalAudioRunning && internalAudio != null) {
                    int n = 0;
                    try {
                        n = internalAudio.read(chunk, 0, chunk.length);
                    } catch (Exception e) {
                        break;
                    }
                    if (n >= 2048) {
                        int maxAbs = 0;
                        for (int i = 0; i + 1 < n; i += 8) {
                            int lo = chunk[i] & 0xFF;
                            int hi = chunk[i + 1];
                            int sample = (hi << 8) | lo;
                            int a = sample < 0 ? -sample : sample;
                            if (a > maxAbs) maxAbs = a;
                        }
                        if (maxAbs < 12) {
                            silentChunks++;
                            if (silentChunks == 18 && !alertedSilent) {
                                alertedSilent = true;
                                mainHandler.post(() -> {
                                    for (OverlayWindow w : windows) {
                                        if (w.webView != null) {
                                            w.webView.evaluateJavascript("window.__kgInternalAudioSilent&&window.__kgInternalAudioSilent()", null);
                                        }
                                    }
                                });
                            }
                            continue;
                        }
                        silentChunks = 0;
                        final String b64 = Base64.encodeToString(chunk, 0, n, Base64.NO_WRAP);
                        mainHandler.post(() -> {
                            for (OverlayWindow w : windows) {
                                if (w.webView != null) {
                                    w.webView.evaluateJavascript("window.__kgInternalAudioPcm&&window.__kgInternalAudioPcm('" + b64 + "',16000)", null);
                                }
                            }
                        });
                    }
                }
            }, "kguitar-ov-audio");
            internalAudioThread.start();
        } catch (Exception e) {
            stopInternalAudioOnly();
            notifyInternalAudioState(false, "App audio blocked (" + e.getMessage() + ") — using mic.");
        }
    }

    private void startTabVisionOnProjection() {
        if (Build.VERSION.SDK_INT < 29 || internalProjection == null || visionRunning) return;
        try {
            DisplayMetrics dm = getResources().getDisplayMetrics();
            int physW = dm.widthPixels;
            int physH = dm.heightPixels;
            if (wm != null && Build.VERSION.SDK_INT >= 30) {
                Rect b = wm.getCurrentWindowMetrics().getBounds();
                physW = b.width();
                physH = b.height();
            }
            screenW = Math.max(320, physW);
            screenH = Math.max(320, physH);
            // Keep native/high resolution up to 1920px longest side BEFORE cropping Aim Box so tiny YouTube digits stay crisp!
            float k = Math.min(1f, 1920f / Math.max(screenW, screenH));
            visionW = Math.max(320, Math.round(screenW * k) & ~1);
            visionH = Math.max(320, Math.round(screenH * k) & ~1);

            visionThread = new HandlerThread("kguitar-ov-vision");
            visionThread.start();
            visionHandler = new Handler(visionThread.getLooper());
            visionReader = ImageReader.newInstance(visionW, visionH, PixelFormat.RGBA_8888, 2);
            visionDisplay = internalProjection.createVirtualDisplay(
                "kguitar-ov-tab",
                visionW,
                visionH,
                dm.densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                visionReader.getSurface(),
                null,
                visionHandler
            );
            visionRunning = true;
            awaitingAck = false;
            notifyTabVisionState(true, "");
            visionHandler.postDelayed(visionTick, 350);
        } catch (Exception e) {
            stopTabVisionOnly();
            notifyTabVisionState(false, "Tab Eye error: " + e.getMessage());
        }
    }

    private long lastVisionHash = 0L;

    // ── Tab Eye snapshots ──
    // Every snapshot goes to the app right away (it measures scrolling and where "now" is from it). Google's reader
    // (ML Kit) works on the side, on its own thread: when it's free it takes the snapshot just sent and returns its
    // digits for that snapshot later (__kgScreenTabDigits), so snapshots never wait for it.
    private final ExecutorService mlExec = Executors.newSingleThreadExecutor();
    private final AtomicBoolean mlBusy = new AtomicBoolean(false);
    private TabCrnnNative tabCrnn;
    /** flow control: the app says when it has finished a snapshot (frameDone), so snapshots never pile up */
    private volatile boolean awaitingAck = false;
    private volatile long sentAt = 0L;
    /** Google's reader (ML Kit): switched off by the app while the trained reader is doing the reading */
    private volatile boolean mlKitOn = true;
    private long visionSeq = 0;
    /** KGuitar's own windows on the real screen (refreshed on the UI thread each snapshot). */
    private volatile List<Rect> ownRects = new ArrayList<>();

    private void refreshOwnRects() {
        mainHandler.post(() -> {
            List<Rect> out = new ArrayList<>();
            int[] loc = new int[2];
            for (OverlayWindow w : new ArrayList<>(windows)) {
                View v = w.expanded ? w.hudRoot : w.bubbleRoot;
                if (v == null || !v.isAttachedToWindow() || v.getWidth() <= 0) continue;
                v.getLocationOnScreen(loc);
                out.add(new Rect(loc[0] - 4, loc[1] - 4, loc[0] + v.getWidth() + 4, loc[1] + v.getHeight() + 4));
            }
            ownRects = out;
        });
    }

    /** The middle brightness colour of a picture (its background, for a tab): used to paint KGuitar's windows out. */
    private static int backgroundColor(Bitmap bmp) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        int[] px = new int[81];
        int n = 0;
        for (int gy = 1; gy <= 9; gy++) for (int gx = 1; gx <= 9; gx++) {
            px[n++] = bmp.getPixel(Math.min(w - 1, gx * w / 10), Math.min(h - 1, gy * h / 10));
        }
        Integer[] idx = new Integer[n];
        for (int i = 0; i < n; i++) idx[i] = px[i];
        java.util.Arrays.sort(idx, (p1, p2) -> Integer.compare(
            (Color.red(p1) * 299 + Color.green(p1) * 587 + Color.blue(p1) * 114),
            (Color.red(p2) * 299 + Color.green(p2) * 587 + Color.blue(p2) * 114)));
        return idx[n / 2];
    }

    /** Every pixel counts (a thin cursor line moving a few pixels is a change; a paused video is exactly the same). */
    private static long pixelHash(Bitmap bmp) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        int step = w * h > 600000 ? 2 : 1;
        int[] row = new int[w];
        long hash = 1125899906842597L;
        for (int y = 0; y < h; y += step) {
            bmp.getPixels(row, 0, w, 0, y, w, 1);
            for (int x = 0; x < w; x += step) hash = hash * 31L + (row[x] & 0x00F0F0F0);
        }
        return hash;
    }

    private void postToWebViews(String js) {
        mainHandler.post(() -> {
            for (OverlayWindow w : windows) {
                if (w.webView != null) w.webView.evaluateJavascript(js, null);
            }
        });
    }

    private final Runnable visionTick = new Runnable() {
        @Override
        public void run() {
            if (!visionRunning || visionReader == null) return;
            // Don't scan while user is actively positioning the cyan Aim Box (avoids reading the Aim Box itself!)
            if (aimBoxRoot != null) {
                if (visionRunning && visionHandler != null) visionHandler.postDelayed(this, 350);
                return;
            }
            // the app is still busy with the last snapshot: wait (never more than 1.2 s, in case an answer got lost)
            if (awaitingAck && System.currentTimeMillis() - sentAt < 1200) {
                if (visionRunning && visionHandler != null) visionHandler.postDelayed(this, 30);
                return;
            }
            refreshOwnRects();
            Image img = null;
            int nextDelayMs = 110;
            try {
                img = visionReader.acquireLatestImage();
                if (img != null) {
                    final long capMs = System.currentTimeMillis();
                    Image.Plane p = img.getPlanes()[0];
                    ByteBuffer buf = p.getBuffer();
                    int pixelStride = p.getPixelStride();
                    int rowStride = p.getRowStride();
                    int padded = Math.max(visionW, rowStride / Math.max(1, pixelStride));
                    Bitmap full = Bitmap.createBitmap(padded, visionH, Bitmap.Config.ARGB_8888);
                    full.copyPixelsFromBuffer(buf);

                    Bitmap outBmp;
                    final boolean usedAim = hasAimBox;
                    int cx = 0, cy = 0;
                    if (usedAim) {
                        cx = Math.max(0, Math.min(visionW - 16, Math.round(aimRx * visionW)));
                        cy = Math.max(0, Math.min(visionH - 16, Math.round(aimRy * visionH)));
                        int cw = Math.max(16, Math.min(visionW - cx, Math.round(aimRw * visionW)));
                        int ch = Math.max(16, Math.min(visionH - cy, Math.round(aimRh * visionH)));
                        outBmp = Bitmap.createBitmap(full, cx, cy, cw, ch);
                    } else {
                        outBmp = Bitmap.createBitmap(full, 0, 0, Math.min(visionW, padded), visionH);
                    }
                    full.recycle();
                    if (!outBmp.isMutable()) {
                        Bitmap m = outBmp.copy(Bitmap.Config.ARGB_8888, true);
                        outBmp.recycle();
                        outBmp = m;
                    }

                    // Paint KGuitar's own windows out of the picture (Aim Box too!) with the tab's own background colour,
                    // BEFORE anything reads it: KGuitar never reads its own fretboard or numbers as the tab.
                    float kx = (float) visionW / Math.max(1, screenW);
                    float ky = (float) visionH / Math.max(1, screenH);
                    List<int[]> masks = new ArrayList<>();
                    List<Rect> own = ownRects;
                    if (!own.isEmpty()) {
                        Canvas canvas = new Canvas(outBmp);
                        Paint maskPaint = new Paint();
                        maskPaint.setColor(backgroundColor(outBmp));
                        for (Rect r : own) {
                            int l = Math.max(0, Math.round(r.left * kx) - cx);
                            int t = Math.max(0, Math.round(r.top * ky) - cy);
                            int rr = Math.min(outBmp.getWidth(), Math.round(r.right * kx) - cx);
                            int bb = Math.min(outBmp.getHeight(), Math.round(r.bottom * ky) - cy);
                            if (rr <= l || bb <= t) continue;
                            canvas.drawRect(l, t, rr, bb, maskPaint);
                            masks.add(new int[] { l, t, rr, bb });
                        }
                    }

                    // Keep Aim Box crops extra sharp (up to 1200px wide); full-screen capped at 1080px
                    int maxSendW = usedAim ? 1200 : 1080;
                    Bitmap sendBmp = outBmp;
                    float sendK = 1f;
                    if (outBmp.getWidth() > maxSendW) {
                        sendK = (float) maxSendW / outBmp.getWidth();
                        int nh = Math.max(16, Math.round(outBmp.getHeight() * sendK));
                        sendBmp = Bitmap.createScaledBitmap(outBmp, maxSendW, nh, true);
                        outBmp.recycle();
                    }
                    StringBuilder mj = new StringBuilder("[");
                    for (int i = 0; i < masks.size(); i++) {
                        int[] m = masks.get(i);
                        if (i > 0) mj.append(',');
                        mj.append('[').append(Math.round(m[0] * sendK)).append(',').append(Math.round(m[1] * sendK)).append(',')
                          .append(Math.round(m[2] * sendK)).append(',').append(Math.round(m[3] * sendK)).append(']');
                    }
                    mj.append(']');
                    final String masksJson = mj.toString();

                    long hNow = pixelHash(sendBmp);
                    if (hNow == lastVisionHash) {
                        // exactly the same picture: tell the app (a moving tab that stops moving = paused video)
                        sendBmp.recycle();
                        nextDelayMs = 200;
                        postToWebViews("window.__kgScreenTabSame&&window.__kgScreenTabSame(" + capMs + ")");
                    } else {
                        lastVisionHash = hNow;
                        final int sw = sendBmp.getWidth();
                        final int sh = sendBmp.getHeight();
                        final long seq = ++visionSeq;
                        final boolean runMl = mlKitOn && mlBusy.compareAndSet(false, true);
                        final Bitmap mlCopy = runMl ? sendBmp.copy(Bitmap.Config.ARGB_8888, false) : null;
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        // Aim Box crops use lossless PNG so 1px grey tab lines & tiny digits never suffer JPEG DCT ringing!
                        if (usedAim && sw * sh <= 550000) {
                            sendBmp.compress(Bitmap.CompressFormat.PNG, 100, baos);
                        } else {
                            sendBmp.compress(Bitmap.CompressFormat.JPEG, 90, baos);
                        }
                        sendBmp.recycle();
                        final String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                        awaitingAck = true;
                        sentAt = System.currentTimeMillis();
                        postToWebViews("window.__kgScreenTabFrame&&window.__kgScreenTabFrame('" + b64 + "'," + sw + "," + sh + ","
                            + (usedAim ? "true" : "false") + ",'[]','" + masksJson + "'," + capMs + "," + seq + "," + (runMl ? "true" : "false") + ")");
                        if (runMl && mlCopy != null) {
                            mlExec.execute(() -> {
                                String digits = "[]";
                                try {
                                    digits = extractTabDigitsJson(mlCopy, usedAim);
                                } catch (Exception ignored) {
                                } finally {
                                    mlCopy.recycle();
                                    mlBusy.set(false);
                                }
                                postToWebViews("window.__kgScreenTabDigits&&window.__kgScreenTabDigits(" + seq + ",'" + digits + "')");
                            });
                        } else if (runMl) {
                            mlBusy.set(false);
                        }
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (img != null) {
                    try { img.close(); } catch (Exception ignored) {}
                }
            }
            if (visionRunning && visionHandler != null) {
                visionHandler.postDelayed(this, nextDelayMs);
            }
        }
    };

    private TextRecognizer mlRecognizer;

    /**
     * Prepare a crisp black-text-on-white-paper copy of a tab strip for ML Kit:
     *   1. Normalizes dark-mode tabs (white/yellow/green digits on black) to black-on-white.
     *   2. Darkens high-saturation glowing/colored active frets on light paper so ML Kit doesn't drop them.
     *   3. Gently attenuates thin continuous horizontal staff lines EXCEPT where vertical digit strokes cross,
     *      turning "---0---2---3---" into crisp "   0   2   3   " so ML Kit stops confusing 0/8/O!
     */
    private static Bitmap preprocessForTabOcr(Bitmap src, int lineSpan) {
        int w = src.getWidth(), h = src.getHeight();
        int[] px = new int[w * h];
        src.getPixels(px, 0, w, 0, 0, w, h);

        // Estimate background luminance & saturation median
        int[] lumaHist = new int[64];
        int total = 0;
        for (int i = 0; i < px.length; i += 7) {
            int c = px[i];
            int lum = (77 * ((c >> 16) & 0xFF) + 150 * ((c >> 8) & 0xFF) + 29 * (c & 0xFF)) >> 8;
            lumaHist[lum >> 2]++;
            total++;
        }
        int bgBin = 60, acc = 0;
        for (int b = 0; b < 64; b++) {
            acc += lumaHist[b];
            if (acc >= total / 2) { bgBin = b; break; }
        }
        boolean isDarkBg = (bgBin << 2) < 118;

        int[] gray = new int[w * h];
        for (int i = 0; i < px.length; i++) {
            int c = px[i];
            int r = (c >> 16) & 0xFF;
            int g = (c >> 8) & 0xFF;
            int b = c & 0xFF;
            int lum = (77 * r + 150 * g + 29 * b) >> 8;
            int mx = Math.max(r, Math.max(g, b));
            int mn = Math.min(r, Math.min(g, b));
            int sat = mx >= 60 ? (mx - mn) : 0;
            int v = isDarkBg ? (255 - lum) : lum;
            // Vivid colored active frets (yellow/orange/cyan/green) pop as dark ink on white!
            if (sat >= 85) {
                v = Math.min(v, Math.max(20, 210 - sat));
            }
            gray[i] = v;
        }

        // Lighten pure horizontal staff-line pixels that have white paper above & below (preserve crossing digit strokes!)
        int span = Math.max(2, Math.min(5, lineSpan));
        boolean[] isLineRow = new boolean[h];
        for (int y = span; y < h - span; y++) {
            int rowOff = y * w;
            int ridgeCount = 0;
            for (int x = 0; x < w; x += 2) {
                int v = gray[rowOff + x];
                int up = gray[(y - span) * w + x];
                int dn = gray[(y + span) * w + x];
                if (Math.min(up, dn) - v >= 12) ridgeCount++;
            }
            if (ridgeCount * 2 > w * 0.32f) {
                isLineRow[y] = true;
            }
        }
        for (int y = span; y < h - span; y++) {
            if (!isLineRow[y]) continue;
            int rowOff = y * w;
            for (int x = 0; x < w; x++) {
                int up = gray[(y - span) * w + x];
                int dn = gray[(y + span) * w + x];
                // If paper-bright both just above and just below the line band, this pixel is bare staff line
                if (up > 195 && dn > 195) {
                    gray[rowOff + x] = 248;
                }
            }
        }

        // Mild contrast stretch so anti-aliased video fonts look sharp & crisp to ML Kit
        int[] outPx = new int[w * h];
        for (int i = 0; i < gray.length; i++) {
            int v = gray[i];
            v = Math.max(0, Math.min(255, Math.round((v - 32) * 1.24f)));
            outPx[i] = 0xFF000000 | (v << 16) | (v << 8) | v;
        }
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        out.setPixels(outPx, 0, w, 0, 0, w, h);
        return out;
    }

    /** Map unambiguous single-symbol tab OCR confusions (only outside alphabetic words; never map '|' barlines!). */
    private static int parseTabDigitChar(char ch, boolean allowSubst) {
        if (ch >= '0' && ch <= '9') return ch - '0';
        if (!allowSubst) return -1;
        if (ch == 'O' || ch == 'o') return 0;
        if (ch == 'I' || ch == 'l') return 1;
        if (ch == 'Z' || ch == 'z') return 2;
        if (ch == 'S' || ch == 's') return 5;
        return -1;
    }

    /** True when an ML Kit token is clearly a word/chord label ("TAB", "Intro", "Verse", "Am7") rather than tab frets. */
    private static boolean isAlphabeticWord(String txt) {
        if (txt == null || txt.isEmpty()) return false;
        int letters = 0, digits = 0;
        for (int i = 0; i < txt.length(); i++) {
            char c = txt.charAt(i);
            if (Character.isDigit(c)) digits++;
            else if (Character.isLetter(c)) letters++;
        }
        if (letters >= 3 && digits == 0) return true;
        // Skip "TAB", "CAPO", chord names like "Am", "Em", "Cmaj7" (starts with A-G followed by m/maj/dim/aug/# /b)
        if (txt.length() >= 2 && "ABCDEFG".indexOf(txt.charAt(0)) >= 0) {
            char c1 = txt.charAt(1);
            if (c1 == 'm' || c1 == '#' || c1 == 'b' || c1 == 'M') return true;
        }
        return false;
    }

    /**
     * 100% Offline on-device Google ML Kit neural OCR for guitar tab fret digits (0..24).
     * Upscales small tab crops 2x–3x, normalizes dark/colored tabs to crisp black-on-white,
     * suppresses bare horizontal staff lines, and emits `[cx,cy,fret,bw,bh]` in `bmp` coordinates!
     */
    private String extractTabDigitsJson(Bitmap bmp, boolean isAimCrop) {
        Bitmap scaled = null;
        Bitmap proc = null;
        try {
            if (mlRecognizer == null) {
                mlRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            }
            float mlScale = 1f;
            if (isAimCrop || bmp.getHeight() < 340) {
                float targetScale = Math.max(1f, Math.min(3f, 360f / Math.max(40, bmp.getHeight())));
                float maxScaleW = 1800f / Math.max(1, bmp.getWidth());
                mlScale = Math.max(1f, Math.min(targetScale, maxScaleW));
            }
            Bitmap work = bmp;
            if (mlScale > 1.15f) {
                int mw = Math.max(16, Math.round(bmp.getWidth() * mlScale));
                int mh = Math.max(16, Math.round(bmp.getHeight() * mlScale));
                scaled = Bitmap.createScaledBitmap(bmp, mw, mh, true);
                work = scaled;
            }
            proc = preprocessForTabOcr(work, Math.max(2, Math.round(mlScale * 1.4f)));
            InputImage input = InputImage.fromBitmap(proc, 0);
            Text result = Tasks.await(mlRecognizer.process(input), 420, TimeUnit.MILLISECONDS);
            if (result == null) return "[]";

            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            for (Text.TextBlock block : result.getTextBlocks()) {
                for (Text.Line line : block.getLines()) {
                    for (Text.Element el : line.getElements()) {
                        String elTxt = el.getText();
                        if (isAlphabeticWord(elTxt)) continue;
                        boolean allowSubst = elTxt != null && (elTxt.length() <= 2 || elTxt.matches(".*[0-9\\-/hpb~\\\\].*"));
                        List<Text.Symbol> syms = el.getSymbols();
                        if (syms != null && !syms.isEmpty()) {
                            int i = 0;
                            while (i < syms.size()) {
                                Text.Symbol s1 = syms.get(i);
                                String t1 = s1.getText();
                                Rect r1 = s1.getBoundingBox();
                                int d1 = (t1 != null && t1.length() == 1) ? parseTabDigitChar(t1.charAt(0), allowSubst) : -1;
                                if (d1 >= 0 && r1 != null) {
                                    int fret = d1;
                                    int cx = r1.centerX();
                                    int cy = r1.centerY();
                                    int bw = r1.width();
                                    int bh = r1.height();
                                    // Check if next symbol is a tightly adjacent second digit (e.g. 10..24)
                                    if (i + 1 < syms.size() && (fret == 1 || fret == 2)) {
                                        Text.Symbol s2 = syms.get(i + 1);
                                        String t2 = s2.getText();
                                        Rect r2 = s2.getBoundingBox();
                                        int d2 = (t2 != null && t2.length() == 1) ? parseTabDigitChar(t2.charAt(0), allowSubst) : -1;
                                        if (d2 >= 0 && r2 != null) {
                                            int two = fret * 10 + d2;
                                            int gap = r2.left - r1.right;
                                            int maxGap = Math.max(4, Math.round(Math.max(r1.width(), r2.width()) * 0.85f));
                                            int yDiff = Math.abs(r2.centerY() - r1.centerY());
                                            if (two <= 24 && gap >= -4 && gap <= maxGap && yDiff <= Math.max(6, r1.height() / 2)) {
                                                fret = two;
                                                cx = (r1.left + r2.right) / 2;
                                                cy = (r1.centerY() + r2.centerY()) / 2;
                                                bw = Math.max(1, r2.right - r1.left);
                                                bh = Math.max(r1.height(), r2.height());
                                                i++;
                                            }
                                        }
                                    }
                                    if (!first) sb.append(',');
                                    sb.append('[')
                                      .append(Math.round(cx / mlScale)).append(',')
                                      .append(Math.round(cy / mlScale)).append(',')
                                      .append(fret).append(',')
                                      .append(Math.max(1, Math.round(bw / mlScale))).append(',')
                                      .append(Math.max(1, Math.round(bh / mlScale)))
                                      .append(']');
                                    first = false;
                                }
                                i++;
                            }
                        } else if (elTxt != null) {
                            Rect box = el.getBoundingBox();
                            if (box != null) {
                                String clean = elTxt.trim();
                                int fret = -1;
                                if (clean.matches("\\d{1,2}")) {
                                    fret = Integer.parseInt(clean);
                                } else if (clean.length() == 1) {
                                    fret = parseTabDigitChar(clean.charAt(0), true);
                                }
                                if (fret >= 0 && fret <= 24) {
                                    if (!first) sb.append(',');
                                    sb.append('[')
                                      .append(Math.round(box.centerX() / mlScale)).append(',')
                                      .append(Math.round(box.centerY() / mlScale)).append(',')
                                      .append(fret).append(',')
                                      .append(Math.max(1, Math.round(box.width() / mlScale))).append(',')
                                      .append(Math.max(1, Math.round(box.height() / mlScale)))
                                      .append(']');
                                    first = false;
                                }
                            }
                        }
                    }
                }
            }
            sb.append(']');
            return sb.toString();
        } catch (Exception ignored) {
            return "[]";
        } finally {
            if (proc != null) proc.recycle();
            if (scaled != null) scaled.recycle();
        }
    }

    private void stopInternalAudioOnly() {
        boolean was = internalAudioRunning;
        internalAudioRunning = false;
        if (internalAudio != null) {
            try { internalAudio.stop(); } catch (Exception ignored) {}
            try { internalAudio.release(); } catch (Exception ignored) {}
            internalAudio = null;
        }
        internalAudioThread = null;
        if (was) notifyInternalAudioState(false, "");
    }

    private void stopTabVisionOnly() {
        boolean was = visionRunning;
        visionRunning = false;
        if (visionHandler != null) visionHandler.removeCallbacks(visionTick);
        if (visionDisplay != null) {
            try { visionDisplay.release(); } catch (Exception ignored) {}
            visionDisplay = null;
        }
        if (visionReader != null) {
            try { visionReader.close(); } catch (Exception ignored) {}
            visionReader = null;
        }
        if (mlRecognizer != null) {
            try { mlRecognizer.close(); } catch (Exception ignored) {}
            mlRecognizer = null;
        }
        if (visionThread != null) {
            try { visionThread.quitSafely(); } catch (Exception ignored) {}
            visionThread = null;
        }
        visionHandler = null;
        if (was) notifyTabVisionState(false, "");
    }

    private void stopInternalAudio() {
        stopInternalAudioOnly();
        if (!visionRunning) releaseProjectionIfIdle();
    }

    private void stopTabVision() {
        stopTabVisionOnly();
        if (!internalAudioRunning) releaseProjectionIfIdle();
    }

    private void stopAllProjection() {
        stopInternalAudioOnly();
        stopTabVisionOnly();
        releaseProjectionIfIdle();
    }

    private void releaseProjectionIfIdle() {
        if (internalProjection != null) {
            try { internalProjection.stop(); } catch (Exception ignored) {}
            internalProjection = null;
        }
    }

    private void notifyInternalAudioState(boolean active, String msg) {
        final String safeMsg = msg == null ? "" : msg.replace("\\", "\\\\").replace("'", "\\'");
        mainHandler.post(() -> {
            for (OverlayWindow w : windows) {
                if (w.webView != null) {
                    w.webView.evaluateJavascript("window.__kgInternalAudioState&&window.__kgInternalAudioState(" + (active ? "true" : "false") + ",'" + safeMsg + "')", null);
                }
            }
        });
    }

    private void notifyTabVisionState(boolean active, String msg) {
        final String safeMsg = msg == null ? "" : msg.replace("\\", "\\\\").replace("'", "\\'");
        mainHandler.post(() -> {
            for (OverlayWindow w : windows) {
                if (w.webView != null) {
                    w.webView.evaluateJavascript("window.__kgTabVisionState&&window.__kgTabVisionState(" + (active ? "true" : "false") + ",'" + safeMsg + "')", null);
                }
            }
        });
    }

    private void notifyAimBoxState(boolean active, String label) {
        final String safe = label == null ? "" : label.replace("\\", "\\\\").replace("'", "\\'");
        mainHandler.post(() -> {
            for (OverlayWindow w : windows) {
                if (w.webView != null) {
                    w.webView.evaluateJavascript("window.__kgAimBoxState&&window.__kgAimBoxState(" + (active ? "true" : "false") + ",'" + safe + "')", null);
                }
            }
        });
    }

    /** Draggable/resizable cyan Aim Box overlay so the user can frame any YouTube/Songsterr tab strip once. */
    @SuppressLint("ClickableViewAccessibility")
    private void openAimBox() {
        closeAimBoxView();
        refreshScreenBounds();

        aimBoxRoot = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#2400E5FF"));
        bg.setStroke(dp(2), Color.parseColor("#00E5FF"));
        bg.setCornerRadius(dp(8));
        aimBoxRoot.setBackground(bg);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(8), dp(4), dp(6), dp(4));
        bar.setBackgroundColor(Color.parseColor("#DD0A192F"));

        TextView title = new TextView(this);
        title.setText("🎯 Frame the 6 Tab Lines");
        title.setTextColor(Color.parseColor("#7CEEFF"));
        title.setTextSize(11.5f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView lockBtn = makeBarBtn("✓ Lock Tab", "Lock tab crop area");
        lockBtn.setTextColor(Color.parseColor("#4ADE80"));
        lockBtn.setOnClickListener(v -> {
            if (aimBoxParams != null && aimBoxRoot != null) {
                refreshScreenBounds();
                int[] loc = new int[2];
                aimBoxRoot.getLocationOnScreen(loc);
                int barH = Math.max(0, bar.getHeight());
                int cropX = Math.max(0, loc[0]);
                int cropY = Math.max(0, loc[1] + barH);
                int cropW = Math.max(dp(64), aimBoxRoot.getWidth());
                int cropH = Math.max(dp(40), aimBoxRoot.getHeight() - barH);
                aimRx = Math.max(0f, Math.min(0.92f, (float) cropX / Math.max(1, screenW)));
                aimRy = Math.max(0f, Math.min(0.92f, (float) cropY / Math.max(1, screenH)));
                aimRw = Math.max(0.12f, Math.min(1f - aimRx, (float) cropW / Math.max(1, screenW)));
                aimRh = Math.max(0.05f, Math.min(1f - aimRy, (float) cropH / Math.max(1, screenH)));
                hasAimBox = true;
                lastVisionHash = 0L;
            }
            closeAimBoxView();
            notifyAimBoxState(true, "Aim Box locked");
            mainHandler.postDelayed(this::dodgeAllWindows, 120);
            if (!visionRunning) requestTabVision();
        });
        bar.addView(lockBtn);

        TextView autoBtn = makeBarBtn("Auto", "Reset to full-screen auto tab detection");
        autoBtn.setOnClickListener(v -> {
            hasAimBox = false;
            lastVisionHash = 0L;
            closeAimBoxView();
            notifyAimBoxState(false, "Auto full screen");
        });
        bar.addView(autoBtn);

        TextView cancelBtn = makeBarBtn("×", "Cancel");
        cancelBtn.setOnClickListener(v -> closeAimBoxView());
        bar.addView(cancelBtn);

        aimBoxRoot.addView(bar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP));

        TextView grip = new TextView(this);
        grip.setText("◢");
        grip.setTextColor(Color.parseColor("#00E5FF"));
        grip.setTextSize(18f);
        grip.setGravity(Gravity.CENTER);
        aimBoxRoot.addView(grip, new FrameLayout.LayoutParams(dp(36), dp(36), Gravity.BOTTOM | Gravity.END));

        // On wide/foldable/tablet screens, open Aim Box cleanly over the left YouTube video side so it won't collide with KGuitar's HUD!
        float initRx = (!hasAimBox && screenW > screenH) ? 0.02f : aimRx;
        float initRy = (!hasAimBox && screenW > screenH) ? 0.16f : aimRy;
        float initRw = (!hasAimBox && screenW > screenH) ? 0.44f : aimRw;
        float initRh = (!hasAimBox && screenW > screenH) ? 0.24f : aimRh;
        int barEstH = hasAimBox ? dp(30) : 0;
        int topSafe = safeTopY();
        int w = Math.max(dp(180), Math.round(initRw * screenW));
        int h = Math.max(dp(86), Math.round(initRh * screenH) + barEstH);
        int x = Math.max(0, Math.min(screenW - w, Math.round(initRx * screenW)));
        int y = Math.max(topSafe, Math.min(Math.max(topSafe, screenH - h), Math.round(initRy * screenH) - barEstH));

        aimBoxParams = new WindowManager.LayoutParams(
            w,
            h,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        aimBoxParams.gravity = Gravity.TOP | Gravity.START;
        aimBoxParams.x = x;
        aimBoxParams.y = y;

        aimBoxRoot.setOnTouchListener(new View.OnTouchListener() {
            private float dx0, dy0;
            private int sx, sy;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        dx0 = e.getRawX(); dy0 = e.getRawY();
                        sx = aimBoxParams.x; sy = aimBoxParams.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int ts = safeTopY();
                        aimBoxParams.x = Math.max(0, Math.min(screenW - aimBoxParams.width, Math.round(sx + e.getRawX() - dx0)));
                        aimBoxParams.y = Math.max(ts, Math.min(Math.max(ts, screenH - aimBoxParams.height), Math.round(sy + e.getRawY() - dy0)));
                        safeUpdate(aimBoxRoot, aimBoxParams);
                        return true;
                }
                return false;
            }
        });

        grip.setOnTouchListener(new View.OnTouchListener() {
            private float dx0, dy0;
            private int sw0, sh0;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        dx0 = e.getRawX(); dy0 = e.getRawY();
                        sw0 = aimBoxParams.width; sh0 = aimBoxParams.height;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        aimBoxParams.width = Math.max(dp(160), Math.min(screenW - aimBoxParams.x, Math.round(sw0 + e.getRawX() - dx0)));
                        aimBoxParams.height = Math.max(dp(72), Math.min(screenH - aimBoxParams.y, Math.round(sh0 + e.getRawY() - dy0)));
                        safeUpdate(aimBoxRoot, aimBoxParams);
                        return true;
                }
                return false;
            }
        });

        wm.addView(aimBoxRoot, aimBoxParams);
    }

    private void clearAimBox() {
        hasAimBox = false;
        lastVisionHash = 0L;
        closeAimBoxView();
        notifyAimBoxState(false, "Auto full screen");
    }

    private void closeAimBoxView() {
        removeQuietly(aimBoxRoot);
        aimBoxRoot = null;
        aimBoxParams = null;
    }

    /** Send system Play/Pause media key so user can pause/resume YouTube right from the Floating Hand bar! */
    private void toggleMediaPlayPause() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            long now = SystemClock.uptimeMillis();
            am.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, 0));
            am.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, 0));
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        closeAimBoxView();
        stopAllProjection();
        try { mlExec.shutdownNow(); } catch (Exception ignored) {}
        try { if (tabCrnn != null) tabCrnn.close(); } catch (Exception ignored) {}
        instance = null;
        for (OverlayWindow w : new ArrayList<>(windows)) {
            if (w.webView != null) {
                try {
                    w.webView.loadUrl("about:blank");
                    w.webView.destroy();
                } catch (Exception ignored) {}
                w.webView = null;
            }
            removeQuietly(w.hudRoot);
            removeQuietly(w.bubbleRoot);
        }
        windows.clear();
        removeQuietly(ghostUnlockPill);
        ghostUnlockPill = null;
        OverlayTileService.refreshTile(this);
        super.onDestroy();
    }

    private void removeQuietly(View v) {
        if (wm != null && v != null) {
            try { wm.removeViewImmediate(v); } catch (Exception ignored) {}
        }
    }

    /** Per-window JS bridge exposed as `window.KGOverlayBridge` inside each overlay WebView. */
    private class OverlayJsBridge {
        private final OverlayWindow win;

        OverlayJsBridge(OverlayWindow win) {
            this.win = win;
        }

        @JavascriptInterface public boolean hasTabCrnn() { return true; }
        /** the app has finished the last snapshot: the next one may come */
        @JavascriptInterface public void frameDone() { awaitingAck = false; }
        /** switch Google's reader (ML Kit) on or off */
        @JavascriptInterface public void setMlKit(boolean on) { mlKitOn = on; }
        /** the trained tab reader on the phone's own cores; the answer comes back as __kgCrnnResult(id, json) */
        @JavascriptInterface public void runTabCrnn(int id, String stripB64, int width) {
            if (tabCrnn == null) tabCrnn = new TabCrnnNative(OverlayService.this);
            tabCrnn.run(stripB64, width, json -> mainHandler.post(() -> {
                if (win.webView != null) win.webView.evaluateJavascript("window.__kgCrnnResult&&window.__kgCrnnResult(" + id + "," + json + ")", null);
            }));
        }
        @JavascriptInterface public void collapse() { mainHandler.post(() -> setWindowExpanded(win, false)); }
        @JavascriptInterface public void expand() { mainHandler.post(() -> setWindowExpanded(win, true)); }
        @JavascriptInterface public void close() { mainHandler.post(() -> removeWindow(win)); }
        @JavascriptInterface public void setGhost(boolean on) { mainHandler.post(() -> setWindowGhost(win, on)); }
        @JavascriptInterface public void setOpacity(float a) { mainHandler.post(() -> setWindowOpacity(win, a)); }
        @JavascriptInterface public void setChord(String text) { setAllChordLabels(text); }
        @JavascriptInterface public void setTab(String tab) { setWindowTabLabel(win, tab); }
        @JavascriptInterface public void setFocusable(boolean f) { mainHandler.post(() -> setWindowFocusable(win, f)); }
        @JavascriptInterface public void addBubble(String tab) { mainHandler.post(() -> spawnWindow(tab, true)); }
        @JavascriptInterface public void openMain(String route) { mainHandler.post(() -> openMainApp(route)); }
        @JavascriptInterface public void startInternalAudio() { mainHandler.post(() -> requestInternalAudio()); }
        @JavascriptInterface public void stopInternalAudio() { mainHandler.post(() -> OverlayService.this.stopInternalAudio()); }
        @JavascriptInterface public boolean hasInternalAudio() { return Build.VERSION.SDK_INT >= 29; }
        @JavascriptInterface public void startTabVision() { mainHandler.post(() -> requestTabVision()); }
        @JavascriptInterface public void stopTabVision() { mainHandler.post(() -> OverlayService.this.stopTabVision()); }
        @JavascriptInterface public boolean hasTabVision() { return Build.VERSION.SDK_INT >= 29; }
        @JavascriptInterface public void openAimBox() { mainHandler.post(() -> OverlayService.this.openAimBox()); }
        @JavascriptInterface public void clearAimBox() { mainHandler.post(() -> OverlayService.this.clearAimBox()); }
        @JavascriptInterface public void toggleMediaPlayPause() { mainHandler.post(() -> OverlayService.this.toggleMediaPlayPause()); }
        @JavascriptInterface public void fetchSongsterr(final int reqId, final String rawUrl) {
            new Thread(() -> {
                boolean ok = false;
                String payload;
                HttpURLConnection conn = null;
                try {
                    Uri parsed = Uri.parse(rawUrl != null ? rawUrl : "");
                    String scheme = parsed.getScheme() != null ? parsed.getScheme().toLowerCase(Locale.ROOT) : "";
                    String host = parsed.getHost() != null ? parsed.getHost().toLowerCase(Locale.ROOT) : "";
                    boolean allowed = "https".equals(scheme) && (
                        "songsterr.com".equals(host) ||
                        host.endsWith(".songsterr.com") ||
                        "dqsljvtekg760.cloudfront.net".equals(host)
                    );
                    if (!allowed) {
                        payload = "Blocked host";
                    } else {
                        conn = (HttpURLConnection) new URL(rawUrl).openConnection();
                        conn.setRequestMethod("GET");
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(10000);
                        conn.setRequestProperty("Accept", "application/json");
                        int code = conn.getResponseCode();
                        if (code >= 200 && code < 300) {
                            InputStream is = conn.getInputStream();
                            ByteArrayOutputStream baos = new ByteArrayOutputStream();
                            byte[] buf = new byte[8192];
                            int total = 0;
                            int n;
                            while ((n = is.read(buf)) > 0 && total < 4 * 1024 * 1024) {
                                baos.write(buf, 0, n);
                                total += n;
                            }
                            is.close();
                            payload = new String(baos.toByteArray(), StandardCharsets.UTF_8);
                            ok = true;
                        } else {
                            payload = "HTTP " + code;
                        }
                    }
                } catch (Exception e) {
                    payload = e.getMessage() != null ? e.getMessage() : "Network error";
                } finally {
                    if (conn != null) conn.disconnect();
                }
                final boolean finalOk = ok;
                final String js = "window.__kgSongsterrFetchResult && window.__kgSongsterrFetchResult("
                    + reqId + "," + (finalOk ? "true" : "false") + "," + JSONObject.quote(payload) + ");";
                mainHandler.post(() -> {
                    if (win.webView != null) {
                        try { win.webView.evaluateJavascript(js, null); } catch (Exception ignored) {}
                    }
                });
            }, "kguitar-songsterr").start();
        }
    }

    /** Serves Capacitor's bundled web app (`assets/public/...`) directly on https://localhost/. */
    private static class OverlayAssetClient extends WebViewClient {
        private final AssetManager assets;

        OverlayAssetClient(Context ctx) {
            this.assets = ctx.getAssets();
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (url == null || !"localhost".equalsIgnoreCase(url.getHost())) {
                return super.shouldInterceptRequest(view, request);
            }
            String path = url.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) {
                path = "index.html";
            } else if (path.startsWith("/")) {
                path = path.substring(1);
            }
            try {
                InputStream in = assets.open("public/" + path);
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-cache");
                headers.put("Access-Control-Allow-Origin", "*");
                return new WebResourceResponse(mimeOf(path), encodingOf(path), 200, "OK", headers, in);
            } catch (IOException e) {
                if (!path.contains(".")) {
                    try {
                        InputStream in = assets.open("public/index.html");
                        return new WebResourceResponse("text/html", "utf-8", 200, "OK", new HashMap<>(), in);
                    } catch (IOException ignored) {}
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
            }
        }

        private static String mimeOf(String p) {
            String n = p.toLowerCase(Locale.ROOT);
            if (n.endsWith(".html") || n.endsWith(".htm")) return "text/html";
            if (n.endsWith(".js") || n.endsWith(".mjs")) return "application/javascript";
            if (n.endsWith(".css")) return "text/css";
            if (n.endsWith(".json")) return "application/json";
            if (n.endsWith(".svg")) return "image/svg+xml";
            if (n.endsWith(".png")) return "image/png";
            if (n.endsWith(".webp")) return "image/webp";
            if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
            if (n.endsWith(".woff2")) return "font/woff2";
            if (n.endsWith(".woff")) return "font/woff";
            if (n.endsWith(".wasm")) return "application/wasm";
            if (n.endsWith(".mp3")) return "audio/mpeg";
            if (n.endsWith(".wav")) return "audio/wav";
            if (n.endsWith(".ogg")) return "audio/ogg";
            return "application/octet-stream";
        }

        private static String encodingOf(String p) {
            String n = p.toLowerCase(Locale.ROOT);
            if (n.endsWith(".html") || n.endsWith(".js") || n.endsWith(".mjs") || n.endsWith(".css") || n.endsWith(".json") || n.endsWith(".svg")) {
                return "utf-8";
            }
            return null;
        }
    }
}
