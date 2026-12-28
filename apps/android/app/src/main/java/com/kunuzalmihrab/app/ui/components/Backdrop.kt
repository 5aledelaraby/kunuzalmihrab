package com.kunuzalmihrab.app.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The ground the whole app sits on: an emerald wash rather than a flat colour, a lattice of eight
 * pointed stars drawn from the same emerald, and one soft glow that breathes.
 *
 * The lattice is drawn once and never animated: on a phone the pattern is hundreds of strokes, and
 * moving them every frame would cost the scroll. Only the glow's own layer moves.
 */
@Composable
fun MihrabBackdrop(modifier: Modifier = Modifier) {
    val colors = mihrabColors
    val transition = rememberInfiniteTransition(label = "backdrop")
    val glow by transition.animateFloat(
        initialValue = 0.10f,
        targetValue = 0.22f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 9_000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "glow",
    )

    Canvas(modifier.fillMaxSize()) {
        drawRect(
            Brush.verticalGradient(
                colors = listOf(colors.surfaceAlt, colors.background, colors.surfaceAlt),
            ),
        )
        val step = 108.dp.toPx()
        val stroke = 1.dp.toPx()
        // Faint on purpose: it sits under book titles and verse text, and a pattern that competes
        // with the words is worse than no pattern at all.
        val ink = colors.primary.copy(alpha = 0.045f)
        var row = 0
        var y = -step
        while (y < size.height + step) {
            var x = if (row % 2 == 0) -step else -step / 2f
            while (x < size.width + step) {
                val centre = Offset(x + step / 2f, y + step / 2f)
                val half = step * 0.25f
                val topLeft = Offset(centre.x - half, centre.y - half)
                val side = Size(half * 2f, half * 2f)
                drawRect(color = ink, topLeft = topLeft, size = side, style = Stroke(stroke))
                rotate(45f, pivot = centre) {
                    drawRect(color = ink, topLeft = topLeft, size = side, style = Stroke(stroke))
                }
                x += step
            }
            y += step
            row += 1
        }
    }

    // The glow lives on its own layer: only this one is redrawn as it breathes.
    Canvas(
        Modifier
            .fillMaxSize()
            .graphicsLayer { alpha = glow },
    ) {
        val centre = Offset(size.width * 0.5f, size.height * 0.32f)
        val radius = size.width * 0.92f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(colors.primary.copy(alpha = 0.55f), Color.Transparent),
                center = centre,
                radius = radius,
            ),
            radius = radius,
            center = centre,
        )
    }
}
