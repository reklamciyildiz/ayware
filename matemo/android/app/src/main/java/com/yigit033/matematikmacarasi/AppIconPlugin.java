package com.yigit033.matematikmacarasi;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The launcher icon (Profil → Uygulama ikonu), as the Kotlin app's IconLauncherManager: each icon is an activity-alias
 * of MainActivity (AndroidManifest.xml, the Kotlin app's names), exactly one enabled. The chosen one is enabled before
 * the others are turned off, so the app is never without an icon; MainActivity is never touched.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    private static final String[] ICONS = { "brand", "classic", "robot", "space" };
    private static final String[] ALIASES = { ".BrandIconActivity", ".DefaultIconActivity", ".RobotIconActivity", ".SpaceIconActivity" };

    private ComponentName component(Context context, int i) {
        return new ComponentName(context.getPackageName(), context.getPackageName() + ALIASES[i]);
    }

    /** The icon on the launcher now: the enabled alias, or the brand's (the manifest's default). */
    @PluginMethod
    public void get(PluginCall call) {
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        String current = ICONS[0];
        for (int i = 0; i < ALIASES.length; i++) {
            if (pm.getComponentEnabledSetting(component(context, i)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                current = ICONS[i];
                break;
            }
        }
        JSObject result = new JSObject();
        result.put("icon", current);
        call.resolve(result);
    }

    @PluginMethod
    public void set(PluginCall call) {
        String icon = call.getString("icon", "");
        int chosen = -1;
        for (int i = 0; i < ICONS.length; i++) if (ICONS[i].equals(icon)) chosen = i;
        if (chosen < 0) {
            call.reject("unknown icon");
            return;
        }
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        try {
            pm.setComponentEnabledSetting(component(context, chosen), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (int i = 0; i < ALIASES.length; i++) {
                if (i == chosen) continue;
                pm.setComponentEnabledSetting(component(context, i), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
            call.resolve();
        } catch (Exception e) {
            // Put the brand icon back so the app can still be found, as Kotlin did.
            try {
                pm.setComponentEnabledSetting(component(context, 0), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            } catch (Exception ignored) {}
            call.reject("icon not changed", e);
        }
    }
}
