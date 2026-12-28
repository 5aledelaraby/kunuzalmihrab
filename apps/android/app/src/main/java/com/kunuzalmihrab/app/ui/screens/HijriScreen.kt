package com.kunuzalmihrab.app.ui.screens

import android.icu.util.IslamicCalendar
import android.icu.util.ULocale
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.GregorianCalendar
import java.util.Locale

private val hijriMonths = listOf(
    "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
    "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
)

/**
 * التاريخ الهجري. The conversion is the phone's own Islamic calendar (android.icu), the same one the
 * home's date line uses, so the app needs nothing from the network and cannot disagree with itself.
 * The month grid is built by converting the Hijri first of the month to a Gregorian day and walking
 * forward, which is why a 29-day month shows 29 cells rather than a fixed 30.
 */
@Composable
fun HijriScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var monthShift by remember { mutableIntStateOf(0) }

    val today = remember { Date() }
    val hijriToday = remember(today) { hijriFields(today) }
    val shown = remember(monthShift) { hijriFields(shiftMonths(today, monthShift)) }
    val firstDay = remember(shown) { firstOfHijriMonth(shown.year, shown.month) }
    val length = remember(shown) { hijriMonthLength(shown.year, shown.month) }
    val startWeekday = remember(firstDay) {
        GregorianCalendar(Locale.US).apply { time = firstDay }.get(Calendar.DAY_OF_WEEK)
    }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("التاريخ الهجري", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("اليوم ${hijriLabel(hijriToday)} · ${gregorianLabel(today)}", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }

        Row(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            IconButton(onClick = { monthShift -= 1 }) {
                Text("‹", style = MaterialTheme.typography.headlineSmall, color = Brand.Gold)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "${hijriMonths.getOrElse(shown.month) { "" }} ${arabic(shown.year)} هـ",
                    style = MaterialTheme.typography.titleMedium,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text("${arabic(length)} يوماً", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
            IconButton(onClick = { monthShift += 1 }) {
                Text("›", style = MaterialTheme.typography.headlineSmall, color = Brand.Gold)
            }
        }

        Row(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            listOf("أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت").forEach { day ->
                Text(day, style = MaterialTheme.typography.labelSmall, color = colors.textMuted, modifier = Modifier.weight(1f), textAlign = TextAlign.Center)
            }
        }
        Spacer(Modifier.height(6.dp))
        val cells = (startWeekday - 1) + length
        val rows = (cells + 6) / 7
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
            for (row in 0 until rows) {
                Row(Modifier.fillMaxWidth()) {
                    for (column in 0 until 7) {
                        val index = row * 7 + column
                        val dayNumber = index - (startWeekday - 1) + 1
                        val inMonth = dayNumber in 1..length
                        val isToday = monthShift == 0 && inMonth && dayNumber == hijriToday.day
                        Box(
                            Modifier
                                .weight(1f)
                                .padding(3.dp)
                                .aspectRatio(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    when {
                                        isToday -> Brand.Gold.copy(alpha = 0.22f)
                                        inMonth -> colors.surface.copy(alpha = 0.62f)
                                        else -> androidx.compose.ui.graphics.Color.Transparent
                                    },
                                )
                                .border(
                                    1.dp,
                                    if (isToday) Brand.Gold.copy(alpha = 0.7f) else androidx.compose.ui.graphics.Color.Transparent,
                                    RoundedCornerShape(12.dp),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (inMonth) {
                                Text(
                                    arabic(dayNumber),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = if (isToday) Brand.Gold else colors.text,
                                )
                            }
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Box(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(colors.surface.copy(alpha = 0.74f))
                .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                .padding(14.dp),
        ) {
            Text(
                "التقويم من تقويم الهاتف الإسلامي. بداية الشهر قد تختلف يوماً عن رؤية الهلال في بلدك، " +
                    "فالأحكام الشرعية تُبنى على الرؤية لا على الحساب.",
                style = MaterialTheme.typography.bodySmall,
                color = colors.textMuted,
            )
        }
    }
}

private data class HijriFields(val day: Int, val month: Int, val year: Int)

private fun hijriFields(date: Date): HijriFields {
    val calendar = IslamicCalendar(ULocale("ar"))
    calendar.time = date
    return HijriFields(
        day = calendar.get(android.icu.util.Calendar.DAY_OF_MONTH),
        month = calendar.get(android.icu.util.Calendar.MONTH),
        year = calendar.get(android.icu.util.Calendar.YEAR),
    )
}

private fun shiftMonths(date: Date, months: Int): Date {
    val calendar = IslamicCalendar(ULocale("ar"))
    calendar.time = date
    calendar.add(android.icu.util.Calendar.MONTH, months)
    return calendar.time
}

private fun firstOfHijriMonth(year: Int, month: Int): Date {
    val calendar = IslamicCalendar(ULocale("ar"))
    calendar.clear()
    calendar.set(android.icu.util.Calendar.YEAR, year)
    calendar.set(android.icu.util.Calendar.MONTH, month)
    calendar.set(android.icu.util.Calendar.DAY_OF_MONTH, 1)
    return calendar.time
}

private fun hijriMonthLength(year: Int, month: Int): Int {
    val calendar = IslamicCalendar(ULocale("ar"))
    calendar.clear()
    calendar.set(android.icu.util.Calendar.YEAR, year)
    calendar.set(android.icu.util.Calendar.MONTH, month)
    calendar.set(android.icu.util.Calendar.DAY_OF_MONTH, 1)
    return calendar.getActualMaximum(android.icu.util.Calendar.DAY_OF_MONTH)
}

private fun hijriLabel(fields: HijriFields): String =
    "${arabic(fields.day)} ${hijriMonths.getOrElse(fields.month) { "" }} ${arabic(fields.year)} هـ"

private fun gregorianLabel(date: Date): String =
    SimpleDateFormat("d MMMM yyyy", Locale("ar")).format(date)

private fun arabic(value: Int): String {
    val map = "٠١٢٣٤٥٦٧٨٩"
    return value.toString().map { map[it - '0'] }.joinToString("")
}
