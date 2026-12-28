package com.kunuzalmihrab.app.ui.screens

import android.content.ComponentName
import android.content.Context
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.audio.Reciter
import com.kunuzalmihrab.app.data.content.TajweedSpan
import com.kunuzalmihrab.app.data.content.TajweedText
import com.kunuzalmihrab.app.playback.PlaybackService
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlin.coroutines.resume
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import com.kunuzalmihrab.app.data.audio.preferredReciter

private suspend fun connectMushaf(context: Context): MediaController =
    suspendCancellableCoroutine { continuation ->
        val token = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        val future = MediaController.Builder(context, token).buildAsync()
        future.addListener(
            { continuation.resume(future.get()) },
            ContextCompat.getMainExecutor(context),
        )
    }

/** المصحف صفحات: the 604 pages, each opening on the verses that stand on it. */
@Composable
fun MushafScreen(onBack: () -> Unit, onOpenPage: (Int) -> Unit) {
    val colors = mihrabColors
    var count by remember { mutableStateOf(0) }

    LaunchedEffect(Unit) { count = AppGraph.pages.pages().size }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("المصحف", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(count)} صفحة، كل صفحة بآياتها كما في المصحف",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyVerticalGrid(
            columns = GridCells.Fixed(5),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 28.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items((1..count.coerceAtLeast(604)).toList()) { page ->
                Box(
                    Modifier
                        .height(58.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.22f), RoundedCornerShape(14.dp))
                        .clickable { onOpenPage(page) },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(number(page), style = MaterialTheme.typography.titleSmall, color = colors.text)
                }
            }
        }
    }
}

/**
 * One page, and the page listens: a play control starts the reciter on this page's first verse, the
 * verse being recited is marked and brought into view, and when the recitation leaves the page the next
 * page opens on its own — the behaviour his own reader has.
 *
 * الملوّن draws the same page from the tajweed text in his palette, letter by letter.
 */
