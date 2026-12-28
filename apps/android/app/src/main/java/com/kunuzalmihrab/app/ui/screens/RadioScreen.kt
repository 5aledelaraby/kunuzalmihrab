package com.kunuzalmihrab.app.ui.screens

import android.content.ComponentName
import android.content.Context
import android.util.Log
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.outlined.Radio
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.content.ReciterEntry
import com.kunuzalmihrab.app.playback.PlaybackService
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlin.coroutines.resume
import kotlin.random.Random
import kotlinx.coroutines.suspendCancellableCoroutine

private suspend fun connectRadio(context: Context): MediaController =
    suspendCancellableCoroutine { continuation ->
        val token = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        val future = MediaController.Builder(context, token).buildAsync()
        future.addListener(
            { continuation.resume(future.get()) },
            ContextCompat.getMainExecutor(context),
        )
    }

/** One thing a station can play: a surah in one reciter's voice, straight from his server. */
private data class RadioTrack(
    val reciterId: Int,
    val reciterName: String,
    val surah: Int,
    val surahName: String,
    val url: String,
)

/** A station: its name, and how the next track is chosen. Nothing is stored, everything is drawn. */
private class Station(
    val title: String,
    val body: String,
    val pick: () -> RadioTrack?,
)

/**
 * إذاعة القرآن: the owner's stations — mixed recitations, one surah in different voices, and a
 * station per reciter. A station never stops: when a surah ends the next one is chosen the same way,
 * so the sound runs on like the radio it is.
 */
