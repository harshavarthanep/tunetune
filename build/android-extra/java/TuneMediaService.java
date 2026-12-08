package com.h24creationz.tunetune;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/**
 * Keeps Tune Tune playing with the screen off and holds the player notification.
 * Notification buttons (Android 12 and older) arrive here and go straight back to the app.
 */
public class TuneMediaService extends Service {
    static volatile TuneMediaService self;

    @Override
    public void onCreate() {
        super.onCreate();
        self = this;
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        TuneMediaPlugin p = TuneMediaPlugin.self;
        Notification note = p != null ? p.buildNotification(this) : null;
        if (note == null || "tt.stop".equals(a)) {
            // Android expects a notification within seconds of starting; show a quiet one and leave right away
            if (note == null) note = placeholder();
            goForeground(note);
            halt();
            return START_NOT_STICKY;
        }
        goForeground(note);
        if (a != null && a.startsWith("tt.btn.")) p.fromButton(a.substring(7));
        return START_NOT_STICKY;
    }

    private Notification placeholder() {
        TuneMediaPlugin.ensureChannel(this);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, TuneMediaPlugin.CHANNEL)
                : new Notification.Builder(this);
        int icon = getResources().getIdentifier("ic_stat_tunetune", "drawable", getPackageName());
        return b.setSmallIcon(icon != 0 ? icon : android.R.drawable.ic_media_play).setContentTitle("Tune Tune").build();
    }

    private void goForeground(Notification note) {
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(TuneMediaPlugin.NOTIFICATION_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(TuneMediaPlugin.NOTIFICATION_ID, note);
            TuneMediaPlugin p = TuneMediaPlugin.self;
            if (p != null) p.foreground = true;
        } catch (Exception e) {
            // Android may refuse while the app is in the background; the notification is still posted by the app
        }
    }

    @SuppressWarnings("deprecation")
    void halt() {
        TuneMediaPlugin p = TuneMediaPlugin.self;
        if (p != null) p.foreground = false;
        try {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
        } catch (Exception e) { }
        stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // the app was swiped away: its player stopped with it, so remove the controls instead of leaving dead buttons
        TuneMediaPlugin p = TuneMediaPlugin.self;
        if (p != null) p.appClosed();
        else halt();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (self == this) self = null;
        TuneMediaPlugin p = TuneMediaPlugin.self;
        if (p != null) p.foreground = false;
        super.onDestroy();
    }
}
