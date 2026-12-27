package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/**
 * The shell's home. It says what the app is and what this build actually contains; the dashboard
 * itself (continue reading, last listened, goals) is phase 3 and is not pretended here.
 */
@Composable
fun HomeScreen() {
    val colors = mihrabColors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // The emerald band with the gold rule under the name: the site's two brand colours, and the
        // first thing a tester sees, so the app reads as the same product as the website.
        Card(
            colors = CardDefaults.cardColors(containerColor = colors.primary),
            shape = RoundedCornerShape(28.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(horizontal = 22.dp, vertical = 26.dp)) {
                Text(
                    text = stringResource(R.string.home_title),
                    style = MaterialTheme.typography.displaySmall,
                    color = colors.onPrimary,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = stringResource(R.string.home_tagline),
                    style = MaterialTheme.typography.titleMedium,
                    color = Brand.Mint,
                )
                Spacer(Modifier.height(18.dp))
                Box(
                    Modifier
                        .width(64.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(Brand.Gold),
                )
            }
        }
        Card(
            colors = CardDefaults.cardColors(containerColor = colors.surface),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.home_intro_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                )
                Text(
                    text = stringResource(R.string.home_intro_body),
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.textMuted,
                )
            }
        }
        Card(
            colors = CardDefaults.cardColors(containerColor = colors.surfaceAlt),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.home_what_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.text,
                )
                Text(
                    text = stringResource(R.string.home_what_body),
                    style = MaterialTheme.typography.bodyLarge,
                    color = colors.textMuted,
                )
            }
        }
        Text(
            text = stringResource(R.string.home_brand_line),
            style = MaterialTheme.typography.labelSmall,
            color = Brand.Emerald,
        )
    }
}
