package com.kunuzalmihrab.app.ui.screens

import android.media.MediaPlayer
import android.util.Log
import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.audio.AyahWindow
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import java.io.File
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.kunuzalmihrab.app.data.audio.preferredReciter

/**
 * مراجعة الصوت. The reader listens to one verse at a time from the reciter's own audio, following the
 * text on screen, and marks what he has reviewed by ear. Playing a single verse means seeking inside
 * the surah's one file, so it needs the reciter's own timings; when those cannot be had the screen
 * says so instead of playing the wrong verse.
 */
@Composable
fun AudioReviewScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var surahs by remember { mutableStateOf<List<SurahRow>>(emptyList()) }
    var open by remember { mutableStateOf<SurahRow?>(null) }
    val counts by AppGraph.memorisation.reviewedCounts().collectAsStateWithLifecycle(initialValue = emptyList())

    LaunchedEffect(Unit) { surahs = AppGraph.reader.surahs() }
    BackHandler(enabled = open != null) { open = null }

    val surah = open
    if (surah != null) {
        ReviewSession(surah = surah, onBack = { open = null })
        return
    }

    val reviewedBySurah = remember(counts) { counts.associate { it.surah to it.count } }
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("مراجعة الصوت", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("اسمع الآية وتابعها، وعلّم ما راجعته", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            itemsIndexed(surahs, key = { _, row -> row.number }) { index, row ->
                StaggeredItem(index) {
                    val done = reviewedBySurah[row.number] ?: 0
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(colors.surface.copy(alpha = 0.76f))
                            .border(1.dp, colors.border.copy(alpha = 0.65f), RoundedCornerShape(16.dp))
                            .clickable { open = row }
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(number(row.number), style = MaterialTheme.typography.labelLarge, color = colors.textMuted, modifier = Modifier.width(34.dp))
                        Column(Modifier.weight(1f)) {
                            Text(row.nameArabic, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                if (done == 0) "${number(row.versesCount)} آية" else "راجعت ${number(done)} من ${number(row.versesCount)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = if (done == 0) colors.textMuted else Brand.Gold,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ReviewSession(surah: SurahRow, onBack: () -> Unit) {
    val colors = mihrabColors
    val repository = AppGraph.memorisation
    val scope = rememberCoroutineScope()
    var ayahs by remember(surah.number) { mutableStateOf<List<AyahRow>>(emptyList()) }
    var windows by remember(surah.number) { mutableStateOf<List<AyahWindow>?>(null) }
    var loadingTiming by remember { mutableStateOf(true) }
    var playingAyah by remember { mutableStateOf(0) }
    var player by remember { mutableStateOf<MediaPlayer?>(null) }
    var reciterId by remember { mutableStateOf(51) }
    var note by remember { mutableStateOf<String?>(null) }
    val reviewed by repository.reviewed(surah.number).collectAsStateWithLifecycle(initialValue = emptyList())
    val reviewedSet = remember(reviewed) { reviewed.map { it.ayah }.toSet() }

    LaunchedEffect(surah.number) {
        ayahs = repository.ayahs(surah.number)
        val reciter = AppGraph.reciters.reciters().preferredReciter()
        if (reciter != null) {
            reciterId = reciter.id
            windows = AppGraph.timing.windows(reciter.id, surah.number)
        }
        loadingTiming = false
    }

    DisposableEffect(Unit) {
        onDispose { player?.let { runCatching { it.release() } } }
    }

    fun stop() {
        player?.let { runCatching { it.stop() }; runCatching { it.release() } }
        player = null
        playingAyah = 0
    }

    fun play(ayah: AyahRow) {
        stop()
        val window = windows?.firstOrNull { it.ayah == ayah.ayah }
        if (window == null) {
            note = "توقيت الآيات غير متاح لهذه السورة الآن، فالتشغيل الكامل من المشغل."
            return
        }
        note = null
        scope.launch {
            val reciter = AppGraph.reciters.reciter(reciterId)
            if (reciter == null) {
                note = "تعذّر تجهيز القارئ."
                return@launch
            }
            val file: File? = AppGraph.downloads.file(reciter.id, surah.number).takeIf { it.exists() }
                ?: AppGraph.downloads.download(reciter, surah.number).getOrNull()
            if (file == null || !file.exists()) {
                note = "تعذّر تجهيز صوت السورة. تحقّق من الاتصال."
                return@launch
            }
            val created = MediaPlayer()
            runCatching {
                created.setDataSource(file.absolutePath)
                created.prepare()
                created.seekTo(window.startMs.toInt())
                created.start()
            }.onSuccess {
                player = created
                playingAyah = ayah.ayah
                // The one honest check that the verse is really sounding: the file's own clock moves
                // after the seek. A screen that only looks right is not proof of playback.
                Log.i(
                    "mihrab.audio",
                    "start surah=${surah.number} ayah=${ayah.ayah} from=${window.startMs} to=${window.endMs} dur=${created.duration}",
                )
                scope.launch {
                    delay(1600)
                    if (player === created) {
                        Log.i("mihrab.audio", "sounding ayah=${ayah.ayah} pos=${created.currentPosition} dur=${created.duration}")
                    }
                    while (player === created && created.currentPosition < window.endMs) {
                        delay(150)
                    }
                    if (player === created) {
                        Log.i("mihrab.audio", "finished ayah=${ayah.ayah} pos=${created.currentPosition}")
                        stop()
                        repository.markReviewed(surah.number, ayah.ayah)
                    }
                }
            }.onFailure {
                runCatching { created.release() }
                note = "تعذّر تشغيل الآية."
            }
        }
    }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { stop(); onBack() }) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text(surah.nameArabic, style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "راجعت ${number(reviewedSet.size)} من ${number(surah.versesCount)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        if (loadingTiming) {
            Text(
                "جارٍ تجهيز توقيت الآيات…",
                style = MaterialTheme.typography.bodySmall,
                color = colors.textMuted,
                modifier = Modifier.padding(horizontal = 20.dp),
            )
        } else if (windows == null) {
            Text(
                "توقيت الآيات غير متاح الآن، ولذلك لا يمكن تشغيل آية بعينها. الاستماع للسورة كاملة من المشغل.",
                style = MaterialTheme.typography.bodySmall,
                color = Brand.Gold,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp),
            )
        }
        note?.let {
            Text(it, style = MaterialTheme.typography.bodySmall, color = Brand.Gold, modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp))
        }
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 8.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(ayahs, key = { it.ayah }) { ayah ->
                val isReviewed = ayah.ayah in reviewedSet
                val isPlaying = playingAyah == ayah.ayah
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(if (isPlaying) Brand.Gold.copy(alpha = 0.12f) else colors.surface.copy(alpha = 0.78f))
                        .border(
                            1.dp,
                            if (isPlaying) Brand.Gold.copy(alpha = 0.6f) else colors.border.copy(alpha = 0.6f),
                            RoundedCornerShape(18.dp),
                        )
                        .padding(16.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("الآية ${number(ayah.ayah)}", style = MaterialTheme.typography.labelLarge, color = colors.textMuted, modifier = Modifier.weight(1f))
                        Box(
                            Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(if (isPlaying) Brand.Gold.copy(alpha = 0.25f) else colors.surface)
                                .clickable { if (isPlaying) stop() else play(ayah) },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                if (isPlaying) Icons.Outlined.Stop else Icons.Outlined.PlayArrow,
                                contentDescription = if (isPlaying) "أوقف" else "استمع للآية",
                                tint = if (isPlaying) Brand.Gold else colors.primary,
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    QuranVerseText(ayah.uthmani, fontSp = 28)
                    Spacer(Modifier.height(10.dp))
                    Row(
                        Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .clickable {
                                scope.launch {
                                    if (isReviewed) repository.unmarkReviewed(surah.number, ayah.ayah)
                                    else repository.markReviewed(surah.number, ayah.ayah)
                                }
                            }
                            .padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            if (isReviewed) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
                            contentDescription = null,
                            tint = if (isReviewed) Brand.Gold else colors.textMuted,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            if (isReviewed) "راجعتها" else "علّمها مراجَعة",
                            style = MaterialTheme.typography.labelMedium,
                            color = if (isReviewed) Brand.Gold else colors.textMuted,
                        )
                    }
                }
            }
        }
    }
}
