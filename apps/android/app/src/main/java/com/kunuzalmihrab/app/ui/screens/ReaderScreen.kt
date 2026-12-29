package com.kunuzalmihrab.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Notes
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Translate
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.BookmarkEntity
import com.kunuzalmihrab.app.data.ReaderRepository
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.video.AyahCardRenderer
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.arabicUi
import com.kunuzalmihrab.app.ui.components.formatNumber
import com.kunuzalmihrab.app.ui.components.number
import kotlinx.coroutines.flow.distinctUntilChanged
import androidx.compose.animation.core.spring
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.audio.Reciter
import com.kunuzalmihrab.app.data.audio.preferredReciter
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.core.tween
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material3.HorizontalDivider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle

/**
 * The mushaf reader. Text, translation and tafsir al-Muyassar are inside the app, so nothing here
 * waits on a network. The place on screen is written to the reading position as the reader moves,
 * which is what feeds the dashboard card and the daily goal.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReaderScreen(
    number: Int,
    startAyah: Int = 0,
    onBack: () -> Unit,
    onListen: (String, Int) -> Unit = { _, _ -> },
    // استمع من هنا: the verse's own play button opens the player on that verse.
    onPlayVerse: (String, Int) -> Unit = { _, _ -> },
    onOpenSurah: (Int) -> Unit = {},
) {
    val colors = mihrabColors
    val reader = AppGraph.reader
    val quran = AppGraph.quran
    val bookmarksDao = AppGraph.bookmarks

    val surah by produceState<com.kunuzalmihrab.app.data.SurahRow?>(initialValue = null) {
        value = withContext(Dispatchers.Default) { quran.surah(number) }
    }
    val bookmarks by bookmarksDao.observeInSurah(number).collectAsStateWithLifecycle(initialValue = emptyList())

    val ayahs by produceState(initialValue = emptyList<AyahRow>(), number) {
        value = withContext(Dispatchers.Default) { reader.ayahs(number) }
    }
    val settings by AppGraph.settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val showTranslation = settings.showTranslation
    var fontSp by rememberSaveable { mutableIntStateOf(26) }
    var openTafsir by rememberSaveable { mutableStateOf(-1) }
    // The reader's own way out to another surah: the name in the header opens the 114, so a person
    // who lands on الفاتحة is one tap from anywhere else instead of having to guess that the list
    // lives on another tab.
    var pickerOpen by remember { mutableStateOf(false) }
    // The voice, in the reader itself: his site's player bar names the reciter and lets you change him,
    // so the reader does too, and the app opens on مشاري العفاسي as he asked.
    var reciter by remember { mutableStateOf<Reciter?>(null) }
    var reciterPickerOpen by remember { mutableStateOf(false) }
    var allReciters by remember { mutableStateOf(emptyList<Reciter>()) }
    LaunchedEffect(Unit) {
        allReciters = AppGraph.reciters.reciters()
        if (reciter == null) reciter = allReciters.preferredReciter()
    }
    var pickerQuery by rememberSaveable { mutableStateOf("") }
    val allSurahs by produceState(initialValue = emptyList<SurahRow>(), Unit) {
        value = withContext(Dispatchers.Default) { reader.surahs() }
    }
    // The page the surah starts on, as his site prints it under the surah name.
    var pageNumber by remember { mutableIntStateOf(0) }
    LaunchedEffect(number) {
        pageNumber = runCatching {
            AppGraph.pages.pages().entries.firstOrNull { (_, refs) -> refs.any { it.first == number } }?.key ?: 0
        }.getOrDefault(0)
    }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()
    val context = LocalContext.current
    val arabicDigits = arabicUi()

    // The verse leaves the app as its own text, its own name, and a link to the same verse on the
    // site, so whoever receives it can read it there. The number in the link stays in Western
    // digits because it is a URL, not a reading of the verse.
    // The verse as a picture: the same drawing as فيديو الآيات, drawn on the phone, saved to his
    // pictures and handed to the share sheet. Nothing is uploaded anywhere.
    fun shareCard(ayah: AyahRow) {
        val name = surah?.nameArabic.orEmpty()
        scope.launch {
            val file = withContext(Dispatchers.IO) {
                runCatching { AyahCardRenderer.render(context, ayah, name) }.getOrNull()
            }
            if (file == null) {
                android.widget.Toast.makeText(context, "تعذّر رسم صورة الآية.", android.widget.Toast.LENGTH_SHORT).show()
                return@launch
            }
            withContext(Dispatchers.IO) { AyahCardRenderer.saveToGallery(context, file) }
            val uri = androidx.core.content.FileProvider.getUriForFile(context, "${context.packageName}.files", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(send, "شارك صورة الآية"))
        }
    }

    fun shareAyah(ayah: AyahRow) {
        val name = surah?.nameArabic.orEmpty()
        val reference = "سورة " + name + " — الآية " + formatNumber(ayah.ayah, arabicDigits)
        val body = "﴿" + ayah.uthmani.trim() + "﴾\n\n" + reference +
            "\nhttps://kunuzalmihrab.com/ar/quran/" + ayah.surah + "/" + ayah.ayah
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, body)
            putExtra(Intent.EXTRA_SUBJECT, reference)
        }
        context.startActivity(Intent.createChooser(send, context.getString(R.string.reader_share)))
    }

    // Coming back from the dashboard lands on the verse it offered, not at the top of the surah.
    LaunchedEffect(number, ayahs.size, startAyah) {
        // The capture could not tell a jump that failed from a jump that never ran, so the entry and
        // each early exit are written down: the next run answers it instead of guessing.
        android.util.Log.i("mihrab.reader", "jump surah=$number startAyah=$startAyah ayahs=${ayahs.size}")
        if (ayahs.isEmpty() || startAyah <= 1) {
            android.util.Log.i("mihrab.reader", "jump skipped ayahs=${ayahs.size} startAyah=$startAyah")
            return@LaunchedEffect
        }
        val index = ayahs.indexOfFirst { it.ayah >= startAyah }
        if (index <= 0) {
            android.util.Log.i("mihrab.reader", "jump skipped index=$index startAyah=$startAyah")
            return@LaunchedEffect
        }
        // The screen arrives through an entrance animation, so at first the list has no layout and a
        // scroll is dropped. Waiting for the list to report the item, then scrolling, is what makes
        // the verse actually land; a single frame was not enough.
        var attempts = 0
        while (attempts < 40 && listState.layoutInfo.totalItemsCount <= index) {
            kotlinx.coroutines.delay(50)
            attempts += 1
        }
        // The capture showed the scroll being applied and the list then settling back on verse one
        // (index=6, total=286, first=0). So the scroll is repeated until the list itself reports the
        // verse as its first item: the check is the list's own answer, not another assumption about
        // when its layout is ready.
        // scrollToItem was applied and then dropped when the list laid itself out again (the capture
        // read index=141 and first=21 after twenty attempts). requestScrollToItem is Compose's own
        // answer to that: it asks for the position and the list honours it on the next layout, however
        // many layouts the entrance and the data load cause.
        var settled = 0
        while (settled < 30) {
            listState.requestScrollToItem(index)
            kotlinx.coroutines.delay(80)
            if (listState.firstVisibleItemIndex == index) break
            settled += 1
        }
        android.util.Log.i("mihrab.reader", "surah=$number startAyah=$startAyah index=$index total=${listState.layoutInfo.totalItemsCount} first=${listState.firstVisibleItemIndex} tries=$settled")
    }

    LaunchedEffect(number, ayahs.size) {
        if (ayahs.isEmpty()) return@LaunchedEffect
        var opened = false
        snapshotFlow { listState.firstVisibleItemIndex }.distinctUntilChanged().collect { index ->
            // The first emission is only where the screen happened to open. Writing it would move the
            // saved position to verse one of whatever surah he glanced at, losing the real place.
            if (!opened) {
                opened = true
                return@collect
            }
            ayahs.getOrNull(index)?.let { ayah ->
                reader.markReading(number, ayah.ayah, surah?.nameArabic.orEmpty())
            }
        }
    }

    Scaffold(
        containerColor = SiteReader.bg,
        topBar = {
            // His site's reader bar: the surah as a pill that opens the list, the page under it, and
            // the controls at the end. Same places, same colours, same weights as kunuzalmihrab.com.
            Column(Modifier.fillMaxWidth().background(SiteReader.bg).statusBarsPadding()) {
                Row(
                    Modifier.fillMaxWidth().padding(start = 4.dp, end = 8.dp, top = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.back),
                            tint = SiteReader.primary,
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(SiteReader.surface)
                            .border(1.dp, SiteReader.primary.copy(alpha = 0.35f), RoundedCornerShape(50))
                            .clickable { pickerOpen = true }
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = "${number(surah?.number ?: number)} . ${surah?.nameArabic.orEmpty()}".trim(),
                            style = MaterialTheme.typography.titleMedium,
                            color = SiteReader.primary,
                        )
                        Icon(
                            imageVector = Icons.Outlined.ExpandMore,
                            contentDescription = stringResource(R.string.reader_pick_surah),
                            tint = SiteReader.primary,
                            modifier = Modifier.padding(start = 6.dp).size(20.dp),
                        )
                    }
                    Spacer(Modifier.weight(1f))
                    IconButton(onClick = { onListen(surah?.nameArabic.orEmpty(), reciter?.id ?: 0) }) {
                        Icon(
                            imageVector = Icons.Outlined.Headphones,
                            contentDescription = stringResource(R.string.player_open),
                            tint = SiteReader.primary,
                        )
                    }
                    IconButton(onClick = { scope.launch { AppGraph.settings.setShowTranslation(!showTranslation) } }) {
                        Icon(
                            imageVector = Icons.Outlined.Translate,
                            contentDescription = stringResource(R.string.reader_translation),
                            tint = if (showTranslation) SiteReader.primary else SiteReader.muted,
                        )
                    }
                }
                Row(
                    Modifier.fillMaxWidth().padding(start = 22.dp, end = 12.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (pageNumber > 0) "صفحة ${number(pageNumber)}" else "",
                        style = MaterialTheme.typography.labelSmall,
                        color = SiteReader.muted,
                    )
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = { if (fontSp > 20) fontSp -= 2 }) {
                        Text(stringResource(R.string.reader_smaller), color = SiteReader.primary)
                    }
                    TextButton(onClick = { if (fontSp < 44) fontSp += 2 }) {
                        Text(stringResource(R.string.reader_larger), color = SiteReader.primary)
                    }
                }
                HorizontalDivider(thickness = 1.dp, color = SiteReader.border)
                // The voice chip: an avatar, his name, the rewaya, and a chevron that says it opens.
                var chipIn by remember { mutableStateOf(false) }
                LaunchedEffect(Unit) { chipIn = true }
                AnimatedVisibility(
                    visible = chipIn,
                    enter = fadeIn(tween(220)) + slideInVertically(tween(260)) { -it / 2 },
                ) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(SiteReader.surface)
                                .border(1.dp, SiteReader.border, RoundedCornerShape(50))
                                .clickable { reciterPickerOpen = true }
                                .padding(start = 6.dp, end = 10.dp, top = 4.dp, bottom = 4.dp),
                        ) {
                            ReciterAvatar(reciter)
                            Column(Modifier.padding(start = 10.dp)) {
                                Text(
                                    text = reciter?.nameAr ?: "اختر القارئ",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = SiteReader.primary,
                                )
                                Text(
                                    text = reciter?.riwayahAr.orEmpty(),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SiteReader.muted,
                                )
                            }
                            Icon(
                                imageVector = Icons.Outlined.ExpandMore,
                                contentDescription = "اختر القارئ",
                                tint = SiteReader.primary,
                                modifier = Modifier.padding(start = 8.dp).size(20.dp),
                            )
                        }
                        Spacer(Modifier.weight(1f))
                        Box(
                            Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(SiteReader.primary)
                                .clickable { onListen(surah?.nameArabic.orEmpty(), reciter?.id ?: 0) },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Filled.PlayArrow,
                                contentDescription = stringResource(R.string.player_open),
                                tint = Color.White,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        if (ayahs.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(innerPadding), contentAlignment = Alignment.Center) {
                Text(
                    text = stringResource(R.string.reader_loading),
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.textMuted,
                )
            }
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(top = 8.dp, bottom = 24.dp),
            ) {
                items(ayahs, key = { "${it.surah}:${it.ayah}" }) { ayah ->
                    // The verses settle in one after another as the surah opens. The text itself is
                    // never animated: only the row's arrival.
                    StaggeredItem(ayah.ayah) {
                    AyahRow(
                        surah = number,
                        ayah = ayah,
                        reader = reader,
                        fontSp = fontSp,
                        showTranslation = showTranslation,
                        bookmarked = bookmarks.any { it.ayah == ayah.ayah },
                        tafsirOpen = openTafsir == ayah.ayah,
                        onToggleTafsir = { openTafsir = if (openTafsir == ayah.ayah) -1 else ayah.ayah },
                        surahName = surah?.nameArabic.orEmpty(),
                        onShare = { shareAyah(ayah) },
                        onCard = { shareCard(ayah) },
                        onPlayVerse = { onPlayVerse(surah?.nameArabic.orEmpty(), ayah.ayah) },
                        onToggleBookmark = {
                            scope.launch {
                                if (bookmarks.any { it.ayah == ayah.ayah }) {
                                    bookmarksDao.deleteAt(number, ayah.ayah)
                                } else {
                                    bookmarksDao.insert(BookmarkEntity(surah = number, ayah = ayah.ayah))
                                }
                            }
                        },
                    )
                    }
                }
            }
        }
    }

    if (reciterPickerOpen) {
        ModalBottomSheet(
            onDismissRequest = { reciterPickerOpen = false },
            containerColor = SiteReader.bg,
        ) {
            Text(
                text = "القارئ",
                style = MaterialTheme.typography.titleMedium,
                color = SiteReader.text,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
            )
            LazyColumn(Modifier.fillMaxWidth().heightIn(max = 520.dp)) {
                items(allReciters, key = { it.id }) { voice ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable {
                                reciter = voice
                                reciterPickerOpen = false
                            }
                            .padding(horizontal = 20.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        ReciterAvatar(voice)
                        Column(Modifier.padding(start = 12.dp)) {
                            Text(
                                text = voice.nameAr,
                                style = MaterialTheme.typography.bodyLarge,
                                color = if (voice.id == reciter?.id) SiteReader.primary else SiteReader.text,
                            )
                            Text(
                                text = voice.riwayahAr,
                                style = MaterialTheme.typography.labelSmall,
                                color = SiteReader.muted,
                            )
                        }
                    }
                }
            }
        }
    }

    if (pickerOpen) {
        ModalBottomSheet(
            onDismissRequest = { pickerOpen = false },
            containerColor = colors.surface,
        ) {
            Text(
                text = stringResource(R.string.reader_pick_surah),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
            )
            OutlinedTextField(
                value = pickerQuery,
                onValueChange = { pickerQuery = it },
                singleLine = true,
                placeholder = { Text("ابحث عن سورة") },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp),
            )
            LazyColumn(Modifier.fillMaxWidth().heightIn(max = 520.dp)) {
                val shown = allSurahs.filter { row ->
                    pickerQuery.isBlank() ||
                        row.nameArabic.contains(pickerQuery) ||
                        row.number.toString() == pickerQuery.trim()
                }
                items(shown, key = { it.number }) { row ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable {
                                pickerOpen = false
                                pickerQuery = ""
                                if (row.number != number) onOpenSurah(row.number)
                            }
                            .padding(horizontal = 20.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = number(row.number),
                            style = MaterialTheme.typography.labelLarge,
                            color = Brand.Gold,
                            modifier = Modifier.padding(end = 14.dp),
                        )
                        Text(
                            text = row.nameArabic,
                            style = MaterialTheme.typography.bodyLarge,
                            color = if (row.number == number) Brand.Gold else colors.text,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AyahRow(
    surah: Int,
    ayah: AyahRow,
    reader: ReaderRepository,
    fontSp: Int,
    showTranslation: Boolean,
    bookmarked: Boolean,
    tafsirOpen: Boolean,
    surahName: String,
    onShare: () -> Unit,
    onCard: () -> Unit,
    onToggleTafsir: () -> Unit,
    onToggleBookmark: () -> Unit,
    onPlayVerse: () -> Unit,
) {
    val tafsirText by produceState<String?>(initialValue = null, ayah.ayah, tafsirOpen) {
        if (tafsirOpen) value = withContext(Dispatchers.Default) { reader.tafsir(surah, ayah.ayah) }
    }
    val digits = arabicUi()

    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        // His site puts the verse's own bar above the words: the reference, then the actions, then the
        // verse with its number inside the line. This is that order, not an arrangement of my own.
        Row(
            Modifier.fillMaxWidth().padding(top = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "${formatNumber(surah, digits)}:${formatNumber(ayah.ayah, digits)}",
                style = MaterialTheme.typography.labelSmall,
                color = SiteReader.muted,
            )
            Spacer(Modifier.size(4.dp))
            VerseAction(
                icon = Icons.Outlined.PlayArrow,
                label = "استمع من هنا",
                onClick = onPlayVerse,
            )
            VerseAction(
                icon = if (bookmarked) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                label = stringResource(R.string.reader_bookmark),
                active = bookmarked,
                onClick = onToggleBookmark,
            )
            VerseAction(
                icon = Icons.Outlined.Notes,
                label = stringResource(R.string.reader_tafsir),
                active = tafsirOpen,
                onClick = onToggleTafsir,
            )
            VerseAction(
                icon = Icons.Outlined.Share,
                label = stringResource(R.string.reader_share),
                onClick = onShare,
            )
            VerseAction(
                icon = Icons.Outlined.Image,
                label = stringResource(R.string.reader_card),
                onClick = onCard,
            )
        }
        Text(
            text = buildAnnotatedString {
                append(ayah.uthmani.trim())
                append(" ")
                withStyle(SpanStyle(color = SiteReader.marker, fontSize = (fontSp * 0.75f).sp)) {
                    append("\uFD3F${formatNumber(ayah.ayah, digits)}\uFD3E")
                }
            },
            fontFamily = QuranArabic,
            fontSize = fontSp.sp,
            lineHeight = (fontSp * 2.3f).sp,
            color = SiteReader.quranText,
            textAlign = TextAlign.Start,
            modifier = Modifier.fillMaxWidth().padding(top = 2.dp),
        )
        if (showTranslation && !ayah.translation.isNullOrBlank()) {
            // The English translation keeps its own direction inside an Arabic screen.
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Text(
                    text = ayah.translation.orEmpty(),
                    style = MaterialTheme.typography.bodySmall,
                    color = SiteReader.muted,
                    textAlign = TextAlign.Start,
                    modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                )
            }
        }
        if (tafsirOpen) {
            Text(
                text = "التفسير الميسّر",
                style = MaterialTheme.typography.labelSmall,
                color = SiteReader.primary,
                modifier = Modifier.padding(top = 8.dp),
            )
            Text(
                text = tafsirText ?: stringResource(R.string.reader_loading),
                style = MaterialTheme.typography.bodySmall.copy(lineHeight = 27.sp),
                color = SiteReader.text.copy(alpha = 0.82f),
                modifier = Modifier.fillMaxWidth().padding(top = 2.dp),
            )
        }
        HorizontalDivider(
            thickness = 0.7.dp,
            color = SiteReader.border,
            modifier = Modifier.padding(top = 12.dp),
        )
    }
}

/**
 * The reciter's face. His site carries no reciter photographs (checked the reader, the surah page and
 * /ar/reciters: the only image there is the brand card), so the app draws his initial in the site's
 * green instead of inventing a portrait, and it is one tap from the picker.
 */
