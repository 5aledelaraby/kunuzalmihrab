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
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.data.content.FahrasEntry
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.mihrabColors

private enum class FahrasSort(val label: String) {
    NUMBER("الرقم"),
    AYAHS_DOWN("الآيات ↓"),
    AYAHS_UP("الآيات ↑"),
    ORDER("ترتيب النزول"),
}

/**
 * فهرس السور: every surah with its place, its verses, the order it came down in, its juz and its
 * pages — the owner's index, sortable the way his page sorts it. A row opens the surah.
 */
@Composable
fun FahrasScreen(onBack: () -> Unit, onOpenSurah: (Int, Int) -> Unit) {
    val colors = mihrabColors
    var entries by remember { mutableStateOf(emptyList<FahrasEntry>()) }
    var sort by remember { mutableStateOf(FahrasSort.NUMBER) }

    LaunchedEffect(Unit) { entries = AppGraph.index.fahras() }

    val shown = remember(entries, sort) {
        when (sort) {
            FahrasSort.NUMBER -> entries
            FahrasSort.AYAHS_DOWN -> entries.sortedByDescending { it.ayahs }
            FahrasSort.AYAHS_UP -> entries.sortedBy { it.ayahs }
            FahrasSort.ORDER -> entries.sortedBy { it.order }
        }
    }
    val verses = remember(entries) { entries.sumOf { it.ayahs } }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("فهرس السور", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(shown.size)} سورة، ${number(verses)} آية، بالترتيب والنزول والجزء والصفحات",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            itemsIndexed(FahrasSort.entries.toList()) { _, option ->
                FilterChip(
                    selected = option == sort,
                    onClick = { sort = option },
                    label = { Text(option.label) },
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(shown, key = { _, entry -> entry.number }) { index, entry ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenSurah(entry.number, 0) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(entry.number), size = 42.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(entry.name, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${if (entry.place == "makkah") "مكية" else "مدنية"} · ${number(entry.ayahs)} آية · " +
                                    "النزول ${number(entry.order)} · الجزء ${number(entry.juz)} · ص ${entry.pages}",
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
