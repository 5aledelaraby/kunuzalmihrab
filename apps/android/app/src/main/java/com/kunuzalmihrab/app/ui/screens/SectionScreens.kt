package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.launch
import com.kunuzalmihrab.app.ui.AppGraph
import android.app.Activity

/**
 * The sections that arrive in later phases. Each says which phase it is and what it will hold, so a
 * tester is never shown an empty screen pretending to be a feature. The mark above the title is the
 * brand's emerald on mint inside a gold ring, so a placeholder still looks like this app.
 */
@Composable
private fun SectionMark(icon: ImageVector) {
    val colors = mihrabColors
    Box(
        modifier = Modifier
            .size(96.dp)
            .background(colors.surfaceAlt, CircleShape)
            .border(1.dp, colors.border, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = colors.primary,
            modifier = Modifier.size(44.dp),
        )
    }
}

/** A short gold label that says the section is not filled yet, in the reader's language. */
@Composable
private fun ComingSoon() {
    Text(
        text = stringResource(R.string.coming_soon),
        style = MaterialTheme.typography.labelLarge,
        color = Brand.InkDeep,
        modifier = Modifier
            .padding(top = 18.dp)
            .background(Brand.GoldSoft.copy(alpha = 0.55f), CircleShape)
            .padding(horizontal = 14.dp, vertical = 6.dp),
    )
}

@Composable
private fun Section(icon: ImageVector, title: String, body: String, comingSoon: Boolean = true) {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        SectionMark(icon)
        Spacer(Modifier.height(22.dp))
        Text(text = title, style = MaterialTheme.typography.headlineMedium, color = colors.text)
        Text(
            text = body,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp),
        )
        if (comingSoon) ComingSoon()
    }
}

@Composable
fun SearchScreen() {
    Section(Icons.Outlined.Search, stringResource(R.string.nav_search), stringResource(R.string.section_search))
}

@Composable
fun LibraryScreen() {
    Section(
        Icons.Outlined.LocalLibrary,
        stringResource(R.string.nav_library),
        stringResource(R.string.section_library),
    )
}

@Composable
fun MoreScreen() {
    val colors = mihrabColors
    val repository: SettingsRepository = AppGraph.settings
    val scope = rememberCoroutineScope()
    val settings by repository.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val activity = LocalContext.current as? Activity

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        SectionMark(Icons.Outlined.MoreHoriz)
        Spacer(Modifier.height(22.dp))
        Text(
            text = stringResource(R.string.nav_more),
            style = MaterialTheme.typography.headlineMedium,
            color = colors.text,
        )
        Text(
            text = stringResource(R.string.more_language_body),
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp),
        )
        Text(
            text = stringResource(R.string.more_translation_title),
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 22.dp),
        )
        Text(
            text = stringResource(R.string.more_translation_body),
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
        )
        Switch(
            checked = settings.showTranslation,
            onCheckedChange = { show -> scope.launch { repository.setShowTranslation(show) } },
            modifier = Modifier.padding(top = 8.dp),
        )
        Text(
            text = stringResource(R.string.more_language_title),
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
            modifier = Modifier.padding(top = 22.dp),
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(top = 10.dp)) {
            listOf("ar" to R.string.more_language_arabic, "en" to R.string.more_language_english).forEach { (code, label) ->
                FilterChip(
                    selected = settings.language == code,
                    onClick = {
                        scope.launch {
                            repository.setLanguage(code)
                            activity?.recreate()
                        }
                    },
                    label = { Text(stringResource(label)) },
                )
            }
        }
    }
}
