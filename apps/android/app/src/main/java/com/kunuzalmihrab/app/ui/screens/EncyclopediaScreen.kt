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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import com.kunuzalmihrab.app.data.content.EncyclopediaCategory
import com.kunuzalmihrab.app.data.content.EncyclopediaTopic
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/** الموسوعة: his sixteen categories and the topics under them. */
@Composable
fun EncyclopediaScreen(
    onBack: () -> Unit,
    onOpenCategory: (String) -> Unit,
) {
    val colors = mihrabColors
    var categories by remember { mutableStateOf(emptyList<EncyclopediaCategory>()) }

    LaunchedEffect(Unit) { categories = AppGraph.encyclopedia.categories() }
    val topics = remember(categories) { categories.sumOf { it.topics.size } }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("الموسوعة", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(categories.size)} باباً، ${number(topics)} موضوعاً، وآياته وكتبه",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(categories, key = { _, category -> category.id }) { index, category ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenCategory(category.id) }
                            .padding(horizontal = 8.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(category.topics.size), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(category.title, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${number(category.topics.size)} موضوعاً",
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

/** One category's topics. */
@Composable
fun EncyclopediaCategoryScreen(
    id: String,
    onBack: () -> Unit,
    onOpenTopic: (String) -> Unit,
) {
    val colors = mihrabColors
    var category by remember { mutableStateOf<EncyclopediaCategory?>(null) }

    LaunchedEffect(id) { category = AppGraph.encyclopedia.categories().firstOrNull { it.id == id } }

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
                    category?.title.orEmpty(),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    "${number(category?.topics?.size ?: 0)} موضوعاً",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(category?.topics.orEmpty(), key = { _, topic -> topic.slug }) { index, topic ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenTopic(topic.slug) }
                            .padding(horizontal = 8.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(index + 1), size = 38.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(topic.title, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${number(topic.chapters.size)} باباً في الكتب",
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
 * One topic: the Quran topic it points at, then the chapters where it is treated. Every row goes
 * somewhere real — the verses, the hadith collection, or the book itself.
 */
@Composable
fun EncyclopediaTopicScreen(
    slug: String,
    onBack: () -> Unit,
    onOpenQuranTopic: (String) -> Unit,
    onOpenHadith: (String) -> Unit,
    onOpenBook: (String) -> Unit,
) {
    val colors = mihrabColors
    var topic by remember { mutableStateOf<EncyclopediaTopic?>(null) }

    LaunchedEffect(slug) { topic = AppGraph.encyclopedia.topic(slug) }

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
                    "من الموسوعة: آياته، وأحاديثه، وأبوابه في الكتب",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            val current = topic
            if (current != null && current.quranTopic.isNotBlank()) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Brand.Gold.copy(alpha = 0.14f))
                        .clickable { onOpenQuranTopic(current.quranTopic) }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("آياته في القرآن", style = MaterialTheme.typography.titleSmall, color = colors.text)
                }
            }
            current?.hadith?.distinctBy { it.collection }?.forEach { item ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .clickable { onOpenHadith(item.collection) }
                        .padding(14.dp),
                ) {
                    Column {
                        Text(item.label, style = MaterialTheme.typography.titleSmall, color = colors.text)
                        Text("في كتب الحديث", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                    }
                }
            }
            current?.chapters?.forEach { chapter ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.20f), RoundedCornerShape(16.dp))
                        .clickable { onOpenBook(chapter.bookSlug) }
                        .padding(14.dp),
                ) {
                    Column {
                        Text(chapter.chapterTitle, style = MaterialTheme.typography.titleSmall, color = colors.text)
                        Text(chapter.bookTitle, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}
