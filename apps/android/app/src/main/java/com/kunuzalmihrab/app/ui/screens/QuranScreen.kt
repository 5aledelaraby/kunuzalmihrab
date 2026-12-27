package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.SurahRow
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

private object QuranDependencies : KoinComponent {
    val repository: QuranRepository by inject()
}

/**
 * The surah list. The names come from the site's public API once and are then read from Room, so
 * this opens offline after the first run. The text of a surah is not here: that is the reader, and
 * it brings its own download.
 */
@Composable
fun QuranScreen(onOpenSurah: (Int) -> Unit) {
    val colors = mihrabColors
    val repository = QuranDependencies.repository
    val surahs by produceState(initialValue = emptyList<SurahRow>()) {
        value = withContext(Dispatchers.Default) { repository.surahs() }
    }

    when {
        surahs.isNotEmpty() -> LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 8.dp),
        ) {
            items(surahs, key = { it.number }) { surah ->
                SurahRow(surah = surah, onClick = { onOpenSurah(surah.number) })
            }
        }

        else -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(
                text = stringResource(R.string.quran_list_loading),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
            )
        }
    }
}

@Composable
private fun SurahRow(surah: SurahRow, onClick: () -> Unit) {
    val colors = mihrabColors
    val place = if (surah.revelationPlace == "makkah") {
        stringResource(R.string.quran_makkah)
    } else {
        stringResource(R.string.quran_madinah)
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .background(colors.surfaceAlt, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = surah.number.toString(),
                style = MaterialTheme.typography.labelLarge,
                color = Brand.Night,
            )
        }
        Column(Modifier.padding(start = 16.dp)) {
            Text(
                text = surah.nameArabic,
                style = MaterialTheme.typography.titleLarge,
                color = colors.text,
            )
            Text(
                text = stringResource(R.string.quran_meta, place, surah.versesCount),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.textMuted,
            )
        }
    }
}
