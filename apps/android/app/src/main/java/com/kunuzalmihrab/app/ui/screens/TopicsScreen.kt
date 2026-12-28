package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.content.TopicItem
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/** مواضيع القرآن: his topics by his own categories, each opening on the verses it lists. */
@Composable
fun TopicsScreen(onBack: () -> Unit, onOpenTopic: (String) -> Unit) {
    val colors = mihrabColors
    var topics by remember { mutableStateOf(emptyList<TopicItem>()) }
    var category by remember { mutableStateOf("") }

    LaunchedEffect(Unit) { topics = AppGraph.topics.all() }

    val categories = remember(topics) { topics.map { it.category }.filter { it.isNotBlank() }.distinct() }
    val shown = remember(topics, category) {
        if (category.isBlank()) topics else topics.filter { it.category == category }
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
                Text("مواضيع القرآن", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(topics.size)} موضوعاً، بآياته كما في الموقع",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                FilterChip(
                    selected = category.isBlank(),
                    onClick = { category = "" },
                    label = { Text("الكل") },
                )
            }
            itemsIndexed(categories) { _, option ->
                FilterChip(
                    selected = option == category,
                    onClick = { category = if (option == category) "" else option },
                    label = { Text(option) },
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(shown, key = { _, topic -> topic.slug }) { index, topic ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenTopic(topic.slug) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(topic.refs.size), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(
                                topic.title.removePrefix("آيات عن ").removeSuffix(" في القرآن الكريم"),
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.text,
                            )
                            Text(
                                topic.category,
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

/** One topic: every verse it lists, read from the app's own Quran, each opening the reader there. */
@Composable
fun TopicScreen(
    slug: String,
    onBack: () -> Unit,
    onOpenSurah: (Int, Int) -> Unit,
) {
    val colors = mihrabColors
    var topic by remember { mutableStateOf<TopicItem?>(null) }
    var verses by remember { mutableStateOf(emptyList<AyahRow>()) }
    var names by remember { mutableStateOf<Map<Int, String>>(emptyMap()) }

    LaunchedEffect(slug) {
        val loaded = AppGraph.topics.topic(slug)
        topic = loaded
        names = AppGraph.quran.surahs().associate { it.number to it.nameArabic }
        if (loaded != null) {
            val bySurah = loaded.refs.groupBy({ it.first }, { it.second })
            verses = bySurah.flatMap { (surah, wanted) ->
                AppGraph.reader.ayahs(surah).filter { it.ayah in wanted }
            }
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
                Text(
                    topic?.title.orEmpty(),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    "${number(verses.size)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            itemsIndexed(verses, key = { _, verse -> "${verse.surah}:${verse.ayah}" }) { _, verse ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.80f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.26f), RoundedCornerShape(18.dp))
                        .clickable { onOpenSurah(verse.surah, verse.ayah) }
                        .padding(16.dp),
                ) {
                    Text(
                        "${names[verse.surah] ?: "سورة ${verse.surah}"} · ${number(verse.ayah)}",
                        style = MaterialTheme.typography.labelLarge,
                        color = Brand.Gold,
                    )
                    Spacer(Modifier.height(6.dp))
                    QuranVerseText(verse.uthmani, fontSp = 28)
                }
            }
        }
    }
}
