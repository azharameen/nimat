package com.ibdalabs.nimat;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NimatWearBridgePlugin.class);
        registerPlugin(NimatAlertBridgePlugin.class);
        registerPlugin(NimatHealthBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
