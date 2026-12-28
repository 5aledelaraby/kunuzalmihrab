package com.kunuzalmihrab.app.ui.screens

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.KeyboardArrowUp
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.foundation.Canvas
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.DashboardState
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.notifications.PlaceProbe
import com.kunuzalmihrab.app.prayer.PrayerCalculator
import com.kunuzalmihrab.app.prayer.PrayerMethod
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.formatNumber
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.Motion
import com.kunuzalmihrab.app.ui.theme.QuranArabic
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import java.util.Calendar
import java.util.Date
import kotlin.math.roundToInt
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * The home screen: one immersive emerald screen built around the next prayer, with a sheet that pulls
 * up over it carrying the day's times, a verse and the reader's own activity.
 *
 * It replaces the old stack of cards entirely: nothing here is a dashboard card, the countdown is the
 * screen, and everything else is reachable by pulling the sheet up or tapping the orb.
 */
@Composable
fun HomeScreen(
    onOpenSurah: (Int, Int) -> Unit,
    onOpenPlayer: (Int, String) -> Unit = { _, _ -> },
    onOpenMore: () -> Unit = {},
) {
    val colors = mihrabColors
    val repository = AppGraph.dashboard
    val state by repository.state.collectAsStateWithLifecycle(initialValue = DashboardState())
    val settings by AppGraph.settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val scope = rememberCoroutineScope()

    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = System.currentTimeMillis()
            delay(1_000L)
        }
    }

    val hasPlace = settings.latitude != 0.0 || settings.longitude != 0.0
    // The countdown is the screen, so the place it counts to is asked for here rather than left for
    // the settings page: once, silently, and only when the phone has already allowed location.
    val context = LocalContext.current
    val placeName = stringResource(R.string.home_place_current)
    LaunchedEffect(hasPlace) {
        if (!hasPlace && PlaceProbe.hasPermission(context)) {
            val fix = PlaceProbe.fix(context)
            if (fix != null) AppGraph.settings.setPlace(fix.first, fix.second, placeName)
        }
    }
    val slots = remember(settings.latitude, settings.longitude, settings.prayerMethod, now / 60_000L) {
        prayerSlots(settings, now)
    }
    val next = slots.firstOrNull { it.at > now }
    val previous = slots.lastOrNull { it.at <= now }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val density = LocalDensity.current
        val screenHeight = maxHeight
        val collapsedDp = screenHeight * 0.46f
        val collapsed = with(density) { collapsedDp.toPx() }
        var sheetPx by remember { mutableFloatStateOf(collapsed) }
        val sheetOffset by animateFloatAsState(
            targetValue = sheetPx,
            animationSpec = tween(Motion.Screen, easing = Motion.Emphasis),
            label = "sheet",
        )

        Column(Modifier.fillMaxSize().padding(horizontal = 22.dp)) {
            Spacer(Modifier.height(22.dp))
            HomeTopBar(
                place = settings.placeName.ifBlank { stringResource(R.string.home_place_unset) },
                hijri = remember { hijriToday() },
                goalDone = if (state.goal.kind == "verses") state.versesToday else state.minutesToday,
                goalTarget = state.goal.target,
            )
            Spacer(Modifier.weight(1f))
            if (hasPlace && next != null) {
                NextPrayerBlock(
                    name = stringResource(next.labelRes),
                    time = clockTime(next.at),
                    countdown = countdown(next.at - now),
                    onOpen = { sheetPx = 0f },
                )
            } else {
                PlacePrompt(onOpen = onOpenMore)
            }
            Spacer(Modifier.height(26.dp))
            SwipeOrb(onOpen = { sheetPx = 0f })
            Spacer(Modifier.height(screenHeight - collapsedDp))
        }

        HomeSheet(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .fillMaxHeight()
                .offset { IntOffset(0, sheetOffset.roundToInt()) },
            settings = settings,
            slots = slots,
            next = next,
            previous = previous,
            now = now,
            state = state,
            onOpenSurah = onOpenSurah,
            onOpenPlayer = onOpenPlayer,
            onOpenMore = onOpenMore,
            onDrag = { delta ->
                sheetPx = (sheetPx + delta).coerceIn(0f, collapsed)
            },
            onDragEnd = {
                sheetPx = if (sheetPx < collapsed * 0.55f) 0f else collapsed
            },
            onSetGoal = { kind, target -> scope.launch { repository.setGoal(kind, target) } },
        )
    }
}

