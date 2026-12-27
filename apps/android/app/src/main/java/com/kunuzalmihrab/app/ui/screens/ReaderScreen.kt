package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.outlined.Notes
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
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.ReaderRepository
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.BookmarkEntity
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

private object ReaderDependencies : KoinComponent {
    val reader: ReaderRepository by inject()
    val quran: QuranRepository by inject()
    val bookmarks: BookmarkDao by inject()
}

/** Arabic-Indic digits, the way a mushaf numbers its verses. */
private fun arabicDigits(number: Int): String =
    number.toString().map { digit -> ('\u0660' + (digit - '0')) }.joinToString("")

/**
 * The mushaf reader. Text, translation and tafsir al-Muyassar are inside the app, so nothing here
 * waits on a network. The place on screen is written to the reading position as the reader moves,
 * which is what feeds the dashboard card and the daily goal.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReaderScreen(number: Int, onBack: () -> Unit) {
    val colors = mihrabColors
    val reader = ReaderDependencies.reader
    val quran = ReaderDependencies.quran
    val bookmarksDao = ReaderDependencies.bookmarks

    val surah by produceState<com.kunuzalmihrab.app.data.SurahRow?>(initialValue = null) {
        value = withContext(Dispatchers.Default) { quran.surah(number) }
    }
    val bookmarks by bookmarksDao.observeInSurah(number).collectAsStateWithLifecycle(initialValue = emptyList())

    val ayahs by produceState(initialValue = emptyList<AyahRow>(), number) {
        value = withContext(Dispatchers.Default) { reader.ayahs(number) }
    }
    var showTranslation by rememberSaveable { mutableStateOf(true) }
    var fontSp by rememberSaveable { mutableIntStateOf(28) }
    var openTafsir by rememberSaveable { mutableStateOf(-1) }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    LaunchedEffect(number, ayahs.size) {
        if (ayahs.isEmpty()) return@LaunchedEffect
        snapshotFlow { listState.firstVisibleItemIndex }.collect { index ->
            ayahs.getOrNull(index)?.let { ayah ->
                reader.markReading(number, ayah.ayah, surah?.nameArabic.orEmpty())
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(surah?.nameArabic.orEmpty()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.back),
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { showTranslation = !showTranslation }) {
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
                    AyahRow(
                        surah = number,
                        ayah = ayah,
                        reader = reader,
                        fontSp = fontSp,
                        showTranslation = showTranslation,
                        bookmarked = bookmarks.any { it.ayah == ayah.ayah },
                        tafsirOpen = openTafsir == ayah.ayah,
                        onToggleTafsir = { openTafsir = if (openTafsir == ayah.ayah) -1 else ayah.ayah },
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

@Composable
private fun AyahRow(
    surah: Int,
    ayah: AyahRow,
    reader: ReaderRepository,
    fontSp: Int,
    showTranslation: Boolean,
    bookmarked: Boolean,
    tafsirOpen: Boolean,
    onToggleTafsir: () -> Unit,
    onToggleBookmark: () -> Unit,
) {
    val colors = mihrabColors
    val tafsirText by produceState<String?>(initialValue = null, ayah.ayah, tafsirOpen) {
        if (tafsirOpen) value = withContext(Dispatchers.Default) { reader.tafsir(surah, ayah.ayah) }
    }

    Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                modifier = Modifier
                    .padding(top = 6.dp, end = 10.dp)
                    .size(32.dp)
                    .background(colors.surfaceAlt, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = arabicDigits(ayah.ayah),
                    style = MaterialTheme.typography.labelSmall,
                    color = colors.verseMarker,
                )
            }
            Text(
                text = ayah.textUthmani,
                color = colors.quranText,
                fontFamily = QuranArabic,
                fontSize = fontSp.sp,
                lineHeight = (fontSp * 2.3f).sp,
                textAlign = TextAlign.Start,
                modifier = Modifier.weight(1f),
            )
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
        }
    }
}
