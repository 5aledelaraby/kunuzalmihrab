package com.kunuzalmihrab.app.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * One palette, in three families and nothing else.
 *
 * - Emerald: the brand's one colour, from the deep ground the app opens on to the pale paper it
 *   reads on. The earlier build was built on a dark teal ink; this is the emerald he asked for, with
 *   the same structure so every screen still draws from one place.
 * - Gold: the single accent, used for rules, the selected tab, a saved verse and the countdown's
 *   underline.
 * - Signal: red and green, only for states.
 *
 * Every surface, card, border and label in the app is drawn from these, so a screen cannot end up
 * with three creams and two greens. The values are the app's own; they are not sampled from the site.
 */
object Brand {
    // Emerald family
    val Ink = Color(0xFF0B6B4F)
    val InkDeep = Color(0xFF04382B)
    val InkSoft = Color(0xFF14795B)
    val Mint = Color(0xFF8FDCC0)
    /** The lighter emerald the glow and the highlights are drawn with. */
    val EmeraldGlow = Color(0xFF2FA07C)

    // Gold family
    val Gold = Color(0xFFC08A2E)
    val GoldSoft = Color(0xFFE7C98A)

    // Paper family, white with the emerald still in it
    val Paper = Color(0xFFE9F4ED)
    val PaperRaised = Color(0xFFF8FCFA)
    val PaperSunken = Color(0xFFDCEDE3)
    val PaperLine = Color(0xFFC2DACC)

    // Night family: the same emerald, after dark
    val Night = Color(0xFF041C16)
    val NightRaised = Color(0xFF07291F)
    val NightSunken = Color(0xFF0B3628)
    val NightLine = Color(0xFF16523D)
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
    text = Color(0xFF0A1F18),
    textMuted = Color(0xFF4C6A5F),
    link = Brand.Ink,
    primary = Brand.Ink,
    onPrimary = Color(0xFFFFFFFF),
    accent = Brand.Gold,
    band = Brand.InkDeep,
    onBand = Color(0xFFEAF6F0),
    danger = Color(0xFF9B2C22),
    success = Color(0xFF1D6B45),
    quranText = Color(0xFF07130F),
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
    band = Brand.InkDeep,
    onBand = Color(0xFFEAF6F0),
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
    text = Color(0xFFE6F3ED),
    textMuted = Color(0xFF93B0A5),
    link = Brand.Mint,
    primary = Brand.Mint,
    onPrimary = Brand.InkDeep,
    accent = Brand.GoldSoft,
    band = Brand.NightRaised,
    onBand = Color(0xFFE6F3ED),
    danger = Color(0xFFF0A39A),
    success = Color(0xFF9ED3A8),
    quranText = Color(0xFFF2F9F5),
    verseMarker = Brand.GoldSoft,
)

fun colorsFor(theme: ThemeName): MihrabColors = when (theme) {
    ThemeName.Sepia -> SepiaColors
    ThemeName.Light -> LightColors
    ThemeName.Dark -> DarkColors
}
