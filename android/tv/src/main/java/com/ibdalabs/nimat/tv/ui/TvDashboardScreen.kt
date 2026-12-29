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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import com.ibdalabs.nimat.tv.prayer.NextPrayerInfo
import com.ibdalabs.nimat.tv.prayer.PrayerSlot
import com.ibdalabs.nimat.tv.prayer.PrayerTimeCalculator
import com.ibdalabs.nimat.tv.prayer.TvCityPreset
import kotlinx.coroutines.delay
import java.time.ZonedDateTime
import java.time.chrono.HijrahDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val TvTheme = NimatDesignTokens.Dark
private val SanctuaryBackground = TvTheme.canvas
private val SanctuaryCard = TvTheme.surface
private val SanctuaryEmerald = TvTheme.accent
private val SanctuaryEmeraldDeep = TvTheme.subtle
private val ParchmentInk = TvTheme.ink
private val ParchmentMuted = TvTheme.muted
private val CardBorderSubtle = TvTheme.border

@Composable
fun TvDashboardScreen(
    modifier: Modifier = Modifier
) {
    val cities = remember { PrayerTimeCalculator.cityPresets }
    var selectedCity by remember { mutableStateOf(cities.first()) }
    var nowZoned by remember { mutableStateOf(ZonedDateTime.now(selectedCity.zoneId)) }
    var selectedPrayer by remember { mutableStateOf<String?>(null) }

    val timeFormatter = remember { DateTimeFormatter.ofPattern("hh:mm:ss a", Locale.ENGLISH) }
    val gregorianFormatter = remember {
        DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH)
    }
    val hijriFormatter = remember {
        DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)
    }

    LaunchedEffect(selectedCity) {
        while (true) {
            nowZoned = ZonedDateTime.now(selectedCity.zoneId)
            delay(1_000L)
        }
    }

    val currentDate = nowZoned.toLocalDate()
    val hijriDateText = remember(currentDate) {
        val hijrah = HijrahDate.from(currentDate)
        "${hijriFormatter.format(hijrah)} AH"
    }
    val gregorianDateText = remember(currentDate) {
        gregorianFormatter.format(currentDate)
    }

    val schedule = remember(selectedCity, currentDate) {
        PrayerTimeCalculator.calculateDailyPrayers(selectedCity, currentDate)
    }
    val nextPrayer = remember(schedule, nowZoned) {
        PrayerTimeCalculator.resolveNextPrayer(schedule, nowZoned)
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(SanctuaryBackground, SanctuaryCard, SanctuaryBackground)
                )
            )
            .padding(horizontal = 56.dp, vertical = 30.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top bar: brand identity, date line, live city clock, and D-pad city switcher.
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = "Nimat - Live with Islam · Learn · Worship · Inspire",
                            color = SanctuaryEmerald,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.SemiBold,
                            letterSpacing = 0.4.sp
                        )
                        val isFriday = nowZoned.dayOfWeek == java.time.DayOfWeek.FRIDAY
                        val hijrahMonth = HijrahDate.from(currentDate).get(java.time.temporal.ChronoField.MONTH_OF_YEAR)
                        val ambientBadge = when {
                            hijrahMonth == 9 && isFriday -> "  ·  Ramadan & Jumu'ah · Al-Kahf"
                            hijrahMonth == 9 -> "  ·  Ramadan Mubarak"
                            isFriday -> "  ·  Jumu'ah · Surah Al-Kahf"
                            else -> ""
                        }
                        Text(
                            text = "$hijriDateText  ·  $gregorianDateText  ·  Sunrise ${schedule.sunriseFormatted}$ambientBadge",
                            color = ParchmentMuted,
                            fontSize = 15.sp
                        )
                    }

                    Column(horizontalAlignment = Alignment.End) {
                        Text(
                            text = timeFormatter.format(nowZoned),
                            color = ParchmentInk,
                            fontSize = 34.sp,
                            fontWeight = FontWeight.Light,
                            letterSpacing = 1.sp
                        )
                        Text(
                            text = "${selectedCity.name}, ${selectedCity.country}",
                            color = ParchmentMuted,
                            fontSize = 13.sp
                        )
                    }
                }

                CitySwitcherBar(
                    cities = cities,
                    selectedCity = selectedCity,
                    onSelectCity = { city ->
                        selectedCity = city
                        nowZoned = ZonedDateTime.now(city.zoneId)
                    }
                )
            }

            // Next Salah Hero Card + 5 Daily Prayer Cards.
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(18.dp)
            ) {
                NextSalahHeroCard(
                    nextPrayer = nextPrayer,
                    cityName = selectedCity.name,
                    onClick = { selectedPrayer = nextPrayer.name }
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    schedule.fardPrayers.forEach { entry ->
                        val isNext = entry.name == nextPrayer.name
                        val isSelected = entry.name == selectedPrayer
                        PrayerTimeCard(
                            entry = entry,
                            isNext = isNext,
                            isSelected = isSelected,
                            onClick = { selectedPrayer = entry.name },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Calm daily ayah reflection footer (100% ad-free, offline-first).
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
                    color = ParchmentInk,
                    fontSize = 24.sp,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "“Unquestionably, by the remembrance of Allah hearts are assured.”",
                    color = ParchmentMuted,
                    fontSize = 18.sp,
                    fontStyle = FontStyle.Italic,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "Surah Ar-Ra'd 13:28",
                    color = SanctuaryEmerald,
                    fontSize = 13.sp,
                    letterSpacing = 0.6.sp
                )
            }
        }
    }
}

