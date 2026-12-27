package com.kunuzalmihrab.app.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Sizes follow the website's scale (0.75 → 2.25rem) and its line heights. The Arabic and Quranic
 * typefaces are the next typography step: the site uses IBM Plex Sans Arabic and Amiri Quran, and
 * both have to be bundled as font resources before the reading screen is built (phase 4).
 */
private val default = FontFamily.Default

val MihrabTypography = Typography(
    displaySmall = TextStyle(fontFamily = default, fontWeight = FontWeight.Bold, fontSize = 36.sp, lineHeight = 47.sp),
    headlineMedium = TextStyle(fontFamily = default, fontWeight = FontWeight.Bold, fontSize = 28.sp, lineHeight = 36.sp),
    headlineSmall = TextStyle(fontFamily = default, fontWeight = FontWeight.SemiBold, fontSize = 22.sp, lineHeight = 29.sp),
    titleLarge = TextStyle(fontFamily = default, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 30.sp),
    titleMedium = TextStyle(fontFamily = default, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 26.sp),
    bodyLarge = TextStyle(fontFamily = default, fontSize = 16.sp, lineHeight = 26.sp),
    bodyMedium = TextStyle(fontFamily = default, fontSize = 14.sp, lineHeight = 23.sp),
    labelLarge = TextStyle(fontFamily = default, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 20.sp),
    labelSmall = TextStyle(fontFamily = default, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 16.sp),
)