@Composable
fun MushafPageScreen(
    page: Int,
    onBack: () -> Unit,
    onOpenSurah: (Int, Int) -> Unit,
) {
    val colors = mihrabColors
    val context = LocalContext.current
    val listState = rememberLazyListState()
    val scope = androidx.compose.runtime.rememberCoroutineScope()

    var currentPage by remember { mutableIntStateOf(page) }
    var verses by remember { mutableStateOf(emptyList<AyahRow>()) }
    var names by remember { mutableStateOf<Map<Int, String>>(emptyMap()) }
    var coloured by remember { mutableStateOf(false) }
    var spans by remember { mutableStateOf<Map<Int, List<TajweedSpan>>>(emptyMap()) }
    var controller by remember { mutableStateOf<MediaController?>(null) }
    var playing by remember { mutableStateOf(false) }
    var activeAyah by remember { mutableIntStateOf(0) }
    var reciter by remember { mutableStateOf<Reciter?>(null) }
    var note by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        names = AppGraph.quran.surahs().associate { it.number to it.nameArabic }
        reciter = AppGraph.reciters.reciters().preferredReciter()
        controller = connectMushaf(context).also { player ->
            player.addListener(object : Player.Listener {
                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    playing = isPlaying
                }
            })
        }
    }

    DisposableEffect(Unit) { onDispose { controller?.release() } }

    LaunchedEffect(currentPage) {
        val refs = AppGraph.pages.page(currentPage)
        verses = refs.groupBy({ it.first }, { it.second }).flatMap { (surah, wanted) ->
            AppGraph.reader.ayahs(surah).filter { it.ayah in wanted }
        }
        // Read once as soon as the page opens, so tapping المصحف الملوّن paints the colours at once
        // instead of showing the page plain while a three-megabyte asset is parsed.
        spans = verses.associate { verse ->
            verse.ayah to AppGraph.tajweedText.spans(verse.surah, verse.ayah)
        }
    }

    LaunchedEffect(coloured, verses) {
        // Read once as soon as the page opens, so tapping المصحف الملوّن paints the colours at once
        // instead of showing the page plain while a three-megabyte asset is parsed.
        spans = verses.associate { verse ->
            verse.ayah to AppGraph.tajweedText.spans(verse.surah, verse.ayah)
        }
    }

    // The page follows the sound: the reciter's own file is one track per surah, so the position is
    // enough to know which verse is being recited, and which page it belongs to.
    LaunchedEffect(playing, currentPage) {
        val player = controller ?: return@LaunchedEffect
        val voice = reciter ?: return@LaunchedEffect
        while (playing) {
            val position = player.currentPosition
            val surah = verses.firstOrNull()?.surah ?: break
            val windows = AppGraph.timing.windows(voice.id, surah)
            val window = windows?.firstOrNull { position in it.startMs until it.endMs }
            if (window != null && window.ayah != activeAyah) {
                activeAyah = window.ayah
                val index = verses.indexOfFirst { it.ayah == window.ayah }
                if (index >= 0) listState.animateScrollToItem(index)
                val pageOfVerse = AppGraph.pages.pages().entries.firstOrNull { (_, refs) ->
                    refs.any { it.first == surah && it.second == window.ayah }
                }?.key
                if (pageOfVerse != null && pageOfVerse != currentPage) currentPage = pageOfVerse
            }
            delay(400)
        }
    }

    fun startListening() {
        val player = controller ?: return
        val voice = reciter ?: return
        val first = verses.firstOrNull() ?: return
        note = null
        scope.launch {
        val windows = AppGraph.timing.windows(voice.id, first.surah)
        if (windows == null) {
            note = "توقيت الآيات غير متاح الآن، فالصفحة لا تعرف أي آية تُتلى."
            return@launch
        }
        val local = AppGraph.downloads.file(voice.id, first.surah)
        player.setMediaItem(
            MediaItem.Builder()
                .setUri(if (local.exists()) android.net.Uri.fromFile(local) else android.net.Uri.parse(voice.urlFor(first.surah)))
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(names[first.surah] ?: "سورة ${first.surah}")
                        .setArtist(voice.nameAr)
                        .build(),
                )
                .build(),
        )
        player.prepare()
        windows.firstOrNull { it.ayah == first.ayah }?.let { player.seekTo(it.startMs) }
        player.play()
        }
    }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller?.pause(); onBack() }) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text(
                    "الصفحة ${number(currentPage)}",
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    if (activeAyah > 0) "تُتلى الآن الآية ${number(activeAyah)}" else "${number(verses.size)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (activeAyah > 0) Brand.Gold else colors.textMuted,
                )
            }
            Box(
                Modifier
                    .size(46.dp)
                    .clip(CircleShape)
                    .background(colors.primary)
                    .clickable {
                        val player = controller ?: return@clickable
                        if (player.isPlaying) player.pause() else if (player.mediaItemCount > 0) player.play() else startListening()
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                    contentDescription = if (playing) "أوقف" else "استمع من هنا",
                    tint = colors.onPrimary,
                )
            }
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                FilterChip(
                    selected = coloured,
                    onClick = { coloured = !coloured },
                    label = { Text("المصحف الملوّن") },
                )
            }
            item {
                FilterChip(
                    selected = !coloured,
                    onClick = { coloured = false },
                    label = { Text("عثماني") },
                )
            }
        }
        if (coloured) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(TajweedText.legend) { (label, colour) ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(9.dp).clip(CircleShape).background(Color(colour)))
                        Spacer(Modifier.height(4.dp))
                        Text(
                            " $label",
                            style = MaterialTheme.typography.labelSmall,
                            color = colors.textMuted,
                        )
                    }
                }
            }
        }
        note?.let {
            Text(it, style = MaterialTheme.typography.bodySmall, color = Brand.Gold, modifier = Modifier.padding(horizontal = 20.dp))
        }
        LazyColumn(state = listState, contentPadding = PaddingValues(horizontal = 18.dp, vertical = 6.dp)) {
            itemsIndexed(verses, key = { _, verse -> "${verse.surah}:${verse.ayah}" }) { index, verse ->
                val previous = verses.getOrNull(index - 1)
                if (previous == null || previous.surah != verse.surah) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .padding(top = 12.dp, bottom = 8.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Brand.Gold.copy(alpha = 0.14f))
                            .clickable { onOpenSurah(verse.surah, verse.ayah) }
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            names[verse.surah] ?: "سورة ${verse.surah}",
                            style = MaterialTheme.typography.titleMedium,
                            fontFamily = QuranArabic,
                            color = colors.text,
                        )
                    }
                }
                val isActive = verse.ayah == activeAyah
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (isActive) Brand.Gold.copy(alpha = 0.16f) else Color.Transparent)
                        .clickable { onOpenSurah(verse.surah, verse.ayah) }
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                ) {
                    val verseSpans = spans[verse.ayah].orEmpty()
                    if (coloured && verseSpans.isNotEmpty()) {
                        ColouredVerse(spans = verseSpans, fallback = colors.text, active = isActive)
                    } else {
                        // Until the tajweed runs are in memory, or if a verse has none, the page shows
                        // the verse itself rather than a blank line where the words should be.
                        QuranVerseText(verse.uthmani, fontSp = 28)
                    }
                    Spacer(Modifier.height(2.dp))
                    Text(
                        number(verse.ayah),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (isActive) Brand.Gold else colors.textMuted,
                    )
                }
            }
        }
    }
}

/** The verse drawn run by run in his tajweed palette. */
@Composable
private fun ColouredVerse(spans: List<TajweedSpan>, fallback: Color, active: Boolean) {
    val text: AnnotatedString = buildAnnotatedString {
        spans.forEach { span ->
            val colour = Color(TajweedText.colour(span.rule, fallback.toArgb()))
            withStyle(SpanStyle(color = colour)) { append(span.text) }
        }
    }
    androidx.compose.material3.Text(
        text = text,
        style = MaterialTheme.typography.bodyLarge.copy(
            fontFamily = QuranArabic,
            fontSize = 28.sp,
            color = if (active) Brand.Gold else fallback,
        ),
    )
}
