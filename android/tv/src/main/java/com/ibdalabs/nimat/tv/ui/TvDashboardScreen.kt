package com.ibdalabs.nimat.tv.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import kotlinx.coroutines.delay
import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import java.time.chrono.HijrahDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val SanctuaryBackground = Color(0xFF0B1210)
private val SanctuaryCard = Color(0xFF14211C)
private val SanctuaryEmerald = Color(0xFF1D9A72)
private val SanctuaryEmeraldDeep = Color(0xFF0F5C45)
private val ParchmentInk = Color(0xFFF7EFDB)
private val ParchmentMuted = Color(0xFFB8B2A1)
private val CardBorderSubtle = Color(0xFF23382F)

private data class SalahEntry(
    val name: String,
    val arabicName: String,
    val time: LocalTime
)

private val DefaultDailyPrayers = listOf(
    SalahEntry("Fajr", "الفجر", LocalTime.of(5, 15)),
    SalahEntry("Dhuhr", "الظهر", LocalTime.of(12, 30)),
    SalahEntry("Asr", "العصر", LocalTime.of(15, 45)),
    SalahEntry("Maghrib", "المغرب", LocalTime.of(18, 20)),
    SalahEntry("Isha", "العشاء", LocalTime.of(19, 45))
)

private fun resolveNextSalah(now: LocalTime, prayers: List<SalahEntry>): Pair<SalahEntry, Duration> {
    val upcoming = prayers.firstOrNull { it.time.isAfter(now) }
    return if (upcoming != null) {
        upcoming to Duration.between(now, upcoming.time)
    } else {
        val tomorrowFajr = prayers.first()
        val remaining = Duration.between(now, LocalTime.MAX)
            .plusSeconds(1)
            .plus(Duration.between(LocalTime.MIN, tomorrowFajr.time))
        tomorrowFajr to remaining
    }
}

private fun formatCountdown(duration: Duration): String {
    val totalMinutes = duration.toMinutes().coerceAtLeast(0)
    val hours = totalMinutes / 60
    val minutes = totalMinutes % 60
    return if (hours > 0) "${hours}h ${minutes}m remaining" else "${minutes}m remaining"
}

@Composable
fun TvDashboardScreen(
    modifier: Modifier = Modifier
) {
    var currentTime by remember { mutableStateOf(LocalTime.now()) }
    var currentDate by remember { mutableStateOf(LocalDate.now()) }
    var selectedPrayer by remember { mutableStateOf<String?>(null) }

    val timeFormatter = remember { DateTimeFormatter.ofPattern("hh:mm:ss a", Locale.getDefault()) }
    val shortTimeFormatter = remember { DateTimeFormatter.ofPattern("h:mm a", Locale.getDefault()) }
    val gregorianFormatter = remember {
        DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.getDefault())
    }
    val hijriFormatter = remember {
        DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)
    }

    LaunchedEffect(Unit) {
        while (true) {
            currentTime = LocalTime.now()
            currentDate = LocalDate.now()
            delay(1_000L)
        }
    }

    val hijriDateText = remember(currentDate) {
        val hijrah = HijrahDate.from(currentDate)
        "${hijriFormatter.format(hijrah)} AH"
    }
    val gregorianDateText = remember(currentDate) {
        gregorianFormatter.format(currentDate)
    }

    val (nextSalah, remaining) = remember(currentTime) {
        resolveNextSalah(currentTime, DefaultDailyPrayers)
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(SanctuaryBackground, Color(0xFF0E1814), SanctuaryBackground)
                )
            )
            .padding(horizontal = 56.dp, vertical = 36.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Header: brand identity, live clock, and Hijri / Gregorian date line.
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Nimat - Live with Islam · Learn · Worship · Inspire",
                        color = SanctuaryEmerald,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold,
                        letterSpacing = 0.4.sp
                    )
                    Text(
                        text = "$hijriDateText  ·  $gregorianDateText",
                        color = ParchmentMuted,
                        fontSize = 16.sp
                    )
                }

                Text(
                    text = timeFormatter.format(currentTime),
                    color = ParchmentInk,
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Light,
                    letterSpacing = 1.sp
                )
            }

            // Next Salah Hero Card + 5 Daily Prayer Cards.
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(24.dp)
            ) {
                NextSalahHeroCard(
                    prayer = nextSalah,
                    formattedTime = shortTimeFormatter.format(nextSalah.time),
                    countdown = formatCountdown(remaining),
                    onClick = { selectedPrayer = nextSalah.name }
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    DefaultDailyPrayers.forEach { entry ->
                        val isNext = entry.name == nextSalah.name
                        val isSelected = entry.name == selectedPrayer
                        PrayerTimeCard(
                            entry = entry,
                            formattedTime = shortTimeFormatter.format(entry.time),
                            isNext = isNext,
                            isSelected = isSelected,
                            onClick = { selectedPrayer = entry.name },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Calm daily ayah reflection footer (100% ad-free).
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "“Verily, in the remembrance of Allah do hearts find rest.”",
                    color = ParchmentInk,
                    fontSize = 20.sp,
                    fontStyle = FontStyle.Italic,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "Surah Ar-Ra'd 13:28",
                    color = ParchmentMuted,
                    fontSize = 14.sp,
                    letterSpacing = 0.6.sp
                )
            }
        }
    }
}

