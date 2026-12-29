package com.kunuzalmihrab.app.ui.screens

import android.content.ComponentName
import android.content.Context
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import android.util.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.audio.AyahWindow
import com.kunuzalmihrab.app.data.audio.Reciter
import com.kunuzalmihrab.app.playback.PlaybackService
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.arabicUi
import com.kunuzalmihrab.app.ui.components.formatNumber
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.Motion
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlin.coroutines.resume
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import com.kunuzalmihrab.app.data.audio.preferredReciter

private suspend fun connect(context: Context): MediaController =
    suspendCancellableCoroutine { continuation ->
        val token = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        val future = MediaController.Builder(context, token).buildAsync()
        future.addListener(
            { continuation.resume(future.get()) },
            ContextCompat.getMainExecutor(context),
        )
    }

/**
 * Listening to one surah with one of the ten reciters. The audio is MP3Quran's, reached through the
 * site's own server entries, and the player itself is the media session service, so the sound keeps
 * going when the screen closes.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlayerScreen(surah: Int, surahName: String, onBack: () -> Unit, startReciterId: Int = 0, startAyah: Int = 0) {
    val colors = mihrabColors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var reciters by remember { mutableStateOf<List<Reciter>>(emptyList()) }
    var reciterId by remember { mutableIntStateOf(51) }
    var controller by remember { mutableStateOf<MediaController?>(null) }
    var playing by remember { mutableStateOf(false) }
    var positionMs by remember { mutableLongStateOf(0L) }
    var durationMs by remember { mutableLongStateOf(0L) }
    var speed by remember { mutableFloatStateOf(1f) }
    var sleepMinutes by remember { mutableIntStateOf(0) }
    var repeat by remember { mutableStateOf(AyahRepeat.OFF) }
    var verseCount by remember { mutableIntStateOf(0) }
    var verseAyah by remember { mutableIntStateOf(1) }
    // A verse tapped in the reader opens the player on that verse, so listening starts where he was reading.
    var fromAyah by remember { mutableIntStateOf(if (startAyah > 0) startAyah else 1) }
    var toAyah by remember { mutableIntStateOf(1) }
    var windows by remember { mutableStateOf<List<AyahWindow>?>(null) }
    var timingFailed by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        // A reciter chosen in دليل القرّاء may not be one of the ten the player keeps to hand, so he
        // is added in front of them and the surah plays in his voice, not the first chip's.
        val quick = AppGraph.reciters.reciters()
        val chosen = if (startReciterId > 0) AppGraph.directory.reciter(startReciterId)?.asReciter() else null
        reciters = if (chosen != null && quick.none { it.id == chosen.id }) listOf(chosen) + quick else quick
        reciterId = chosen?.id ?: quick.preferredReciter()?.id ?: 51
        controller = connect(context)
        controller?.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                playing = isPlaying
            }
        })
    }

    LaunchedEffect(playing) {
        var halfSeconds = 0
        while (playing) {
            controller?.let { positionMs = it.currentPosition; durationMs = it.duration.coerceAtLeast(0) }
            halfSeconds += 1
            if (halfSeconds >= 120) {
                halfSeconds = 0
                AppGraph.dashboard.addListeningMinute()
            }
            delay(500)
        }
    }

    // The listening place is written as it moves, so the dashboard's card is the last thing heard.
    DisposableEffect(Unit) {
        onDispose {
            val player = controller
            val reciter = reciters.firstOrNull { it.id == reciterId }
            if (player != null && reciter != null) {
                val at = player.currentPosition
                scope.launch {
                    AppGraph.dashboard.saveListening(reciter.nameAr, surah, surahName, at)
                }
            }
            player?.release()
        }
    }

    LaunchedEffect(sleepMinutes) {
        if (sleepMinutes <= 0) return@LaunchedEffect
        delay(sleepMinutes * 60_000L)
        controller?.pause()
    }

    // How many verses this surah has, so a range can never point past its end.
    LaunchedEffect(surah) {
        verseCount = AppGraph.quran.surah(surah)?.versesCount ?: 0
    }

    // Timings are fetched the first time a repeat is asked for, then cached on the device.
    LaunchedEffect(repeat, reciterId, surah) {
        if (repeat == AyahRepeat.OFF) return@LaunchedEffect
        val loaded = AppGraph.timing.windows(reciterId, surah)
        windows = loaded
        timingFailed = loaded == null
    }

    // A verse asked for by the reader: fetch its window and put the sound on it as soon as the
    // controller is ready. Without this the player opens at the start of the surah and the verse he
    // tapped is minutes away.
    LaunchedEffect(startAyah, reciterId, surah, controller) {
        if (startAyah <= 0) return@LaunchedEffect
        val player = controller ?: return@LaunchedEffect
        val loaded = windows ?: AppGraph.timing.windows(reciterId, surah).also { windows = it }
        val window = loaded?.firstOrNull { it.ayah == startAyah } ?: return@LaunchedEffect
        player.seekTo(window.startMs)
        Log.i("mihrab.player", "verse seek surah=$surah ayah=$startAyah -> ${window.startMs} ms")
    }

    val repeatWindow: AyahWindow? = remember(windows, repeat, verseAyah, fromAyah, toAyah) {
        val list = windows ?: return@remember null
        when (repeat) {
            AyahRepeat.OFF -> null
            AyahRepeat.VERSE -> list.firstOrNull { it.ayah == verseAyah }
            AyahRepeat.RANGE -> {
                val first = list.firstOrNull { it.ayah == fromAyah }
                val last = list.firstOrNull { it.ayah == toAyah }
                if (first != null && last != null && last.endMs > first.startMs) {
                    AyahWindow(fromAyah, first.startMs, last.endMs)
                } else {
                    null
                }
            }
        }
    }

    // The loop itself: a surah is one audio file, so repeating means seeking back inside it. Four
    // checks a second is finer than the shortest verse, so a loop never runs past its end.
    LaunchedEffect(repeatWindow, playing) {
        val window = repeatWindow ?: return@LaunchedEffect
        if (!playing) return@LaunchedEffect
        while (true) {
            val player = controller ?: break
            if (player.currentPosition >= window.endMs - 120) player.seekTo(window.startMs)
            delay(250)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.player_title, surahName)) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.back),
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = colors.background,
                    titleContentColor = colors.text,
                    navigationIconContentColor = colors.primary,
                ),
            )
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            Text(
                text = stringResource(R.string.player_reciter_title),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Box {
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(horizontal = 2.dp),
            ) {
                items(reciters, key = { it.id }) { reciter ->
                    FilterChip(
                        selected = reciter.id == reciterId,
                        onClick = { reciterId = reciter.id },
                        label = { Text(reciter.nameAr) },
                    )
                }
            }
                Box(
                    Modifier
                        .align(Alignment.CenterEnd)
                        .width(28.dp)
                        .height(40.dp)
                        .background(
                            Brush.horizontalGradient(
                                listOf(colors.background.copy(alpha = 0f), colors.background),
                            ),
                        ),
                )
            }

            Spacer(Modifier.height(4.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp)
                    .background(colors.surface, RoundedCornerShape(28.dp)),
                contentAlignment = Alignment.Center,
            ) {
                // Slow, quiet motion: the emerald breathes and a gold ring drifts outward, both far
                // slower than the recitation, so the card is alive without competing with the sound.
                val breath = rememberInfiniteTransition(label = "playerBreath")
                val glowAlpha by breath.animateFloat(
                    initialValue = 0.18f,
                    targetValue = 0.42f,
                    animationSpec = infiniteRepeatable(tween(3200, easing = Motion.Easing), RepeatMode.Reverse),
                    label = "glow",
                )
                val ringScale by breath.animateFloat(
                    initialValue = 1f,
                    targetValue = 1.18f,
                    animationSpec = infiniteRepeatable(tween(3200, easing = Motion.Easing), RepeatMode.Restart),
                    label = "ringScale",
                )
                val ringAlpha by breath.animateFloat(
                    initialValue = 0.55f,
                    targetValue = 0f,
                    animationSpec = infiniteRepeatable(tween(3200, easing = Motion.Easing), RepeatMode.Restart),
                    label = "ringAlpha",
                )

                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = surahName,
                        style = MaterialTheme.typography.headlineMedium,
                        fontFamily = QuranArabic,
                        color = colors.text,
                    )
                    Text(
                        text = reciters.firstOrNull { it.id == reciterId }?.riwayahAr.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.textMuted,
                    )
                    // Where listening starts, when the reader sent him here from a verse: the player
                    // should say the verse, not leave him to guess whether the tap worked.
                    if (startAyah > 0) {
                        Text(
                            text = "يبدأ من الآية ${number(startAyah)}",
                            style = MaterialTheme.typography.labelLarge,
                            color = colors.primary,
                        )
                    }
                    Spacer(Modifier.height(16.dp))
                    Box(contentAlignment = Alignment.Center) {
                        Box(
                            modifier = Modifier
                                .size(120.dp)
                                .scale(ringScale)
                                .border(1.5.dp, Brand.Gold.copy(alpha = ringAlpha), CircleShape),
                        )
                        Box(
                            modifier = Modifier
                                .size(104.dp)
                                .background(colors.primary.copy(alpha = glowAlpha), CircleShape),
                        )
                run {
                    val interaction = remember { MutableInteractionSource() }
                    val pressed by interaction.collectIsPressedAsState()
                    val scale by animateFloatAsState(if (pressed) 0.94f else 1f, label = "playScale")
                    Box(
                        modifier = Modifier
                            .size(84.dp)
                            .scale(scale)
                            .background(colors.primary, CircleShape)
                            .border(2.dp, Brand.Gold.copy(alpha = 0.55f), CircleShape)
                            .clickable(
                                interactionSource = interaction,
                                indication = null,
                                onClick = {
                                    val player = controller ?: return@clickable
                                    if (player.isPlaying) {
                                        player.pause()
                                    } else {
                                        val reciter = reciters.firstOrNull { it.id == reciterId } ?: return@clickable
                                        if (player.mediaItemCount == 0) {
                                            val local = AppGraph.downloads.file(reciter.id, surah)
                                            player.setMediaItem(
                                                MediaItem.Builder()
                                                    .setUri(
                                                        if (local.exists()) android.net.Uri.fromFile(local)
                                                        else android.net.Uri.parse(reciter.urlFor(surah)),
                                                    )
                                                    .setMediaMetadata(
                                                        MediaMetadata.Builder()
                                                            .setTitle(surahName)
                                                            .setArtist(reciter.nameAr)
                                                            .build(),
                                                    )
                                                    .build(),
                                            )
                                            player.prepare()
                                        }
                                        repeatWindow?.let { window ->
                                            if (player.currentPosition < window.startMs) player.seekTo(window.startMs)
                                        }
                                        player.play()
                                    }
                                },
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                            contentDescription = stringResource(R.string.player_play),
                            tint = colors.onPrimary,
                            modifier = Modifier.size(44.dp),
                        )
                    }
                    }
                }
                }
            }

            // Progress runs left to right even in an Arabic screen: a media timeline is not text,
            // and a thumb at the right edge reads as "finished" when it is only at zero.
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Slider(
                    value = if (durationMs > 0) (positionMs.toFloat() / durationMs).coerceIn(0f, 1f) else 0f,
                    onValueChange = { fraction ->
                        controller?.let { player ->
                            if (durationMs > 0) player.seekTo((fraction * durationMs).toLong())
                        }
                    },
                    enabled = durationMs > 0,
                    colors = SliderDefaults.colors(
                        thumbColor = if (durationMs > 0) colors.primary else colors.border,
                        activeTrackColor = Brand.Gold,
                        inactiveTrackColor = colors.surfaceAlt,
                        disabledThumbColor = colors.border,
                        disabledActiveTrackColor = colors.surfaceAlt,
                        disabledInactiveTrackColor = colors.surfaceAlt,
                    ),
                    modifier = Modifier.height(28.dp),
                )
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    text = clock(positionMs),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.text,
                )
                Text(
                    text = clock(durationMs),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.textMuted,
                )
            }

            Text(
                text = stringResource(R.string.player_speed),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(0.75f, 1f, 1.25f, 1.5f).forEach { value ->
                    FilterChip(
                        selected = speed == value,
                        onClick = {
                            speed = value
                            controller?.setPlaybackSpeed(value)
                        },
                        label = { Text("×$value") },
                    )
                }
            }

            Text(
                text = stringResource(R.string.player_repeat),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    AyahRepeat.OFF to R.string.player_repeat_off,
                    AyahRepeat.VERSE to R.string.player_repeat_verse,
                    AyahRepeat.RANGE to R.string.player_repeat_range,
                ).forEach { (mode, label) ->
                    FilterChip(
                        selected = repeat == mode,
                        onClick = {
                            repeat = mode
                            if (mode != AyahRepeat.OFF) {
                                // Start from the verse being heard, so the control does what the
                                // moment implies instead of jumping back to the top of the surah.
                                val at = controller?.currentPosition ?: 0L
                                val current = windows?.firstOrNull { at >= it.startMs && at < it.endMs }?.ayah
                                val top = if (verseCount > 0) verseCount else 1
                                if (current != null) {
                                    verseAyah = current
                                    fromAyah = current
                                    toAyah = (current + 1).coerceAtMost(top)
                                } else {
                                    verseAyah = verseAyah.coerceIn(1, top)
                                    fromAyah = fromAyah.coerceIn(1, top)
                                    toAyah = toAyah.coerceIn(fromAyah, top)
                                }
                            }
                        },
                        label = { Text(stringResource(label)) },
                    )
                }
            }
            when {
                repeat == AyahRepeat.OFF -> Unit
                timingFailed -> Text(
                    text = stringResource(R.string.player_repeat_unavailable),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textMuted,
                )
                repeat == AyahRepeat.VERSE -> AyahStepper(
                    label = stringResource(R.string.player_repeat_verse_label),
                    value = verseAyah,
                    min = 1,
                    max = if (verseCount > 0) verseCount else 1,
                    onChange = { verseAyah = it },
                )
                else -> Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    AyahStepper(
                        label = stringResource(R.string.player_repeat_from),
                        value = fromAyah,
                        min = 1,
                        max = if (verseCount > 0) verseCount else 1,
                        onChange = { picked -> fromAyah = picked; if (toAyah < picked) toAyah = picked },
                    )
                    AyahStepper(
                        label = stringResource(R.string.player_repeat_to),
                        value = toAyah,
                        min = fromAyah,
                        max = if (verseCount > 0) verseCount else 1,
                        onChange = { toAyah = it },
                    )
                }
            }

            val downloadState by AppGraph.downloads.state.collectAsStateWithLifecycle(initialValue = null)
            val download = downloadState
            val downloaded = AppGraph.downloads.isDownloaded(reciterId, surah)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = when {
                        downloaded -> stringResource(R.string.player_saved_offline)
                        download?.running == true -> stringResource(
                            R.string.player_downloading,
                            number((download!!.fraction * 100).toInt()),
                        )
                        download?.failed == true -> stringResource(R.string.player_download_failed)
                        else -> stringResource(R.string.player_download)
                    },
                    style = MaterialTheme.typography.titleMedium,
                    color = colors.text,
                )
                if (!downloaded) {
                    IconButton(
                        onClick = {
                            val reciter = reciters.firstOrNull { it.id == reciterId } ?: return@IconButton
                            scope.launch { AppGraph.downloads.download(reciter, surah) }
                        },
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Download,
                            contentDescription = stringResource(R.string.player_download),
                            tint = colors.primary,
                        )
                    }
                }
            }

            Text(
                text = stringResource(R.string.player_sleep),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(0, 15, 30, 60).forEach { minutes ->
                    FilterChip(
                        selected = sleepMinutes == minutes,
                        onClick = { sleepMinutes = minutes },
                        label = {
                            Text(
                                if (minutes == 0) stringResource(R.string.player_sleep_off)
                                else stringResource(R.string.player_sleep_minutes, number(minutes)),
                            )
                        },
                    )
                }
            }
        }
    }
}

/**
 * The media clock, in Western digits on purpose. Arabic-Indic zero is a dot, so ٠:٠٠ renders as
 * three dots and cannot be read as a time at any size. Everything else in the app follows the
 * language's digits; a timecode nobody can read is worse than an inconsistent one.
 */
