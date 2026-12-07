package app.kguitar;

import android.media.AudioAttributes;
import android.media.SoundPool;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Fast pads (idea from Liquid Looper, 2026-12-07): pad sounds played straight through Android's SoundPool, skipping the
 * web view's audio buffering, for finger drumming. The app sends each pad's sound once as a WAV (base64) and then only
 * "play" messages. Used only when nothing needs the pad sound inside KGuitar's own mixer (effects, bounce, recording);
 * the app decides that.
 */
@CapacitorPlugin(name = "FastPads")
public class FastPadsPlugin extends Plugin {
    private SoundPool pool;
    private final Map<String, Integer> ids = new ConcurrentHashMap<>();
    private final Map<Integer, Boolean> ready = new ConcurrentHashMap<>();

    private synchronized SoundPool pool() {
        if (pool == null) {
            AudioAttributes a = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            pool = new SoundPool.Builder().setMaxStreams(24).setAudioAttributes(a).build();
            pool.setOnLoadCompleteListener((p, sid, status) -> ready.put(sid, status == 0));
        }
        return pool;
    }

    @PluginMethod
    public void available(PluginCall call) {
        pool();
        JSObject r = new JSObject();
        r.put("ok", true);
        call.resolve(r);
    }

    /** load({ key, wav }): wav = base64 WAV file. */
    @PluginMethod
    public void load(PluginCall call) {
        String key = call.getString("key");
        String wav = call.getString("wav");
        if (key == null || wav == null) { call.reject("key and wav needed"); return; }
        try {
            File dir = new File(getContext().getCacheDir(), "kg_fastpads");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, key.replaceAll("[^a-zA-Z0-9_-]", "_") + ".wav");
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(wav, Base64.DEFAULT)); }
            SoundPool p = pool();
            Integer old = ids.remove(key);
            if (old != null) { p.unload(old); ready.remove(old); }
            int sid = p.load(f.getAbsolutePath(), 1);
            ids.put(key, sid);
            // Android decodes it in the background; play() waits for that (until then the app uses its normal path)
            JSObject r = new JSObject();
            r.put("ok", sid > 0);
            call.resolve(r);
        } catch (Exception e) {
            JSObject r = new JSObject();
            r.put("ok", false);
            r.put("error", e.getMessage());
            call.resolve(r);
        }
    }

    /** play({ key, vol, rate, pan }): resolves with the stream number (0 = couldn't play). */
    @PluginMethod
    public void play(PluginCall call) {
        String key = call.getString("key");
        Integer sid = key == null ? null : ids.get(key);
        int stream = 0;
        if (sid != null && pool != null && Boolean.TRUE.equals(ready.get(sid))) {
            float vol = Math.max(0f, Math.min(1f, call.getFloat("vol", 0.9f)));
            float pan = Math.max(-1f, Math.min(1f, call.getFloat("pan", 0f)));
            float rate = Math.max(0.5f, Math.min(2f, call.getFloat("rate", 1f)));
            float l = vol * Math.min(1f, 1f - pan), r = vol * Math.min(1f, 1f + pan);
            stream = pool.play(sid, l, r, 1, 0, rate);
        }
        JSObject r = new JSObject();
        r.put("stream", stream);
        call.resolve(r);
    }

    /** ready({ key }): has Android finished decoding this sound? */
    @PluginMethod
    public void ready(PluginCall call) {
        String key = call.getString("key");
        Integer sid = key == null ? null : ids.get(key);
        JSObject r = new JSObject();
        r.put("ok", sid != null && Boolean.TRUE.equals(ready.get(sid)));
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Integer s = call.getInt("stream");
        if (s != null && s != 0 && pool != null) pool.stop(s);
        call.resolve();
    }

    @PluginMethod
    public void unloadAll(PluginCall call) {
        if (pool != null) for (Integer sid : ids.values()) pool.unload(sid);
        ids.clear();
        ready.clear();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (pool != null) { pool.release(); pool = null; }
        ids.clear();
        ready.clear();
        super.handleOnDestroy();
    }
}
