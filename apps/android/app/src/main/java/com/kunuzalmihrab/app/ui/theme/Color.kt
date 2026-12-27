package com.kunuzalmihrab.app.ui.theme

import androidx.compose.ui.graphics.Color

/** The brand colours, copied from packages/design-system/src/tokens.ts. */
object Brand {
    val Emerald = Color(0xFF0D8374)
    val Deep = Color(0xFF075C54)
    val Night = Color(0xFF04332E)
    val Gold = Color(0xFFF7AC1F)
    val Mint = Color(0xFF6FD3C3)
}

enum class ThemeName { Sepia, Light, Dark }

/**
 * One set of semantic colours, the same names the website's tokens use, so a screen written here
 * reads the same way on the site and in the app.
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
    background = Color(0xFFFAFBFA),
    surface = Color(0xFFF3F7F6),
    surfaceAlt = Color(0xFFE5EEEC),
    border = Color(0xFFD5E0DD),
    text = Color(0xFF1F2A28),
    textMuted = Color(0xFF52605D),
    link = Color(0xFF075C54),
    primary = Color(0xFF08665C),
    onPrimary = Color(0xFFFFFFFF),
    accent = Color(0xFF075C54),
    band = Color(0xFFFAFBFA),
    onBand = Color(0xFF1F2A28),
    danger = Color(0xFFB42318),
    success = Color(0xFF1D7044),
    quranText = Color(0xFF000000),
    verseMarker = Color(0xFF9A5F00),
)

val SepiaColors = MihrabColors(
    background = Color(0xFFFFF9EE),
    surface = Color(0xFFF7EEDD),
    surfaceAlt = Color(0xFFEFE3CC),
    border = Color(0xFFE2D5BA),
    text = Color(0xFF1A1612),
    textMuted = Color(0xFF5C574E),
    link = Color(0xFF075C54),
    primary = Color(0xFF08665C),
    onPrimary = Color(0xFFFFFFFF),
    accent = Color(0xFF075C54),
    band = Color(0xFFFFF9EE),
    onBand = Color(0xFF1A1612),
    danger = Color(0xFFA3291F),
    success = Color(0xFF1F6A3C),
    quranText = Color(0xFF0A0806),
    verseMarker = Color(0xFF855200),
)

val DarkColors = MihrabColors(
    background = Color(0xFF111716),
    surface = Color(0xFF1A2220),
    surfaceAlt = Color(0xFF242E2B),
    border = Color(0xFF33403D),
    text = Color(0xFFECF1EF),
    textMuted = Color(0xFFA7B4B0),
    link = Color(0xFF6FD3C3),
    primary = Color(0xFF6FD3C3),
    onPrimary = Color(0xFF04332E),
    accent = Color(0xFF6FD3C3),
    band = Color(0xFF111716),
    onBand = Color(0xFFECF1EF),
    danger = Color(0xFFF0A39A),
    success = Color(0xFF9ED3A8),
    quranText = Color(0xFFF4F8F7),
    verseMarker = Color(0xFFF0B94A),
)

fun colorsFor(theme: ThemeName): MihrabColors = when (theme) {
    ThemeName.Sepia -> SepiaColors
    ThemeName.Light -> LightColors
    ThemeName.Dark -> DarkColors
}
