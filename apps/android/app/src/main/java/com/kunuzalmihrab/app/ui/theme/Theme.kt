package com.kunuzalmihrab.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

val LocalMihrabColors = staticCompositionLocalOf { LightColors }

/** Brand colours plus the Material 3 scheme built from them; the app keeps its identity in both looks. */
@Composable
fun MihrabTheme(
    theme: ThemeName = ThemeName.Light,
    content: @Composable () -> Unit,
) {
    val colors = colorsFor(theme)
    val language = LocalConfiguration.current.locales[0]?.language.orEmpty()
    val typography = mihrabTypography(if (language == "ar" || language.isEmpty()) PlexArabic else InterLatin)
    val scheme = if (theme == ThemeName.Dark) {
        darkColorScheme(
            primary = colors.primary,
            onPrimary = colors.onPrimary,
            secondary = Brand.Gold,
            background = colors.background,
            onBackground = colors.text,
            surface = colors.surface,
            onSurface = colors.text,
            surfaceVariant = colors.surfaceAlt,
            onSurfaceVariant = colors.textMuted,
            outline = colors.border,
            error = colors.danger,
            primaryContainer = Brand.PaperSunken,
            onPrimaryContainer = Brand.InkDeep,
            secondaryContainer = Brand.GoldSoft.copy(alpha = 0.45f),
            onSecondaryContainer = Brand.InkDeep,
            tertiary = Brand.Gold,
            onTertiary = Brand.Night,
            surfaceContainer = colors.surface,
            surfaceContainerHigh = colors.surfaceAlt,
            surfaceContainerLow = colors.background,
        )
    } else {
        lightColorScheme(
            primary = colors.primary,
            onPrimary = colors.onPrimary,
            secondary = Brand.Gold,
            background = colors.background,
            onBackground = colors.text,
            surface = colors.surface,
            onSurface = colors.text,
            surfaceVariant = colors.surfaceAlt,
            onSurfaceVariant = colors.textMuted,
            outline = colors.border,
            error = colors.danger,
            primaryContainer = Brand.InkDeep,
            onPrimaryContainer = Color(0xFFFFFFFF),
            secondaryContainer = Brand.Gold.copy(alpha = 0.30f),
            onSecondaryContainer = Brand.Night,
            tertiary = Brand.Gold,
            onTertiary = Brand.Night,
            surfaceContainer = colors.surface,
            surfaceContainerHigh = colors.surfaceAlt,
            surfaceContainerLow = colors.background,
        )
    }
    CompositionLocalProvider(LocalMihrabColors provides colors) {
        MaterialTheme(colorScheme = scheme, typography = typography, content = content)
    }
}

/** Shortcut for the app's own colours inside a screen. */
val mihrabColors: MihrabColors
    @Composable get() = LocalMihrabColors.current
