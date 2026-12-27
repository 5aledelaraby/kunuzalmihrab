package com.kunuzalmihrab.app.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing

/**
 * The site's motion tokens (motion.fast 120ms, motion.normal 200ms, cubic-bezier(.2,.7,.2,1)),
 * in the units Compose animates with.
 */
object Motion {
    const val Fast = 120
    const val Normal = 200
    const val Slow = 320
    val Easing: Easing = CubicBezierEasing(0.2f, 0.7f, 0.2f, 1f)
}