@Composable
fun RadioScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    val context = LocalContext.current

    var reciters by remember { mutableStateOf(emptyList<ReciterEntry>()) }
    var surahs by remember { mutableStateOf<Map<Int, SurahRow>>(emptyMap()) }
    var controller by remember { mutableStateOf<MediaController?>(null) }
    var station by remember { mutableStateOf<Station?>(null) }
    var track by remember { mutableStateOf<RadioTrack?>(null) }
    var playing by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf<String?>(null) }

    // Every track is drawn from what the directory says the reciter really has, so a station cannot
    // land on a file that is not there.
    fun pickMixed(): RadioTrack? {
        val pool = reciters.filter { it.surahCount > 0 }
        if (pool.isEmpty()) return null
        val reciter = pool[Random.nextInt(pool.size)]
        val moshaf = reciter.moshafs.firstOrNull { it.surahs.isNotEmpty() } ?: return null
        val surah = moshaf.surahs[Random.nextInt(moshaf.surahs.size)]
        return RadioTrack(
            reciterId = reciter.id,
            reciterName = reciter.name,
            surah = surah,
            surahName = surahs[surah]?.nameArabic ?: "سورة $surah",
            url = moshaf.server + String.format(java.util.Locale.US, "%03d.mp3", surah),
        )
    }

    fun pickSurah(surahNumber: Int): RadioTrack? {
        val pool = reciters.filter { reciter ->
            reciter.moshafs.any { surahNumber in it.surahs }
        }
        if (pool.isEmpty()) return null
        val reciter = pool[Random.nextInt(pool.size)]
        val moshaf = reciter.moshafs.first { surahNumber in it.surahs }
        return RadioTrack(
            reciterId = reciter.id,
            reciterName = reciter.name,
            surah = surahNumber,
            surahName = surahs[surahNumber]?.nameArabic ?: "سورة $surahNumber",
            url = moshaf.server + String.format(java.util.Locale.US, "%03d.mp3", surahNumber),
        )
    }

    fun pickReciter(reciter: ReciterEntry): RadioTrack? {
        val moshaf = reciter.moshafs.firstOrNull { it.surahs.isNotEmpty() } ?: return null
        val surah = moshaf.surahs[Random.nextInt(moshaf.surahs.size)]
        return RadioTrack(
            reciterId = reciter.id,
            reciterName = reciter.name,
            surah = surah,
            surahName = surahs[surah]?.nameArabic ?: "سورة $surah",
            url = moshaf.server + String.format(java.util.Locale.US, "%03d.mp3", surah),
        )
    }

    fun playNext(player: MediaController) {
        val chosen = station?.pick ?: return
        val next = chosen() ?: run {
            note = "لا توجد تلاوة متاحة لهذه المحطة الآن."
            return
        }
        track = next
        note = null
        // The station's own record: which file was chosen for which station, so "it plays" can be
        // read from the log instead of guessed from a picture.
        Log.i("mihrab.radio", "station=${station?.title} reciter=${next.reciterName} surah=${next.surah} url=${next.url}")
        player.setMediaItem(
            MediaItem.Builder()
                .setUri(next.url)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(next.surahName)
                        .setArtist(next.reciterName)
                        .build(),
                )
                .build(),
        )
        player.prepare()
        player.play()
    }

    LaunchedEffect(Unit) {
        reciters = AppGraph.directory.all()
        surahs = AppGraph.quran.surahs().associateBy { it.number }
        val player = connectRadio(context)
        controller = player
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                playing = isPlaying
            }

            // A station does not end: the surah's end is the next surah's start.
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) playNext(player)
            }
        })
    }

    DisposableEffect(Unit) {
        onDispose { controller?.release() }
    }

    val surahStations = remember {
        listOf(
            18 to "سورة الكهف",
            36 to "سورة يس",
            67 to "سورة الملك",
            55 to "سورة الرحمن",
            56 to "سورة الواقعة",
            2 to "سورة البقرة",
        )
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
                Text("إذاعة القرآن", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "اختر محطة وتُشغَّل التلاوات وحدها بلا توقف، بترتيب عشوائي",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }

        // The set that is on air: the station, what is sounding now, and the two controls that matter.
        Box(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(colors.surface.copy(alpha = 0.85f))
                .border(1.dp, Brand.Gold.copy(alpha = 0.35f), RoundedCornerShape(22.dp))
                .padding(16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Radio, contentDescription = null, tint = Brand.Gold, modifier = Modifier.size(22.dp))
                Column(Modifier.weight(1f).padding(start = 10.dp)) {
                    Text(
                        station?.title ?: "لم تُختر محطة بعد",
                        style = MaterialTheme.typography.titleSmall,
                        color = colors.text,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        track?.let { "${it.surahName} · ${it.reciterName}" }
                            ?: "اختر محطة من الأسفل فيبدأ البث",
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Box(
                    Modifier
                        .size(46.dp)
                        .clip(CircleShape)
                        .background(colors.primary)
                        .clickable {
                            val player = controller ?: return@clickable
                            if (player.isPlaying) {
                                player.pause()
                            } else if (player.mediaItemCount > 0) {
                                player.play()
                            } else {
                                playNext(player)
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                        contentDescription = if (playing) "أوقف" else "شغّل المحطة",
                        tint = colors.onPrimary,
                        modifier = Modifier.size(24.dp),
                    )
                }
                IconButton(
                    onClick = { controller?.let { playNext(it) } },
                    enabled = station != null,
                ) {
                    Icon(Icons.Filled.SkipNext, contentDescription = "التالي", tint = colors.textMuted)
                }
            }
        }
        note?.let {
            Text(
                it,
                style = MaterialTheme.typography.bodySmall,
                color = Brand.Gold,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp),
            )
        }

        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 4.dp, bottom = 32.dp)) {
            item {
                Text(
                    "تلاوات منوّعة",
                    style = MaterialTheme.typography.titleSmall,
                    color = Brand.Gold,
                    modifier = Modifier.padding(start = 8.dp, top = 10.dp, bottom = 4.dp),
                )
            }
            item {
                StationRow(
                    title = "تلاوات منوّعة",
                    body = "قرّاء وسور مختلفة، واحدة تلو الأخرى",
                    selected = station?.title == "تلاوات منوّعة",
                    onClick = {
                        station = Station("تلاوات منوّعة", "قرّاء وسور مختلفة، واحدة تلو الأخرى", ::pickMixed)
                        controller?.let { playNext(it) }
                    },
                )
            }
            item {
                Text(
                    "سورة بأصوات القرّاء",
                    style = MaterialTheme.typography.titleSmall,
                    color = Brand.Gold,
                    modifier = Modifier.padding(start = 8.dp, top = 14.dp, bottom = 4.dp),
                )
            }
            itemsIndexed(surahStations) { index, (surahNumber, name) ->
                StaggeredItem(index) {
                    StationRow(
                        title = name,
                        body = "$name بأصوات قرّاء مختلفين",
                        selected = station?.title == name,
                        onClick = {
                            station = Station(name, "$name بأصوات قرّاء مختلفين") { pickSurah(surahNumber) }
                            controller?.let { playNext(it) }
                        },
                    )
                }
            }
            item {
                Text(
                    "محطات القرّاء",
                    style = MaterialTheme.typography.titleSmall,
                    color = Brand.Gold,
                    modifier = Modifier.padding(start = 8.dp, top = 14.dp, bottom = 4.dp),
                )
            }
            itemsIndexed(reciters, key = { _, entry -> entry.id }) { index, entry ->
                // The count is formatted here, inside the composable, so the click handler below only
                // carries a finished string.
                val body = "${number(entry.surahCount)} سورة بترتيب عشوائي"
                StaggeredItem(index) {
                    StationRow(
                        title = entry.name,
                        body = body,
                        selected = station?.title == entry.name,
                        onClick = {
                            station = Station(entry.name, body) { pickReciter(entry) }
                            controller?.let { playNext(it) }
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun StationRow(title: String, body: String, selected: Boolean, onClick: () -> Unit) {
    val colors = mihrabColors
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (selected) Brand.Gold.copy(alpha = 0.12f) else androidx.compose.ui.graphics.Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Medallion(text = title.take(1), size = 40.dp)
        Column(Modifier.padding(start = 14.dp)) {
            Text(
                title,
                style = MaterialTheme.typography.titleMedium,
                fontFamily = if (title.startsWith("سورة")) QuranArabic else null,
                color = colors.text,
            )
            Text(body, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
        }
    }
}
