package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.Image
import androidx.compose.material3.Card
import androidx.compose.foundation.Image
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.DashboardRepository
import com.kunuzalmihrab.app.data.DashboardState
import com.kunuzalmihrab.app.data.local.DailyGoalEntity
import com.kunuzalmihrab.app.data.local.ListenPositionEntity
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.launch
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

private object DashboardDependencies : KoinComponent {
    val repository: DashboardRepository by inject()
}

/**
 * The dashboard. It shows what the reader actually has: the last place, the last listen, the goal
 * they chose and what they saved. Nothing here is filled in to look busy: a card with nothing behind
 * it says so in one sentence.
 */
@Composable
fun HomeScreen(onOpenSurah: (Int) -> Unit) {
    val colors = mihrabColors
    val repository = DashboardDependencies.repository
    val scope = rememberCoroutineScope()
    val state by repository.state.collectAsStateWithLifecycle(initialValue = DashboardState())

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Hero()
        ReadingCard(state.reading, onOpenSurah)
        ListeningCard(state.listening)
        GoalCard(state.goal, state.versesToday) { kind, target ->
            scope.launch { repository.setGoal(kind, target) }
        }
        FavouritesCard(state.favourites)
        Text(
            text = stringResource(R.string.home_brand_line),
            style = MaterialTheme.typography.labelSmall,
            color = Brand.Ink,
        )
    }
}

@Composable
private fun Hero() {
    val colors = mihrabColors
    Card(
        colors = CardDefaults.cardColors(containerColor = colors.primary),
        shape = RoundedCornerShape(28.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(horizontal = 22.dp, vertical = 26.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(R.mipmap.ic_launcher),
                    contentDescription = null,
                    modifier = Modifier
                        .size(64.dp)
                        .clip(RoundedCornerShape(18.dp)),
                )
                Spacer(Modifier.width(16.dp))
                Column {
                    Text(
                        text = stringResource(R.string.home_title),
                        style = MaterialTheme.typography.displaySmall,
                        color = colors.onPrimary,
                    )
                    Text(
                        text = stringResource(R.string.home_tagline),
                        style = MaterialTheme.typography.titleMedium,
                        color = Brand.Mint,
                    )
                }
            }
            Spacer(Modifier.height(18.dp))
            Box(
                Modifier
                    .width(56.dp)
                    .height(3.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(Brand.GoldSoft),
            )
        }
    }
}

@Composable
private fun DashCard(title: String, content: @Composable () -> Unit) {
    val colors = mihrabColors
    Card(
        colors = CardDefaults.cardColors(containerColor = colors.surface),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = colors.text,
            )
            content()
        }
    }
}

@Composable
private fun ReadingCard(reading: ReadingPositionEntity?, onOpenSurah: (Int) -> Unit) {
    val colors = mihrabColors
    DashCard(stringResource(R.string.dash_reading_title)) {
        if (reading == null) {
            Text(
                text = stringResource(R.string.dash_reading_empty),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
            )
        } else {
            Text(
                text = stringResource(R.string.dash_reading_resume, reading.surahName, reading.ayah),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.text,
            )
            TextButton(onClick = { onOpenSurah(reading.surah) }) {
                Text(stringResource(R.string.dash_resume_action))
            }
        }
    }
}

@Composable
private fun ListeningCard(listening: ListenPositionEntity?) {
    val colors = mihrabColors
    DashCard(stringResource(R.string.dash_listen_title)) {
        if (listening == null) {
            Text(
                text = stringResource(R.string.dash_listen_empty),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
            )
        } else {
            Text(
                text = stringResource(R.string.dash_listen_line, listening.reciter, listening.surahName),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.text,
            )
        }
    }
}

@Composable
private fun GoalCard(goal: DailyGoalEntity, versesToday: Int, onPick: (String, Int) -> Unit) {
    val colors = mihrabColors
    val options = listOf(
        Triple("verses", 10, R.string.goal_verses_10),
        Triple("verses", 20, R.string.goal_verses_20),
        Triple("minutes", 10, R.string.goal_minutes_10),
        Triple("minutes", 20, R.string.goal_minutes_20),
    )
    DashCard(stringResource(R.string.dash_goal_title)) {
        Text(
            text = stringResource(R.string.dash_goal_body),
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textMuted,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            options.forEach { (kind, target, label) ->
                FilterChip(
                    selected = goal.kind == kind && goal.target == target,
                    onClick = { onPick(kind, target) },
                    label = { Text(stringResource(label)) },
                )
            }
        }
        val done = if (goal.kind == "verses") versesToday else 0
        Text(
            text = stringResource(R.string.dash_goal_progress, done, goal.target),
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
        )
        LinearProgressIndicator(
            progress = { (done.toFloat() / goal.target.coerceAtLeast(1)).coerceIn(0f, 1f) },
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(3.dp)),
            color = Brand.Gold,
            trackColor = colors.surfaceAlt,
        )
        Text(
            text = stringResource(R.string.dash_goal_note),
            style = MaterialTheme.typography.labelSmall,
            color = colors.textMuted,
        )
    }
}

@Composable
private fun FavouritesCard(count: Int) {
    val colors = mihrabColors
    DashCard(stringResource(R.string.dash_fav_title)) {
        Text(
            text = if (count == 0) {
                stringResource(R.string.dash_fav_empty)
            } else {
                stringResource(R.string.dash_fav_count, count)
            },
            style = MaterialTheme.typography.bodyLarge,
            color = if (count == 0) colors.textMuted else colors.text,
        )
    }
}
