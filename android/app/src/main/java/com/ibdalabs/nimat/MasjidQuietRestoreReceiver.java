package com.ibdalabs.nimat;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Build;
import androidx.core.content.ContextCompat;

public class MasjidQuietRestoreReceiver extends BroadcastReceiver {
    public static final String ACTION_RESTORE_MASJID_SOUND = "com.ibdalabs.nimat.ACTION_RESTORE_MASJID_SOUND";
    public static final String PREFS_NAME = "nimat_alert_bridge_prefs";
    public static final String KEY_RINGER_ACTIVE = "snapshot_active";
    public static final String KEY_PREV_RINGER = "prev_ringer";
    public static final String KEY_PREV_FILTER = "prev_filter";
    public static final String KEY_RESTORE_AT = "restore_at_ms";
    public static final String KEY_MASJID_NAME = "masjid_name";
    private static final int MASJID_NOTIFICATION_ID = 9045;
    private static final int RESTORE_REQUEST_CODE = 9045;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (ACTION_RESTORE_MASJID_SOUND.equals(action)) {
            restoreSoundNow(context);
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (!prefs.getBoolean(KEY_RINGER_ACTIVE, false)) return;
            long restoreAtMs = prefs.getLong(KEY_RESTORE_AT, 0L);
            if (restoreAtMs <= 0L || restoreAtMs <= System.currentTimeMillis()) {
                restoreSoundNow(context);
            } else {
                scheduleRestoreAlarm(context, restoreAtMs);
                showOngoingMasjidNotification(context, prefs.getString(KEY_MASJID_NAME, null));
            }
        }
    }

    public static boolean restoreSoundNow(Context ctx) {
        if (ctx == null) return false;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        cancelRestoreAlarm(ctx);
        cancelOngoingMasjidNotification(ctx);

        if (!prefs.getBoolean(KEY_RINGER_ACTIVE, false)) {
            return false;
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);

        try {
            int prevRinger = prefs.getInt(KEY_PREV_RINGER, AudioManager.RINGER_MODE_NORMAL);
            int prevFilter = prefs.getInt(KEY_PREV_FILTER, 1);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && nm != null && nm.isNotificationPolicyAccessGranted()) {
                nm.setInterruptionFilter(prevFilter);
            }
            if (am != null) {
                am.setRingerMode(prevRinger);
            }
            prefs.edit()
                .putBoolean(KEY_RINGER_ACTIVE, false)
                .remove(KEY_RESTORE_AT)
                .remove(KEY_MASJID_NAME)
                .apply();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean reconcileIfExpired(Context ctx) {
        if (ctx == null) return false;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_RINGER_ACTIVE, false)) return false;
        long restoreAtMs = prefs.getLong(KEY_RESTORE_AT, 0L);
        if (restoreAtMs > 0L && restoreAtMs <= System.currentTimeMillis()) {
            return restoreSoundNow(ctx);
        }
        return false;
    }

    public static void scheduleRestoreAlarm(Context ctx, long restoreAtMs) {
        if (ctx == null) return;
        AlarmManager alm = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (alm == null) return;

        long safeTarget = Math.max(System.currentTimeMillis() + 60_000L, restoreAtMs);
        PendingIntent pi = buildRestorePendingIntent(ctx, PendingIntent.FLAG_UPDATE_CURRENT);
        if (pi == null) return;

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alm.canScheduleExactAlarms()) {
                    alm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTarget, pi);
                } else {
                    alm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTarget, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTarget, pi);
            } else {
                alm.set(AlarmManager.RTC_WAKEUP, safeTarget, pi);
            }
        } catch (SecurityException ignored) {
            try {
                alm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTarget, pi);
            } catch (Exception ignoredInner) {
                // Non-fatal fallback to JS foreground restore
            }
        }
    }

    public static void cancelRestoreAlarm(Context ctx) {
        if (ctx == null) return;
        AlarmManager alm = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        PendingIntent existing = buildRestorePendingIntent(ctx, PendingIntent.FLAG_NO_CREATE);
        if (alm != null && existing != null) {
            alm.cancel(existing);
            existing.cancel();
        }
    }

    public static void showOngoingMasjidNotification(Context ctx, String masjidName) {
        if (ctx == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            int perm = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS);
            if (perm != PackageManager.PERMISSION_GRANTED) return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        PendingIntent restorePi = buildRestorePendingIntent(ctx, PendingIntent.FLAG_UPDATE_CURRENT);
        Intent launchIntent = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent contentPi = launchIntent != null
            ? PendingIntent.getActivity(
                ctx,
                RESTORE_REQUEST_CODE + 1,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            )
            : null;

        String detail = (masjidName != null && !masjidName.trim().isEmpty())
            ? masjidName.trim() + " · Device in Vibrate. Sound restores after prayer."
            : "Device in Vibrate · Tap Restore Sound to unmute early.";

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(ctx, "fard_vibrate_only")
            : new Notification.Builder(ctx);

        builder
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle("Masjid Quiet Active")
            .setContentText(detail)
            .setOngoing(true)
            .setOnlyAlertOnce(true);

        if (contentPi != null) {
            builder.setContentIntent(contentPi);
        }
        if (restorePi != null) {
            Notification.Action restoreAction = new Notification.Action.Builder(
                null,
                "Restore Sound",
                restorePi
            ).build();
            builder.addAction(restoreAction);
        }

        try {
            nm.notify(MASJID_NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {
            // Non-fatal if OS blocks foreground notification
        }
    }

    public static void cancelOngoingMasjidNotification(Context ctx) {
        if (ctx == null) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(MASJID_NOTIFICATION_ID);
        }
    }

    private static PendingIntent buildRestorePendingIntent(Context ctx, int baseFlags) {
        Intent intent = new Intent(ctx, MasjidQuietRestoreReceiver.class);
        intent.setAction(ACTION_RESTORE_MASJID_SOUND);
        int flags = baseFlags | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, RESTORE_REQUEST_CODE, intent, flags);
    }
}
