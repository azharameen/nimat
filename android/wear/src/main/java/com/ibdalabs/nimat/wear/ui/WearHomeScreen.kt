package com.ibdalabs.nimat.wear.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.Card
import androidx.wear.compose.material3.CardDefaults
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.OutlinedButton
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import com.ibdalabs.nimat.wear.sync.WearDataSyncManager
import com.ibdalabs.nimat.wear.sync.WearPrayerState
import java.util.Calendar
import java.util.Locale
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

private fun matchesCurrentPrayerMinute(rawTime: String, nowCal: Calendar): Boolean {
    val clean = rawTime.trim().uppercase(Locale.US)
    val match = Regex("""^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$""").find(clean) ?: return false
    val rawHour = match.groupValues[1].toIntOrNull() ?: return false
    val minute = match.groupValues[2].toIntOrNull() ?: return false
    val amPm = match.groupValues[3]
    val hour24 = when (amPm) {
        "AM" -> if (rawHour == 12) 0 else rawHour
        "PM" -> if (rawHour < 12) rawHour + 12 else rawHour
        else -> rawHour
    }
    return nowCal.get(Calendar.HOUR_OF_DAY) == hour24 && nowCal.get(Calendar.MINUTE) == minute
}

private const val TASBEEH_TARGET = 33

private data class DhikrPhrase(
    val id: String,
    val transliteration: String,
    val arabic: String,
    val meaning: String,
)

private val dhikrPhrases = listOf(
    DhikrPhrase(
        id = "subhanallah",
        transliteration = "SubhanAllah",
        arabic = "سُبْحَانَ اللَّهِ",
        meaning = "Glory be to Allah",
    ),
    DhikrPhrase(
        id = "alhamdulillah",
        transliteration = "Alhamdulillah",
        arabic = "الْحَمْدُ لِلَّهِ",
        meaning = "All praise is due to Allah",
    ),
    DhikrPhrase(
        id = "allahu_akbar",
        transliteration = "Allahu Akbar",
        arabic = "اللَّهُ أَكْبَرُ",
        meaning = "Allah is the Greatest",
    ),
)

@Composable
fun WearHomeScreen(syncManager: WearDataSyncManager) {
    val listState = rememberScalingLazyListState()
    val prayerState by syncManager.prayerState.collectAsState()
    var phraseIndex by rememberSaveable { mutableIntStateOf(0) }
    var count by rememberSaveable { mutableIntStateOf(0) }
    var completedRounds by rememberSaveable { mutableIntStateOf(0) }
    var resetEpoch by rememberSaveable { mutableIntStateOf(0) }
    val dailyPhraseCounts = remember { mutableStateMapOf<String, Int>() }

    val activePhrase = dhikrPhrases[phraseIndex]
    val haptics = LocalHapticFeedback.current
    var lastHapticSlot by rememberSaveable { mutableStateOf("") }

    LaunchedEffect(prayerState.prayers) {
        while (true) {
            val cal = Calendar.getInstance()
            val dayKey = "${cal.get(Calendar.YEAR)}-${cal.get(Calendar.DAY_OF_YEAR)}"
            val matching = prayerState.prayers.firstOrNull { matchesCurrentPrayerMinute(it.time, cal) }
            if (matching != null) {
                val slotKey = "${dayKey}_${matching.name}"
                if (slotKey != lastHapticSlot) {
                    lastHapticSlot = slotKey
                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                }
            }
            delay(30_000L)
        }
    }

    ScreenScaffold(scrollState = listState) {
        ScalingLazyColumn(
            modifier = Modifier.fillMaxSize(),
            state = listState,
            contentPadding = PaddingValues(
                top = 24.dp,
                start = 10.dp,
                end = 10.dp,
                bottom = 28.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item {
                ListHeader {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "Nimat",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                        Text(
                            text = if (prayerState.isSyncedFromPhone) {
                                "Synced from Phone · ${prayerState.cityName}"
                            } else {
                                "Default Makkah Schedule"
                            },
                            fontSize = 10.sp,
                            color = if (prayerState.isSyncedFromPhone) {
                                MaterialTheme.colorScheme.secondary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant
                            },
                        )
                    }
                }
            }

            item {
                PrayerSummaryCard(prayerState = prayerState)
            }

            item {
                TasbeehCounterCard(
                    phrase = activePhrase,
                    count = count,
                    target = TASBEEH_TARGET,
                    completedRounds = completedRounds,
                    onIncrement = {
                        val nextCount = count + 1
                        dailyPhraseCounts[activePhrase.id] = (dailyPhraseCounts[activePhrase.id] ?: 0) + 1
                        syncManager.sendTasbeehUpdate(
                            phraseId = activePhrase.id,
                            count = nextCount,
                            delta = 1,
                            resetEpoch = resetEpoch,
                            dailyPhraseCounts = dailyPhraseCounts.toMap(),
                        )
                        if (nextCount >= TASBEEH_TARGET) {
                            count = 0
                            completedRounds += 1
                            phraseIndex = (phraseIndex + 1) % dhikrPhrases.size
                            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        } else {
                            count = nextCount
                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        }
                    },
                    onCyclePhrase = {
                        phraseIndex = (phraseIndex + 1) % dhikrPhrases.size
                        count = 0
                        resetEpoch += 1
                        syncManager.sendTasbeehUpdate(
                            phraseId = dhikrPhrases[phraseIndex].id,
                            count = 0,
                            delta = 0,
                            resetEpoch = resetEpoch,
                            dailyPhraseCounts = dailyPhraseCounts.toMap(),
                        )
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    },
                    onReset = {
                        count = 0
                        completedRounds = 0
                        resetEpoch += 1
                        syncManager.sendTasbeehUpdate(
                            phraseId = activePhrase.id,
                            count = 0,
                            delta = 0,
                            resetEpoch = resetEpoch,
                            dailyPhraseCounts = dailyPhraseCounts.toMap(),
                        )
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    },
                )
            }

            item {
                QiblaIndicatorCard(prayerState = prayerState)
            }
        }
    }
}

