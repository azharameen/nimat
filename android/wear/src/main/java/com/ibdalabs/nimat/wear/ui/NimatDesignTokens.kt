// AUTO-GENERATED from src/data/themes.ts by scripts/generate-design-tokens.ts.
// Do NOT edit manually. Run `npm run tokens:generate` after updating src/data/themes.ts.

package com.ibdalabs.nimat.wear.ui

import androidx.compose.ui.graphics.Color

data class NimatThemeTokens(
    val id: String,
    val label: String,
    val isDark: Boolean,
    val canvas: Color,
    val surface: Color,
    val subtle: Color,
    val ink: Color,
    val body: Color,
    val muted: Color,
    val accent: Color,
    val accentInk: Color,
    val gold: Color,
    val border: Color,
    val glow: Color,
)

object NimatDesignTokens {
    const val DEFAULT_THEME_ID = "mushaf"

    val Mushaf = NimatThemeTokens(
        id = "mushaf",
        label = "Mushaf Cream",
        isDark = false,
        canvas = Color(0xFFF7EFDB),
        surface = Color(0xFFFCF8ED),
        subtle = Color(0xFFECE1C5),
        ink = Color(0xFF1B1914),
        body = Color(0xFF2F2B22),
        muted = Color(0xFF5D5648),
        accent = Color(0xFF125B43),
        accentInk = Color(0xFFFAF5E8),
        gold = Color(0xFF96681B),
        border = Color(0x5C96681B),
        glow = Color(0x1796681B),
    )

    val Light = NimatThemeTokens(
        id = "light",
        label = "Parchment",
        isDark = false,
        canvas = Color(0xFFFAF7F2),
        surface = Color(0xFFFFFFFF),
        subtle = Color(0xFFF2ECE1),
        ink = Color(0xFF18221D),
        body = Color(0xFF2C3A33),
        muted = Color(0xFF52615A),
        accent = Color(0xFF0F5C45),
        accentInk = Color(0xFFFAF7F2),
        gold = Color(0xFF9E7328),
        border = Color(0x5C9E7328),
        glow = Color(0x179E7328),
    )

    val Sepia = NimatThemeTokens(
        id = "sepia",
        label = "Sepia",
        isDark = false,
        canvas = Color(0xFFF3EAD6),
        surface = Color(0xFFFBF6E9),
        subtle = Color(0xFFE8DCC2),
        ink = Color(0xFF271E14),
        body = Color(0xFF3E3122),
        muted = Color(0xFF6C5A46),
        accent = Color(0xFF185742),
        accentInk = Color(0xFFFAF5E8),
        gold = Color(0xFF8E611E),
        border = Color(0x6B8E611E),
        glow = Color(0x1A8E611E),
    )

    val Sage = NimatThemeTokens(
        id = "sage",
        label = "Calm Sage",
        isDark = false,
        canvas = Color(0xFFEAF2EC),
        surface = Color(0xFFF6FAF7),
        subtle = Color(0xFFDCE9DF),
        ink = Color(0xFF14231B),
        body = Color(0xFF253B30),
        muted = Color(0xFF4A6356),
        accent = Color(0xFF0E5A42),
        accentInk = Color(0xFFF4FAF6),
        gold = Color(0xFF8C6621),
        border = Color(0x4D0E5A42),
        glow = Color(0x140E5A42),
    )

    val Elder = NimatThemeTokens(
        id = "elder",
        label = "Elder Comfort",
        isDark = false,
        canvas = Color(0xFFFBF8EE),
        surface = Color(0xFFFFFFFF),
        subtle = Color(0xFFEDE6D4),
        ink = Color(0xFF0D120F),
        body = Color(0xFF1A221E),
        muted = Color(0xFF38443D),
        accent = Color(0xFF094A36),
        accentInk = Color(0xFFFFFFFF),
        gold = Color(0xFF7D520F),
        border = Color(0x570D120F),
        glow = Color(0x127D520F),
    )

    val Kids = NimatThemeTokens(
        id = "kids",
        label = "Young Learners",
        isDark = false,
        canvas = Color(0xFFF2F8F3),
        surface = Color(0xFFFFFFFF),
        subtle = Color(0xFFE2EFE6),
        ink = Color(0xFF162B22),
        body = Color(0xFF254236),
        muted = Color(0xFF48685B),
        accent = Color(0xFF0B7259),
        accentInk = Color(0xFFFFFFFF),
        gold = Color(0xFFC27612),
        border = Color(0x57C27612),
        glow = Color(0x170B7259),
    )

    val Dark = NimatThemeTokens(
        id = "dark",
        label = "Night Sanctuary",
        isDark = true,
        canvas = Color(0xFF0B1210),
        surface = Color(0xFF131E1A),
        subtle = Color(0xFF1A2823),
        ink = Color(0xFFF3EFE6),
        body = Color(0xFFDCD7CC),
        muted = Color(0xFFA7B4AE),
        accent = Color(0xFF2FA67D),
        accentInk = Color(0xFF08120F),
        gold = Color(0xFFD6AE5E),
        border = Color(0x61D6AE5E),
        glow = Color(0x1F2FA67D),
    )

    val Oled = NimatThemeTokens(
        id = "oled",
        label = "OLED Black",
        isDark = true,
        canvas = Color(0xFF000000),
        surface = Color(0xFF0A0E0D),
        subtle = Color(0xFF131917),
        ink = Color(0xFFEEEAE0),
        body = Color(0xFFD6D1C6),
        muted = Color(0xFF98A59F),
        accent = Color(0xFF34B388),
        accentInk = Color(0xFF030A08),
        gold = Color(0xFFDFB868),
        border = Color(0x66DFB868),
        glow = Color(0x1F2FA67D),
    )

    val allThemes: Map<String, NimatThemeTokens> = mapOf(
        "mushaf" to Mushaf,
        "light" to Light,
        "sepia" to Sepia,
        "sage" to Sage,
        "elder" to Elder,
        "kids" to Kids,
        "dark" to Dark,
        "oled" to Oled,
    )

    fun byId(id: String?): NimatThemeTokens = allThemes[id] ?: Mushaf
}
