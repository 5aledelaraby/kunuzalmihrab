package com.kunuzalmihrab.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.media.MediaRecorder
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import android.os.Build
import java.io.File
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * الحفظ والتسميع. Two halves of one thing: the ayat he has memorised, marked by him, and his own
 * recitation recorded and played back so he can hear himself against the reciter.
 *
 * The app does not score a recitation. It cannot hear, and a number invented from silence would be
 * worse than no number. What it does is keep the take, keep the count, and let him hide the text and
 * test himself.
 */
@Composable
fun MemorisationScreen(onBack: () -> Unit, onListen: (Int, String) -> Unit) {
    val colors = mihrabColors
    val repository = AppGraph.memorisation
    var surahs by remember { mutableStateOf<List<SurahRow>>(emptyList()) }
    var open by remember { mutableStateOf<SurahRow?>(null) }
    val counts by repository.counts().collectAsStateWithLifecycle(initialValue = emptyList())

    LaunchedEffect(Unit) { surahs = AppGraph.reader.surahs() }

    BackHandler(enabled = open != null) { open = null }

    if (open == null) {
        Column(Modifier.fillMaxSize()) {
            SectionHeader(
                title = "الحفظ والتسميع",
                subtitle = "اختر سورة، ثم علّم ما حفظته وسمّع نفسك.",
                onBack = onBack,
            )
            val memorisedBySurah = remember(counts) { counts.associate { it.surah to it.count } }
            LazyColumn(
                contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                itemsIndexed(surahs, key = { _, row -> row.number }) { index, row ->
                    StaggeredItem(index) {
                        val done = memorisedBySurah[row.number] ?: 0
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
                            Text(
                                row.number.toString(),
                                style = MaterialTheme.typography.labelLarge,
                                color = colors.textMuted,
                                modifier = Modifier.width(34.dp),
                            )
                            Column(Modifier.weight(1f)) {
                                Text(row.nameArabic, style = MaterialTheme.typography.titleMedium, color = colors.text)
                                Text(
                                    if (done == 0) "${number(row.versesCount)} آية" else "حفظت ${number(done)} من ${number(row.versesCount)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (done == 0) colors.textMuted else Brand.Gold,
                                )
                            }
                            if (done > 0) {
                                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = Brand.Gold, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
        return
    }

    val surah = open ?: return
    MemorisationSession(
        surah = surah,
        onBack = { open = null },
        onListen = onListen,
    )
}

@Composable
private fun MemorisationSession(surah: SurahRow, onBack: () -> Unit, onListen: (Int, String) -> Unit) {
    val colors = mihrabColors
    val repository = AppGraph.memorisation
    var ayahs by remember(surah.number) { mutableStateOf<List<AyahRow>>(emptyList()) }
    val marked by repository.memorised(surah.number).collectAsStateWithLifecycle(initialValue = emptyList())
    val markedSet = remember(marked) { marked.map { it.ayah }.toSet() }
    val scope = rememberCoroutineScope()
    var hidden by remember { mutableStateOf(false) }
    var revealed by remember { mutableStateOf<Set<Int>>(emptySet()) }

    LaunchedEffect(surah.number) { ayahs = repository.ayahs(surah.number) }

    Column(Modifier.fillMaxSize()) {
        SectionHeader(
            title = surah.nameArabic,
            subtitle = "حفظت ${number(markedSet.size)} من ${number(surah.versesCount)} آية",
            onBack = onBack,
        )
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            ActionPill(
                icon = if (hidden) Icons.Outlined.Visibility else Icons.Outlined.VisibilityOff,
                label = if (hidden) "أظهر النص" else "اختبر نفسك",
                onClick = {
                    hidden = !hidden
                    revealed = emptySet()
                },
                active = hidden,
            )
            ActionPill(
                icon = Icons.Outlined.Headphones,
                label = "استمع للسورة",
                onClick = { onListen(surah.number, surah.nameArabic) },
                active = false,
            )
        }
        RecitationBar(surah = surah, ayahs = ayahs)
        LinearProgressIndicator(
            progress = { if (surah.versesCount == 0) 0f else markedSet.size.toFloat() / surah.versesCount },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp).height(6.dp).clip(RoundedCornerShape(3.dp)),
            color = Brand.Gold,
            trackColor = colors.surface,
        )
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(ayahs, key = { it.ayah }) { ayah ->
                val isMarked = ayah.ayah in markedSet
                val show = !hidden || ayah.ayah in revealed
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .border(
                            1.dp,
                            if (isMarked) Brand.Gold.copy(alpha = 0.55f) else colors.border.copy(alpha = 0.6f),
                            RoundedCornerShape(18.dp),
                        )
                        .clickable(enabled = hidden && !show) { revealed = revealed + ayah.ayah }
                        .padding(16.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "الآية ${number(ayah.ayah)}",
                            style = MaterialTheme.typography.labelLarge,
                            color = colors.textMuted,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (show) {
                        QuranVerseText(ayah.uthmani, fontSp = 28)
                    } else {
                        Box(
                            Modifier.fillMaxWidth().height(64.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                "اضغط للكشف",
                                style = MaterialTheme.typography.bodyMedium,
                                color = colors.textMuted,
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        ActionPill(
                            icon = if (isMarked) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
                            label = if (isMarked) "محفوظة" else "علّمها محفوظة",
                            onClick = {
                                scope.launch {
                                    if (isMarked) repository.unmark(surah.number, ayah.ayah)
                                    else repository.mark(surah.number, ayah.ayah)
                                }
                            },
                            active = isMarked,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionHeader(title: String, subtitle: String, onBack: () -> Unit) {
    val colors = mihrabColors
    Row(
        Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onBack) {
            Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
        }
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = colors.textMuted, textAlign = TextAlign.Start)
        }
    }
}

@Composable
private fun ActionPill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit,
    active: Boolean,
) {
    val colors = mihrabColors
    Row(
        Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (active) Brand.Gold.copy(alpha = 0.22f) else colors.surface.copy(alpha = 0.7f))
            .border(1.dp, if (active) Brand.Gold.copy(alpha = 0.6f) else colors.border.copy(alpha = 0.6f), RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, tint = if (active) Brand.Gold else colors.textMuted, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(6.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, color = if (active) Brand.Gold else colors.text)
    }
}

/**
 * التسميع: the reader recites, the app records and plays it back. No scoring, because the app cannot
 * hear; the take is kept on the phone so he can compare it with the reciter himself.
 */
@Composable
private fun RecitationBar(surah: SurahRow, ayahs: List<AyahRow>) {
    val colors = mihrabColors
    val context = LocalContext.current
    val repository = AppGraph.memorisation
    val scope = rememberCoroutineScope()
    var recorder by remember { mutableStateOf<MediaRecorder?>(null) }
    var file by remember { mutableStateOf<File?>(null) }
    var seconds by remember { mutableStateOf(0) }
    var lastTake by remember { mutableStateOf<String?>(null) }
    var player by remember { mutableStateOf<MediaPlayer?>(null) }
    var playing by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }

    fun stopRecording() {
        val current = recorder ?: return
        recorder = null
        runCatching { current.stop() }
        runCatching { current.release() }
        val target = file
        val length = seconds
        seconds = 0
        if (target != null && target.exists() && target.length() > 2048) {
            lastTake = target.absolutePath
            scope.launch {
                repository.saveRecitation(
                    surah = surah.number,
                    fromAyah = ayahs.firstOrNull()?.ayah ?: 1,
                    toAyah = ayahs.lastOrNull()?.ayah ?: 1,
                    file = target,
                    seconds = length,
                )
            }
            message = "تم حفظ التسميع، اسمعه من هنا"
        } else {
            target?.delete()
            message = "لم يُسجَّل شيء"
        }
        file = null
    }

    fun startRecording() {
        val target = repository.recordingFile()
        val created = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder()
        runCatching {
            created.setAudioSource(MediaRecorder.AudioSource.MIC)
            created.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            created.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            created.setAudioSamplingRate(44_100)
            created.setOutputFile(target.absolutePath)
            created.prepare()
            created.start()
        }.onSuccess {
            recorder = created
            file = target
            seconds = 0
            message = null
        }.onFailure {
            runCatching { created.release() }
            target.delete()
            message = "تعذّر بدء التسجيل"
        }
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startRecording() else message = "التسجيل يحتاج إذن الميكروفون"
    }

    LaunchedEffect(recorder) {
        while (recorder != null) {
            delay(1000)
            seconds += 1
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            recorder?.let { runCatching { it.stop() }; runCatching { it.release() } }
            player?.let { runCatching { it.release() } }
        }
    }

    Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            ActionPill(
                icon = if (recorder == null) Icons.Outlined.Mic else Icons.Outlined.Stop,
                label = if (recorder == null) "سمّع نفسك" else "أوقف · %d:%02d".format(seconds / 60, seconds % 60),
                onClick = {
                    if (recorder != null) {
                        stopRecording()
                    } else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        startRecording()
                    } else {
                        permission.launch(Manifest.permission.RECORD_AUDIO)
                    }
                },
                active = recorder != null,
            )
            lastTake?.let { path ->
                ActionPill(
                    icon = if (playing) Icons.Outlined.Stop else Icons.Outlined.PlayArrow,
                    label = if (playing) "أوقف السماع" else "اسمع تسميعك",
                    onClick = {
                        if (playing) {
                            player?.let { runCatching { it.stop() }; runCatching { it.release() } }
                            player = null
                            playing = false
                        } else {
                            val created = MediaPlayer()
                            runCatching {
                                created.setDataSource(path)
                                created.prepare()
                                created.start()
                                created.setOnCompletionListener {
                                    playing = false
                                }
                            }.onSuccess {
                                player = created
                                playing = true
                            }.onFailure {
                                runCatching { created.release() }
                                message = "تعذّر تشغيل التسجيل"
                            }
                        }
                    },
                    active = playing,
                )
            }
        }
        message?.let {
            Text(it, style = MaterialTheme.typography.bodySmall, color = colors.textMuted, modifier = Modifier.padding(top = 6.dp))
        }
    }
}