private fun clock(milliseconds: Long): String {
    val totalSeconds = (milliseconds / 1000).coerceAtLeast(0)
    return "%d:%02d".format(totalSeconds / 60, totalSeconds % 60)
}

/** What the player repeats: nothing, one verse, or a run of verses. */
private enum class AyahRepeat { OFF, VERSE, RANGE }

/** A verse number with a step down and a step up, written in the app's own digits. */
@Composable
private fun AyahStepper(label: String, value: Int, min: Int, max: Int, onChange: (Int) -> Unit) {
    val colors = mihrabColors
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = colors.textMuted)
        TextButton(onClick = { onChange((value - 1).coerceAtLeast(min)) }, enabled = value > min) {
            Text("\u2212", style = MaterialTheme.typography.titleLarge)
        }
        // The value sits in its own chip with room around it. Arabic-Indic one is a single vertical
        // stroke, so a bare number between two buttons reads as a divider rather than as the value.
        Box(
            modifier = Modifier
                .widthIn(min = 44.dp)
                .background(colors.surfaceAlt, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 4.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(number(value), style = MaterialTheme.typography.titleMedium, color = colors.text)
        }
        TextButton(onClick = { onChange((value + 1).coerceAtMost(max)) }, enabled = value < max) {
            Text("+", style = MaterialTheme.typography.titleLarge)
        }
    }
}
