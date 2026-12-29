package com.kunuzalmihrab.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import com.kunuzalmihrab.app.ui.theme.Brand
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
        enter = fadeIn(tween(180, easing = Motion.Gentle)) +
            slideInVertically(tween(380, easing = Motion.Emphasis)) { it / 4 } +
            androidx.compose.animation.scaleIn(tween(380, easing = Motion.Emphasis), initialScale = 0.86f),
    ) {
        content()
    }
}

@Composable
fun StaggeredItem(index: Int, content: @Composable () -> Unit) {
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay((index % 10) * 80L)
        shown = true
    }
    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(tween(420, easing = Motion.Gentle)) +
            slideInVertically(tween(560, easing = Motion.Emphasis)) { it / 2 } +
            androidx.compose.animation.scaleIn(tween(560, easing = Motion.Emphasis), initialScale = 0.90f),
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

/**
 * A tile or an icon that answers the finger: it gives under the press and springs back. The scale is
 * small on purpose (a card that jumps looks broken), but the spring is fast, so the tap is felt
 * rather than waited for.
 */
@Composable
fun Pressable(
    modifier: Modifier = Modifier,
    pressedScale: Float = 0.93f,
    onClick: () -> Unit,
    content: @Composable BoxScope.() -> Unit,
) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) pressedScale else 1f,
        animationSpec = spring(dampingRatio = 0.38f, stiffness = 1_100f),
        label = "press",
    )
    Box(
        modifier = modifier
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clickable(
                interactionSource = interaction,
                indication = LocalIndication.current,
                onClick = onClick,
            ),
        content = content,
    )
}

/**
 * A band of gold light crossing a surface, forever. Drawn over the card rather than inside it, so
 * the words under it never move.
 */
@Composable
fun GoldShimmer(
    modifier: Modifier = Modifier,
    periodMillis: Int = 3_400,
    alpha: Float = 0.30f,
) {
    val transition = rememberInfiniteTransition(label = "shimmer")
    val x by transition.animateFloat(
        initialValue = -0.6f,
        targetValue = 1.6f,
        animationSpec = infiniteRepeatable(tween(periodMillis, easing = androidx.compose.animation.core.LinearEasing)),
        label = "shimmerX",
    )
    androidx.compose.foundation.Canvas(modifier) {
        val band = size.width * 0.34f
        val centre = size.width * x
        drawRect(
            Brush.linearGradient(
                colors = listOf(Color.Transparent, Brand.Gold.copy(alpha = alpha), Color.Transparent),
                start = Offset(centre - band, 0f),
                end = Offset(centre + band, size.height * 0.4f),
            ),
        )
    }
}
