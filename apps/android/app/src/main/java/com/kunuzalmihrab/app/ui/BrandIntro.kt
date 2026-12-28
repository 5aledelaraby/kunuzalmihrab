package com.kunuzalmihrab.app.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.theme.Brand
import kotlinx.coroutines.delay

/**
 * The moment between the system splash and the shell. It opens on the same mark on the same ground
 * the splash already showed, so nothing jumps, then it fades away over half a second. It never waits
 * on anything: the shell is already drawn underneath and only becomes reachable when this lifts.
 */
@Composable
fun BrandIntro(onDone: () -> Unit) {
    val alpha = remember { Animatable(1f) }
    LaunchedEffect(Unit) {
        delay(260)
        alpha.animateTo(0f, tween(durationMillis = 300, easing = FastOutSlowInEasing))
        onDone()
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .alpha(alpha.value)
            .background(Brush.verticalGradient(listOf(Brand.InkDeep, Brand.Night))),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Image(
                painter = painterResource(R.mipmap.ic_launcher),
                contentDescription = null,
                modifier = Modifier.size(112.dp),
            )
            Spacer(Modifier.height(18.dp))
            Text(
                text = stringResource(R.string.intro_title),
                style = MaterialTheme.typography.headlineSmall,
                color = Brand.GoldSoft,
            )
            Spacer(Modifier.height(14.dp))
            Box(
                Modifier
                    .width(58.dp)
                    .height(2.dp)
                    .clip(RoundedCornerShape(1.dp))
                    .background(Brand.Gold),
            )
        }
    }
}
