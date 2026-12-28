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
import androidx.compose.material3.CircularProgressIndicator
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
import com.kunuzalmihrab.app.data.content.Hadith
import com.kunuzalmihrab.app.data.content.HadithCollection
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import androidx.compose.material3.TextButton
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.runtime.mutableIntStateOf

/** الأحاديث: his ten collections, each opening on its own hadiths. */
@Composable
fun HadithScreen(onBack: () -> Unit, onOpenCollection: (String) -> Unit) {
    val colors = mihrabColors
    var collections by remember { mutableStateOf(emptyList<HadithCollection>()) }

    LaunchedEffect(Unit) { collections = AppGraph.hadith.collections() }
    val total = remember(collections) { collections.sumOf { it.count } }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("الأحاديث", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(collections.size)} كتب، ${number(total)} حديثاً بنصوصها",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(collections, key = { _, collection -> collection.slug }) { index, collection ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenCollection(collection.slug) }
                            .padding(horizontal = 8.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(index + 1), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(collection.title, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${number(collection.count)} حديثاً",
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

/** One collection, read: every hadith with the number his page gives it. */
@Composable
fun HadithCollectionScreen(slug: String, onBack: () -> Unit) {
    val colors = mihrabColors
    var title by remember { mutableStateOf("") }
    var hadiths by remember { mutableStateOf(emptyList<Hadith>()) }
    var loading by remember { mutableStateOf(true) }
    var retry by remember { mutableIntStateOf(0) }

    LaunchedEffect(slug, retry) {
        title = AppGraph.hadith.collection(slug)?.title.orEmpty()
        hadiths = AppGraph.hadith.hadiths(slug)
        loading = false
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
                Text(title, style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(hadiths.size)} حديثاً",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        if (loading) {
            Row(Modifier.fillMaxWidth().padding(20.dp), horizontalArrangement = Arrangement.Center) {
                CircularProgressIndicator(color = Brand.Gold)
            }
        }
        if (!loading && hadiths.isEmpty()) {
            // An empty screen with no reason is what made this section look broken to him, so it now
            // says what happened and offers the one thing that can help.
            Column(
                Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    "تعذّر قراءة هذا الكتاب على هذا الجهاز.",
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.text,
                    textAlign = TextAlign.Center,
                )
                Text(
                    "الملف داخل التطبيق ولم يُقرأ. جرّب مرة أخرى، وإن تكرر فأبلغنا باسم الكتاب.",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(top = 6.dp),
                )
                TextButton(onClick = { loading = true; retry = retry + 1 }) {
                    Text("أعد المحاولة", color = Brand.Gold)
                }
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            itemsIndexed(hadiths, key = { _, hadith -> hadith.number }) { _, hadith ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.80f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.24f), RoundedCornerShape(18.dp))
                        .padding(16.dp),
                ) {
                    Text(
                        "الحديث ${number(hadith.number)}",
                        style = MaterialTheme.typography.labelLarge,
                        color = Brand.Gold,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(hadith.text, style = MaterialTheme.typography.bodyMedium, color = colors.text)
                }
            }
        }
    }
}
