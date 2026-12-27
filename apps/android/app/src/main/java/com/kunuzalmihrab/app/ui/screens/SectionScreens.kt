package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The sections that arrive in later phases. Each says which phase it is and what it will hold, so a
 * tester is never shown an empty screen pretending to be a feature. The mark above the title is the
 * brand's emerald on mint inside a gold ring, so a placeholder still looks like this app.
 */
@Composable
private fun Section(icon: ImageVector, title: String, body: String) {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .size(96.dp)
                .background(Brand.Mint.copy(alpha = 0.20f), CircleShape)
                .border(1.5.dp, Brand.Gold.copy(alpha = 0.55f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = colors.primary,
                modifier = Modifier.size(44.dp),
            )
        }
        Spacer(Modifier.height(22.dp))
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
    Section(Icons.Outlined.MenuBook, stringResource(R.string.nav_quran), stringResource(R.string.section_quran))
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
    Section(Icons.Outlined.MoreHoriz, stringResource(R.string.nav_more), stringResource(R.string.section_more))
}
