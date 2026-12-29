package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kunuzalmihrab.app.data.ArabicSearch
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.books.BookRow
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.GlassPanel
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.delay

/**
 * The search place. It searches what the app actually holds: the Quran's own text (folded so the
 * diacritics and the superscript alef do not hide a word), the surah names and numbers, and the
 * library's titles and authors. Book bodies are not searched: their text lives in per-book packs and
 * an index over 595 books is the next round's work, so this says so instead of pretending.
 */
@Composable
fun SearchScreen(
    initialQuery: String = "",
    onOpenSurah: (Int, Int) -> Unit,
    onOpenBook: (String) -> Unit,
) {
    val colors = mihrabColors
    val reader = AppGraph.reader
    val catalogue = AppGraph.books

    var query by remember { mutableStateOf("") }
    var surahs by remember { mutableStateOf<List<SurahRow>>(emptyList()) }
    var books by remember { mutableStateOf<List<BookRow>>(emptyList()) }
    var ayahs by remember { mutableStateOf<List<AyahRow>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }

    LaunchedEffect(initialQuery) {
        if (initialQuery.isNotBlank()) query = initialQuery
    }

    LaunchedEffect(Unit) {
        surahs = reader.surahs()
        books = catalogue.books()
    }

    val folded = remember(query) { ArabicSearch.normalize(query.trim()) }

    var inTranslation by remember { mutableStateOf(false) }
    LaunchedEffect(folded, inTranslation, query) {
        if (folded.length < 2 && (!inTranslation || query.trim().length < 2)) {
            ayahs = emptyList()
            busy = false
            return@LaunchedEffect
        }
        busy = true
        delay(180)
        val arabic = if (folded.length >= 2) reader.searchAyahs(folded, 40) else emptyList()
        // البحث في الترجمة: the same screen answers an English phrase when the chip is on, and the
        // Arabic hits stay first so the toggle never buries the Quran text.
        val english = if (inTranslation) reader.searchTranslations(query.trim(), 40) else emptyList()
        ayahs = (arabic + english.filter { hit -> arabic.none { it.surah == hit.surah && it.ayah == hit.ayah } })
            .take(40)
        busy = false
    }

    val surahHits = remember(folded, surahs) {
        if (folded.isEmpty()) emptyList() else surahs.filter { row ->
            row.number.toString() == folded ||
                ArabicSearch.normalize(row.nameArabic).contains(folded) ||
                row.nameSimple.lowercase().contains(folded.lowercase())
        }.take(6)
    }
    val bookHits = remember(folded, books) {
        if (folded.isEmpty()) emptyList() else books.filter { book ->
            ArabicSearch.normalize(book.titleAr).contains(folded) ||
                book.titleEn.lowercase().contains(folded.lowercase()) ||
                book.authors.any { ArabicSearch.normalize(it).contains(folded) }
        }.take(14)
    }
    val surahNames = remember(surahs) { surahs.associate { it.number to it.nameArabic } }

    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 14.dp),
            placeholder = { Text("ابحث في القرآن والكتب") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            trailingIcon = {
                if (query.isNotEmpty()) {
                    TextButton(onClick = { query = "" }) { Text("مسح") }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(18.dp),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
        Row(
            Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            FilterChip(
                selected = inTranslation,
                onClick = { inTranslation = !inTranslation },
                label = { Text("في الترجمة") },
            )
        }

        when {
            folded.isEmpty() -> Hint(
                title = "ابحث بكلمة واحدة",
                body = "نص القرآن كاملاً بالتشكيل، وأسماء السور وأرقامها، وعناوين الكتب ومؤلفوها. " +
                    "اكتب حرفين على الأقل. البحث في متن الكتب نفسها في الجولة القادمة.",
            )
            folded.length < 2 -> Hint(title = "حرفان على الأقل", body = "اكتب كلمة أو بدايتها.")
            busy && ayahs.isEmpty() -> Box(Modifier.fillMaxWidth().padding(top = 40.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = colors.primary)
            }
            surahHits.isEmpty() && ayahs.isEmpty() && bookHits.isEmpty() -> Hint(
                title = "لا نتائج",
                body = "لم أجد «$query» في القرآن ولا في السور ولا في عناوين الكتب. جرّب «في الترجمة» للبحث بالإنجليزية.",
            )
            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (surahHits.isNotEmpty()) {
                    item { SectionLabel("السور") }
                    itemsIndexed(surahHits, key = { _, row -> "s${row.number}" }) { index, row ->
                        StaggeredItem(index) {
                            RowCard(onClick = { onOpenSurah(row.number, 0) }) {
                                Column(Modifier.fillMaxWidth()) {
                                    Text(row.nameArabic, style = MaterialTheme.typography.titleMedium, color = colors.text)
                                    Text(
                                        "${number(row.number)} · ${number(row.versesCount)} آية · صفحة ${number(row.pageStart)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = colors.textMuted,
                                    )
                                }
                            }
                        }
                    }
                }
                if (ayahs.isNotEmpty()) {
                    item { SectionLabel("الآيات · ${number(ayahs.size)}") }
                    itemsIndexed(ayahs, key = { _, row -> "a${row.surah}-${row.ayah}" }) { index, row ->
                        StaggeredItem(index) {
                            RowCard(onClick = { onOpenSurah(row.surah, row.ayah) }) {
                                Column(Modifier.fillMaxWidth()) {
                                    Text(
                                        "${surahNames[row.surah] ?: "سورة ${number(row.surah)}"} · الآية ${number(row.ayah)}",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = colors.primary,
                                    )
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        row.uthmani,
                                        style = MaterialTheme.typography.bodyLarge.copy(fontSize = 20.sp),
                                        color = colors.text,
                                        maxLines = 3,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
                if (bookHits.isNotEmpty()) {
                    item { SectionLabel("الكتب · ${number(bookHits.size)}") }
                    itemsIndexed(bookHits, key = { _, row -> "b${row.slug}" }) { index, row ->
                        StaggeredItem(index) {
                            RowCard(onClick = { onOpenBook(row.slug) }) {
                                Column(Modifier.fillMaxWidth()) {
                                    Text(row.titleAr, style = MaterialTheme.typography.titleSmall, color = colors.text)
                                    Text(
                                        row.authors.joinToString(" · ").ifEmpty { row.titleEn },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = colors.textMuted,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelLarge,
        color = mihrabColors.textMuted,
        fontWeight = FontWeight.Medium,
        modifier = Modifier.padding(top = 10.dp, bottom = 2.dp),
    )
}

@Composable
private fun RowCard(onClick: () -> Unit, content: @Composable () -> Unit) {
    val colors = mihrabColors
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(colors.surface.copy(alpha = 0.78f))
            .border(1.dp, colors.border.copy(alpha = 0.7f), RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
    ) { content() }
}

@Composable
private fun Hint(title: String, body: String) {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(Icons.Outlined.Search, contentDescription = null, tint = colors.primary, modifier = Modifier.size(44.dp))
        Spacer(Modifier.height(16.dp))
        Text(title, style = MaterialTheme.typography.titleLarge, color = colors.text)
        Spacer(Modifier.height(8.dp))
        Text(body, style = MaterialTheme.typography.bodyMedium, color = colors.textMuted, textAlign = TextAlign.Center)
    }
}
