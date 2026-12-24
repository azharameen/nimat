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
import com.ibdalabs.nimat.wear.ui.NimatDesignTokens
import com.ibdalabs.nimat.wear.ui.WearHomeScreen

private val WearTokens = NimatDesignTokens.Dark

private val NimatWearColorScheme = ColorScheme(
    primary = WearTokens.accent,
    primaryDim = WearTokens.subtle,
    onPrimary = WearTokens.accentInk,
    secondary = WearTokens.gold,
    onSecondary = WearTokens.accentInk,
    background = WearTokens.canvas,
    onBackground = WearTokens.ink,
    surfaceContainerLow = WearTokens.surface,
    surfaceContainer = WearTokens.surface,
    surfaceContainerHigh = WearTokens.subtle,
    onSurface = WearTokens.ink,
    onSurfaceVariant = WearTokens.muted,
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
