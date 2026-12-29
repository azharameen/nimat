package com.ibdalabs.nimat;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NimatAlertBridge")
public class NimatAlertBridgePlugin extends Plugin {
    private static final String PREFS_NAME = "nimat_alert_bridge_prefs";
    private static final String KEY_RINGER_ACTIVE = "snapshot_active";
    private static final String KEY_PREV_RINGER = "prev_ringer";
    private static final String KEY_PREV_FILTER = "prev_filter";

    @Override
    public void load() {
        super.load();
        ensureChannelsInternal(false);
        MasjidQuietRestoreReceiver.reconcileIfExpired(getContext());
    }

    private Uri getChimeUri() {
        return Uri.parse(
            ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + getContext().getPackageName() + "/raw/nimat_chime"
        );
    }

    private void ensureChannelsInternal(boolean bypassDndRequested) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        AudioAttributes alarmAttrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        Uri chimeUri = getChimeUri();

        boolean policyGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || nm.isNotificationPolicyAccessGranted();

        // 1. Fard DND Bypass channel
        NotificationChannel fardBypass = new NotificationChannel(
            "fard_dnd_bypass",
            "Fard Prayers (DND Override)",
            NotificationManager.IMPORTANCE_HIGH
        );
        fardBypass.setDescription("Mandatory 5 Fard prayer alerts when Do Not Disturb override is opted in.");
        fardBypass.enableVibration(true);
        fardBypass.setVibrationPattern(new long[]{0, 250, 150, 250});
        fardBypass.setSound(chimeUri, alarmAttrs);
        if (policyGranted && bypassDndRequested) {
            fardBypass.setBypassDnd(true);
        }
        nm.createNotificationChannel(fardBypass);

        // 2. Fard Vibrate-Only channel (Silent mode & Masjid Quiet)
        NotificationChannel fardVibrate = new NotificationChannel(
            "fard_vibrate_only",
            "Fard Prayers (Silent Vibrate)",
            NotificationManager.IMPORTANCE_HIGH
        );
        fardVibrate.setDescription("Discreet vibration alerts for Fard prayers in Silent mode or Masjid Quiet mode.");
        fardVibrate.enableVibration(true);
        fardVibrate.setVibrationPattern(new long[]{0, 220, 140, 220});
        fardVibrate.setSound(null, null);
        nm.createNotificationChannel(fardVibrate);

        // 3. Fard System Sound channel
        NotificationChannel fardSystem = new NotificationChannel(
            "fard_system",
            "Fard Prayers (System Tone)",
            NotificationManager.IMPORTANCE_HIGH
        );
        fardSystem.setDescription("Five daily Fard prayers using your device's default notification tone.");
        fardSystem.enableVibration(true);
        nm.createNotificationChannel(fardSystem);

        // 4. Fard Standard Chime channel
        NotificationChannel fardStandard = new NotificationChannel(
            "fard_standard",
            "Fard Prayers (Soft Chime)",
            NotificationManager.IMPORTANCE_HIGH
        );
        fardStandard.setDescription("Five daily Fard prayers with a pure two-tone chime.");
        fardStandard.enableVibration(true);
        fardStandard.setSound(chimeUri, alarmAttrs);
        nm.createNotificationChannel(fardStandard);

        // 5. Sunnah & Calendar Gentle channel
        NotificationChannel sunnahGentle = new NotificationChannel(
            "sunnah_gentle",
            "Sunnah, Hifz & Calendar Reminders",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        sunnahGentle.setDescription("Gentle reminders for Hifz, Adhkar, Jumu'ah, and Islamic calendar dates.");
        sunnahGentle.enableVibration(true);
        sunnahGentle.setSound(chimeUri, alarmAttrs);
        nm.createNotificationChannel(sunnahGentle);

        // 6. Sunnah System Tone channel
        NotificationChannel sunnahSystem = new NotificationChannel(
            "sunnah_system",
            "Reminders (System Tone)",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        sunnahSystem.setDescription("Optional worship and calendar reminders using your device default sound.");
        sunnahSystem.enableVibration(true);
        nm.createNotificationChannel(sunnahSystem);
    }

    @PluginMethod
    public void getDeviceNotificationCapabilities(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        AlarmManager alm = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);

        boolean exactAlarmGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && alm != null) {
            exactAlarmGranted = alm.canScheduleExactAlarms();
        }

