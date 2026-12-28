package com.kunuzalmihrab.app.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing

/**
 * The motion tokens. The site's own scale (fast 120ms, normal 200ms, cubic-bezier(.2,.7,.2,1)) is
 * kept for the small things, and the app adds two longer ones for the moments a screen changes:
 * [Screen] for a sheet or a panel arriving, [Reveal] for content that fades up into place.
 */
object Motion {
    const val Fast = 120
    const val Normal = 200
    const val Slow = 320
    /** A sheet sliding into place. */
    const val Screen = 460
    /** One step of a staggered entrance. */
    const val Step = 70
    val Easing: Easing = CubicBezierEasing(0.2f, 0.7f, 0.2f, 1f)
    /** Starts quickly and settles: what a panel that is being pulled should feel like. */
    val Emphasis: Easing = CubicBezierEasing(0.16f, 1f, 0.3f, 1f)
    val Gentle: Easing = CubicBezierEasing(0.4f, 0f, 0.2f, 1f)
}
