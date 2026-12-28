package com.kunuzalmihrab.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.ui.theme.Motion
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.delay

/**
 * The app's one motion language, in one place so the screens cannot disagree about it.
 *
 * - [ScreenEnter]: a place arriving — it fades up and settles from a little below, so moving between
 *   the five places reads as one surface changing rather than five pages swapping.
 * - [StaggeredItem]: a row of a list, arriving just after the row above it. The delay is capped so a
 *   long list never makes the reader wait.
 * - [GlassPanel]: a raised surface with a lit edge, used where content floats over the background.
 *
 * Nothing here runs while a reader is reading: the entrance finishes in under half a second, and the
 * Quran text itself is never animated.
 */
@Composable
fun ScreenEnter(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { shown = true }
    AnimatedVisibility(
        visible = shown,
        modifier = modifier,
        enter = fadeIn(tween(320, easing = Motion.Gentle)) +
            slideInVertically(tween(460, easing = Motion.Emphasis)) { it / 22 },
    ) {
        content()
    }
}

@Composable
fun StaggeredItem(index: Int, content: @Composable () -> Unit) {
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay((index % 10) * 45L)
        shown = true
    }
    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(tween(360, easing = Motion.Gentle)) +
            slideInVertically(tween(440, easing = Motion.Emphasis)) { it / 3 } +
            androidx.compose.animation.scaleIn(tween(440, easing = Motion.Emphasis), initialScale = 0.92f),
    ) {
        content()
    }
}

@Composable
fun GlassPanel(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(20.dp),
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = mihrabColors
    Column(
        modifier = modifier
            .clip(shape)
            .background(colors.surface.copy(alpha = 0.74f))
            .border(1.dp, colors.border.copy(alpha = 0.75f), shape),
        content = content,
    )
}
