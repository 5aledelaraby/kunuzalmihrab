package com.kunuzalmihrab.app.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * One palette, in three families and nothing else.
 *
 * - Ink: the dark emerald the brand is built on, and the neutral papers derived from it.
 * - Gold: the single accent, used for rules, the selected tab and a saved verse.
 * - Signal: red and green, only for states.
 *
 * Every surface, card, border and label in the app is drawn from these, so a screen cannot end up
 * with three creams and two greens. The values are the app's own; they are not sampled from the site.
 */
object Brand {
    // Ink family
    val Ink = Color(0xFF0C4A42)
    val InkDeep = Color(0xFF07332D)
    val InkSoft = Color(0xFF16695E)
    val Mint = Color(0xFF8FD6C8)

    // Gold family
    val Gold = Color(0xFFC08A2E)
    val GoldSoft = Color(0xFFE7C98A)

    // Paper family, warm and close to the ink
    val Paper = Color(0xFFF7F5F0)
    val PaperRaised = Color(0xFFFDFCF9)
    val PaperSunken = Color(0xFFEDEAE2)
    val PaperLine = Color(0xFFDBD6CA)

    // Dark family
    val Night = Color(0xFF0E1513)
    val NightRaised = Color(0xFF16211E)
    val NightSunken = Color(0xFF1E2B27)
    val NightLine = Color(0xFF2C3B36)
}

enum class ThemeName { Sepia, Light, Dark }

/**
 * The semantic colours screens read. The names are the website's, so a screen written here reads the
 * same way on the site and in the app, but the values are the app's own palette.
 */
data class MihrabColors(
    val background: Color,
    val surface: Color,
    val surfaceAlt: Color,
    val border: Color,
    val text: Color,
    val textMuted: Color,
    val link: Color,
    val primary: Color,
    val onPrimary: Color,
    val accent: Color,
    val band: Color,
    val onBand: Color,
    val danger: Color,
    val success: Color,
    val quranText: Color,
    val verseMarker: Color,
)

val LightColors = MihrabColors(
    background = Brand.Paper,
    surface = Brand.PaperRaised,
    surfaceAlt = Brand.PaperSunken,
    border = Brand.PaperLine,
    text = Color(0xFF13211E),
    textMuted = Color(0xFF5C6A66),
    link = Brand.Ink,
    primary = Brand.Ink,
    onPrimary = Color(0xFFFFFFFF),
    accent = Brand.Gold,
    band = Brand.Paper,
    onBand = Color(0xFF13211E),
    danger = Color(0xFF9B2C22),
    success = Color(0xFF1D6B45),
    quranText = Color(0xFF0A1513),
    verseMarker = Brand.Gold,
)

val SepiaColors = MihrabColors(
    background = Color(0xFFF6EFE2),
    surface = Color(0xFFFBF6EC),
    surfaceAlt = Color(0xFFEBE2D1),
    border = Color(0xFFD9CEB8),
    text = Color(0xFF1B1712),
    textMuted = Color(0xFF5D564B),
    link = Brand.Ink,
    primary = Brand.Ink,
    onPrimary = Color(0xFFFFFFFF),
    accent = Brand.Gold,
    band = Color(0xFFF6EFE2),
    onBand = Color(0xFF1B1712),
    danger = Color(0xFF8E2A20),
    success = Color(0xFF1D6340),
    quranText = Color(0xFF0A0806),
    verseMarker = Brand.Gold,
)

val DarkColors = MihrabColors(
    background = Brand.Night,
    surface = Brand.NightRaised,
    surfaceAlt = Brand.NightSunken,
    border = Brand.NightLine,
    text = Color(0xFFEAF0ED),
    textMuted = Color(0xFF9CAAA5),
    link = Brand.Mint,
    primary = Brand.Mint,
    onPrimary = Brand.InkDeep,
    accent = Brand.GoldSoft,
    band = Brand.Night,
    onBand = Color(0xFFEAF0ED),
    danger = Color(0xFFF0A39A),
    success = Color(0xFF9ED3A8),
    quranText = Color(0xFFF4F8F7),
    verseMarker = Brand.GoldSoft,
)

fun colorsFor(theme: ThemeName): MihrabColors = when (theme) {
    ThemeName.Sepia -> SepiaColors
    ThemeName.Light -> LightColors
    ThemeName.Dark -> DarkColors
}
