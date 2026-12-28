package com.kunuzalmihrab.app.ui.screens

import android.content.ContentValues
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.audio.Reciter
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import com.kunuzalmihrab.app.video.AyahVideoEncoder
import com.kunuzalmihrab.app.video.AyahVideoPainter
import com.kunuzalmihrab.app.video.VideoRequest
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.kunuzalmihrab.app.data.audio.preferredReciter

/**
 * فيديو الآيات: choose the verses, the reciter and the shape, and the app renders an MP4 on the phone —
 * his مِحراب ground, the verses in the Quran's own hand, the verse being recited in gold, the reciter's
 * own sound cut to those verses. Nothing is uploaded and no server is involved.
 *
 * The highlight is the verse, not the word: his timing files carry each verse's start and end and
 * nothing finer, so the screen says that rather than pretending.
 */
@Composable
fun AyahVideoScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var surahs by remember { mutableStateOf(emptyList<SurahRow>()) }
    var reciters by remember { mutableStateOf(emptyList<Reciter>()) }
    var surah by remember { mutableStateOf<SurahRow?>(null) }
    var reciter by remember { mutableStateOf<Reciter?>(null) }
    var verses by remember { mutableStateOf(emptyList<AyahRow>()) }
    var fromAyah by remember { mutableIntStateOf(1) }
    var toAyah by remember { mutableIntStateOf(3) }
    var pickingSurah by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf(-1f) }
    var status by remember { mutableStateOf<String?>(null) }
    var result by remember { mutableStateOf<File?>(null) }
    var resultMs by remember { mutableStateOf(0L) }
    var cancelRequested by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        surahs = AppGraph.quran.surahs()
        reciters = AppGraph.reciters.reciters()
        reciter = reciters.preferredReciter()
        surah = surahs.firstOrNull()
    }
    LaunchedEffect(surah) {
        val chosen = surah ?: return@LaunchedEffect
        verses = AppGraph.reader.ayahs(chosen.number)
        fromAyah = 1
        toAyah = 3.coerceAtMost(chosen.versesCount)
        result = null
        status = null
    }

    fun render() {
        val chosen = surah ?: return
        val voice = reciter ?: return
        if (progress >= 0f) return
        cancelRequested = false
        progress = 0f
        status = "جارٍ تجهيز التلاوة…"
        result = null
        scope.launch {
            runCatching {
                val windows = AppGraph.timing.windows(voice.id, chosen.number)
                    ?: throw IllegalStateException("توقيت الآيات غير متاح لهذه السورة الآن.")
                val from = windows.firstOrNull { it.ayah == fromAyah }
                    ?: throw IllegalStateException("توقيت الآية ${fromAyah} غير متاح.")
                val to = windows.firstOrNull { it.ayah == toAyah } ?: from
                val file = AppGraph.downloads.file(voice.id, chosen.number).takeIf { it.exists() }
                    ?: AppGraph.downloads.download(voice, chosen.number).getOrThrow()
                val selected = verses.filter { it.ayah in fromAyah..toAyah }
                if (selected.isEmpty()) throw IllegalStateException("لا توجد آيات في هذا النطاق.")
                val painter = AyahVideoPainter(
                    verses = selected,
                    surahName = chosen.nameArabic,
                    quranTypeface = androidx.core.content.res.ResourcesCompat.getFont(
                        context,
                        com.kunuzalmihrab.app.R.font.amiri_quran_regular,
                    ) ?: Typeface.SERIF,
                )
                val outDir = File(context.filesDir, "video").apply { mkdirs() }
                val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())
                val out = File(outDir, "ayah-$stamp.mp4")
                val request = VideoRequest(
                    surahName = chosen.nameArabic,
                    verses = selected,
                    // The painter reads the clip's own clock, which starts at the first chosen verse,
                    // so the verse windows are shifted to that origin. Without this the highlight runs
                    // late by however far into the surah the first verse sits.
                    windows = windows.map {
                        it.ayah to ((it.startMs - from.startMs) until (it.endMs - from.startMs))
                    },
                    audioFile = file,
                    startMs = from.startMs,
                    endMs = to.endMs,
                    outFile = out,
                )
                status = "جارٍ رسم الفيديو…"
                val encoded = AyahVideoEncoder().render(
                    request = request,
                    painter = painter,
                    onProgress = { progress = it },
                    cancelled = { cancelRequested },
                )
                painter.release()
                resultMs = to.endMs - from.startMs
                encoded
            }.onSuccess {
                result = it
                progress = -1f
                status = null
            }.onFailure {
                progress = -1f
                status = if (it is AyahVideoEncoder.Cancelled) "أُلغي الرسم." else "تعذّر إنتاج الفيديو: ${it.message}"
            }
        }
    }

    fun saveToGallery(file: File): Uri? = runCatching {
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, file.name)
            put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/KunuzAlMihrab")
            }
        }
        val uri = context.contentResolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values) ?: return null
        context.contentResolver.openOutputStream(uri)?.use { out ->
            file.inputStream().use { input -> input.copyTo(out) }
        }
        uri
    }.getOrNull()

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("فيديو الآيات", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "اختر الآيات والقارئ، ويُصنع الفيديو على جهازك بلا رفع ولا خادم",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Field("السورة") {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.25f), RoundedCornerShape(14.dp))
                        .clickable { pickingSurah = true }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        surah?.let { "${number(it.number)} · ${it.nameArabic}" } ?: "جارٍ التحميل…",
                        style = MaterialTheme.typography.titleMedium,
                        color = colors.text,
                    )
                }
            }
            Field("الآيات") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Stepper("من", fromAyah, 1, surah?.versesCount ?: 1) { fromAyah = it; if (toAyah < it) toAyah = it }
                    Spacer(Modifier.height(6.dp))
                    Stepper("إلى", toAyah, fromAyah, surah?.versesCount ?: 1) { toAyah = it }
                }
            }
            Field("القارئ") {
                Column {
                    reciters.chunked(2).forEach { rowItems ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            rowItems.forEach { item ->
                                FilterChip(
                                    selected = item.id == reciter?.id,
                                    onClick = { reciter = item },
                                    label = { Text(item.nameAr) },
                                )
                            }
                        }
                    }
                }
            }
            Field("الملاحظة") {
                Text(
                    "التلوين للآية كاملة أثناء تلاوتها. توقيت الكلمات كلمة كلمة غير متاح في ملفات التوقيت، " +
                        "فلن يظهر تلوين داخل الآية.",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
            status?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = Brand.Gold)
            }
            if (progress >= 0f) {
                Column {
                    LinearProgressIndicator(
                        progress = { progress.coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth(),
                        color = Brand.Gold,
                    )
                    Spacer(Modifier.height(6.dp))
                    TextButton(onClick = { cancelRequested = true }) { Text("إلغاء") }
                }
            } else {
                Button(onClick = { render() }, modifier = Modifier.fillMaxWidth()) {
                    Text("أنشئ الفيديو")
                }
            }
            result?.let { file ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.85f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.35f), RoundedCornerShape(18.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text("الفيديو جاهز", style = MaterialTheme.typography.titleMedium, color = colors.text)
                    Text(
                        "المدة ${clockText(resultMs)} · الحجم ${(file.length() / 1024 / 1024)} م.ب · ٧٢٠×١٢٨٠",
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.textMuted,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(onClick = { saveToGallery(file) }) { Text("احفظ في المعرض") }
                        TextButton(onClick = {
                            val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
                            val intent = Intent(Intent.ACTION_SEND).apply {
                                type = "video/mp4"
                                putExtra(Intent.EXTRA_STREAM, uri)
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }
                            context.startActivity(Intent.createChooser(intent, "شارك الفيديو"))
                        }) { Text("شارك") }
                    }
                    Text(
                        "حجم الفيديو ${(file.length() / 1024)} ك.ب — يبقى على جهازك حتى تحفظه أو تشاركه.",
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.textMuted,
                    )
                }
            }
        }
    }

    if (pickingSurah) {
        AlertDialog(
            onDismissRequest = { pickingSurah = false },
            title = { Text("اختر السورة") },
            text = {
                LazyColumn(Modifier.height(420.dp)) {
                    items(surahs, key = { it.number }) { row ->
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clickable { surah = row; pickingSurah = false }
                                .padding(vertical = 10.dp),
                        ) {
                            Text(
                                "${number(row.number)} · ${row.nameArabic}",
                                style = MaterialTheme.typography.bodyLarge,
                                fontFamily = QuranArabic,
                                color = colors.text,
                            )
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { pickingSurah = false }) { Text("إغلاق") } },
        )
    }
}

@Composable
private fun Field(title: String, content: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, style = MaterialTheme.typography.labelLarge, color = Brand.Gold)
        content()
    }
}

@Composable
private fun Stepper(label: String, value: Int, min: Int, max: Int, onChange: (Int) -> Unit) {
    val colors = mihrabColors
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = colors.textMuted)
        Spacer(Modifier.height(4.dp))
        TextButton(onClick = { if (value > min) onChange(value - 1) }) { Text("−") }
        Text(number(value), style = MaterialTheme.typography.titleMedium, color = colors.text)
        TextButton(onClick = { if (value < max) onChange(value + 1) }) { Text("+") }
    }
}

private fun clockText(ms: Long): String {
    val total = ms / 1000
    val minutes = total / 60
    val seconds = total % 60
    val arabic = { value: Long -> value.toString().map { ('\u0660' + (it - '0')) }.joinToString("") }
    return "${arabic(minutes)}:${arabic(seconds).padStart(2, '٠')}"
}