@Composable
private fun HomeTopBar(place: String, hijri: String, goalDone: Int, goalTarget: Int) {
    val colors = mihrabColors
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            Image(
                painter = painterResource(R.mipmap.ic_launcher),
                contentDescription = null,
                modifier = Modifier.size(42.dp).clip(CircleShape),
            )
            Spacer(Modifier.width(10.dp))
            Column {
                Text(
                    text = stringResource(R.string.home_title),
                    style = MaterialTheme.typography.titleMedium,
                    color = colors.text,
                )
                Text(
                    text = stringResource(R.string.home_tagline),
                    style = MaterialTheme.typography.labelSmall,
                    color = colors.textMuted,
                    maxLines = 1,
                )
            }
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(
                text = place,
                style = MaterialTheme.typography.labelLarge,
                color = colors.text,
            )
            if (hijri.isNotEmpty()) {
                Text(
                    text = hijri,
                    style = MaterialTheme.typography.labelSmall,
                    color = colors.textMuted,
                )
            }
        }
    }
}

@Composable
private fun NextPrayerBlock(name: String, time: String, countdown: String, onOpen: () -> Unit) {
    val colors = mihrabColors
    Column(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.home_next_prayer, name, time),
            style = MaterialTheme.typography.titleMedium,
            color = colors.textMuted,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            text = countdown,
            style = MaterialTheme.typography.displaySmall.copy(
                fontSize = 54.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.sp,
            ),
            color = colors.text,
        )
        Spacer(Modifier.height(14.dp))
        Box(
            Modifier
                .width(72.dp)
                .height(3.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(Brand.Gold),
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = stringResource(R.string.home_remaining),
            style = MaterialTheme.typography.labelSmall,
            color = colors.textMuted,
        )
    }
}

@Composable
private fun PlacePrompt(onOpen: () -> Unit) {
    val colors = mihrabColors
    Column(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.home_place_prompt),
            style = MaterialTheme.typography.titleLarge,
            color = colors.text,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = stringResource(R.string.home_place_prompt_body),
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(14.dp))
        Box(
            Modifier
                .width(72.dp)
                .height(3.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(Brand.Gold),
        )
    }
}

/** The orb that says the sheet is there to be pulled, breathing so it reads as a control. */
@Composable
private fun SwipeOrb(onOpen: () -> Unit) {
    val colors = mihrabColors
    val transition = rememberInfiniteTransition(label = "orb")
    val pulse by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(2_400, easing = Motion.Gentle), RepeatMode.Reverse),
        label = "pulse",
    )
    Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxWidth().height(118.dp)) {
        Canvas(Modifier.size(118.dp)) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        colors.primary.copy(alpha = 0.20f + 0.12f * pulse),
                        Color.Transparent,
                    ),
                ),
                radius = size.minDimension / 2f,
            )
            drawCircle(
                color = colors.primary.copy(alpha = 0.30f + 0.25f * pulse),
                radius = size.minDimension / 2.6f,
                style = Stroke(width = 1.5.dp.toPx()),
            )
        }
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.clickable(onClick = onOpen),
        ) {
            Icon(
                imageVector = Icons.Outlined.KeyboardArrowUp,
                contentDescription = null,
                tint = colors.primary,
                modifier = Modifier.size(26.dp),
            )
            Text(
                text = stringResource(R.string.home_swipe_up),
                style = MaterialTheme.typography.labelSmall,
                color = colors.primary,
            )
        }
    }
}

/**
 * The sheet that pulls up over the countdown: the day's six times, the verse of the day, and what the
 * reader did last. It is the same screen, not a new page: nothing navigates when it opens.
 */