@Composable
private fun PrayerSummaryCard(prayerState: WearPrayerState) {
    Card(
        onClick = {},
        enabled = false,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainer,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 2.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Next: ${prayerState.nextPrayerName}",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    text = prayerState.nextPrayerTime,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }

            Text(
                text = if (prayerState.isSyncedFromPhone) {
                    "Synced from Phone · ${prayerState.cityName}"
                } else {
                    "Default Makkah Schedule"
                },
                fontSize = 9.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(modifier = Modifier.height(6.dp))

            prayerState.prayers.forEach { prayer ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 1.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = prayer.name,
                        fontSize = 11.sp,
                        fontWeight = if (prayer.isNext) FontWeight.Bold else FontWeight.Normal,
                        color = if (prayer.isNext) {
                            MaterialTheme.colorScheme.onSurface
                        } else {
                            MaterialTheme.colorScheme.onSurfaceVariant
                        },
                    )
                    Text(
                        text = prayer.time,
                        fontSize = 11.sp,
                        fontWeight = if (prayer.isNext) FontWeight.Bold else FontWeight.Normal,
                        color = if (prayer.isNext) {
                            MaterialTheme.colorScheme.secondary
                        } else {
                            MaterialTheme.colorScheme.onSurfaceVariant
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun TasbeehCounterCard(
    phrase: DhikrPhrase,
    count: Int,
    target: Int,
    completedRounds: Int,
    onIncrement: () -> Unit,
    onCyclePhrase: () -> Unit,
    onReset: () -> Unit,
) {
    Card(
        onClick = onIncrement,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = "Tasbeeh",
                fontSize = 10.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = phrase.arabic,
                fontSize = 18.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = phrase.transliteration,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.secondary,
            )
            Text(
                text = phrase.meaning,
                fontSize = 9.sp,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = "$count / $target",
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            if (completedRounds > 0) {
                Text(
                    text = "Completed sets: $completedRounds",
                    fontSize = 9.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = onIncrement,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                ),
            ) {
                Text(
                    text = "Count",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                FilledTonalButton(
                    onClick = onCyclePhrase,
                    modifier = Modifier.weight(1f),
                ) {
                    Text(text = "Next", fontSize = 10.sp)
                }
                OutlinedButton(
                    onClick = onReset,
                    modifier = Modifier.weight(1f),
                ) {
                    Text(text = "Reset", fontSize = 10.sp)
                }
            }
        }
    }
}

@Composable
private fun QiblaIndicatorCard(prayerState: WearPrayerState) {
    val bearing = ((prayerState.qiblaBearingDegrees % 360.0) + 360.0) % 360.0
    val roundedDegrees = bearing.roundToInt() % 360
    val cardinal = compassDirectionLabel(bearing)

    Card(
        onClick = {},
        enabled = false,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainer,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = "Qibla Direction",
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = "↗ ${roundedDegrees}° $cardinal",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.secondary,
            )
            Text(
                text = if (prayerState.isSyncedFromPhone) {
                    "Synced from Phone · ${prayerState.cityName}"
                } else {
                    "Default Makkah Schedule"
                },
                fontSize = 9.sp,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

private fun compassDirectionLabel(degrees: Double): String {
    val directions = listOf(
        "N", "NNE", "NE", "ENE",
        "E", "ESE", "SE", "SSE",
        "S", "SSW", "SW", "WSW",
        "W", "WNW", "NW", "NNW",
    )
    val index = (((degrees + 11.25) % 360.0) / 22.5).toInt()
    return directions[index.coerceIn(0, directions.lastIndex)]
}
