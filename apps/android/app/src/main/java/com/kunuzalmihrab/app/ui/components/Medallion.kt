package com.kunuzalmihrab.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The number medallion, in one style wherever it appears: a verse in the reader, a surah in the list.
 * Gold family only, so the two screens cannot disagree about what a medallion looks like.
 */
@Composable
fun Medallion(text: String, size: Dp = 32.dp) {
    val colors = mihrabColors
    Box(
        modifier = Modifier
            .size(size)
            .background(Brand.GoldSoft.copy(alpha = 0.35f), CircleShape)
            .border(1.dp, Brand.Gold.copy(alpha = 0.45f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge,
            color = colors.text,
        )
    }
}
