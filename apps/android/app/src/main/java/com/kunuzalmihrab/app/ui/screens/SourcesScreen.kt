package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.items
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
import com.kunuzalmihrab.app.data.content.SourceSection
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * المصادر: where every text in the site comes from, in his own words. It is a reading screen, not a
 * list of links to tap: the point is that nothing here is unattributed.
 */
@Composable
fun SourcesScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var intro by remember { mutableStateOf("") }
    var sections by remember { mutableStateOf(emptyList<SourceSection>()) }

    LaunchedEffect(Unit) {
        val (lead, blocks) = AppGraph.attribution.sources()
        intro = lead
        sections = blocks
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
                Text("المصادر", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                if (intro.isNotBlank()) {
                    Text(intro, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                }
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            items(sections, key = { it.title }) { section ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(colors.surface.copy(alpha = 0.78f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.26f), RoundedCornerShape(18.dp))
                        .padding(16.dp),
                ) {
                    Text(section.title, style = MaterialTheme.typography.titleSmall, color = Brand.Gold)
                    section.notes.forEach { (title, body) ->
                        Spacer(Modifier.height(8.dp))
                        Text(title, style = MaterialTheme.typography.labelLarge, color = colors.text)
                        Text(body, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                    }
                    section.rows.forEach { row ->
                        Spacer(Modifier.height(8.dp))
                        Text(row.label, style = MaterialTheme.typography.bodySmall, color = colors.text)
                        if (row.date.isNotBlank()) {
                            Text("جُلب في ${row.date}", style = MaterialTheme.typography.labelSmall, color = colors.textMuted)
                        }
                    }
                }
            }
        }
    }
}
