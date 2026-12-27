package com.kunuzalmihrab.app.ui.screens

import android.content.ComponentName
import android.content.Context
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.audio.Reciter
import com.kunuzalmihrab.app.playback.PlaybackService
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlin.coroutines.resume
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine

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
fun PlayerScreen(surah: Int, surahName: String, onBack: () -> Unit) {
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

    LaunchedEffect(Unit) {
        reciters = AppGraph.reciters.reciters()
        reciters.firstOrNull()?.let { reciterId = it.id }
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
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            Text(
                text = stringResource(R.string.player_reciter_title),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(reciters, key = { it.id }) { reciter ->
                    FilterChip(
                        selected = reciter.id == reciterId,
                        onClick = { reciterId = reciter.id },
                        label = { Text(reciter.nameAr) },
                    )
                }
            }

            Spacer(Modifier.height(4.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp)
                    .background(colors.surface, RoundedCornerShape(28.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = surahName,
                        style = MaterialTheme.typography.titleLarge,
                        color = colors.text,
                    )
                    Text(
                        text = reciters.firstOrNull { it.id == reciterId }?.riwayahAr.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.textMuted,
                    )
                    Spacer(Modifier.height(12.dp))
                IconButton(
                    onClick = {
                        val player = controller ?: return@IconButton
                        if (player.isPlaying) {
                            player.pause()
                        } else {
                            val reciter = reciters.firstOrNull { it.id == reciterId } ?: return@IconButton
                            if (player.mediaItemCount == 0) {
                                player.setMediaItem(
                                    MediaItem.Builder()
                                        .setUri(reciter.urlFor(surah))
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
                            player.play()
                        }
                    },
                ) {
                    Icon(
                        imageVector = if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                        contentDescription = stringResource(R.string.player_play),
                        tint = colors.primary,
                        modifier = Modifier.size(56.dp),
                    )
                    }
                }
            }

            Slider(
                value = if (durationMs > 0) positionMs.toFloat() / durationMs else 0f,
                onValueChange = { fraction ->
                    controller?.let { player ->
                        if (durationMs > 0) player.seekTo((fraction * durationMs).toLong())
                    }
                },
                colors = SliderDefaults.colors(
                    thumbColor = colors.primary,
                    activeTrackColor = Brand.Gold,
                    inactiveTrackColor = colors.surfaceAlt,
                ),
                modifier = Modifier.height(28.dp),
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(text = clock(positionMs), style = MaterialTheme.typography.labelSmall, color = colors.textMuted)
                Text(text = clock(durationMs), style = MaterialTheme.typography.labelSmall, color = colors.textMuted)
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

private fun clock(milliseconds: Long): String {
    val totalSeconds = (milliseconds / 1000).coerceAtLeast(0)
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return "%d:%02d".format(minutes, seconds)
}
