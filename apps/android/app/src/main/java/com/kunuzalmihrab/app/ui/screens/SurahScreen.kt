package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

private object SurahDependencies : KoinComponent {
    val repository: QuranRepository by inject()
}

/**
 * One surah, opened inside the Quran place. What it holds today is the surah's identity and where it
 * sits in the mushaf; the text itself comes with the reader.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SurahScreen(number: Int, onBack: () -> Unit) {
    val colors = mihrabColors
    val repository = SurahDependencies.repository
    val surah by repository.surah(number).collectAsStateWithLifecycle(initialValue = null)

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(surah?.nameArabic ?: "") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.back),
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = colors.background,
                    titleContentColor = colors.text,
                    navigationIconContentColor = colors.primary,
                ),
            )
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            surah?.let { row ->
                Box(
                    modifier = Modifier
                        .size(84.dp)
                        .background(Brand.Mint.copy(alpha = 0.20f), CircleShape)
                        .border(1.5.dp, Brand.Gold.copy(alpha = 0.55f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = row.number.toString(),
                        style = MaterialTheme.typography.headlineMedium,
                        color = colors.primary,
                    )
                }
                Text(
                    text = row.nameArabic,
                    style = MaterialTheme.typography.headlineMedium,
                    color = colors.text,
                    modifier = Modifier.padding(top = 18.dp),
                )
                Text(
                    text = stringResource(R.string.surah_pages, row.pageStart, row.pageEnd),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textMuted,
                    modifier = Modifier.padding(top = 6.dp),
                )
            }
            Text(
                text = stringResource(R.string.surah_text_coming),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 18.dp),
            )
        }
    }
}
