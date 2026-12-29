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
import com.kunuzalmihrab.app.ui.theme.Brand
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
        initialValue = 0.20f,
        targetValue = 0.46f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4_200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "glow",
    )
    // A band of light crossing every screen in the app, on its own slower clock. It is what keeps
    // the ground under a list or a page from ever looking like a flat fill.
    val sweep by transition.animateFloat(
        initialValue = -0.5f,
        targetValue = 1.5f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 1_900, easing = androidx.compose.animation.core.LinearEasing)),
        label = "sweep",
    )
    // Two more bands, narrower and on their own clocks, one of them travelling the other way. Measured
    // against his reference: a slow wash across the screen changes it by less than one level per
    // frame, which is invisible. Light has to cross the glass at speed to be seen at all.
    val sweep2 by transition.animateFloat(
        initialValue = 1.5f,
        targetValue = -0.5f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 2_600, easing = androidx.compose.animation.core.LinearEasing)),
        label = "sweep2",
    )
    val sweep3 by transition.animateFloat(
        initialValue = -0.6f,
        targetValue = 1.6f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 3_400, easing = androidx.compose.animation.core.LinearEasing)),
        label = "sweep3",
    )
    // Two large washes crossing the ground on their own clocks. They are what keeps a still screen
    // moving: a thin line turning is invisible at arm's length, a field of colour travelling across
    // the whole glass is not.
    val auroraX by transition.animateFloat(
        initialValue = -0.35f,
        targetValue = 1.35f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 5_200, easing = androidx.compose.animation.core.LinearEasing)),
        label = "auroraX",
    )
    val auroraX2 by transition.animateFloat(
        initialValue = 1.30f,
        targetValue = -0.30f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 7_400, easing = androidx.compose.animation.core.LinearEasing)),
        label = "auroraX2",
    )
    val auroraY by transition.animateFloat(
        initialValue = 0.10f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 6_400, easing = androidx.compose.animation.core.LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "auroraY",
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
        val centre = Offset(size.width * 0.5f, size.height * 0.30f)
        val radius = size.width * 1.05f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(colors.primary.copy(alpha = 0.62f), Color.Transparent),
                center = centre,
                radius = radius,
            ),
            radius = radius,
            center = centre,
        )
        val low = Offset(size.width * 0.5f, size.height * 0.92f)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(colors.primary.copy(alpha = 0.30f), Color.Transparent),
                center = low,
                radius = size.width * 0.85f,
            ),
            radius = size.width * 0.85f,
            center = low,
        )
        val x = size.width * sweep
        drawRect(
            Brush.linearGradient(
                listOf(Color.Transparent, Brand.GoldSoft.copy(alpha = 0.34f), Color.Transparent),
                start = Offset(x - size.width * 0.15f, 0f),
                end = Offset(x + size.width * 0.15f, size.height),
            ),
        )
    }

    // The two faster bands on their own layer, drawn over the glow so they keep their weight.
    Canvas(Modifier.fillMaxSize()) {
        val x2 = size.width * sweep2
        drawRect(
            Brush.linearGradient(
                listOf(Color.Transparent, Brand.Mint.copy(alpha = 0.26f), Color.Transparent),
                start = Offset(x2 + size.width * 0.18f, size.height),
                end = Offset(x2 - size.width * 0.18f, 0f),
            ),
        )
        val x3 = size.width * sweep3
        drawRect(
            Brush.linearGradient(
                listOf(Color.Transparent, Brand.Gold.copy(alpha = 0.22f), Color.Transparent),
                start = Offset(x3 - size.width * 0.11f, size.height * 0.15f),
                end = Offset(x3 + size.width * 0.11f, size.height * 0.85f),
            ),
        )
    }

    // The travelling washes: one gold, one mint, each a screen wide, each on its own clock, drawn
    // without the glow's alpha so they keep their own weight.
    Canvas(Modifier.fillMaxSize()) {
        val r1 = size.width * 0.95f
        val c1 = Offset(size.width * auroraX, size.height * auroraY)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Brand.Gold.copy(alpha = 0.26f), Color.Transparent),
                center = c1,
                radius = r1,
            ),
            radius = r1,
            center = c1,
        )
        val r2 = size.width * 0.80f
        val c2 = Offset(size.width * auroraX2, size.height * (1f - auroraY * 0.7f))
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Brand.Mint.copy(alpha = 0.22f), Color.Transparent),
                center = c2,
                radius = r2,
            ),
            radius = r2,
            center = c2,
        )
    }
}
