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
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import com.kunuzalmihrab.app.data.SurahRow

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
    onListen: (String) -> Unit = {},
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
    var fontSp by rememberSaveable { mutableIntStateOf(28) }
    var openTafsir by rememberSaveable { mutableStateOf(-1) }
    // The reader's own way out to another surah: the name in the header opens the 114, so a person
    // who lands on الفاتحة is one tap from anywhere else instead of having to guess that the list
    // lives on another tab.
    var pickerOpen by remember { mutableStateOf(false) }
    var pickerQuery by rememberSaveable { mutableStateOf("") }
    val allSurahs by produceState(initialValue = emptyList<SurahRow>(), Unit) {
        value = withContext(Dispatchers.Default) { reader.surahs() }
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
        topBar = {
            TopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { pickerOpen = true }
                            .padding(horizontal = 6.dp, vertical = 4.dp),
                    ) {
                        Text(surah?.nameArabic.orEmpty())
                        Icon(
                            imageVector = Icons.Outlined.ExpandMore,
                            contentDescription = stringResource(R.string.reader_pick_surah),
                            tint = Brand.Gold,
                            modifier = Modifier.padding(start = 4.dp).size(22.dp),
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.back),
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { onListen(surah?.nameArabic.orEmpty()) }) {
                        Icon(
                            imageVector = Icons.Outlined.Headphones,
                            contentDescription = stringResource(R.string.player_open),
                            tint = colors.primary,
                        )
                    }
                    IconButton(onClick = { scope.launch { AppGraph.settings.setShowTranslation(!showTranslation) } }) {
                        Icon(
                            imageVector = Icons.Outlined.Translate,
                            contentDescription = stringResource(R.string.reader_translation),
                            tint = if (showTranslation) colors.primary else colors.textMuted,
                        )
                    }
                    TextButton(onClick = { if (fontSp > 20) fontSp -= 2 }) {
                        Text(stringResource(R.string.reader_smaller), color = colors.primary)
                    }
                    TextButton(onClick = { if (fontSp < 44) fontSp += 2 }) {
                        Text(stringResource(R.string.reader_larger), color = colors.primary)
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
) {
    val colors = mihrabColors
    val tafsirText by produceState<String?>(initialValue = null, ayah.ayah, tafsirOpen) {
        if (tafsirOpen) value = withContext(Dispatchers.Default) { reader.tafsir(surah, ayah.ayah) }
    }

    Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Box(Modifier.padding(top = 6.dp, end = 10.dp)) {
                Medallion(text = number(ayah.ayah), size = 32.dp)
            }
            QuranVerseText(text = ayah.uthmani, fontSp = fontSp, modifier = Modifier.weight(1f))
        }
        if (showTranslation && !ayah.translation.isNullOrBlank()) {
            // The translation is English inside an Arabic screen: it keeps its own left-to-right
            // direction, or its punctuation jumps to the wrong end of the line.
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Text(
                    text = ayah.translation.orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textMuted,
                    textAlign = TextAlign.Start,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 42.dp, end = 18.dp, top = 6.dp),
                )
            }
        }
        if (tafsirOpen) {
            Text(
                text = tafsirText ?: stringResource(R.string.reader_loading),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.text,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp, start = 42.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.surface)
                    .padding(14.dp),
            )
        }
        Row(modifier = Modifier.padding(start = 34.dp)) {
            IconButton(onClick = onToggleBookmark) {
                Icon(
                    imageVector = if (bookmarked) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                    contentDescription = stringResource(R.string.reader_bookmark),
                    tint = if (bookmarked) Brand.Gold else colors.textMuted,
                )
            }
            IconButton(onClick = onToggleTafsir) {
                Icon(
                    imageVector = Icons.Outlined.Notes,
                    contentDescription = stringResource(R.string.reader_tafsir),
                    tint = if (tafsirOpen) colors.primary else colors.textMuted,
                )
            }
            IconButton(onClick = onShare) {
                Icon(
                    imageVector = Icons.Outlined.Share,
                    contentDescription = stringResource(R.string.reader_share),
                    tint = colors.textMuted,
                )
            }
            IconButton(onClick = onCard) {
                Icon(
                    imageVector = Icons.Outlined.Image,
                    contentDescription = stringResource(R.string.reader_card),
                    tint = colors.textMuted,
                )
            }
        }
    }
}
