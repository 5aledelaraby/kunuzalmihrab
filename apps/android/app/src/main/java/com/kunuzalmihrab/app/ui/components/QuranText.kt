package com.kunuzalmihrab.app.ui.components

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.sp
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * Quranic text, set the one way the app sets it.
 *
 * The reader's verses render correctly and a card's copy of the same settings did not, so the
 * settings live here once and both places call this: same font family, same size, same line height,
 * same alignment, and — this is the part that mattered — the caller hands it a constrained width.
 * The reader gives its verse `weight(1f)` inside a row; a text measured without that constraint laid
 * the harakat out as a line of their own.
 */
@Composable
fun QuranVerseText(
    text: String,
    fontSp: Int,
    modifier: Modifier = Modifier,
) {
    Text(
        text = text,
        color = mihrabColors.quranText,
        fontFamily = QuranArabic,
        fontSize = fontSp.sp,
        lineHeight = (fontSp * 2.3f).sp,
        textAlign = TextAlign.Start,
        modifier = modifier,
    )
}