        boolean dndPolicyGranted = true;
        boolean dndActive = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && nm != null) {
            dndPolicyGranted = nm.isNotificationPolicyAccessGranted();
            int filter = nm.getCurrentInterruptionFilter();
            dndActive = filter != NotificationManager.INTERRUPTION_FILTER_ALL
                && filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
        }

        String ringerMode = "unknown";
        if (am != null) {
            int mode = am.getRingerMode();
            if (mode == AudioManager.RINGER_MODE_SILENT) ringerMode = "silent";
            else if (mode == AudioManager.RINGER_MODE_VIBRATE) ringerMode = "vibrate";
            else if (mode == AudioManager.RINGER_MODE_NORMAL) ringerMode = "normal";
        }

        String wifiSsid = "";
        try {
            WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                WifiInfo info = wm.getConnectionInfo();
                if (info != null && info.getSSID() != null) {
                    wifiSsid = info.getSSID().replace("\"", "");
                }
            }
        } catch (Exception ignored) {
            // SSID may require fine location permission on Android 10+
        }

        JSObject out = new JSObject();
        out.put("exactAlarmGranted", exactAlarmGranted);
        out.put("dndPolicyGranted", dndPolicyGranted);
        out.put("dndActive", dndActive);
        out.put("ringerMode", ringerMode);
        out.put("timeSensitiveGranted", true);
        out.put("wifiSsid", wifiSsid);
        call.resolve(out);
    }

    @PluginMethod
    public void syncNotificationChannels(PluginCall call) {
        boolean bypassDnd = Boolean.TRUE.equals(call.getBoolean("bypassDnd", false));
        ensureChannelsInternal(bypassDnd);
        JSObject out = new JSObject();
        out.put("synced", true);
        call.resolve(out);
    }

    @PluginMethod
    public void applyMasjidAutoSilence(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);

        if (nm == null || am == null) {
            JSObject res = new JSObject();
            res.put("applied", false);
            call.resolve(res);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !nm.isNotificationPolicyAccessGranted()) {
            JSObject res = new JSObject();
            res.put("applied", false);
            res.put("reason", "dnd_policy_required");
            call.resolve(res);
            return;
        }

        try {
            long defaultRestoreMs = System.currentTimeMillis() + 45L * 60_000L;
            Long restoreArg = call.getLong("restoreAtMs");
            long restoreAtMs = (restoreArg != null && restoreArg > System.currentTimeMillis())
                ? restoreArg
                : defaultRestoreMs;
            String masjidName = call.getString("masjidName", "");

            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit();
            if (!prefs.getBoolean(KEY_RINGER_ACTIVE, false)) {
                editor
                    .putBoolean(KEY_RINGER_ACTIVE, true)
                    .putInt(KEY_PREV_RINGER, am.getRingerMode())
                    .putInt(
                        KEY_PREV_FILTER,
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                            ? nm.getCurrentInterruptionFilter()
                            : 1
                    );
            }
            editor
                .putLong(MasjidQuietRestoreReceiver.KEY_RESTORE_AT, restoreAtMs)
                .putString(MasjidQuietRestoreReceiver.KEY_MASJID_NAME, masjidName != null ? masjidName : "")
                .apply();

            am.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);
            MasjidQuietRestoreReceiver.scheduleRestoreAlarm(ctx, restoreAtMs);
            MasjidQuietRestoreReceiver.showOngoingMasjidNotification(ctx, masjidName);

            JSObject res = new JSObject();
            res.put("applied", true);
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("applied", false);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void restoreDeviceSound(PluginCall call) {
        boolean restored = MasjidQuietRestoreReceiver.restoreSoundNow(getContext());
        JSObject res = new JSObject();
        res.put("restored", restored);
        call.resolve(res);
    }

    @PluginMethod
    public void reconcileMasjidAutoSilence(PluginCall call) {
        boolean restored = MasjidQuietRestoreReceiver.reconcileIfExpired(getContext());
        JSObject res = new JSObject();
        res.put("restored", restored);
        call.resolve(res);
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open exact alarm settings");
        }
    }

    @PluginMethod
    public void openDndPolicySettings(PluginCall call) {
        try {
            Intent intent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                : new Intent(Settings.ACTION_SOUND_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open Do Not Disturb settings");
        }
    }
}
