package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import com.kunuzalmihrab.app.ui.theme.Motion
import kotlin.math.ceil

/**
 * ختمة القرآن. The count is not invented: the Quran's own verse counts are in the bundled database,
 * so progress is the verses behind the reader's own saved position. The plan is arithmetic on what is
 * left, and the app says which day's portion that is.
 */
@Composable
fun KhatmaScreen(onBack: () -> Unit, onResume: (Int, Int) -> Unit) {
    val colors = mihrabColors
    var surahs by remember { mutableStateOf<List<SurahRow>>(emptyList()) }
    val reading by AppGraph.reader.observeReading().collectAsStateWithLifecycle(initialValue = null)
    var days by rememberSaveable { mutableIntStateOf(30) }

    LaunchedEffect(Unit) { surahs = AppGraph.reader.surahs() }

    val total = remember(surahs) { surahs.sumOf { it.versesCount }.takeIf { it > 0 } ?: 6236 }
    val read = remember(surahs, reading) { versesBefore(surahs, reading) }
    val fraction = if (total == 0) 0f else (read.toFloat() / total).coerceIn(0f, 1f)
    val remaining = (total - read).coerceAtLeast(0)
    val perDay = if (days <= 0) remaining else ceil(remaining.toDouble() / days).toInt()

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("ختمة القرآن", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("تقدّمك محسوب من موضعك في المصحف", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }

        Box(Modifier.fillMaxWidth().padding(top = 14.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(220.dp)) {
                val stroke = 16.dp.toPx()
                val inset = stroke / 2f
                val arcSize = Size(size.width - stroke, size.height - stroke)
                drawArc(
                    color = colors.surface,
                    startAngle = -90f,
                    sweepAngle = 360f,
                    useCenter = false,
                    topLeft = Offset(inset, inset),
                    size = arcSize,
                    style = Stroke(stroke),
                )
                drawArc(
                    brush = Brush.sweepGradient(listOf(Brand.Gold, Brand.Mint, Brand.Gold)),
                    startAngle = -90f,
                    sweepAngle = 360f * fraction,
                    useCenter = false,
                    topLeft = Offset(inset, inset),
                    size = arcSize,
                    style = Stroke(stroke),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Brand.EmeraldGlow.copy(alpha = 0.30f), Color.Transparent),
                        center = center,
                        radius = size.minDimension / 2.4f,
                    ),
                    radius = size.minDimension / 2.4f,
                    center = center,
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "${number((fraction * 100).toInt())}%",
                    style = MaterialTheme.typography.displaySmall,
                    color = colors.text,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    "${number(read)} من ${number(total)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }

        Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 14.dp)) {
            Text(
                reading?.let { "وصلت إلى ${it.surahName} · الآية ${number(it.ayah)}" } ?: "لم تبدأ بعد. افتح المصحف ليُحفظ موضعك.",
                style = MaterialTheme.typography.titleMedium,
                color = Brand.Gold,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(12.dp))
            Text("اختر مدة الختمة", style = MaterialTheme.typography.labelLarge, color = colors.textMuted)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                listOf(30, 60, 90).forEach { option ->
                    val selected = days == option
                    Box(
                        Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (selected) Brand.Gold.copy(alpha = 0.20f) else colors.surface.copy(alpha = 0.75f))
                            .border(1.dp, if (selected) Brand.Gold.copy(alpha = 0.7f) else colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .clickable { days = option }
                            .padding(horizontal = 18.dp, vertical = 10.dp),
                    ) {
                        Text(
                            "${number(option)} يوماً",
                            style = MaterialTheme.typography.labelLarge,
                            color = if (selected) Brand.Gold else colors.text,
                        )
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
            Box(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(colors.surface.copy(alpha = 0.76f))
                    .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(18.dp))
                    .padding(16.dp),
            ) {
                Column {
                    Text("وردك اليومي", style = MaterialTheme.typography.titleSmall, color = colors.text)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "${number(perDay)} آية في اليوم، على مدى ${number(days)} يوماً، لإتمام ${number(remaining)} آية متبقية.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.textMuted,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "المدة تُحفظ في هذه الشاشة فقط؛ الوعد الذي يُحفظ هو موضعك في المصحف.",
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.textMuted,
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            Button(
                onClick = { reading?.let { onResume(it.surah, it.ayah) } ?: onResume(1, 1) },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                colors = ButtonDefaults.buttonColors(containerColor = colors.primary),
                shape = RoundedCornerShape(16.dp),
            ) {
                Text(
                    if (reading != null) "أكمل من موضعي" else "ابدأ من الفاتحة",
                    color = colors.surface,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            Spacer(Modifier.height(10.dp))
            Text(
                "الصفحات تُحسب من موضع الآية في المصحف حين يصل قارئ الصفحات؛ العدّ الآن بالآيات.",
                style = MaterialTheme.typography.bodySmall,
                color = colors.textMuted,
            )
        }
    }
}

/** How many verses sit before the reader's saved position, across the whole Quran. */
private fun versesBefore(surahs: List<SurahRow>, reading: ReadingPositionEntity?): Int {
    if (surahs.isEmpty() || reading == null) return 0
    val before = surahs.filter { it.number < reading.surah }.sumOf { it.versesCount }
    val inSurah = (reading.ayah - 1).coerceAtLeast(0)
    return before + inSurah
}

/** Arabic-Indic digits, the same as the rest of the app. */
private fun formatNumber(value: Int): String {
    val digits = value.toString()
    val map = "٠١٢٣٤٥٦٧٨٩"
    return digits.map { map[it - '0'] }.joinToString("")
}
