package com.kunuzalmihrab.app.ui.screens

import android.Manifest
import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.launch
import com.kunuzalmihrab.app.data.books.BookCatalogue
import com.kunuzalmihrab.app.data.books.BookDownloads
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.number
import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import com.kunuzalmihrab.app.notifications.PlaceProbe
import com.kunuzalmihrab.app.notifications.DailyVerseReminder
import com.kunuzalmihrab.app.notifications.PrayerReminders
import com.kunuzalmihrab.app.prayer.PrayerMethod

/**
 * The sections that arrive in later phases. Each says which phase it is and what it will hold, so a
 * tester is never shown an empty screen pretending to be a feature. The mark above the title is the
 * brand's emerald on mint inside a gold ring, so a placeholder still looks like this app.
 */
@Composable
private fun SectionMark(icon: ImageVector) {
    val colors = mihrabColors
    Box(
        modifier = Modifier
            .size(96.dp)
            .background(colors.surfaceAlt, CircleShape)
            .border(1.dp, colors.border, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = colors.primary,
            modifier = Modifier.size(44.dp),
        )
    }
}

/** A short gold label that says the section is not filled yet, in the reader's language. */
@Composable
private fun ComingSoon() {
    Text(
        text = stringResource(R.string.coming_soon),
        style = MaterialTheme.typography.labelLarge,
        color = Brand.InkDeep,
        modifier = Modifier
            .padding(top = 18.dp)
            .background(Brand.GoldSoft.copy(alpha = 0.55f), CircleShape)
            .padding(horizontal = 14.dp, vertical = 6.dp),
    )
}

@Composable
private fun Section(icon: ImageVector, title: String, body: String, comingSoon: Boolean = true) {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        SectionMark(icon)
        Spacer(Modifier.height(22.dp))
        Text(text = title, style = MaterialTheme.typography.headlineMedium, color = colors.text)
        Text(
            text = body,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp),
        )
        if (comingSoon) ComingSoon()
    }
}

