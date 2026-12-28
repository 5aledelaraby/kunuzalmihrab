package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.data.ArabicSearch
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.data.content.ReciterEntry
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * دليل القرّاء: the owner's directory of reciters, with a search box and a riwayah filter. The count
 * is his, the riwayat are his, and each reciter's page lists only the surahs his server actually
 * holds, so every tap plays a file that exists.
 */
@Composable
fun RecitersScreen(onBack: () -> Unit, onOpenReciter: (Int) -> Unit) {
    val colors = mihrabColors
    var all by remember { mutableStateOf(emptyList<ReciterEntry>()) }
    var query by remember { mutableStateOf("") }
    var rewaya by remember { mutableStateOf("") }

    LaunchedEffect(Unit) { all = AppGraph.directory.all() }

    val riwayat = remember(all) { all.map { it.rewaya }.filter { it.isNotBlank() }.distinct() }
    val folded = remember(query) { ArabicSearch.normalize(query.trim()) }
    val shown = remember(all, folded, rewaya) {
        all.filter { entry ->
            (rewaya.isBlank() || entry.rewaya == rewaya) &&
                (folded.isBlank() || ArabicSearch.normalize(entry.name).contains(folded))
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
                Text("القرّاء", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(all.size)} قارئاً، بكل رواية وسورها",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 4.dp),
            placeholder = { Text("ابحث عن قارئ") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            singleLine = true,
        )
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                FilterChip(
                    selected = rewaya.isBlank(),
                    onClick = { rewaya = "" },
                    label = { Text("كل الروايات") },
                )
            }
            itemsIndexed(riwayat) { _, option ->
                FilterChip(
                    selected = option == rewaya,
                    onClick = { rewaya = if (option == rewaya) "" else option },
                    label = { Text(option) },
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(shown, key = { _, entry -> entry.id }) { index, entry ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenReciter(entry.id) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = entry.letter, size = 42.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(entry.name, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${entry.rewaya} · ${number(entry.surahCount)} سورة",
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

/**
 * One reciter: his riwayat, and the surahs he has. A surah opens the player on him, so the sound and
 * the reciter the reader picked are the same thing.
 */
@Composable
fun ReciterScreen(
    id: Int,
    onBack: () -> Unit,
    onOpenPlayer: (Int, String, Int) -> Unit,
) {
    val colors = mihrabColors
    var entry by remember { mutableStateOf<ReciterEntry?>(null) }
    var surahs by remember { mutableStateOf<Map<Int, SurahRow>>(emptyMap()) }
    var moshafIndex by remember { mutableIntStateOf(0) }

    LaunchedEffect(id) {
        entry = AppGraph.directory.reciter(id)
        surahs = AppGraph.quran.surahs().associateBy { it.number }
    }

    val current = entry
    val available = current?.moshafs?.getOrNull(moshafIndex)?.surahs.orEmpty()

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text(
                    current?.name.orEmpty(),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    "${number(available.size)} سورة على جهازه",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        if ((current?.moshafs?.size ?: 0) > 1) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 20.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                itemsIndexed(current?.moshafs.orEmpty()) { index, moshaf ->
                    FilterChip(
                        selected = index == moshafIndex,
                        onClick = { moshafIndex = index },
                        label = { Text(moshaf.rewaya) },
                    )
                }
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(available, key = { _, surahNumber -> surahNumber }) { index, surahNumber ->
                val row = surahs[surahNumber]
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenPlayer(surahNumber, row?.nameArabic ?: "سورة $surahNumber", id) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(surahNumber), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(
                                row?.nameArabic ?: "سورة $surahNumber",
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.text,
                            )
                            Text(
                                "${number(row?.versesCount ?: 0)} آية",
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
