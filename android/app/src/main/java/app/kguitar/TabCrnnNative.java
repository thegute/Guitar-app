package app.kguitar;

import android.content.Context;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;

/**
 * The trained tab reader (tab_crnn.onnx, inside the app's web assets) run by ONNX Runtime on the phone's own cores:
 * many times faster than the web view's WebAssembly copy. The app's JavaScript prepares the 160-row strip, sends it here
 * (base64 little-endian float32) and gets the model's outputs back the same way (window.__kgCrnnResult).
 */
final class TabCrnnNative {
    interface Done { void result(String json); }

    private static final String MODEL = "public/models/tab-crnn/tab_crnn.onnx";
    private static final String[] OUTS = { "heat", "off", "frets", "dur", "dots", "tup", "grace", "stroke" };

    private final Context ctx;
    private final ExecutorService exec = Executors.newSingleThreadExecutor();
    private OrtEnvironment env;
    private OrtSession session;
    private String loadError = null;

    TabCrnnNative(Context ctx) {
        this.ctx = ctx.getApplicationContext();
    }

    private void ensure() throws Exception {
        if (session != null) return;
        if (loadError != null) throw new Exception(loadError);
        try {
            byte[] model;
            try (InputStream in = ctx.getAssets().open(MODEL); ByteArrayOutputStream bo = new ByteArrayOutputStream()) {
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                model = bo.toByteArray();
            }
            env = OrtEnvironment.getEnvironment();
            OrtSession.SessionOptions o = new OrtSession.SessionOptions();
            int cores = Runtime.getRuntime().availableProcessors();
            o.setIntraOpNumThreads(Math.max(1, Math.min(4, cores - 1)));
            o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
            session = env.createSession(model, o);
        } catch (Exception e) {
            loadError = String.valueOf(e.getMessage());
            throw e;
        }
    }

    /** strip = base64 float32 [160 * width] (row after row). Answers {"ok":true,"ms":…,"T":…,"heat":"b64",…} or {"ok":false,…}. */
    void run(String stripB64, int width, Done done) {
        exec.execute(() -> {
            String json;
            try {
                ensure();
                long t0 = System.currentTimeMillis();
                byte[] raw = Base64.decode(stripB64, Base64.NO_WRAP);
                FloatBuffer fb = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
                float[] strip = new float[fb.remaining()];
                fb.get(strip);
                StringBuilder sb = new StringBuilder("{\"ok\":true");
                try (OnnxTensor t = OnnxTensor.createTensor(env, FloatBuffer.wrap(strip), new long[] { 1, 1, 160, width });
                     OrtSession.Result r = session.run(Collections.singletonMap("strip", t))) {
                    for (String name : OUTS) {
                        FloatBuffer out = ((OnnxTensor) r.get(name).get()).getFloatBuffer();
                        ByteBuffer bb = ByteBuffer.allocate(out.remaining() * 4).order(ByteOrder.LITTLE_ENDIAN);
                        while (out.hasRemaining()) bb.putFloat(out.get());
                        sb.append(",\"").append(name).append("\":\"").append(Base64.encodeToString(bb.array(), Base64.NO_WRAP)).append('"');
                    }
                }
                sb.append(",\"T\":").append(width / 4).append(",\"ms\":").append(System.currentTimeMillis() - t0).append('}');
                json = sb.toString();
            } catch (Throwable e) {
                json = "{\"ok\":false,\"error\":" + org.json.JSONObject.quote(String.valueOf(e.getMessage())) + "}";
            }
            done.result(json);
        });
    }

    void close() {
        exec.shutdownNow();
        try { if (session != null) session.close(); } catch (Exception ignored) { }
    }
}
