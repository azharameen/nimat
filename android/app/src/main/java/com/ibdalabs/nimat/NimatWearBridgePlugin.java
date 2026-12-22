package com.ibdalabs.nimat;

import android.net.Uri;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.wearable.DataClient;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataMap;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "NimatWearBridge")
public class NimatWearBridgePlugin extends Plugin {
    private static final String TAG = "NimatWearBridge";
    private static final String PATH_PRAYER_SCHEDULE = "/nimat/prayer-schedule";
    private static final String PATH_QIBLA = "/nimat/qibla";
    private static final String PATH_TASBEEH = "/nimat/tasbeeh";

    private DataClient dataClient;
    private final DataClient.OnDataChangedListener dataListener = new DataClient.OnDataChangedListener() {
        @Override
        public void onDataChanged(DataEventBuffer dataEvents) {
            try {
                for (DataEvent event : dataEvents) {
                    if (event.getType() != DataEvent.TYPE_CHANGED) continue;
                    Uri uri = event.getDataItem().getUri();
                    if (!PATH_TASBEEH.equals(uri.getPath())) continue;
                    DataMap map = DataMapItem.fromDataItem(event.getDataItem()).getDataMap();
                    JSObject out = new JSObject();
                    out.put("phraseId", map.getString("phraseId", "subhanallah"));
                    out.put("count", map.getInt("count", 0));
                    out.put("delta", map.getInt("delta", 0));
                    out.put("resetEpoch", map.getInt("resetEpoch", 0));
                    out.put("timestamp", map.getLong("timestamp", System.currentTimeMillis()));
                    String dailyJson = map.getString("dailyPhraseCountsJson", "");
                    if (!dailyJson.isEmpty()) {
                        try {
                            out.put("dailyPhraseCounts", new JSObject(dailyJson));
                        } catch (JSONException ignored) {
                            // Keep count/delta fallback
                        }
                    }
                    notifyListeners("tasbeehUpdate", out);
                }
            } finally {
                dataEvents.release();
            }
        }
    };

    @Override
    public void load() {
        super.load();
        try {
            dataClient = Wearable.getDataClient(getContext());
            dataClient.addListener(dataListener);
        } catch (Exception e) {
            Log.d(TAG, "Wearable DataClient unavailable: " + e.getMessage());
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (dataClient != null) {
            try {
                dataClient.removeListener(dataListener);
            } catch (Exception ignored) {
                // Ignore cleanup errors
            }
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void pushPrayerSchedule(PluginCall call) {
        if (dataClient == null) {
            JSObject res = new JSObject();
            res.put("synced", false);
            call.resolve(res);
            return;
        }
        try {
            String cityName = call.getString("cityName", "Makkah");
            String nextPrayerName = call.getString("nextPrayerName", "Dhuhr");
            String nextPrayerTime = call.getString("nextPrayerTime", "12:20");
            Double qiblaBearing = call.getDouble("qiblaBearing", 0.0);
            Double lat = call.getDouble("latitude", 21.4225);
            Double lon = call.getDouble("longitude", 39.8262);
            JSArray prayers = call.getArray("prayers");

            PutDataMapRequest scheduleReq = PutDataMapRequest.create(PATH_PRAYER_SCHEDULE);
            DataMap map = scheduleReq.getDataMap();
            map.putString("cityName", cityName);
            map.putString("city", cityName);
            map.putString("nextPrayerName", nextPrayerName);
            map.putString("nextPrayer", nextPrayerName);
            map.putString("nextPrayerTime", nextPrayerTime);
            map.putDouble("qiblaBearing", qiblaBearing != null ? qiblaBearing : 0.0);
            map.putLong("timestamp", System.currentTimeMillis());

            if (prayers != null) {
                for (int i = 0; i < prayers.length(); i++) {
                    JSONObject item = prayers.optJSONObject(i);
                    if (item == null) continue;
                    String id = item.optString("id", "").toLowerCase();
                    String time = item.optString("time", "");
                    if (!id.isEmpty() && !time.isEmpty()) {
                        map.putString(id, time);
                    }
                }
            }

            PutDataMapRequest qiblaReq = PutDataMapRequest.create(PATH_QIBLA);
            DataMap qiblaMap = qiblaReq.getDataMap();
            qiblaMap.putDouble("qiblaBearing", qiblaBearing != null ? qiblaBearing : 0.0);
            qiblaMap.putDouble("lat", lat != null ? lat : 21.4225);
            qiblaMap.putDouble("lon", lon != null ? lon : 39.8262);
            qiblaMap.putLong("timestamp", System.currentTimeMillis());

            dataClient.putDataItem(scheduleReq.asPutDataRequest().setUrgent());
            dataClient.putDataItem(qiblaReq.asPutDataRequest().setUrgent());

            JSObject res = new JSObject();
            res.put("synced", true);
            call.resolve(res);
        } catch (Exception e) {
            Log.w(TAG, "Failed to push prayer schedule to Wear OS", e);
            JSObject res = new JSObject();
            res.put("synced", false);
            call.resolve(res);
        }
    }
}