@Composable
private fun NextSalahHeroCard(
    prayer: SalahEntry,
    formattedTime: String,
    countdown: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(20.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = SanctuaryEmeraldDeep,
            focusedContainerColor = Color(0xFF137054),
            contentColor = ParchmentInk,
            focusedContentColor = ParchmentInk
        ),
        border = ClickableSurfaceDefaults.border(
            border = Border(
                border = BorderStroke(1.dp, SanctuaryEmerald.copy(alpha = 0.45f)),
                shape = RoundedCornerShape(20.dp)
            ),
            focusedBorder = Border(
                border = BorderStroke(3.dp, SanctuaryEmerald),
                shape = RoundedCornerShape(20.dp)
            )
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 36.dp, vertical = 28.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "NEXT SALAH",
                    color = ParchmentInk.copy(alpha = 0.78f),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 1.6.sp
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.Bottom
                ) {
                    Text(
                        text = prayer.name,
                        color = ParchmentInk,
                        fontSize = 42.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = prayer.arabicName,
                        color = ParchmentInk.copy(alpha = 0.88f),
                        fontSize = 30.sp
                    )
                }
            }

            Column(
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = formattedTime,
                    color = ParchmentInk,
                    fontSize = 44.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = countdown,
                    color = ParchmentInk.copy(alpha = 0.85f),
                    fontSize = 16.sp
                )
            }
        }
    }
}

@Composable
private fun PrayerTimeCard(
    entry: SalahEntry,
    formattedTime: String,
    isNext: Boolean,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val baseColor = when {
        isNext -> Color(0xFF183028)
        isSelected -> Color(0xFF192B24)
        else -> SanctuaryCard
    }

    Surface(
        onClick = onClick,
        shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(16.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = baseColor,
            focusedContainerColor = Color(0xFF1C352C),
            contentColor = ParchmentInk,
            focusedContentColor = ParchmentInk
        ),
        border = ClickableSurfaceDefaults.border(
            border = Border(
                border = BorderStroke(
                    width = if (isNext) 2.dp else 1.dp,
                    color = if (isNext) SanctuaryEmerald else CardBorderSubtle
                ),
                shape = RoundedCornerShape(16.dp)
            ),
            focusedBorder = Border(
                border = BorderStroke(3.dp, SanctuaryEmerald),
                shape = RoundedCornerShape(16.dp)
            )
        ),
        scale = ClickableSurfaceDefaults.scale(focusedScale = 1.04f),
        modifier = modifier.height(148.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.Start
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = entry.name,
                    color = if (isNext) SanctuaryEmerald else ParchmentMuted,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = entry.arabicName,
                    color = ParchmentMuted,
                    fontSize = 16.sp
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            Text(
                text = formattedTime,
                color = ParchmentInk,
                fontSize = 26.sp,
                fontWeight = FontWeight.Medium
            )

            Text(
                text = if (isNext) "Upcoming" else "Daily prayer",
                color = if (isNext) SanctuaryEmerald else ParchmentMuted.copy(alpha = 0.72f),
                fontSize = 12.sp,
                letterSpacing = 0.4.sp
            )
        }
    }
}
