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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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

private const val TASBEEH_TARGET = 33

private data class PrayerTimeEntry(
    val name: String,
    val time: String,
    val isNext: Boolean = false,
)

private data class DhikrPhrase(
    val transliteration: String,
    val arabic: String,
    val meaning: String,
)

private val placeholderPrayers = listOf(
    PrayerTimeEntry(name = "Fajr", time = "05:12"),
    PrayerTimeEntry(name = "Dhuhr", time = "12:28", isNext = true),
    PrayerTimeEntry(name = "Asr", time = "15:46"),
    PrayerTimeEntry(name = "Maghrib", time = "18:19"),
    PrayerTimeEntry(name = "Isha", time = "19:38"),
)

private val dhikrPhrases = listOf(
    DhikrPhrase(
        transliteration = "SubhanAllah",
        arabic = "سُبْحَانَ اللَّهِ",
        meaning = "Glory be to Allah",
    ),
    DhikrPhrase(
        transliteration = "Alhamdulillah",
        arabic = "الْحَمْدُ لِلَّهِ",
        meaning = "All praise is due to Allah",
    ),
    DhikrPhrase(
        transliteration = "Allahu Akbar",
        arabic = "اللَّهُ أَكْبَرُ",
        meaning = "Allah is the Greatest",
    ),
)

@Composable
fun WearHomeScreen() {
    val listState = rememberScalingLazyListState()
    var phraseIndex by rememberSaveable { mutableIntStateOf(0) }
    var count by rememberSaveable { mutableIntStateOf(0) }
    var completedRounds by rememberSaveable { mutableIntStateOf(0) }

    val activePhrase = dhikrPhrases[phraseIndex]
    val haptics = LocalHapticFeedback.current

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
                            text = "Ad-free · Offline ready",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            item {
                PrayerSummaryCard()
            }

            item {
                TasbeehCounterCard(
                    phrase = activePhrase,
                    count = count,
                    target = TASBEEH_TARGET,
                    completedRounds = completedRounds,
                    onIncrement = {
                        val nextCount = count + 1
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
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    },
                    onReset = {
                        count = 0
                        completedRounds = 0
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    },
                )
            }

            item {
                QiblaIndicatorCard()
            }
        }
    }
}

@Composable
private fun PrayerSummaryCard() {
    val nextPrayer = placeholderPrayers.firstOrNull { it.isNext } ?: placeholderPrayers.first()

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
                    text = "Next: ${nextPrayer.name}",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    text = nextPrayer.time,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }

            Text(
                text = "Local placeholder · sync via phone",
                fontSize = 9.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(modifier = Modifier.height(6.dp))

            placeholderPrayers.forEach { prayer ->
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
private fun QiblaIndicatorCard() {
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
                text = "↗ 118° ESE",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.secondary,
            )
            Text(
                text = "Placeholder · sync location from phone",
                fontSize = 9.sp,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
