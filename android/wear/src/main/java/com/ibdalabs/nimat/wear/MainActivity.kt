package com.ibdalabs.nimat.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.MaterialTheme
import com.ibdalabs.nimat.wear.sync.WearDataSyncManager
import com.ibdalabs.nimat.wear.ui.WearHomeScreen

private val NimatEmerald = Color(0xFF0F5C45)
private val NimatDeepBackground = Color(0xFF0B1210)
private val NimatSand = Color(0xFFF7EFDB)
private val NimatSurface = Color(0xFF14211D)
private val NimatSurfaceHigh = Color(0xFF1B2C27)
private val NimatMutedSand = Color(0xFFCBBFA3)

private val NimatWearColorScheme = ColorScheme(
    primary = NimatEmerald,
    primaryDim = Color(0xFF0B4635),
    onPrimary = NimatSand,
    secondary = NimatMutedSand,
    onSecondary = NimatDeepBackground,
    background = NimatDeepBackground,
    onBackground = NimatSand,
    surfaceContainerLow = NimatSurface,
    surfaceContainer = NimatSurface,
    surfaceContainerHigh = NimatSurfaceHigh,
    onSurface = NimatSand,
    onSurfaceVariant = NimatMutedSand,
)

class MainActivity : ComponentActivity() {

    private val syncManager: WearDataSyncManager by lazy {
        WearDataSyncManager(applicationContext)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            DisposableEffect(syncManager) {
                syncManager.startListening()
                onDispose {
                    syncManager.stopListening()
                }
            }
            NimatWearTheme {
                WearHomeScreen(syncManager = syncManager)
            }
        }
    }
}

@Composable
fun NimatWearTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = NimatWearColorScheme,
        content = content,
    )
}
