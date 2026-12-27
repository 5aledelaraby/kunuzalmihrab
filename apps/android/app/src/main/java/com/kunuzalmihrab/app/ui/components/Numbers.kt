package com.kunuzalmihrab.app.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration

/**
 * Numbers follow the language, not the screen: Arabic-Indic in Arabic, Western in English. One helper
 * so the surah list, the verse medallions and the dashboard cannot drift apart again.
 */
fun formatNumber(value: Int, arabic: Boolean): String =
    if (!arabic) value.toString()
    else value.toString().map { digit -> ('\u0660' + (digit - '0')) }.joinToString("")

@Composable
fun arabicUi(): Boolean {
    val language = LocalConfiguration.current.locales[0]?.language.orEmpty()
    return language == "ar" || language.isEmpty()
}

/** The current number as this language writes it. */
@Composable
fun number(value: Int): String = formatNumber(value, arabicUi())
