package com.yigit033.matematikmacarasi;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The app's own plugins (the launcher icon; the Kotlin app's saved data; the premium code's device id) are
        // registered before the bridge starts.
        registerPlugin(AppIconPlugin.class);
        registerPlugin(LegacyDataPlugin.class);
        registerPlugin(DeviceIdPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