@Composable
private fun ReciterAvatar(reciter: Reciter?) {
    Box(
        Modifier
            .size(34.dp)
            .clip(CircleShape)
            .background(SiteReader.primary.copy(alpha = 0.12f))
            .border(1.dp, SiteReader.primary.copy(alpha = 0.35f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = reciter?.nameAr?.trim()?.firstOrNull()?.toString() ?: "ق",
            style = MaterialTheme.typography.labelLarge,
            color = SiteReader.primary,
        )
    }
}

/** One round action in the verse's bar, the size his site uses (2.5rem, muted until it is on). */
@Composable
private fun VerseAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    active: Boolean = false,
    onClick: () -> Unit,
) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.84f else 1f,
        animationSpec = spring(dampingRatio = 0.36f, stiffness = 1_200f),
        label = "versePress",
    )
    Box(
        modifier = Modifier
            .size(40.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(CircleShape)
            .clickable(interactionSource = interaction, indication = LocalIndication.current, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (active) SiteReader.primary else SiteReader.muted,
            modifier = Modifier.size(20.dp),
        )
    }
}

/** His site's own reader colours, read from its stylesheet, so this screen is that page. */
private object SiteReader {
    val bg = Color(0xFFFAFBFA)
    val surface = Color(0xFFF3F7F6)
    val border = Color(0xFFD5E0DD)
    val primary = Color(0xFF08665C)
    val text = Color(0xFF1F2A28)
    val muted = Color(0xFF52605D)
    val quranText = Color(0xFF000000)
    val marker = Color(0xFF9A5F00)
}
