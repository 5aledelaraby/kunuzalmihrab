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
import androidx.compose.foundation.layout.width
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
import com.kunuzalmihrab.app.data.content.DivineName
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/** أسماء الله الحسنى: the site's own ninety-nine, with its own transliterations and meanings. */
@Composable
fun NamesScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var names by remember { mutableStateOf<List<DivineName>>(emptyList()) }

    LaunchedEffect(Unit) { names = AppGraph.names.names() }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("أسماء الله الحسنى", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("${number(names.size)} اسماً، بالمعنى والنطق، من الموقع", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            itemsIndexed(names, key = { _, row -> row.number }) { index, row ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(colors.surface.copy(alpha = 0.78f))
                            .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            number(row.number),
                            style = MaterialTheme.typography.labelMedium,
                            color = colors.textMuted,
                            modifier = Modifier.width(26.dp),
                        )
                        Column(Modifier.weight(1f)) {
                            Text(row.arabic, style = MaterialTheme.typography.headlineSmall, color = Brand.Gold)
                            Text(row.latin, style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                            Spacer(Modifier.height(2.dp))
                            Text(row.meaning, style = MaterialTheme.typography.bodyMedium, color = colors.text)
                        }
                    }
                }
            }
        }
    }
}