@Composable
private fun HomeSheet(
    modifier: Modifier,
    settings: AppSettings,
    slots: List<PrayerSlot>,
    next: PrayerSlot?,
    previous: PrayerSlot?,
    now: Long,
    state: DashboardState,
    onOpenSurah: (Int, Int) -> Unit,
    onOpenPlayer: (Int, String) -> Unit,
    onOpenMore: () -> Unit,
    onDrag: (Float) -> Unit,
    onDragEnd: () -> Unit,
    onSetGoal: (String, Int) -> Unit,
) {
    val colors = mihrabColors
    Column(
        modifier
            .clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp))
            .background(colors.surface),
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .pointerInput(Unit) {
                    detectVerticalDragGestures(
                        onVerticalDrag = { _, delta -> onDrag(delta) },
                        onDragEnd = { onDragEnd() },
                    )
                },
        ) {
            Column(
                Modifier.fillMaxWidth().padding(top = 10.dp, bottom = 10.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(
                    Modifier
                        .width(46.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(colors.border),
                )
                Spacer(Modifier.height(14.dp))
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = 20.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = stringResource(R.string.home_sheet_title),
                        style = MaterialTheme.typography.titleLarge,
                        color = colors.text,
                    )
                    Text(
                        text = settings.placeName.ifBlank { stringResource(R.string.home_place_unset) },
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.textMuted,
                    )
                }
            }
        }
        Box(Modifier.weight(1f)) {
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp),
        ) {
            if (slots.isEmpty()) {
                Text(
                    text = stringResource(R.string.home_place_prompt_body),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textMuted,
                    modifier = Modifier.padding(vertical = 8.dp),
                )
                Text(
                    text = stringResource(R.string.home_place_action),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.primary,
                    modifier = Modifier
                        .clickable(onClick = onOpenMore)
                        .padding(vertical = 10.dp),
                )
            } else {
                slots.forEach { slot ->
                    val isNext = next != null && slot.at == next.at
                    val fraction = if (isNext && previous != null) {
                        ((now - previous.at).toFloat() / (slot.at - previous.at).toFloat().coerceAtLeast(1f))
                    } else {
                        0f
                    }
                    PrayerRow(
                        label = stringResource(slot.labelRes),
                        time = clockTime(slot.at),
                        isNext = isNext,
                        remaining = if (isNext) countdown(slot.at - now) else null,
                        fraction = fraction,
                    )
                }
            }
            Spacer(Modifier.height(18.dp))
            VerseCard(onOpenSurah)
            Spacer(Modifier.height(18.dp))
            Text(
                text = stringResource(R.string.home_activity),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                ActivityTile(
                    modifier = Modifier.weight(1f),
                    title = stringResource(R.string.home_continue),
                    body = state.reading?.let {
                        stringResource(R.string.home_continue_at, it.surahName, number(it.ayah))
                    } ?: stringResource(R.string.home_continue_empty),
                    onClick = {
                        val reading = state.reading
                        onOpenSurah(reading?.surah ?: 1, reading?.ayah ?: 1)
                    },
                )
                ActivityTile(
                    modifier = Modifier.weight(1f),
                    title = stringResource(R.string.home_listen),
                    body = state.listening?.let {
                        stringResource(R.string.home_listen_at, it.reciter, it.surahName)
                    } ?: stringResource(R.string.home_listen_empty),
                    onClick = {
                        val listening = state.listening
                        if (listening != null) onOpenPlayer(listening.surah, listening.surahName)
                    },
                )
            }
            Spacer(Modifier.height(12.dp))
            GoalCard(state = state, onSetGoal = onSetGoal)
            Spacer(Modifier.height(22.dp))
            Text(
                text = stringResource(R.string.home_brand_line),
                style = MaterialTheme.typography.labelSmall,
                color = colors.textMuted,
                modifier = Modifier.padding(bottom = 104.dp),
            )
        }
        // The sheet's own bottom edge is the navigation bar: content fades into it rather than
        // being cut through the middle of a line.
        Box(
            Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .height(30.dp)
                .background(
                    Brush.verticalGradient(
                        listOf(Color.Transparent, colors.surface),
                    ),
                ),
        )
        }
    }
}

@Composable
private fun PrayerRow(label: String, time: String, isNext: Boolean, remaining: String?, fraction: Float) {
    val colors = mihrabColors
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (isNext) colors.primary.copy(alpha = 0.10f) else Color.Transparent)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.titleMedium,
                color = if (isNext) colors.primary else colors.text,
            )
            Text(
                text = time,
                style = MaterialTheme.typography.titleMedium,
                color = if (isNext) colors.primary else colors.textMuted,
            )
        }
        if (isNext && remaining != null) {
            Spacer(Modifier.height(6.dp))
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(colors.border),
            ) {
                Box(
                    Modifier
                        .fillMaxWidth(fraction.coerceIn(0f, 1f))
                        .fillMaxHeight()
                        .background(colors.primary),
                )
            }
            Spacer(Modifier.height(6.dp))
            Text(
                text = remaining,
                style = MaterialTheme.typography.labelSmall,
                color = colors.primary,
            )
        }
    }
}

