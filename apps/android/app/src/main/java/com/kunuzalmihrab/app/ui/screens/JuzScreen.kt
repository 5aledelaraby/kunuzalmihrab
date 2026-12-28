package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.data.content.JuzEntry
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * الأجزاء: the thirty juz and the verse each one opens at, taken from the owner's own page. Tapping a
 * juz opens the reader on that verse, so the part is read from its first word instead of its surah's.
 */
@Composable
fun JuzScreen(onBack: () -> Unit, onOpenSurah: (Int, Int) -> Unit) {
    val colors = mihrabColors
    var entries by remember { mutableStateOf(emptyList<JuzEntry>()) }

    LaunchedEffect(Unit) { entries = AppGraph.index.juz() }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("الأجزاء", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(entries.size)} جزءاً، ومن أي سورة وآية يبدأ كل جزء",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(entries, key = { _, entry -> entry.number }) { index, entry ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable(enabled = entry.surahNumber > 0) {
                                onOpenSurah(entry.surahNumber, entry.ayah)
                            }
                            .padding(horizontal = 8.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(entry.number), size = 42.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(
                                "الجزء ${number(entry.number)}",
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.text,
                            )
                            Text(
                                "يبدأ من ${entry.surah} ${number(entry.ayah)}",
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
