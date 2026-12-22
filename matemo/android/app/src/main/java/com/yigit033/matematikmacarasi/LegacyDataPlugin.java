package com.yigit033.matematikmacarasi;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.Map;
import java.util.Set;

/**
 * What the Kotlin app (versionCode 25 and before) kept on this phone, for the first launch of the rewrite
 * (frontend/lib/legacy.ts): its SharedPreferences files, read as they are and handed over as
 * { file: { key: value } }. Only the files the move uses; sign-in tokens and update prompts are left out.
 * Nothing is changed or deleted: the files stay where they are.
 */
@CapacitorPlugin(name = "LegacyData")
public class LegacyDataPlugin extends Plugin {

    private static final String[] FILES = {
        "star_manager_prefs", "game_progress",
        "user_prefs",
        "avatar_prefs", "avatar3_customization_v1",
        "premium_prefs", "premium_code_prefs", "cf_premium_license_v1", "device_prefs", "daily_premium_bonus",
        "space_expedition_v2", "space_expedition_free_checkpoint_v1",
        "balloon_adventure_v2", "balloon_adventure_free_checkpoint_v1",
        "math_maze_adventure_v2",
        "market_adventure_premium_v1",
        "geometry_castle_v1", "geometry_castle_free_checkpoint_v1",
        "pattern_forest_v1", "pattern_forest_free_checkpoint_v1",
        "fraction_crystals_v1", "fraction_crystals_free_checkpoint_v1",
        "time_tower_v1", "time_tower_free_checkpoint_v1",
        "number_hunt_worlds_v3", "number_hunt_worlds_free_v3",
        "sayi_avi_2_preferences", "forest_adventure_v1", "temple_adventure_v1",
        "p2_learning_pilot_v1", "p3_learning_analytics_v1", "o6_learning_access_v1",
        "audio_settings", "matematik_macerasi_ayarlar", "notification_prefs",
    };

    @PluginMethod
    public void read(PluginCall call) {
        Context context = getContext();
        File dir = new File(context.getApplicationInfo().dataDir, "shared_prefs");
        JSObject files = new JSObject();
        for (String name : FILES) {
            // getSharedPreferences would make an empty file for a name that isn't there: look first.
            if (!new File(dir, name + ".xml").exists()) continue;
            SharedPreferences prefs = context.getSharedPreferences(name, Context.MODE_PRIVATE);
            JSObject values = new JSObject();
            for (Map.Entry<String, ?> entry : prefs.getAll().entrySet()) {
                Object value = entry.getValue();
                try {
                    if (value instanceof Set) {
                        JSArray list = new JSArray();
                        for (Object item : (Set<?>) value) list.put(String.valueOf(item));
                        values.put(entry.getKey(), list);
                    } else if (value instanceof Float) {
                        float f = (Float) value;
                        if (!Float.isNaN(f) && !Float.isInfinite(f)) values.put(entry.getKey(), (double) f);
                    } else if (value instanceof Long) {
                        values.put(entry.getKey(), ((Long) value).longValue());
                    } else if (value != null) {
                        values.put(entry.getKey(), value);
                    }
                } catch (Exception ignored) {
                    // One odd value doesn't stop the rest.
                }
            }
            files.put(name, values);
        }
        JSObject result = new JSObject();
        result.put("files", files);
        call.resolve(result);
    }
}