@Composable
fun MoreScreen() {
    val colors = mihrabColors
    val repository: SettingsRepository = AppGraph.settings
    val scope = rememberCoroutineScope()
    val settings by repository.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val activity = LocalContext.current as? Activity
    val catalogue: BookCatalogue = AppGraph.books
    val downloads: BookDownloads = AppGraph.bookDownloads
    val library by downloads.library.collectAsStateWithLifecycle(initialValue = BookDownloads.LibraryState())
    val context = LocalContext.current
    val notificationsPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            DailyVerseReminder.ensureChannel(context)
            DailyVerseReminder.schedule(context)
        }
    }
    val locationPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            scope.launch {
                val fix = PlaceProbe.fix(context)
                if (fix != null) {
                    repository.setPlace(fix.first, fix.second, "موقعك الحالي")
                }
                PrayerReminders.schedule(context, repository.current())
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        SectionMark(Icons.Outlined.MoreHoriz)
        Spacer(Modifier.height(22.dp))
        Text(
            text = stringResource(R.string.nav_more),
            style = MaterialTheme.typography.headlineMedium,
            color = colors.text,
        )
        Text(
            text = stringResource(R.string.more_language_body),
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp),
        )
        // إشعار آية اليوم: the same verse the home card shows, one notification a day, and one
        // switch that turns every reminder in the app off.
        Text(
            text = "آية اليوم",
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 26.dp),
        )
        Text(
            text = "آية واحدة كل يوم في السابعة صباحاً، وهي نفسها التي تظهر في الرئيسية.",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp),
        )
        Switch(
            checked = settings.dailyVerse,
            onCheckedChange = { on ->
                scope.launch {
                    repository.setDailyVerse(on)
                    DailyVerseReminder.ensureChannel(context)
                    if (on) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
                            android.content.pm.PackageManager.PERMISSION_GRANTED
                        ) {
                            notificationsPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                        }
                        DailyVerseReminder.schedule(context)
                    } else {
                        DailyVerseReminder.cancel(context)
                    }
                }
            },
            modifier = Modifier
                .padding(top = 8.dp)
                .semantics { contentDescription = "إشعار آية اليوم" },
        )
        // ما هو مجدول: what the app will actually fire, said plainly, so a reminder that is not
        // there is visible before it fails to arrive.
        Text(
            text = "المجدول الآن",
            style = MaterialTheme.typography.titleSmall,
            color = colors.text,
            modifier = Modifier.padding(top = 18.dp),
        )
        Text(
            text = when {
                settings.prayerReminders && settings.dailyVerse -> "تنبيهات الصلاة وآية اليوم"
                settings.prayerReminders -> "تنبيهات الصلاة فقط"
                settings.dailyVerse -> "آية اليوم فقط"
                else -> "لا شيء. التنبيهات مغلقة كلها."
            },
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            modifier = Modifier.padding(top = 4.dp),
        )
        if (settings.prayerReminders) {
            Text(
                text = if (settings.prayerLeadMinutes == 0) "كل صلاة عند وقتها"
                else "كل صلاة قبل وقتها بـ${number(settings.prayerLeadMinutes)} دقيقة",
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 2.dp),
            )
        }
        if (settings.dailyVerse) {
            Text(
                text = "آية اليوم كل يوم في ٧:٠٠ ص",
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 2.dp),
            )
        }

        Text(
            text = "تنبيهات الصلاة",
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 26.dp),
        )
        Text(
            text = if (settings.latitude == 0.0) "لم يُحدَّد موقعك بعد، والمواقيت تُحسب من موقع الجهاز."
            else "المواقيت تُحسب لموقعك: ${settings.placeName}",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp),
        )
        Switch(
            checked = settings.prayerReminders,
            onCheckedChange = { on ->
                scope.launch {
                    repository.setPrayerReminders(on)
                    if (on) {
                        if (!PlaceProbe.hasPermission(context)) {
                            locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                        } else {
                            val fix = PlaceProbe.fix(context)
                            if (fix != null) repository.setPlace(fix.first, fix.second, "موقعك الحالي")
                        }
                    }
                    PrayerReminders.ensureChannels(context)
                    PrayerReminders.schedule(context, repository.current())
                }
            },
            modifier = Modifier
                .padding(top = 8.dp)
                .semantics { contentDescription = "تنبيهات الصلاة" },
        )
        if (settings.prayerReminders) {
            Text(
                text = "التنبيه قبل الصلاة",
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 10.dp),
            )
            // Two rows of two, not one row of four: four chips in a row do not fit a phone in
            // Arabic, and the fourth was being squeezed until it wrapped one letter per line.
            listOf(listOf(0, 5), listOf(10, 15)).forEach { pair ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                    pair.forEach { minutes ->
                        FilterChip(
                            selected = settings.prayerLeadMinutes == minutes,
                            onClick = {
                                scope.launch {
                                    repository.setPrayerLead(minutes)
                                    PrayerReminders.schedule(context, repository.current())
                                }
                            },
                            label = {
                                Text(
                                    if (minutes == 0) "عند الوقت"
                                    else "قبل ${number(minutes)} دقيقة",
                                )
                            },
                        )
                    }
                }
            }
            Text(
                text = "طريقة الحساب",
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 12.dp),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                listOf(
                    PrayerMethod.MuslimWorldLeague to "رابطة العالم الإسلامي",
                    PrayerMethod.Egyptian to "مصر",
                    PrayerMethod.UmmAlQura to "أم القرى",
                ).forEach { (method, label) ->
                    FilterChip(
                        selected = settings.prayerMethod == method.name,
                        onClick = {
                            scope.launch {
                                repository.setPrayerMethod(method.name)
                                PrayerReminders.schedule(context, repository.current())
                            }
                        },
                        label = { Text(label) },
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                listOf(
                    PrayerMethod.Kuwait to "الكويت",
                    PrayerMethod.Qatar to "قطر",
                    PrayerMethod.Dubai to "دبي",
                    PrayerMethod.Singapore to "سنغافورة",
                ).forEach { (method, label) ->
                    FilterChip(
                        selected = settings.prayerMethod == method.name,
                        onClick = {
                            scope.launch {
                                repository.setPrayerMethod(method.name)
                                PrayerReminders.schedule(context, repository.current())
                            }
                        },
                        label = { Text(label) },
                    )
                }
            }
        }
        Text(
            text = "أذكار الصباح والمساء",
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 22.dp),
        )
        Switch(
            checked = settings.adhkarReminders,
            onCheckedChange = { on ->
                scope.launch {
                    repository.setAdhkarReminders(on)
                    PrayerReminders.ensureChannels(context)
                    PrayerReminders.schedule(context, repository.current())
                }
            },
            modifier = Modifier
                .padding(top = 8.dp)
                .semantics { contentDescription = "أذكار الصباح والمساء" },
        )

        Text(
            text = "المكتبة كاملة دون اتصال",
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 26.dp),
        )
        Text(
            text = "نصوص الكتب تُنزَّل عند فتح الكتاب. هذا الزر ينزّلها كلها مرة واحدة، فيبقى كل كتاب على جهازك دون اتصال.",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp),
        )
        when {
            library.running -> {
                Text(
                    text = "جارٍ التنزيل… ${number(library.booksDone)} من ${number(library.booksTotal)} كتابًا",
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.text,
                    modifier = Modifier.padding(top = 10.dp),
                )
                LinearProgressIndicator(
                    progress = {
                        if (library.booksTotal <= 0) 0f
                        else library.booksDone.toFloat() / library.booksTotal
                    },
                    modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                )
            }
            else -> Button(
                onClick = {
                    scope.launch {
                        val books = catalogue.books()
                        downloads.downloadLibrary(books) { book -> catalogue.packsFor(book) }
                    }
                },
                modifier = Modifier.padding(top = 10.dp),
            ) {
                Text(
                    if (library.finished) "تحديث المكتبة" else "نزّل المكتبة كلها",
                    style = MaterialTheme.typography.titleMedium,
                )
            }
        }
        if (library.failed) {
            Text(
                text = "توقّف التنزيل. اضغط الزر لمتابعته من حيث وقف.",
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 6.dp),
            )
        }
        Text(
            text = "المساحة المستخدمة: ${number((downloads.usedBytes() / 1_000_000L).toInt())} ميجابايت",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            modifier = Modifier.padding(top = 8.dp),
        )
        Text(
            text = stringResource(R.string.more_translation_title),
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 22.dp),
        )
        Text(
            text = stringResource(R.string.more_translation_body),
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
        )
        // Resolved outside the semantics block: stringResource is composable and the block is not.
        val translationLabel = stringResource(R.string.more_translation_title)
        Switch(
            checked = settings.showTranslation,
            onCheckedChange = { show -> scope.launch { repository.setShowTranslation(show) } },
            modifier = Modifier
                .padding(top = 8.dp)
                .semantics { contentDescription = translationLabel },
        )
        Text(
            text = stringResource(R.string.more_language_title),
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 22.dp),
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(top = 10.dp)) {
            listOf("ar" to R.string.more_language_arabic, "en" to R.string.more_language_english).forEach { (code, label) ->
                FilterChip(
                    selected = settings.language == code,
                    onClick = {
                        scope.launch {
                            repository.setLanguage(code)
                            activity?.recreate()
                        }
                    },
                    label = { Text(stringResource(label)) },
                )
            }
        }
    }
}
