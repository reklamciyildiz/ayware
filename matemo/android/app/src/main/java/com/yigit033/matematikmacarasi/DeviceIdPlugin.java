package com.yigit033.matematikmacarasi;

import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.UUID;

/**
 * The device id premium codes are bound to (frontend/lib/premium-code.ts), exactly as the Kotlin app's
 * DeviceIdManager made it: the one already kept in `device_prefs` / `unique_device_id`, else the Android ID, else a
 * random UUID, kept there. The same file and key, so a code activated in the Kotlin app is the same device here and its
 * licence renews without the code being asked again (the Cloudflare Worker hashes this id).
 */
@CapacitorPlugin(name = "DeviceId")
public class DeviceIdPlugin extends Plugin {

    private static final String PREFS = "device_prefs";
    private static final String KEY = "unique_device_id";
    /** The Android ID a few old devices and emulators all share (Kotlin skipped it too). */
    private static final String SHARED_ANDROID_ID = "9774d56d682e549c";

    @PluginMethod
    public void get(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String id = prefs.getString(KEY, null);
        if (id == null || id.isEmpty()) {
            try {
                id = Settings.Secure.getString(context.getContentResolver(), Settings.Secure.ANDROID_ID);
            } catch (Exception ignored) {
                id = null;
            }
            if (id == null || id.isEmpty() || SHARED_ANDROID_ID.equals(id)) id = UUID.randomUUID().toString();
            prefs.edit().putString(KEY, id).commit();
        }
        JSObject result = new JSObject();
        result.put("id", id);
        call.resolve(result);
    }
}