@Composable
private fun ActivityTile(modifier: Modifier, title: String, body: String, onClick: () -> Unit) {
    val colors = mihrabColors
    Column(
        modifier
            .clip(RoundedCornerShape(20.dp))
            .background(colors.surfaceAlt.copy(alpha = 0.65f))
            .clickable(onClick = onClick)
            .padding(16.dp),
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelSmall,
            color = colors.accent,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = body,
            style = MaterialTheme.typography.titleMedium,
            color = colors.text,
        )
    }
}

/** The verse of the day, read from the bundled database, so it is there with no connection. */
@Composable
private fun VerseCard(onOpenSurah: (Int, Int) -> Unit) {
    val colors = mihrabColors
    val day = remember { Calendar.getInstance().get(Calendar.DAY_OF_YEAR) }
    val pick = remember(day) { VERSE_OF_DAY[day % VERSE_OF_DAY.size] }
    val verse by produceState<AyahRow?>(initialValue = null, pick) {
        value = runCatching {
            AppGraph.reader.ayahs(pick.first).firstOrNull { it.ayah == pick.second }
        }.getOrNull()
    }
    val surahName by produceState(initialValue = "", pick) {
        value = runCatching { AppGraph.quran.surah(pick.first)?.nameArabic.orEmpty() }.getOrDefault("")
    }
    val ayah = verse ?: return
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .border(1.dp, Brand.Gold.copy(alpha = 0.45f), RoundedCornerShape(22.dp))
            .background(colors.surfaceAlt.copy(alpha = 0.55f))
            .clickable { onOpenSurah(pick.first, pick.second) }
            .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.home_verse_of_day),
            style = MaterialTheme.typography.labelSmall,
            color = colors.accent,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            text = ayah.uthmani,
            // Built from a bare TextStyle rather than copied from the body style: the body style
            // carries letter spacing, and spacing between Quranic letters is what pulls the harakat
            // off their letters and into each other.
            style = TextStyle(
                fontFamily = QuranArabic,
                fontSize = 24.sp,
                lineHeight = 55.sp,
                letterSpacing = 0.sp,
                fontWeight = FontWeight.Normal,
            ),
            color = colors.quranText,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            text = stringResource(R.string.home_verse_source, surahName, number(ayah.ayah)),
            style = MaterialTheme.typography.labelSmall,
            color = colors.textMuted,
        )
    }
}

@Composable
private fun GoalCard(state: DashboardState, onSetGoal: (String, Int) -> Unit) {
    val colors = mihrabColors
    val goal = state.goal
    val done = if (goal.kind == "verses") state.versesToday else state.minutesToday
    val fraction = (done.toFloat() / goal.target.coerceAtLeast(1)).coerceIn(0f, 1f)
    val options = listOf(
        Triple("verses", 10, R.string.goal_verses_10),
        Triple("verses", 20, R.string.goal_verses_20),
        Triple("minutes", 10, R.string.goal_minutes_10),
        Triple("minutes", 20, R.string.goal_minutes_20),
    )
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(colors.surfaceAlt.copy(alpha = 0.65f))
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Canvas(Modifier.size(64.dp)) {
            val stroke = 6.dp.toPx()
            drawCircle(color = colors.border, style = Stroke(width = stroke))
            drawArc(
                color = Brand.Gold,
                startAngle = -90f,
                sweepAngle = 360f * fraction,
                useCenter = false,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
        }
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = stringResource(R.string.home_goal),
                style = MaterialTheme.typography.titleMedium,
                color = colors.text,
            )
            Text(
                text = stringResource(R.string.dash_goal_progress, number(done), number(goal.target)),
                style = MaterialTheme.typography.labelSmall,
                color = colors.textMuted,
            )
            Spacer(Modifier.height(8.dp))
            // The chips scroll rather than wrap: a label that breaks in the middle of a word reads
            // as a mistake, and four of them do not fit one line on a phone this narrow.
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                options.forEach { (kind, target, label) ->
                    FilterChip(
                        selected = goal.kind == kind && goal.target == target,
                        onClick = { onSetGoal(kind, target) },
                        label = {
                            Text(
                                text = stringResource(label),
                                style = MaterialTheme.typography.labelSmall,
                                maxLines = 1,
                                softWrap = false,
                            )
                        },
                    )
                }
            }
        }
    }
}

