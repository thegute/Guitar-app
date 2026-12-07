package app.kguitar;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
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
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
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
                        }
                        return true;
                }
                return false;
            }
        });

        // 2. Expanded HUD Window
        win.hudRoot = new LinearLayout(this);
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

        // Body container with WebView + bottom-right resize grip
        FrameLayout bodyWrap = new FrameLayout(this);
        win.webView = new WebView(this);
        win.webView.setBackgroundColor(Color.TRANSPARENT);
        WebSettings ws = win.webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setDatabaseEnabled(true);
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

        TextView resizeHandle = new TextView(this);
        resizeHandle.setText("◢");
        resizeHandle.setTextColor(Color.parseColor("#CCB68CFF"));
        resizeHandle.setTextSize(14f);
        resizeHandle.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams rhLp = new FrameLayout.LayoutParams(dp(28), dp(28), Gravity.BOTTOM | Gravity.END);
        bodyWrap.addView(resizeHandle, rhLp);

        win.hudRoot.addView(bodyWrap, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Smart non-overlapping starting position & size per device form-factor & bubble slot
        boolean isTablet = Math.min(screenW, screenH) >= dp(600);
        boolean isLandscape = screenW > screenH;
        int initW, initH, initX, initY;
        if (slot == 0) {
            if (isTablet) {
                initW = Math.min(Math.round(screenW * 0.56f), dp(520));
                initH = Math.min(Math.round(screenH * 0.52f), dp(440));
                initX = Math.max(dp(12), screenW - initW - dp(16));
                initY = Math.max(dp(44), screenH - initH - dp(48));
            } else if (isLandscape) {
                // Landscape phone (watching YouTube full-screen): dock cleanly on the right side so video stays visible!
                initW = Math.min(Math.round(screenW * 0.46f), dp(360));
                initH = Math.min(Math.round(screenH * 0.84f), dp(330));
                initX = Math.max(dp(8), screenW - initW - dp(8));
                initY = Math.max(dp(16), (screenH - initH) / 2);
            } else {
                // Compact & standard portrait phones (320dp–450dp)
                initW = Math.min(Math.round(screenW * 0.94f), dp(430));
                initH = Math.min(Math.round(screenH * 0.46f), dp(380));
                initX = Math.max(dp(6), (screenW - initW) / 2);
                initY = Math.max(dp(40), screenH - initH - dp(56));
            }
        } else if (slot == 1) {
            initW = Math.min(Math.round(screenW * (isTablet ? 0.44f : 0.64f)), dp(isTablet ? 400 : 320));
            initH = Math.min(Math.round(screenH * (isLandscape && !isTablet ? 0.72f : 0.36f)), dp(310));
            initX = dp(10);
            initY = dp(48);
        } else if (slot == 2) {
            initW = Math.min(Math.round(screenW * (isTablet ? 0.42f : 0.60f)), dp(360));
            initH = Math.min(Math.round(screenH * 0.36f), dp(310));
            initX = dp(10);
            initY = Math.max(dp(48), screenH - initH - dp(48));
        } else {
            initW = Math.min(Math.round(screenW * 0.66f), dp(340));
            initH = Math.min(Math.round(screenH * 0.34f), dp(280));
            initX = Math.max(dp(8), (screenW - initW) / 2);
            initY = Math.round(screenH * 0.25f);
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

        topBar.setOnTouchListener(new View.OnTouchListener() {
            private float downX, downY;
            private int startX, startY;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startX = win.hudParams.x;
                        startY = win.hudParams.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        win.hudParams.x = Math.max(-win.hudParams.width / 3, Math.min(screenW - dp(60), Math.round(startX + e.getRawX() - downX)));
                        win.hudParams.y = Math.max(dp(18), Math.min(screenH - dp(60), Math.round(startY + e.getRawY() - downY)));
                        safeUpdate(win.hudRoot, win.hudParams);
                        return true;
                }
                return false;
            }
        });

        resizeHandle.setOnTouchListener(new View.OnTouchListener() {
            private float downX, downY;
            private int startW, startH;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startW = win.hudParams.width;
                        startH = win.hudParams.height;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int nw = Math.max(dp(210), Math.min(Math.round(screenW * 0.98f), Math.round(startW + e.getRawX() - downX)));
                        int nh = Math.max(dp(150), Math.min(Math.round(screenH * 0.86f), Math.round(startH + e.getRawY() - downY)));
                        win.hudParams.width = nw;
                        win.hudParams.height = nh;
                        safeUpdate(win.hudRoot, win.hudParams);
                        return true;
                }
                return false;
            }
        });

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
        for (OverlayWindow w : windows) {
            if (w.hudParams != null && w.hudRoot != null) {
                w.hudParams.width = Math.max(dp(210), Math.min(w.hudParams.width, Math.round(screenW * 0.95f)));
                w.hudParams.height = Math.max(dp(150), Math.min(w.hudParams.height, Math.round(screenH * 0.86f)));
                w.hudParams.x = Math.max(0, Math.min(Math.max(0, screenW - w.hudParams.width), w.hudParams.x));
                w.hudParams.y = Math.max(dp(16), Math.min(Math.max(dp(16), screenH - w.hudParams.height - dp(12)), w.hudParams.y));
                safeUpdate(w.hudRoot, w.hudParams);
            }
            if (w.bubbleParams != null && w.bubbleRoot != null) {
                w.bubbleParams.x = Math.max(dp(6), Math.min(screenW - dp(64), w.bubbleParams.x));
                w.bubbleParams.y = Math.max(dp(24), Math.min(screenH - dp(72), w.bubbleParams.y));
                safeUpdate(w.bubbleRoot, w.bubbleParams);
            }
        }
        if (aimBoxRoot != null && aimBoxParams != null) {
            aimBoxParams.width = Math.max(dp(120), Math.min(aimBoxParams.width, Math.round(screenW * 0.96f)));
            aimBoxParams.height = Math.max(dp(64), Math.min(aimBoxParams.height, Math.round(screenH * 0.72f)));
            aimBoxParams.x = Math.max(0, Math.min(Math.max(0, screenW - aimBoxParams.width), aimBoxParams.x));
            aimBoxParams.y = Math.max(dp(18), Math.min(Math.max(dp(18), screenH - aimBoxParams.height), aimBoxParams.y));
            safeUpdate(aimBoxRoot, aimBoxParams);
        }
        // Keep Tab Eye VirtualDisplay matched to new landscape/portrait orientation so YouTube tabs stay sharp!
        if (visionRunning && visionDisplay != null && visionHandler != null) {
            final int dpi = getResources().getDisplayMetrics().densityDpi;
            final float k = Math.min(1f, 1080f / Math.max(screenW, screenH));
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
            // Keep sharp resolution up to 1080px longest side so YouTube tab digits stay super crisp
            float k = Math.min(1f, 1080f / Math.max(screenW, screenH));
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
            notifyTabVisionState(true, "");
            visionHandler.postDelayed(visionTick, 350);
        } catch (Exception e) {
            stopTabVisionOnly();
            notifyTabVisionState(false, "Tab Eye error: " + e.getMessage());
        }
    }

    private long lastVisionHash = 0L;

    private static long fastBitmapHash(Bitmap bmp) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        long hash = 1125899906842597L;
        // 16 columns x 6 rows catches thin 2px YouTube/Songsterr playhead cursors sliding left-to-right!
        for (int gy = 1; gy <= 6; gy++) {
            int y = Math.min(h - 1, (gy * h) / 7);
            for (int gx = 1; gx <= 16; gx++) {
                int x = Math.min(w - 1, (gx * w) / 17);
                // Quantize slightly to ignore 1-LSB video compression flicker
                int px = bmp.getPixel(x, y) & 0x00F0F0F0;
                hash = hash * 31L + px;
            }
        }
        return hash;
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
            Image img = null;
            int nextDelayMs = 280;
            try {
                img = visionReader.acquireLatestImage();
                if (img != null) {
                    Image.Plane p = img.getPlanes()[0];
                    ByteBuffer buf = p.getBuffer();
                    int pixelStride = p.getPixelStride();
                    int rowStride = p.getRowStride();
                    int padded = Math.max(visionW, rowStride / Math.max(1, pixelStride));
                    Bitmap full = Bitmap.createBitmap(padded, visionH, Bitmap.Config.ARGB_8888);
                    full.copyPixelsFromBuffer(buf);

                    Bitmap outBmp;
                    final boolean usedAim = hasAimBox;
                    if (usedAim) {
                        int cx = Math.max(0, Math.min(visionW - 16, Math.round(aimRx * visionW)));
                        int cy = Math.max(0, Math.min(visionH - 16, Math.round(aimRy * visionH)));
                        int cw = Math.max(16, Math.min(visionW - cx, Math.round(aimRw * visionW)));
                        int ch = Math.max(16, Math.min(visionH - cy, Math.round(aimRh * visionH)));
                        outBmp = Bitmap.createBitmap(full, cx, cy, cw, ch);
                    } else {
                        outBmp = Bitmap.createBitmap(full, 0, 0, Math.min(visionW, padded), visionH);
                        // Mask out KGuitar's own expanded overlay window(s) using exact physical screen coordinates!
                        Canvas canvas = new Canvas(outBmp);
                        Paint maskPaint = new Paint();
                        maskPaint.setColor(Color.rgb(24, 24, 28));
                        float sx = (float) outBmp.getWidth() / Math.max(1, screenW);
                        float sy = (float) outBmp.getHeight() / Math.max(1, screenH);
                        int[] loc = new int[2];
                        for (OverlayWindow w : new ArrayList<>(windows)) {
                            if (w.expanded && w.hudRoot != null && w.hudRoot.getWidth() > 0) {
                                w.hudRoot.getLocationOnScreen(loc);
                                float l = Math.max(0f, (loc[0] - 4) * sx);
                                float t = Math.max(0f, (loc[1] - 4) * sy);
                                float r = Math.min(outBmp.getWidth(), (loc[0] + w.hudRoot.getWidth() + 4) * sx);
                                float b = Math.min(outBmp.getHeight(), (loc[1] + w.hudRoot.getHeight() + 4) * sy);
                                canvas.drawRect(l, t, r, b, maskPaint);
                            } else if (w.expanded && w.hudParams != null) {
                                float l = w.hudParams.x * sx;
                                float t = w.hudParams.y * sy;
                                float r = (w.hudParams.x + w.hudParams.width) * sx;
                                float b = (w.hudParams.y + w.hudParams.height) * sy;
                                canvas.drawRect(l, t, r, b, maskPaint);
                            }
                        }
                    }
                    full.recycle();

                    // Downscale cleanly if wider than 960px for fast JS decoding
                    Bitmap sendBmp = outBmp;
                    if (outBmp.getWidth() > 960) {
                        int nw = 960;
                        int nh = Math.max(16, Math.round(outBmp.getHeight() * (960f / outBmp.getWidth())));
                        sendBmp = Bitmap.createScaledBitmap(outBmp, nw, nh, true);
                        outBmp.recycle();
                    }

                    // Battery-smart pause detection: if screen hasn't changed, skip JPEG encode & back off to 800ms!
                    long hNow = fastBitmapHash(sendBmp);
                    if (hNow == lastVisionHash) {
                        sendBmp.recycle();
                        nextDelayMs = 800;
                    } else {
                        lastVisionHash = hNow;
                        final int sw = sendBmp.getWidth();
                        final int sh = sendBmp.getHeight();
                        final String mlDigitsJson = extractTabDigitsJson(sendBmp);
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        sendBmp.compress(Bitmap.CompressFormat.JPEG, 78, baos);
                        sendBmp.recycle();
                        final String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);

                        mainHandler.post(() -> {
                            for (OverlayWindow w : windows) {
                                if (w.webView != null) {
                                    w.webView.evaluateJavascript(
                                        "window.__kgScreenTabFrame&&window.__kgScreenTabFrame('" + b64 + "'," + sw + "," + sh + "," + (usedAim ? "true" : "false") + ",'" + mlDigitsJson + "')",
                                        null
                                    );
                                }
                            }
                        });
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
     * 100% Offline on-device Google ML Kit neural OCR for guitar tab fret digits (0..24).
     * Walks symbol-level bounding boxes so even packed YouTube strings like "5h7-8" or "0-2-2-1"
     * yield exact (cx, cy, fret) coordinates cleanly in ~25ms!
     */
    private String extractTabDigitsJson(Bitmap bmp) {
        try {
            if (mlRecognizer == null) {
                mlRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            }
            InputImage input = InputImage.fromBitmap(bmp, 0);
            Text result = Tasks.await(mlRecognizer.process(input), 380, TimeUnit.MILLISECONDS);
            if (result == null) return "[]";

            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            for (Text.TextBlock block : result.getTextBlocks()) {
                for (Text.Line line : block.getLines()) {
                    for (Text.Element el : line.getElements()) {
                        List<Text.Symbol> syms = el.getSymbols();
                        if (syms != null && !syms.isEmpty()) {
                            int i = 0;
                            while (i < syms.size()) {
                                Text.Symbol s1 = syms.get(i);
                                String t1 = s1.getText();
                                Rect r1 = s1.getBoundingBox();
                                if (t1 != null && t1.length() == 1 && Character.isDigit(t1.charAt(0)) && r1 != null) {
                                    int fret = t1.charAt(0) - '0';
                                    int cx = r1.centerX();
                                    int cy = r1.centerY();
                                    // Check if next symbol is a tightly adjacent second digit (e.g. 10..24)
                                    if (i + 1 < syms.size() && (fret == 1 || fret == 2)) {
                                        Text.Symbol s2 = syms.get(i + 1);
                                        String t2 = s2.getText();
                                        Rect r2 = s2.getBoundingBox();
                                        if (t2 != null && t2.length() == 1 && Character.isDigit(t2.charAt(0)) && r2 != null) {
                                            int two = fret * 10 + (t2.charAt(0) - '0');
                                            int gap = r2.left - r1.right;
                                            int maxGap = Math.max(4, Math.round(Math.max(r1.width(), r2.width()) * 0.85f));
                                            int yDiff = Math.abs(r2.centerY() - r1.centerY());
                                            if (two <= 24 && gap >= -4 && gap <= maxGap && yDiff <= Math.max(6, r1.height() / 2)) {
                                                fret = two;
                                                cx = (r1.left + r2.right) / 2;
                                                cy = (r1.centerY() + r2.centerY()) / 2;
                                                i++;
                                            }
                                        }
                                    }
                                    if (!first) sb.append(',');
                                    sb.append('[').append(cx).append(',').append(cy).append(',').append(fret).append(']');
                                    first = false;
                                }
                                i++;
                            }
                        } else {
                            String txt = el.getText();
                            Rect box = el.getBoundingBox();
                            if (txt != null && box != null) {
                                String clean = txt.trim();
                                if (clean.matches("\\d{1,2}")) {
                                    int fret = Integer.parseInt(clean);
                                    if (fret >= 0 && fret <= 24) {
                                        if (!first) sb.append(',');
                                        sb.append('[').append(box.centerX()).append(',').append(box.centerY()).append(',').append(fret).append(']');
                                        first = false;
                                    }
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
        int w = Math.max(dp(180), Math.round(initRw * screenW));
        int h = Math.max(dp(86), Math.round(initRh * screenH));
        int x = Math.max(0, Math.min(screenW - w, Math.round(initRx * screenW)));
        int y = Math.max(dp(24), Math.min(screenH - h, Math.round(initRy * screenH)));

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
                        aimBoxParams.x = Math.max(0, Math.min(screenW - aimBoxParams.width, Math.round(sx + e.getRawX() - dx0)));
                        aimBoxParams.y = Math.max(dp(18), Math.min(screenH - aimBoxParams.height, Math.round(sy + e.getRawY() - dy0)));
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
