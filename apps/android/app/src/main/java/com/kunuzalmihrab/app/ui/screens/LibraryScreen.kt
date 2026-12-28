package com.kunuzalmihrab.app.ui.screens

import android.util.Log
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.books.BookCatalogue
import com.kunuzalmihrab.app.data.books.BookRow
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.GlassPanel
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The library: all 595 books, from the index that ships inside the app, so this screen opens with no
 * network at all. The text of a book is a separate download; a row shows who wrote it and how long it
 * is, which is everything the index knows.
 */
@Composable
fun LibraryScreen(onOpenBook: (BookRow, Int) -> Unit = { _, _ -> }) {
    val colors = mihrabColors
    val catalogue: BookCatalogue = AppGraph.books
    var query by rememberSaveable { mutableStateOf("") }
    val started = remember { System.currentTimeMillis() }

    val books by produceState(initialValue = emptyList<BookRow>(), Unit) {
        val list = catalogue.books()
        Log.i(
            BookCatalogue.TIMING_TAG,
            "library open ${System.currentTimeMillis() - started} ms for ${list.size} books",
        )
        value = list
    }

    val positions by AppGraph.bookMarks.observePositions()
        .collectAsStateWithLifecycle(initialValue = emptyList())
    LaunchedEffect(positions.size) {
        Log.i(BookCatalogue.TIMING_TAG, "library sees ${positions.size} book positions")
    }
    val last = positions.firstOrNull()
    val lastBook = remember(last, books) { last?.let { position -> books.firstOrNull { it.slug == position.slug } } }

    val shown = remember(books, query) {
        val needle = query.trim()
        if (needle.isEmpty()) {
            books
        } else {
            books.filter { book ->
                book.titleAr.contains(needle) ||
                    book.titleEn.contains(needle, ignoreCase = true) ||
                    book.authors.any { it.contains(needle) }
            }
        }
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 18.dp)) {
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            singleLine = true,
            placeholder = { Text("ابحث في المكتبة") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            modifier = Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp),
        )
        if (last != null && lastBook != null && query.isBlank()) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .clickable { onOpenBook(lastBook, last.page) }
                    .padding(vertical = 12.dp),
            ) {
                Text(
                    text = "متابعة القراءة",
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.textMuted,
                )
                Text(
                    text = lastBook.titleAr,
                    style = MaterialTheme.typography.titleMedium,
                    color = colors.text,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (books.isEmpty()) {
            Text(
                text = "جارٍ فتح فهرس المكتبة…",
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 24.dp),
            )
        } else {
            LazyColumn(
                contentPadding = PaddingValues(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                itemsIndexed(shown, key = { _, book -> book.slug }) { index, book ->
                    // A book whose packs ship inside the APK reads with no connection from the first
                    // open; everything else is still a download, and the row says which it is.
                    val bundled = remember(book.slug) {
                        AppGraph.bookDownloads.isBundledBook(catalogue.packsFor(book))
                    }
                    StaggeredItem(index) {
                        GlassPanel(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
                            BookLine(book, bundled) { onOpenBook(book, 0) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BookLine(book: BookRow, bundled: Boolean, onClick: () -> Unit) {
    val colors = mihrabColors
    Column(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Text(
            text = book.titleAr,
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        // Only what the source actually knows: the author from the manifest, and the volume count
        // when a work has more than one. A number that is not certain does not go on this screen.
        val detail = buildString {
            if (book.authors.isNotEmpty()) append(book.authors.first())
            if (book.volumes > 1) {
                if (isNotEmpty()) append(" · ")
                append("${number(book.volumes)} مجلد")
            }
            if (bundled) {
                if (isNotEmpty()) append(" · ")
                append(stringResource(R.string.library_bundled))
            }
        }
        if (detail.isNotEmpty()) Text(
            text = detail,
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 2.dp),
        )
    }
}
