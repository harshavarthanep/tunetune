package com.h24creationz.tunetune;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Lock-screen, notification, headphone and Bluetooth controls for the Android app — like Spotify or YouTube Music:
 * cover art, a progress bar that moves on its own and can be dragged, previous / play-pause / next and a heart
 * (podcasts get back 15 / forward 30 instead). The app sends one snapshot of what is playing with update();
 * button presses come back to the app as "action" events. All Android work happens on the main thread, in order.
 */
@CapacitorPlugin(name = "TuneMedia")
public class TuneMediaPlugin extends Plugin {
    static volatile TuneMediaPlugin self;
    static final String CHANNEL = "tt_playback";
    static final int NOTIFICATION_ID = 7301;
    private static final int ART_PX = 400;   // big enough for the lock screen, small enough for Android to pass around

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService artPool = Executors.newSingleThreadExecutor();
    private final Map<String, Bitmap> artCache = new LinkedHashMap<String, Bitmap>(8, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Bitmap> e) { return size() > 6; }
    };

    private MediaSession session;
    private NotificationManager nm;
    private Bitmap appIcon;

    // what is playing (only touched on the main thread)
    private String title = "", artist = "", album = "", art = "", state = "none";
    private long posMs = 0, durMs = 0;
    private float rate = 1f;
    private boolean live = false, podcast = false, liked = false, likeable = true;
    private int backSec = 15, fwdSec = 30;

    private String artFor = null;
    private Bitmap artBmp = null;
    private String metaKey = "", noteKey = "";
    boolean foreground = false;

    @Override
    public void load() {
        self = this;
        main.post(new Runnable() { public void run() { ensureSession(); } });
    }

    // ---------- from the app ----------

    @PluginMethod
    public void update(PluginCall call) {
        final String nTitle = str(call.getString("title", ""));
        final String nArtist = str(call.getString("artist", ""));
        final String nAlbum = str(call.getString("album", ""));
        final String nArt = str(call.getString("art", ""));
        final String nState = str(call.getString("state", "paused"));
        final double nPos = num(call.getDouble("position", 0.0));
        final double nDur = num(call.getDouble("duration", 0.0));
        final double nRate = num(call.getDouble("rate", 1.0));
        final boolean nLive = Boolean.TRUE.equals(call.getBoolean("live", false));
        final boolean nPod = Boolean.TRUE.equals(call.getBoolean("podcast", false));
        final boolean nLiked = Boolean.TRUE.equals(call.getBoolean("liked", false));
        final boolean nLikeable = !Boolean.FALSE.equals(call.getBoolean("likeable", true));
        final int nBack = (int) Math.max(5, Math.min(120, num(call.getDouble("back", 15.0))));
        final int nFwd = (int) Math.max(5, Math.min(120, num(call.getDouble("forward", 30.0))));
        main.post(new Runnable() {
            public void run() {
                title = nTitle; artist = nArtist; album = nAlbum; art = nArt; state = nState;
                posMs = Math.max(0, Math.round(nPos * 1000)); durMs = Math.max(0, Math.round(nDur * 1000));
                rate = nRate > 0 ? (float) nRate : 1f;
                live = nLive; podcast = nPod; liked = nLiked; likeable = nLikeable; backSec = nBack; fwdSec = nFwd;
                apply();
            }
        });
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(new Runnable() { public void run() { state = "none"; apply(); } });
        call.resolve();
    }

    // ---------- to the app ----------

    void emit(String action, double seekTime) {
        JSObject o = new JSObject();
        o.put("action", action);
        if (seekTime >= 0) o.put("seekTime", seekTime);
        try { notifyListeners("action", o, false); } catch (Exception e) { }
    }

    /** A button in the notification (Android 12 and older). */
    void fromButton(final String what) {
        main.post(new Runnable() {
            public void run() {
                if ("toggle".equals(what)) {
                    boolean on = isPlaying();
                    flip(!on);
                    emit(on ? "pause" : "play", -1);
                } else emit(what, -1);
            }
        });
    }

    // show the new state at once; the app confirms it a moment later
    private void flip(boolean playing) {
        if ("none".equals(state)) return;
        state = playing ? "playing" : "paused";
        apply();
    }

    private boolean isPlaying() { return "playing".equals(state) || "buffering".equals(state); }

    // ---------- the media session (lock screen, quick settings, headphones, Bluetooth, watches, cars) ----------

    private void ensureSession() {
        if (session != null) return;
        try {
            Context c = getContext();
            nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            session = new MediaSession(c, "TuneTune");
            session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
            session.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { flip(true); emit("play", -1); }
                @Override public void onPause() { flip(false); emit("pause", -1); }
                @Override public void onStop() { flip(false); emit("pause", -1); }
                @Override public void onSkipToNext() { emit("next", -1); }
                @Override public void onSkipToPrevious() { emit("prev", -1); }
                @Override public void onFastForward() { emit("forward", -1); }
                @Override public void onRewind() { emit("rewind", -1); }
                @Override public void onSeekTo(long pos) {
                    posMs = Math.max(0, pos); pushState();
                    emit("seekto", pos / 1000.0);
                }
                @Override public boolean onMediaButtonEvent(Intent mediaButton) {
                    if (podcast && mediaButton != null) {
                        @SuppressWarnings("deprecation") KeyEvent k = mediaButton.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                        if (k != null && k.getAction() == KeyEvent.ACTION_DOWN) {
                            int code = k.getKeyCode();
                            if (code == KeyEvent.KEYCODE_MEDIA_NEXT) { emit("next", -1); return true; }
                            if (code == KeyEvent.KEYCODE_MEDIA_PREVIOUS) { emit("prev", -1); return true; }
                        }
                    }
                    return super.onMediaButtonEvent(mediaButton);
                }
                @Override public void onCustomAction(String action, Bundle extras) {
                    if ("like".equals(action)) { liked = !liked; metaKey = ""; apply(); }
                    emit(action, -1);
                }
            }, main);
            PendingIntent open = openApp(c);
            if (open != null) session.setSessionActivity(open);
        } catch (Exception e) {
            session = null;
        }
    }

    private void apply() {
        ensureSession();
        if (session == null) return;
        if ("none".equals(state) || title.length() == 0) { endAll(); return; }

        if (!art.equals(artFor)) {
            artFor = art;
            Bitmap hit = art.length() > 0 ? artCache.get(art) : null;
            artBmp = hit;
            if (hit == null && art.length() > 0) loadArt(art);
        }

        String mk = title + "\n" + artist + "\n" + album + "\n" + (live ? 0 : durMs / 1000) + "\n" + System.identityHashCode(artBmp);
        if (!mk.equals(metaKey)) {
            metaKey = mk;
            MediaMetadata.Builder m = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                    .putString(MediaMetadata.METADATA_KEY_ALBUM, album)
                    .putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE, title)
                    .putString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, artist);
            if (!live && durMs > 0) m.putLong(MediaMetadata.METADATA_KEY_DURATION, durMs);
            Bitmap pic = cover();
            if (pic != null) {
                m.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, pic);
                m.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, pic);
            }
            try { session.setMetadata(m.build()); } catch (Exception e) { }
        }
        pushState();
        try { if (!session.isActive()) session.setActive(true); } catch (Exception e) { }

        String nk = metaKey + "\n" + isPlaying() + "\n" + podcast + "\n" + live + "\n" + liked + "\n" + likeable + "\n" + backSec + "\n" + fwdSec;
        if (!nk.equals(noteKey) || !foreground) {
            noteKey = nk;
            showNotification();
        }
    }

    private void pushState() {
        if (session == null) return;
        boolean playing = isPlaying();
        long acts = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP;
        if (podcast) acts |= PlaybackState.ACTION_REWIND | PlaybackState.ACTION_FAST_FORWARD;
        else acts |= PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        if (!live && durMs > 0) acts |= PlaybackState.ACTION_SEEK_TO;
        int st = "buffering".equals(state) ? PlaybackState.STATE_BUFFERING : playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        long pos = live ? PlaybackState.PLAYBACK_POSITION_UNKNOWN : (durMs > 0 ? Math.min(posMs, durMs) : posMs);
        PlaybackState.Builder b = new PlaybackState.Builder()
                .setActions(acts)
                .setState(st, pos, st == PlaybackState.STATE_PLAYING ? rate : 0f, SystemClock.elapsedRealtime());
        Context c = getContext();
        // Android 13 and newer draw these next to play-pause on the lock screen and in quick settings
        if (podcast) {
            b.addCustomAction(new PlaybackState.CustomAction.Builder("rewind", "Back " + backSec + " seconds", rewIcon(c)).build());
            b.addCustomAction(new PlaybackState.CustomAction.Builder("forward", "Forward " + fwdSec + " seconds", fwdIcon(c)).build());
            b.addCustomAction(new PlaybackState.CustomAction.Builder("prev", "Previous episode", icon(c, "ic_tt_prev", android.R.drawable.ic_media_previous)).build());
            b.addCustomAction(new PlaybackState.CustomAction.Builder("next", "Next episode", icon(c, "ic_tt_next", android.R.drawable.ic_media_next)).build());
        } else if (likeable) {
            b.addCustomAction(new PlaybackState.CustomAction.Builder("like", liked ? "Remove from favorites" : "Add to favorites",
                    icon(c, liked ? "ic_tt_heart_fill" : "ic_tt_heart", android.R.drawable.btn_star)).build());
        }
        try { session.setPlaybackState(b.build()); } catch (Exception e) { }
    }

    // ---------- the notification (also what Android 12 and older show on the lock screen) ----------

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Now playing", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Music controls on the lock screen and in notifications");
        ch.setShowBadge(false);
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    /** Builds the player notification. Called by the service, on the main thread. */
    Notification buildNotification(Context c) {
        if (session == null || title.length() == 0 || "none".equals(state)) return null;
        ensureChannel(c);
        boolean playing = isPlaying();
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        int[] compact = { 0, 1, 2 };
        if (podcast) {
            b.addAction(action(c, "ic_tt_prev", android.R.drawable.ic_media_previous, "Previous episode", "prev", 5));
            b.addAction(new Notification.Action.Builder(rewIcon(c), "Back " + backSec + " seconds", button(c, "rewind", 1)).build());
        } else {
            b.addAction(action(c, "ic_tt_prev", android.R.drawable.ic_media_previous, "Previous", "prev", 1));
        }
        b.addAction(action(c, playing ? "ic_tt_pause" : "ic_tt_play", playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pause" : "Play", "toggle", 2));
        if (podcast) {
            b.addAction(new Notification.Action.Builder(fwdIcon(c), "Forward " + fwdSec + " seconds", button(c, "forward", 3)).build());
            b.addAction(action(c, "ic_tt_next", android.R.drawable.ic_media_next, "Next episode", "next", 6));
            compact = new int[] { 1, 2, 3 };
        } else {
            b.addAction(action(c, "ic_tt_next", android.R.drawable.ic_media_next, "Next", "next", 3));
            if (likeable) {
                b.addAction(action(c, liked ? "ic_tt_heart_fill" : "ic_tt_heart", android.R.drawable.btn_star,
                        liked ? "Remove from favorites" : "Add to favorites", "like", 4));
            }
        }
        Notification.MediaStyle style = new Notification.MediaStyle()
                .setMediaSession(session.getSessionToken())
                .setShowActionsInCompactView(compact);
        b.setStyle(style)
                .setSmallIcon(drawable(c, "ic_stat_tunetune", android.R.drawable.ic_media_play))
                .setContentTitle(title)
                .setContentText(artist)
                .setShowWhen(false)
                .setOnlyAlertOnce(true)
                .setOngoing(playing)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setColor(0xFFFF375F);
        if (Build.VERSION.SDK_INT >= 26) b.setColorized(true);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);
        Bitmap pic = cover();
        if (pic != null) b.setLargeIcon(pic);
        PendingIntent open = openApp(c);
        if (open != null) b.setContentIntent(open);
        return b.build();
    }

    private void showNotification() {
        Context c = getContext();
        if (TuneMediaService.self != null && foreground) {
            Notification note = buildNotification(c);
            if (note != null && nm != null) { try { nm.notify(NOTIFICATION_ID, note); } catch (Exception e) { } }
            return;
        }
        // first time (or after Android stopped the service): start the service that keeps music going with the screen off
        try {
            Intent i = new Intent(c, TuneMediaService.class).setAction("tt.show");
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception e) {
            // Android 12+ can refuse to start it while the app is in the background — the controls still show
            Notification note = buildNotification(c);
            if (note != null && nm != null) { try { nm.notify(NOTIFICATION_ID, note); } catch (Exception e2) { } }
        }
    }

    private void endAll() {
        metaKey = ""; noteKey = "";
        if (session != null) {
            try {
                session.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_NONE, 0, 0f).build());
                session.setActive(false);
            } catch (Exception e) { }
        }
        TuneMediaService s = TuneMediaService.self;
        if (s != null) s.halt();
        foreground = false;
        if (nm != null) { try { nm.cancel(NOTIFICATION_ID); } catch (Exception e) { } }
    }

    /** The app's task was swiped away or the app closed: its player is gone, so the controls go too. */
    void appClosed() {
        state = "none";
        endAll();
    }

    @Override
    protected void handleOnDestroy() {
        main.post(new Runnable() {
            public void run() {
                appClosed();
                if (session != null) { try { session.release(); } catch (Exception e) { } session = null; }
                if (self == TuneMediaPlugin.this) self = null;
            }
        });
        artPool.shutdownNow();
        super.handleOnDestroy();
    }

    // ---------- pictures ----------

    private Bitmap cover() {
        if (artBmp != null) return artBmp;
        if (appIcon == null) {
            try {
                Context c = getContext();
                Drawable d = c.getPackageManager().getApplicationIcon(c.getApplicationInfo());
                Bitmap bm = Bitmap.createBitmap(256, 256, Bitmap.Config.ARGB_8888);
                Canvas cv = new Canvas(bm);
                d.setBounds(0, 0, 256, 256);
                d.draw(cv);
                appIcon = bm;
            } catch (Exception e) { appIcon = null; }
        }
        return appIcon;
    }

    private void loadArt(final String url) {
        try {
            artPool.execute(new Runnable() {
                public void run() {
                    final Bitmap bm = fetchBitmap(url);
                    main.post(new Runnable() {
                        public void run() {
                            if (bm == null) return;
                            artCache.put(url, bm);
                            if (url.equals(artFor)) { artBmp = bm; apply(); }
                        }
                    });
                }
            });
        } catch (Exception e) { }
    }

    private static Bitmap fetchBitmap(String url) {
        try {
            byte[] data;
            if (url.startsWith("data:")) {
                if (url.startsWith("data:image/svg")) return null;
                int i = url.indexOf(";base64,");
                if (i < 0) return null;
                data = Base64.decode(url.substring(i + 8), Base64.DEFAULT);
            } else if (url.startsWith("http://") || url.startsWith("https://")) {
                data = download(url);
            } else return null;
            if (data == null || data.length == 0) return null;
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            int sample = 1;
            while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= ART_PX) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            Bitmap bm = BitmapFactory.decodeByteArray(data, 0, data.length, o2);
            if (bm == null) return null;
            int big = Math.max(bm.getWidth(), bm.getHeight());
            if (big > ART_PX) {
                float k = ART_PX / (float) big;
                Bitmap s = Bitmap.createScaledBitmap(bm, Math.max(1, Math.round(bm.getWidth() * k)), Math.max(1, Math.round(bm.getHeight() * k)), true);
                if (s != bm) bm.recycle();
                bm = s;
            }
            return bm;
        } catch (Throwable e) {
            return null;
        }
    }

    private static byte[] download(String url) {
        HttpURLConnection con = null;
        try {
            String u = url;
            for (int hop = 0; hop < 4; hop++) {
                con = (HttpURLConnection) new URL(u).openConnection();
                con.setConnectTimeout(8000);
                con.setReadTimeout(10000);
                con.setInstanceFollowRedirects(false);
                con.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) TuneTune");
                int code = con.getResponseCode();
                if (code >= 300 && code < 400) {
                    String loc = con.getHeaderField("Location");
                    con.disconnect(); con = null;
                    if (loc == null) return null;
                    u = new URL(new URL(u), loc).toString();
                    continue;
                }
                if (code != 200) return null;
                InputStream in = con.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int r, total = 0;
                while ((r = in.read(buf)) != -1) {
                    total += r;
                    if (total > 6 * 1024 * 1024) { in.close(); return null; }
                    out.write(buf, 0, r);
                }
                in.close();
                return out.toByteArray();
            }
            return null;
        } catch (Exception e) {
            return null;
        } finally {
            if (con != null) { try { con.disconnect(); } catch (Exception e) { } }
        }
    }

    // ---------- small helpers ----------

    private static String str(String s) { return s == null ? "" : s; }
    private static double num(Double d) { return d == null || d.isNaN() || d.isInfinite() ? 0 : d; }

    private static int drawable(Context c, String name, int fallback) {
        int id = 0;
        try { id = c.getResources().getIdentifier(name, "drawable", c.getPackageName()); } catch (Exception e) { }
        return id != 0 ? id : fallback;
    }

    private static int icon(Context c, String name, int fallback) { return drawable(c, name, fallback); }

    private static final int[] SKIP_ICONS = { 5, 10, 15, 30, 45, 60 };
    private static int nearest(int s) { int best = 15; for (int v : SKIP_ICONS) if (Math.abs(v - s) < Math.abs(best - s)) best = v; return best; }
    @SuppressWarnings("deprecation")
    private int rewIcon(Context c) { return drawable(c, "ic_tt_rew_" + nearest(backSec), drawable(c, "ic_tt_rew", android.R.drawable.ic_media_rew)); }
    @SuppressWarnings("deprecation")
    private int fwdIcon(Context c) { return drawable(c, "ic_tt_fwd_" + nearest(fwdSec), drawable(c, "ic_tt_fwd", android.R.drawable.ic_media_ff)); }

    @SuppressWarnings("deprecation")
    private static Notification.Action action(Context c, String iconName, int fallback, String label, String what, int code) {
        return new Notification.Action.Builder(drawable(c, iconName, fallback), label, button(c, what, code)).build();
    }

    static PendingIntent button(Context c, String what, int code) {
        Intent i = new Intent(c, TuneMediaService.class).setAction("tt.btn." + what);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return Build.VERSION.SDK_INT >= 26 ? PendingIntent.getForegroundService(c, 7300 + code, i, flags) : PendingIntent.getService(c, 7300 + code, i, flags);
    }

    static PendingIntent openApp(Context c) {
        try {
            Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            if (i == null) return null;
            i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            return PendingIntent.getActivity(c, 7299, i, flags);
        } catch (Exception e) {
            return null;
        }
    }
}
