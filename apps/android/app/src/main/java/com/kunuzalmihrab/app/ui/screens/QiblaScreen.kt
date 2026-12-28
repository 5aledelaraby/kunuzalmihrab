package com.kunuzalmihrab.app.ui.screens

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.notifications.PlaceProbe
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.launch

/** Where the Kaaba is, in degrees. The bearing to it is computed from the reader's own position. */
private const val KAABA_LAT = 21.4224779
private const val KAABA_LON = 39.8251832

/**
 * القبلة. The needle is the reader's own compass: the phone's rotation vector gives the direction it
 * is pointing, the Kaaba's bearing is computed from his position, and the ring turns so the gold
 * marker always points at the qibla. No network is involved, and with no compass sensor the screen
 * says so and shows the bearing in degrees instead of pretending to point.
 */
@Composable
fun QiblaScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    val context = LocalContext.current
    val settings by AppGraph.settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val scope = rememberCoroutineScope()
    var heading by remember { mutableFloatStateOf(0f) }
    var hasCompass by remember { mutableStateOf(true) }
    var locating by remember { mutableStateOf(false) }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            locating = true
            scope.launch {
                val fix = PlaceProbe.fix(context)
                if (fix != null) AppGraph.settings.setPlace(fix.first, fix.second, "موقعك الحالي")
                locating = false
            }
        }
    }

    DisposableEffect(Unit) {
        val manager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val sensor = manager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        if (manager == null || sensor == null) {
            hasCompass = false
            onDispose { }
        } else {
            val listener = object : SensorEventListener {
                private val rotation = FloatArray(9)
                private val orientation = FloatArray(3)
                override fun onSensorChanged(event: SensorEvent) {
                    SensorManager.getRotationMatrixFromVector(rotation, event.values)
                    SensorManager.getOrientation(rotation, orientation)
                    val degrees = Math.toDegrees(orientation[0].toDouble()).toFloat()
                    heading = (degrees + 360f) % 360f
                }

                override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
            }
            manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_UI)
            onDispose { manager.unregisterListener(listener) }
        }
    }

    val hasPlace = settings.latitude != 0.0 || settings.longitude != 0.0
    val bearing = if (hasPlace) qiblaBearing(settings.latitude, settings.longitude) else null

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("القبلة", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    if (hasPlace) settings.placeName else "لم يُحدَّد موقعك بعد",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }

        Box(Modifier.fillMaxWidth().padding(top = 10.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(280.dp)) {
                val centre = center
                val radius = size.minDimension / 2f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Brand.EmeraldGlow.copy(alpha = 0.35f), Color.Transparent),
                        center = centre,
                        radius = radius,
                    ),
                    radius = radius,
                    center = centre,
                )
                drawCircle(Brand.GoldSoft.copy(alpha = 0.35f), radius = radius * 0.96f, center = centre, style = Stroke(1.5.dp.toPx()))
                drawCircle(Brand.Mint.copy(alpha = 0.18f), radius = radius * 0.72f, center = centre, style = Stroke(1.dp.toPx()))
                // The dial turns with the phone, so the gold marker stays on the qibla.
                rotate(-heading) {
                    for (step in 0 until 72) {
                        val angle = Math.toRadians(step * 5.0)
                        val long = step % 6 == 0
                        val inner = radius * if (long) 0.80f else 0.86f
                        val outer = radius * 0.92f
                        drawLine(
                            color = Brand.Mint.copy(alpha = if (long) 0.55f else 0.22f),
                            start = Offset(
                                centre.x + inner * cos(angle).toFloat(),
                                centre.y + inner * sin(angle).toFloat(),
                            ),
                            end = Offset(
                                centre.x + outer * cos(angle).toFloat(),
                                centre.y + outer * sin(angle).toFloat(),
                            ),
                            strokeWidth = if (long) 2.dp.toPx() else 1.dp.toPx(),
                        )
                    }
                    val target = bearing ?: 0.0
                    val angle = Math.toRadians(target - 90.0)
                    val tip = Offset(
                        centre.x + radius * 0.68f * cos(angle).toFloat(),
                        centre.y + radius * 0.68f * sin(angle).toFloat(),
                    )
                    drawLine(
                        color = Brand.Gold,
                        start = centre,
                        end = tip,
                        strokeWidth = 4.dp.toPx(),
                    )
                    drawCircle(Brand.Gold, radius = 10.dp.toPx(), center = tip)
                    drawCircle(Color(0xFF05271E), radius = 5.dp.toPx(), center = tip)
                }
                drawCircle(colors.primary, radius = 6.dp.toPx(), center = centre)
            }
        }

        Column(
            Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                if (bearing != null) "القبلة على ${number(bearing.toInt())}° من الشمال" else "حدّد موقعك ليعمل الاتجاه",
                style = MaterialTheme.typography.titleMedium,
                color = Brand.Gold,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                if (!hasCompass) "هاتفك لا يرسل اتجاه البوصلة، والأرقام أعلاه هي الحساب."
                else "حرّك الهاتف على شكل ٨ لتصحيح البوصلة.",
                style = MaterialTheme.typography.bodySmall,
                color = colors.textMuted,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TextButton(onClick = {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                        locating = true
                        scope.launch {
                            val fix = PlaceProbe.fix(context)
                            if (fix != null) AppGraph.settings.setPlace(fix.first, fix.second, "موقعك الحالي")
                            locating = false
                        }
                    } else {
                        permission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                    }
                }) {
                    Text(
                        if (locating) "جارٍ تحديد الموقع…" else "حدّد موقعي",
                        color = colors.text,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
            Box(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(colors.surface.copy(alpha = 0.75f))
                    .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                    .padding(14.dp),
            ) {
                Text(
                    "الاتجاه محسوب من إحداثياتك إلى الكعبة، ويعمل بلا إنترنت. دقّة البوصلة في الهاتف " +
                        "تتأثر بالمعادن والمغناطيس، فاستعملها للتقريب وتحقّق من الصف الأول في المسجد.",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
    }
}

/** Great-circle initial bearing from a point to the Kaaba, in degrees clockwise from north. */
private fun qiblaBearing(latitude: Double, longitude: Double): Double {
    val phi1 = Math.toRadians(latitude)
    val phi2 = Math.toRadians(KAABA_LAT)
    val deltaLon = Math.toRadians(KAABA_LON - longitude)
    val y = sin(deltaLon) * cos(phi2)
    val x = cos(phi1) * sin(phi2) - sin(phi1) * cos(phi2) * cos(deltaLon)
    val degrees = Math.toDegrees(atan2(y, x))
    return if (abs(degrees) < 0.0001) 0.0 else (degrees + 360.0) % 360.0
}
