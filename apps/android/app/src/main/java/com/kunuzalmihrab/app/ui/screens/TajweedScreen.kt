package com.kunuzalmihrab.app.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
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
import com.kunuzalmihrab.app.data.content.TajweedLesson
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * تعليم التجويد. The twelve lessons are the owner's own site text, carried verbatim and credited at
 * the foot of each lesson; the app adds the reading surface, not the content.
 */
@Composable
fun TajweedScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var lessons by remember { mutableStateOf<List<TajweedLesson>>(emptyList()) }
    var open by remember { mutableStateOf<TajweedLesson?>(null) }

    LaunchedEffect(Unit) { lessons = AppGraph.tajweed.lessons() }
    BackHandler(enabled = open != null) { open = null }

    val lesson = open
    if (lesson != null) {
        Column(Modifier.fillMaxSize()) {
            Row(
                Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = { open = null }) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
                }
                Column(Modifier.weight(1f)) {
                    Text(lesson.title, style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                    Text(lesson.number, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                }
            }
            Column(
                Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 8.dp),
            ) {
                Text(
                    lesson.summary,
                    style = MaterialTheme.typography.titleSmall,
                    color = Brand.Gold,
                )
                Spacer(Modifier.height(12.dp))
                lesson.body.forEach { line ->
                    Text(
                        line,
                        style = MaterialTheme.typography.bodyLarge,
                        color = colors.text,
                        modifier = Modifier.padding(bottom = 10.dp),
                    )
                }
                if (lesson.matn.isNotEmpty()) {
                    Spacer(Modifier.height(6.dp))
                    Text("من المتن", style = MaterialTheme.typography.labelLarge, color = colors.textMuted)
                    Spacer(Modifier.height(8.dp))
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(colors.surface.copy(alpha = 0.78f))
                            .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .padding(14.dp),
                    ) {
                        lesson.matn.forEach { verse ->
                            Text(
                                verse,
                                style = MaterialTheme.typography.bodyLarge.copy(lineHeight = MaterialTheme.typography.bodyLarge.lineHeight * 1.6f),
                                color = colors.text,
                                modifier = Modifier.padding(bottom = 6.dp),
                            )
                        }
                    }
                }
                Spacer(Modifier.height(18.dp))
                Text(
                    "المصدر: ${lesson.source}",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
                Spacer(Modifier.height(24.dp))
            }
        }
        return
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
                Text("تعليم التجويد", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("${number(lessons.size)} دروس من الموقع نفسه", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            itemsIndexed(lessons, key = { _, row -> row.slug }) { index, row ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(colors.surface.copy(alpha = 0.78f))
                            .border(1.dp, colors.border.copy(alpha = 0.62f), RoundedCornerShape(18.dp))
                            .clickable { open = row }
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Brand.Gold.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                number(index + 1),
                                style = MaterialTheme.typography.labelLarge,
                                color = Brand.Gold,
                            )
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(row.title, style = MaterialTheme.typography.titleSmall, color = colors.text)
                            Text(
                                row.summary,
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textMuted,
                                maxLines = 2,
                            )
                        }
                    }
                }
            }
        }
    }
}
