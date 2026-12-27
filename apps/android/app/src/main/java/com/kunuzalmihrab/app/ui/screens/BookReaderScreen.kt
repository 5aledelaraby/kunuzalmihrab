package com.kunuzalmihrab.app.ui.screens

import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.clickable
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Toc
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.books.BookBlock
import com.kunuzalmihrab.app.data.books.BookCatalogue
import com.kunuzalmihrab.app.data.books.BookDownloads
import com.kunuzalmihrab.app.data.books.BookPage
import com.kunuzalmihrab.app.data.books.BookReader
import com.kunuzalmihrab.app.data.books.BookRow
import com.kunuzalmihrab.app.data.books.TocEntry
import com.kunuzalmihrab.app.data.local.BookMarkEntity
import com.kunuzalmihrab.app.data.local.BookPositionEntity
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

/**
 * One book. The index says it exists; the text arrives from the site the first time it is opened,
 * then stays on the phone. Nothing is parsed on the main thread, and a book that is not here yet
 * says so with its download rather than opening empty.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BookReaderScreen(slug: String, startPage: Int = 0, onBack: () -> Unit) {
    val colors = mihrabColors
    val catalogue: BookCatalogue = AppGraph.books
    val downloads: BookDownloads = AppGraph.bookDownloads
    val reader: BookReader = AppGraph.bookReader
    val scope = rememberCoroutineScope()
    val states by downloads.states.collectAsStateWithLifecycle(initialValue = emptyMap())
    val started = remember(slug) { System.currentTimeMillis() }

    val book by produceState<BookRow?>(initialValue = null, slug) { value = catalogue.book(slug) }
    // Which packs hold this book's pages, from the catalogue's own page-to-pack map.
    val packs = remember(book) { book?.let { catalogue.packsFor(it) } ?: emptyList() }
    val starts = remember(book) { catalogue.starts() }
    val state = states[slug]
    val downloaded = book?.let { downloads.isDownloaded(it, packs) } == true

    // Opening a book is the request to read it, so the download starts by itself rather than
    // waiting for a second tap. The button below is only there to try again after a failure.
    LaunchedEffect(book, downloaded) {
        val row = book ?: return@LaunchedEffect
        if (downloaded || state?.running == true || state?.failed == true) return@LaunchedEffect
        downloads.download(row, packs)
    }

    var pages by remember(slug) { mutableStateOf<List<BookPage>?>(null) }
    var toc by remember(slug) { mutableStateOf<List<TocEntry>>(emptyList()) }
    var tocOpen by remember(slug) { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val marksDao = AppGraph.bookMarks
    val marks by marksDao.observeMarks(slug).collectAsStateWithLifecycle(initialValue = emptyList())
    LaunchedEffect(book, downloaded) {
        val row = book ?: return@LaunchedEffect
        if (!downloaded) return@LaunchedEffect
        val loaded = reader.pages(downloads, row, packs, starts)
        toc = reader.toc(downloads, row)
        Log.i(BookCatalogue.TIMING_TAG, "toc ${toc.size} entries for ${row.slug}")
        // Opening a book is itself reading it, so its place is recorded at once rather than only
        // after a scroll: a short book that fits on one screen would otherwise never leave a place.
        val opened = loaded.firstOrNull()
        if (opened != null) {
            marksDao.savePosition(
                BookPositionEntity(slug = row.slug, page = opened.index, title = row.titleAr),
            )
            Log.i(BookCatalogue.TIMING_TAG, "book position saved ${row.slug} page ${opened.index}")
        }
        if (startPage > 0) {
            val index = loaded.indexOfFirst { it.index >= startPage }
            if (index > 0) listState.scrollToItem(index)
        }
        pages = loaded
        Log.i(
            BookCatalogue.TIMING_TAG,
            "book open ${System.currentTimeMillis() - started} ms for ${row.slug}: ${loaded.size} pages",
        )
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(book?.titleAr.orEmpty(), maxLines = 1) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = "رجوع",
                        )
                    }
                },
                actions = {
                    val currentPage = pages?.getOrNull(listState.firstVisibleItemIndex)?.index
                    // The label is built here, in composable scope: number() is a composable and the
                    // click handler below is not.
                    val pageLabel = currentPage?.let { "صفحة ${number(it + 1)}" }.orEmpty()
                    if (currentPage != null) {
                        val marked = marks.any { it.page == currentPage }
                        IconButton(onClick = {
                            val row = book ?: return@IconButton
                            scope.launch {
                                if (marked) {
                                    marksDao.removeMark(row.slug, currentPage)
                                } else {
                                    marksDao.addMark(
                                        BookMarkEntity(
                                            slug = row.slug,
                                            page = currentPage,
                                            label = pageLabel,
                                        ),
                                    )
                                }
                            }
                        }) {
                            Icon(
                                imageVector = if (marked) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                                contentDescription = "علامة",
                            )
                        }
                    }
                    if (pages != null && toc.isNotEmpty()) {
                        IconButton(onClick = { tocOpen = true }) {
                            Icon(Icons.Outlined.Toc, contentDescription = "الفهرس")
                        }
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
        val loaded = pages
        when {
            book == null -> Text(
                text = "جارٍ فتح الكتاب…",
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
                modifier = Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
            )
            loaded == null -> Column(
                modifier = Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                val row = book ?: return@Column
                Text(
                    text = row.authors.firstOrNull().orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textMuted,
                )
                if (state?.running == true) {
                    Text(
                        text = "جارٍ تنزيل الكتاب… ${number((state!!.fraction * 100).toInt())}٪",
                        style = MaterialTheme.typography.bodyLarge,
                        color = colors.text,
                    )
                    LinearProgressIndicator(
                        progress = { state!!.fraction },
                        modifier = Modifier.fillMaxWidth(),
                    )
                } else if (state?.failed == true) {
                    Text(
                        text = "تعذّر تنزيل نصّ الكتاب. تحقّق من الاتصال وأعد المحاولة.",
                        style = MaterialTheme.typography.bodyLarge,
                        color = colors.text,
                    )
                    Button(onClick = { scope.launch { downloads.download(row, packs) } }) {
                        Icon(Icons.Outlined.Download, contentDescription = null)
                        Text("  أعد المحاولة", style = MaterialTheme.typography.titleMedium)
                    }
                } else {
                    Text(
                        text = "جارٍ تجهيز نصّ الكتاب…",
                        style = MaterialTheme.typography.bodyLarge,
                        color = colors.text,
                    )
                    LinearProgressIndicator(
                        progress = { state?.fraction ?: 0f },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            else -> LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize().padding(innerPadding),
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                itemsIndexed(loaded) { index, page ->
                    if (page.printed > 0) {
                        Text(
                            text = if (page.volume > 1) "صفحة ${number(page.printed)} · مجلد ${number(page.volume)}"
                            else "صفحة ${number(page.printed)}",
                            style = MaterialTheme.typography.labelLarge,
                            color = colors.textMuted,
                            textAlign = TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 6.dp),
                        )
                    }
                    page.blocks.forEach { block -> BlockText(block) }
                    if (index == loaded.lastIndex) {
                        Text(
                            text = "تمّ الكتاب",
                            style = MaterialTheme.typography.labelLarge,
                            color = colors.textMuted,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth().padding(vertical = 16.dp),
                        )
                    }
                }
            }
        }
    }

    // The place is written as the reader moves, so the library can offer it back.
    LaunchedEffect(pages) {
        val loaded = pages ?: return@LaunchedEffect
        if (loaded.isEmpty()) return@LaunchedEffect
        var first = true
        snapshotFlow { listState.firstVisibleItemIndex }.distinctUntilChanged().collect { index ->
            if (first) {
                first = false
                return@collect
            }
            val page = loaded.getOrNull(index) ?: return@collect
            val row = book ?: return@collect
            marksDao.savePosition(
                BookPositionEntity(slug = row.slug, page = page.index, title = row.titleAr),
            )
            Log.i(BookCatalogue.TIMING_TAG, "book position moved ${row.slug} page ${page.index}")
        }
    }

    if (tocOpen) {
        val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(onDismissRequest = { tocOpen = false }, sheetState = sheet) {
            Text(
                text = "الفهرس",
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 520.dp)
                    .verticalScroll(rememberScrollState()),
            ) {
                toc.forEach { entry ->
                    Text(
                        text = entry.title,
                        style = MaterialTheme.typography.bodyLarge,
                        color = if (entry.level <= 1) colors.text else colors.textMuted,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                tocOpen = false
                                val loaded = pages ?: return@clickable
                                val index = loaded.indexOfFirst { it.index >= entry.page }
                                if (index >= 0) {
                                    scope.launch { listState.scrollToItem(index) }
                                }
                            }
                            .padding(
                                start = 20.dp + 16.dp * (entry.level - 1).coerceAtLeast(0),
                                end = 20.dp,
                                top = 10.dp,
                                bottom = 10.dp,
                            ),
                    )
                }
            }
        }
    }
}

/** A heading is the type character 1-5; a paragraph is p; a line of verse is v. */
@Composable
private fun BlockText(block: BookBlock) {
    val colors = mihrabColors
    when (block.kind) {
        '1', '2', '3', '4', '5' -> Text(
            text = block.text,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = colors.text,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
                .background(colors.surface, RoundedCornerShape(10.dp))
                .padding(10.dp),
        )
        'v' -> Text(
            text = block.text,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.text,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        )
        else -> Text(
            text = block.text,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.text,
            fontSize = 19.sp,
            lineHeight = 34.sp,
            textAlign = TextAlign.Justify,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}