@Composable
private fun CitySwitcherBar(
    cities: List<TvCityPreset>,
    selectedCity: TvCityPreset,
    onSelectCity: (TvCityPreset) -> Unit
) {
    LazyRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        items(cities, key = { it.name }) { city ->
            val isSelected = city.name == selectedCity.name
            Surface(
                onClick = { onSelectCity(city) },
                shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(999.dp)),
                colors = ClickableSurfaceDefaults.colors(
                    containerColor = if (isSelected) SanctuaryEmeraldDeep else SanctuaryCard,
                    focusedContainerColor = lerp(SanctuaryEmeraldDeep, SanctuaryEmerald, 0.28f),
                    contentColor = ParchmentInk,
                    focusedContentColor = ParchmentInk
                ),
                border = ClickableSurfaceDefaults.border(
                    border = Border(
                        border = BorderStroke(
                            width = if (isSelected) 1.5.dp else 1.dp,
                            color = if (isSelected) SanctuaryEmerald else CardBorderSubtle
                        ),
                        shape = RoundedCornerShape(999.dp)
                    ),
                    focusedBorder = Border(
                        border = BorderStroke(2.5.dp, SanctuaryEmerald),
                        shape = RoundedCornerShape(999.dp)
                    )
                ),
                scale = ClickableSurfaceDefaults.scale(focusedScale = 1.05f)
            ) {
                Text(
                    text = city.name,
                    color = if (isSelected) ParchmentInk else ParchmentMuted,
                    fontSize = 14.sp,
                    fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                    modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp)
                )
            }
        }
    }
}

@Composable
private fun NextSalahHeroCard(
    nextPrayer: NextPrayerInfo,
    cityName: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(20.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = SanctuaryEmeraldDeep,
            focusedContainerColor = lerp(SanctuaryEmeraldDeep, SanctuaryEmerald, 0.34f),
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
                .padding(horizontal = 36.dp, vertical = 24.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "NEXT SALAH · $cityName".uppercase(Locale.ENGLISH),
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
                        text = nextPrayer.name,
                        color = ParchmentInk,
                        fontSize = 40.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = nextPrayer.arabicName,
                        color = ParchmentInk.copy(alpha = 0.88f),
                        fontSize = 28.sp
                    )
                }
            }

            Column(
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = nextPrayer.formattedTime,
                    color = ParchmentInk,
                    fontSize = 42.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "Starts in ${nextPrayer.countdown}",
                    color = ParchmentInk.copy(alpha = 0.90f),
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Medium,
                    letterSpacing = 0.6.sp
                )
            }
        }
    }
}

@Composable
private fun PrayerTimeCard(
    entry: PrayerSlot,
    isNext: Boolean,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val baseColor = when {
        isNext -> lerp(SanctuaryCard, SanctuaryEmerald, 0.14f)
        isSelected -> SanctuaryEmeraldDeep
        else -> SanctuaryCard
    }

    Surface(
        onClick = onClick,
        shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(16.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = baseColor,
            focusedContainerColor = lerp(SanctuaryEmeraldDeep, SanctuaryEmerald, 0.22f),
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
        modifier = modifier.height(138.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp, vertical = 16.dp),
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
                text = entry.formattedTime,
                color = ParchmentInk,
                fontSize = 25.sp,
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
