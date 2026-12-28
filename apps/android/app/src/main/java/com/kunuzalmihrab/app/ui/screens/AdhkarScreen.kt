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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kunuzalmihrab.app.data.content.Dhikr
import com.kunuzalmihrab.app.data.content.DhikrCategory
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * الأذكار. The owner's own pages, with the hadith each dhikr comes from and the number of times it is
 * said. Tapping a dhikr counts it down; the count is the page's own, not a guess.
 */
@Composable
fun AdhkarScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    var categories by remember { mutableStateOf<List<DhikrCategory>>(emptyList()) }
    var open by remember { mutableStateOf<DhikrCategory?>(null) }

    LaunchedEffect(Unit) { categories = AppGraph.adhkar.categories() }
    BackHandler(enabled = open != null) { open = null }

    val category = open
    if (category != null) {
        val counted = remember(category.slug) { mutableStateMapOf<String, Int>() }
        Column(Modifier.fillMaxSize()) {
            Row(
                Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = { open = null }) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
                }
                Column(Modifier.weight(1f)) {
                    Text(category.title, style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                    Text("${number(category.items.size)} ذكراً · اضغط الذكر لتعدّه", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
                }
            }
            LazyColumn(
                contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(category.items) { dhikr ->
                    val done = counted[dhikr.title] ?: 0
                    val finished = done >= dhikr.count
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(if (finished) Brand.Gold.copy(alpha = 0.12f) else colors.surface.copy(alpha = 0.78f))
                            .border(1.dp, if (finished) Brand.Gold.copy(alpha = 0.55f) else colors.border.copy(alpha = 0.6f), RoundedCornerShape(18.dp))
                            .clickable { if (!finished) counted[dhikr.title] = done + 1 }
                            .padding(16.dp),
                    ) {
                        Text(dhikr.title, style = MaterialTheme.typography.labelLarge, color = Brand.Gold)
                        Spacer(Modifier.height(8.dp))
                        Text(
                            dhikr.text,
                            style = MaterialTheme.typography.bodyLarge.copy(fontSize = 21.sp, lineHeight = 34.sp),
                            color = colors.text,
                        )
                        Spacer(Modifier.height(10.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                dhikr.source,
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textMuted,
                                modifier = Modifier.weight(1f),
                            )
                            Box(
                                Modifier
                                    .size(38.dp)
                                    .clip(CircleShape)
                                    .background(if (finished) Brand.Gold.copy(alpha = 0.3f) else colors.surface),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    "${number(done)}/${number(dhikr.count)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (finished) Brand.Gold else colors.textMuted,
                                )
                            }
                        }
                    }
                }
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
                Text("الأذكار", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text("${number(categories.size)} باباً من أبواب الذكر، من الموقع", style = MaterialTheme.typography.bodySmall, color = colors.textMuted)
            }
        }
        LazyColumn(
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            itemsIndexed(categories, key = { _, row -> row.slug }) { index, row ->
                StaggeredItem(index) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(colors.surface.copy(alpha = 0.76f))
                            .border(1.dp, colors.border.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .clickable { open = row }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(row.title, style = MaterialTheme.typography.titleSmall, color = colors.text, modifier = Modifier.weight(1f))
                        Text(number(row.items.size), style = MaterialTheme.typography.labelMedium, color = colors.textMuted)
                        Spacer(Modifier.width(6.dp))
                    }
                }
            }
        }
    }
}
