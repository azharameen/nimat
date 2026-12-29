package com.ibdalabs.nimat;

import android.app.Activity;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Displays Nimat's Health Connect privacy rationale and local-only data policy
 * for both Android 13 (ACTION_SHOW_PERMISSIONS_RATIONALE) and
 * Android 14+ (VIEW_PERMISSION_USAGE / HEALTH_PERMISSIONS).
 */
public class PermissionsRationaleActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        int pad = dp(24);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);

        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setPadding(pad, dp(40), pad, pad);

        TextView title = new TextView(this);
        title.setText("Nimat Health & Wellness Privacy");
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setPadding(0, 0, 0, dp(16));

        TextView body = new TextView(this);
        body.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        body.setLineSpacing(dp(4), 1.0f);
        body.setText(
            "Nimat reads steps, hydration, sleep, heart rate, and active calories from Health Connect "
                + "solely to display your daily wellness summary, suggest authentic Islamic Duas and "
                + "Tasbeeh, and time fasting-aware hydration and sitting-break reminders.\n\n"
                + "• 100% Local on Device: Your health records stay on this device and are never "
                + "uploaded to Nimat servers, Firebase, or third-party advertisers.\n"
                + "• Write Access: Water intake is written back to Health Connect only when you "
                + "explicitly tap to log hydration in Nimat.\n"
                + "• Fasting Awareness: Hydration alerts automatically pause between Fajr and Maghrib "
                + "on Ramadan and logged fasting days.\n"
                + "• Educational Only: Nimat provides spiritual and general well-being reminders and "
                + "does not offer medical diagnoses or replace qualified healthcare professionals.\n\n"
                + "You can revoke any permission or clear all local health records at any time in "
                + "Account & Settings → Health & Wellness or inside Android Health Connect settings."
        );
        body.setPadding(0, 0, 0, dp(24));

        Button closeButton = new Button(this);
        closeButton.setText("Close");
        closeButton.setMinimumHeight(dp(48));
        closeButton.setOnClickListener(v -> finish());

        LinearLayout.LayoutParams btnParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        btnParams.gravity = Gravity.END;

        container.addView(title);
        container.addView(body);
        container.addView(closeButton, btnParams);
        scroll.addView(container);

        setContentView(scroll);
    }

    private int dp(int value) {
        return Math.round(
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
            )
        );
    }
}
