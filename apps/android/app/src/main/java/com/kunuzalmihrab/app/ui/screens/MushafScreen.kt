package com.kunuzalmihrab.app.ui.screens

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * المصحف صفحات: the 604 pages, each opening on the verses that stand on it — the same page division his
 * own page views use, so a page number means what it means in the printed book.
 */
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

/** One page: its verses in order, with the surah named when the page opens a new one. */
@Composable
fun MushafPageScreen(page: Int, onBack: () -> Unit, onOpenSurah: (Int, Int) -> Unit) {
    val colors = mihrabColors
    var verses by remember { mutableStateOf(emptyList<AyahRow>()) }
    var names by remember { mutableStateOf<Map<Int, String>>(emptyMap()) }

    LaunchedEffect(page) {
        val refs = AppGraph.pages.page(page)
        names = AppGraph.quran.surahs().associate { it.number to it.nameArabic }
        verses = refs.groupBy({ it.first }, { it.second }).flatMap { (surah, wanted) ->
            AppGraph.reader.ayahs(surah).filter { it.ayah in wanted }
        }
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
                Text("الصفحة ${number(page)}", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(verses.size)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(horizontal = 18.dp, vertical = 6.dp)) {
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
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clickable { onOpenSurah(verse.surah, verse.ayah) }
                        .padding(vertical = 6.dp),
                ) {
                    QuranVerseText(verse.uthmani, fontSp = 28)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        number(verse.ayah),
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.textMuted,
                    )
                }
            }
        }
    }
}
