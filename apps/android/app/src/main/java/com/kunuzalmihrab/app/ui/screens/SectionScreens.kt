package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AppContainer
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The sections that arrive in later phases. Each says which phase it is and what it will hold, so a
 * tester is never shown an empty screen pretending to be a feature.
 */
@Composable
private fun Section(title: String, body: String) {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(text = title, style = MaterialTheme.typography.headlineMedium, color = colors.text)
        Text(
            text = body,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp),
        )
    }
}

@Composable
fun QuranScreen() {
    Section(stringResource(R.string.nav_quran), stringResource(R.string.section_quran))
}

@Composable
fun SearchScreen() {
    Section(stringResource(R.string.nav_search), stringResource(R.string.section_search))
}

@Composable
fun LibraryScreen() {
    Section(stringResource(R.string.nav_library), stringResource(R.string.section_library))
}

@Composable
fun MoreScreen(container: AppContainer) {
    Section(stringResource(R.string.nav_more), stringResource(R.string.section_more))
}
