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
import com.kunuzalmihrab.app.data.content.Story
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/** قصص القرآن: his thirty-four stories, each opening on its verses with the tafsir he shows. */
@Composable
fun StoriesScreen(onBack: () -> Unit, onOpenStory: (String) -> Unit) {
    val colors = mihrabColors
    var stories by remember { mutableStateOf(emptyList<Story>()) }

    LaunchedEffect(Unit) { stories = AppGraph.stories.all() }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("قصص القرآن", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(stories.size)} قصة، كل واحدة بآياتها وتفسيرها",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(stories, key = { _, story -> story.slug }) { index, story ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenStory(story.slug) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(index + 1), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(
                                story.title.removePrefix("قصة ").removeSuffix(" في القرآن الكريم"),
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.text,
                            )
                            Text(
                                "${number(story.verses.size)} آية",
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

/** One story: the verses in order, each with his tafsir and a tap through to the reader. */
@Composable
fun StoryScreen(
    slug: String,
    onBack: () -> Unit,
    onOpenSurah: (Int, Int) -> Unit,
) {
    val colors = mihrabColors
    var story by remember { mutableStateOf<Story?>(null) }
    var names by remember { mutableStateOf<Map<Int, String>>(emptyMap()) }

    LaunchedEffect(slug) {
        story = AppGraph.stories.story(slug)
        names = AppGraph.quran.surahs().associate { it.number to it.nameArabic }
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
                    story?.title.orEmpty(),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    "${number(story?.verses?.size ?: 0)} آية",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            itemsIndexed(story?.verses.orEmpty()) { _, verse ->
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
                    QuranVerseText(verse.text, fontSp = 28)
                    if (verse.tafsir.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(verse.tafsir, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                    }
                }
            }
        }
    }
}
