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
import com.kunuzalmihrab.app.data.content.DuaItem
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * أدعية القرآن: the owner's own list — the du'as of the prophets and the «ربّنا» prayers — each with
 * its verses. A row opens the du'a; a verse inside opens the reader on that verse.
 */
@Composable
fun DuasScreen(
    onBack: () -> Unit,
    onOpenDua: (String) -> Unit,
) {
    val colors = mihrabColors
    var duas by remember { mutableStateOf(emptyList<DuaItem>()) }

    LaunchedEffect(Unit) { duas = AppGraph.duas.all() }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("أدعية القرآن", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(duas.size)} دعاءً من آيات القرآن، بأسمائه كما في الموقع",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 20.dp, top = 6.dp, bottom = 28.dp)) {
            itemsIndexed(duas, key = { _, dua -> dua.slug }) { index, dua ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickable { onOpenDua(dua.slug) }
                            .padding(horizontal = 8.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Medallion(text = number(index + 1), size = 40.dp)
                        Column(Modifier.padding(start = 14.dp)) {
                            Text(dua.title, style = MaterialTheme.typography.titleMedium, color = colors.text)
                            Text(
                                "${number(dua.verses.size)} آية",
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

/** One du'a, read: its verses in the Quran's own hand, each opening the reader where it stands. */
@Composable
fun DuaScreen(
    slug: String,
    onBack: () -> Unit,
    onOpenSurah: (Int, Int) -> Unit,
) {
    val colors = mihrabColors
    var dua by remember { mutableStateOf<DuaItem?>(null) }
    var names by remember { mutableStateOf<Map<Int, String>>(emptyMap()) }

    LaunchedEffect(slug) {
        dua = AppGraph.duas.dua(slug)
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
                    dua?.title.orEmpty(),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                    fontWeight = FontWeight.SemiBold,
                )
                if (!dua?.intro.isNullOrBlank()) {
                    Text(dua?.intro.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                }
            }
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            dua?.verses?.forEach { verse ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.80f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.28f), RoundedCornerShape(18.dp))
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
                }
            }
        }
    }
}
