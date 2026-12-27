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
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.local.SurahEntity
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
    val surahs by repository.surahs.collectAsStateWithLifecycle(initialValue = emptyList())
    var attempt by remember { mutableIntStateOf(0) }
    var failed by remember { mutableStateOf(false) }

    LaunchedEffect(attempt) {
        failed = repository.syncIfEmpty().isFailure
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

        failed -> Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = stringResource(R.string.quran_list_error),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
                textAlign = TextAlign.Center,
            )
            Button(onClick = { attempt += 1 }, modifier = Modifier.padding(top = 16.dp)) {
                Text(stringResource(R.string.quran_retry))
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
private fun SurahRow(surah: SurahEntity, onClick: () -> Unit) {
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
                .background(Brand.Gold.copy(alpha = 0.22f), CircleShape),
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
