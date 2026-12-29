package com.ibdalabs.nimat.tv

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.ui.graphics.Color
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.darkColorScheme
import com.ibdalabs.nimat.tv.ui.TvDashboardScreen

private val NimatTvColorScheme = darkColorScheme(
    primary = Color(0xFF1D9A72),
    onPrimary = Color(0xFFF7EFDB),
    primaryContainer = Color(0xFF0F5C45),
    onPrimaryContainer = Color(0xFFF7EFDB),
    background = Color(0xFF0B1210),
    onBackground = Color(0xFFF7EFDB),
    surface = Color(0xFF14211C),
    onSurface = Color(0xFFF7EFDB),
    surfaceVariant = Color(0xFF1A2B24),
    onSurfaceVariant = Color(0xFFC8C2B0),
    border = Color(0xFF23382F)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Keep the living-room / Masjid sanctuary display awake while active.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContent {
            MaterialTheme(colorScheme = NimatTvColorScheme) {
                TvDashboardScreen()
            }
        }
    }
}