/** One of the day's times, as the countdown and the sheet both read it. */
private data class PrayerSlot(val labelRes: Int, val at: Long)

/** The best-known verses, one a day, in the order they are offered. */
private val VERSE_OF_DAY = listOf(
    2 to 286,
    3 to 8,
    13 to 28,
    39 to 53,
    65 to 3,
    94 to 5,
    2 to 152,
    3 to 139,
    17 to 82,
    24 to 35,
    33 to 41,
    57 to 4,
)

private fun methodOf(name: String): PrayerMethod =
    PrayerMethod.entries.firstOrNull { it.name == name } ?: PrayerMethod.MuslimWorldLeague

private fun slotsForDay(settings: AppSettings, calendar: Calendar): List<PrayerSlot> {
    val times = runCatching {
        PrayerCalculator.times(
            latitude = settings.latitude,
            longitude = settings.longitude,
            year = calendar.get(Calendar.YEAR),
            month = calendar.get(Calendar.MONTH) + 1,
            day = calendar.get(Calendar.DAY_OF_MONTH),
            method = methodOf(settings.prayerMethod),
        )
    }.getOrNull() ?: return emptyList()
    return listOf(
        PrayerSlot(R.string.prayer_fajr, times.fajr),
        PrayerSlot(R.string.prayer_sunrise, times.sunrise),
        PrayerSlot(R.string.prayer_dhuhr, times.dhuhr),
        PrayerSlot(R.string.prayer_asr, times.asr),
        PrayerSlot(R.string.prayer_maghrib, times.maghrib),
        PrayerSlot(R.string.prayer_isha, times.isha),
    )
}

/** Today's times, plus tomorrow's once the last one has passed, so the countdown never runs out. */
private fun prayerSlots(settings: AppSettings, now: Long): List<PrayerSlot> {
    if (settings.latitude == 0.0 && settings.longitude == 0.0) return emptyList()
    val slots = slotsForDay(settings, Calendar.getInstance()).toMutableList()
    if (slots.isEmpty()) return slots
    if (now > slots.last().at) {
        val tomorrow = Calendar.getInstance().apply { add(Calendar.DAY_OF_MONTH, 1) }
        slots += slotsForDay(settings, tomorrow)
    }
    return slots
}

private fun countdown(remaining: Long): String {
    val total = (remaining / 1_000L).coerceAtLeast(0L)
    val hours = total / 3_600L
    val minutes = (total % 3_600L) / 60L
    val seconds = total % 60L
    fun two(value: Long): String = formatNumber(value.toInt(), true).padStart(2, '\u0660')
    return two(hours) + ":" + two(minutes) + ":" + two(seconds)
}

private fun clockTime(at: Long): String {
    val calendar = Calendar.getInstance().apply { timeInMillis = at }
    val hour24 = calendar.get(Calendar.HOUR_OF_DAY)
    val minute = calendar.get(Calendar.MINUTE)
    val suffix = if (hour24 < 12) "ص" else "م"
    val hour = when (val h = hour24 % 12) {
        0 -> 12
        else -> h
    }
    return formatNumber(hour, true) + ":" + formatNumber(minute, true).padStart(2, '\u0660') + " " + suffix
}

/** Today's Hijri date, from the phone's own calendar, so it needs nothing from the network. */
private fun hijriToday(): String = runCatching {
    val calendar = android.icu.util.IslamicCalendar(android.icu.util.ULocale("ar"))
    calendar.time = Date()
    val day = calendar.get(android.icu.util.Calendar.DAY_OF_MONTH)
    val month = calendar.get(android.icu.util.Calendar.MONTH)
    val year = calendar.get(android.icu.util.Calendar.YEAR)
    val months = listOf(
        "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
        "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
    )
    val name = months.getOrElse(month) { "" }
    formatNumber(day, true) + " " + name + " " + formatNumber(year, true) + " هـ"
}.getOrDefault("")
