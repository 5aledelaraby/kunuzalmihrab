package com.kunuzalmihrab.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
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
import androidx.compose.material.icons.outlined.GridView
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
import com.kunuzalmihrab.app.ui.components.GoldShimmer
import com.kunuzalmihrab.app.ui.components.Medallion
import com.kunuzalmihrab.app.ui.components.Pressable
import com.kunuzalmihrab.app.ui.components.QuranVerseText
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
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Spa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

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
    onOpenSections: () -> Unit = {},
    onOpenQuran: () -> Unit = {},
    onOpenAdhkar: () -> Unit = {},
    onOpenQibla: () -> Unit = {},
    onOpenPrayer: () -> Unit = {},
) {
    val repository = AppGraph.dashboard
    val state by repository.state.collectAsStateWithLifecycle(initialValue = DashboardState())
    val settings by AppGraph.settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val scope = rememberCoroutineScope()

    // The countdown is no longer the screen, so the clock can tick once a minute: only the prayer
    // line reads it, and a per-second tick would repaint the whole home for nothing.
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = System.currentTimeMillis()
            delay(30_000L)
        }
    }

    val hasPlace = settings.latitude != 0.0 || settings.longitude != 0.0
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

    val colors = mihrabColors
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val density = LocalDensity.current
        val screenHeight = maxHeight
        // Closed means gone, not a peek. At 58% the sheet's own prayer list sat over the five tiles
        // on every cold launch, so the first tap on القرآن landed on the sheet instead of the way in —
        // which is exactly the complaint his users made about not reaching a surah. The ways to the
        // prayer times are the quiet line above the verse and the مواقيت الصلاة tile.
        val collapsedDp = screenHeight
        val collapsed = with(density) { collapsedDp.toPx() }
        var sheetPx by remember { mutableFloatStateOf(collapsed) }
        val sheetOffset by animateFloatAsState(
            targetValue = sheetPx,
            animationSpec = tween(Motion.Screen, easing = Motion.Emphasis),
            label = "sheet",
        )
        // 0 while the sheet is down, 1 when it is fully up: it drives the scrim, the blur and how far
        // the medallion drifts, so the sheet opening is one movement rather than a panel appearing.
        val open = (1f - sheetOffset / collapsed.coerceAtLeast(1f)).coerceIn(0f, 1f)

        HomeAurora(Modifier.fillMaxSize())

        var shown by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) { shown = true }

        Column(
            Modifier
                .fillMaxSize()
                .padding(horizontal = 22.dp),
        ) {
            Spacer(Modifier.height(22.dp))
            Reveal(shown, 0) {
                HomeTopBar(
                    place = settings.placeName.ifBlank { stringResource(R.string.home_place_unset) },
                    hijri = remember { hijriToday() },
                    goalDone = if (state.goal.kind == "verses") state.versesToday else state.minutesToday,
                    goalTarget = state.goal.target,
                )
            }
            Spacer(Modifier.weight(0.7f))
            Reveal(shown, 200) {
                MedallionHero(
                    modifier = Modifier.graphicsLayer { translationY = -sheetOffset * 0.10f },
                )
            }
            Spacer(Modifier.height(16.dp))
            if (hasPlace && next != null) {
                Reveal(shown, 660) {
                    QuietPrayerLine(
                        name = stringResource(next.labelRes),
                        time = clockTime(next.at),
                        onOpen = { sheetPx = 0f },
                    )
                }
            }
            Spacer(Modifier.weight(1f))
            // The Quran is the first thing on the screen, not one tile among two: his users told him
            // they could not find their way to a surah, so the way in is the biggest thing here and it
            // offers both doors — read, or listen — without a hunt.
            // آية اليوم: the same verse the daily notification carries, so the two never disagree.
            Reveal(shown, 520) {
                DailyVerseCard(
                    onOpen = { surah, ayah -> onOpenSurah(surah, ayah) },
                )
            }
            Spacer(Modifier.height(12.dp))
            Reveal(shown, 660) {
                HomeSections(
                    onOpenQuran = onOpenQuran,
                    onListen = {
                        val listening = state.listening
                        val reading = state.reading
                        if (listening != null) onOpenPlayer(listening.surah, listening.surahName)
                        else onOpenSurah(reading?.surah ?: 1, reading?.ayah ?: 1)
                    },
                    onOpenAdhkar = onOpenAdhkar,
                    onOpenQibla = onOpenQibla,
                    onOpenPrayer = { sheetPx = 0f },
                )
            }

            Spacer(Modifier.height(10.dp))
            Reveal(shown, 800) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(Brand.Gold.copy(alpha = 0.10f))
                        .border(1.dp, Brand.Gold.copy(alpha = 0.38f), RoundedCornerShape(18.dp))
                        .clickable(onClick = onOpenSections)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Outlined.GridView, contentDescription = null, tint = Brand.Gold, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(12.dp))
                    Text("الأقسام", style = MaterialTheme.typography.titleSmall, color = colors.text, modifier = Modifier.weight(1f))
                }
            }
            Spacer(Modifier.height(12.dp))
            Reveal(shown, 900) { SwipeOrb(onOpen = { sheetPx = 0f }) }
            Spacer(Modifier.height(screenHeight - collapsedDp))
        }

        // The scrim that gives the sheet its depth. Tapping it puts the sheet back down.
        if (open > 0.01f) {
            Box(
                Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.34f * open))
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) { sheetPx = collapsed },
            )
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
            onDrag = { delta -> sheetPx = (sheetPx + delta).coerceIn(0f, collapsed) },
            onDragEnd = { sheetPx = if (sheetPx < collapsed * 0.55f) 0f else collapsed },
            onSetGoal = { kind, target -> scope.launch { repository.setGoal(kind, target) } },
        )
    }
}

/** One piece of the home, laid in after the one before it. */
@Composable
private fun Reveal(shown: Boolean, delayMs: Int, content: @Composable () -> Unit) {
    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(tween(520, delayMs, easing = Motion.Gentle)) +
            slideInVertically(tween(700, delayMs, easing = Motion.Emphasis)) { it / 2 },
    ) {
        content()
    }
}

/**
 * The moving ground of the home: deep emerald, two emerald glows drifting round each other and one
 * gold light above them, all breathing. It is drawn every frame on purpose: a still gradient is what
 * he said he had already seen.
 */
@Composable
private fun HomeAurora(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "aurora")
    // Three clocks, deliberately out of step with each other so the field never repeats visibly:
    // the glows orbit, they swell, and a sheen crosses the whole screen.
    val drift by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(11_000, easing = LinearEasing)),
        label = "drift",
    )
    val breathe by transition.animateFloat(
        initialValue = 0.62f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(3_200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "breathe",
    )
    val sweep by transition.animateFloat(
        initialValue = -0.35f,
        targetValue = 1.35f,
        animationSpec = infiniteRepeatable(tween(5_400, easing = LinearEasing)),
        label = "sweep",
    )
    Canvas(modifier) {
        drawRect(
            Brush.verticalGradient(
                listOf(Color(0xFF074033), Color(0xFF031C13), Color(0xFF010D09)),
            ),
        )
        val width = size.width
        val height = size.height
        val angle = drift * 6.2831853f
        fun glow(centre: Offset, radius: Float, colour: Color, alpha: Float) {
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(colour.copy(alpha = alpha), Color.Transparent),
                    center = centre,
                    radius = radius,
                ),
                radius = radius,
                center = centre,
            )
        }
        // Four bodies of light, each on its own path, at roughly twice the strength of the last
        // round: the point is that he sees it move without looking for it.
        glow(
            Offset(width * (0.5f + 0.30f * kotlin.math.cos(angle)), height * (0.28f + 0.09f * kotlin.math.sin(angle))),
            width * 1.20f,
            Brand.EmeraldGlow,
            0.62f * breathe,
        )
        glow(
            Offset(width * (0.5f - 0.36f * kotlin.math.sin(angle)), height * (0.60f + 0.08f * kotlin.math.cos(angle))),
            width * 1.05f,
            Brand.Mint,
            0.30f * breathe,
        )
        glow(
            Offset(width * (0.5f + 0.24f * kotlin.math.cos(angle * 1.7f)), height * 0.90f),
            width * 0.95f,
            Brand.InkSoft,
            0.60f * breathe,
        )
        glow(
            Offset(width * (0.5f + 0.10f * kotlin.math.sin(angle * 2.3f)), height * (0.10f + 0.03f * kotlin.math.cos(angle))),
            width * 0.80f,
            Brand.Gold,
            0.24f * breathe,
        )
        // A band of light crossing the screen: the one effect that is unmistakable in a still.
        val sheenX = width * sweep
        drawRect(
            Brush.linearGradient(
                listOf(Color.Transparent, Brand.Mint.copy(alpha = 0.13f), Color.Transparent),
                start = Offset(sheenX - width * 0.5f, 0f),
                end = Offset(sheenX + width * 0.5f, height * 0.6f),
            ),
        )
        // Drifting dust: 54 points, each on its own phase, rising slowly. Cheap to draw and it is
        // what makes the ground read as alive rather than as a gradient.
        for (i in 0 until 54) {
            val px = ((i * 7919) % 1000) / 1000f
            val py = ((i * 6271) % 1000) / 1000f
            val phase = (i * 0.37f) % 1f
            val twinkle = 0.5f + 0.5f * kotlin.math.sin(angle * 3f + phase * 6.2831853f)
            drawCircle(
                color = Brand.Mint.copy(alpha = 0.08f + 0.30f * twinkle),
                radius = 1.0.dp.toPx() + 1.6.dp.toPx() * twinkle,
                center = Offset(px * width, (py * height + drift * height * 0.10f) % height),
            )
        }
    }
}

/**
 * The centre of the home. Not a clock and not a card: a drawn eight-pointed ring turning slowly
 * inside a breathing glow, with the mark at its heart.
 */
@Composable
private fun MedallionHero(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "hero")
    val spin by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(12_000, easing = LinearEasing)),
        label = "spin",
    )
    val counter by transition.animateFloat(
        initialValue = 360f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(tween(9_000, easing = LinearEasing)),
        label = "counter",
    )
    val pulse by transition.animateFloat(
        initialValue = 0.80f,
        targetValue = 1.20f,
        animationSpec = infiniteRepeatable(
            animation = tween(1_500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )
    Box(modifier.fillMaxWidth().height(184.dp), contentAlignment = Alignment.Center) {
        Canvas(
            Modifier
                .size(184.dp)
                .graphicsLayer {
                    scaleX = pulse
                    scaleY = pulse
                },
        ) {
            val centre = center
            val radius = size.minDimension / 2f
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(Brand.EmeraldGlow.copy(alpha = 0.30f), Color.Transparent),
                    center = centre,
                    radius = radius,
                ),
                radius = radius,
                center = centre,
            )
            drawCircle(Brand.GoldSoft.copy(alpha = 0.30f), radius = radius * 0.94f, center = centre, style = Stroke(1.dp.toPx()))
            drawCircle(Brand.Mint.copy(alpha = 0.16f), radius = radius * 0.62f, center = centre, style = Stroke(1.dp.toPx()))
            rotate(spin) {
                val path = Path()
                val points = 8
                val outer = radius * 0.80f
                val inner = radius * 0.44f
                for (index in 0 until points * 2) {
                    val r = if (index % 2 == 0) outer else inner
                    val a = (Math.PI * index / points).toFloat()
                    val x = centre.x + r * kotlin.math.cos(a)
                    val y = centre.y + r * kotlin.math.sin(a)
                    if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                path.close()
                drawPath(path, Brand.Gold.copy(alpha = 0.60f), style = Stroke(1.4.dp.toPx()))
            }
            // A second ring turning the other way, and a spark riding it: the two opposite
            // directions are what makes the medallion read as machinery rather than as a picture.
            rotate(counter) {
                drawCircle(
                    Brand.Mint.copy(alpha = 0.34f),
                    radius = radius * 0.70f,
                    center = centre,
                    style = Stroke(1.dp.toPx()),
                )
                for (step in 0 until 12) {
                    val a = (Math.PI * 2 * step / 12).toFloat()
                    val inner = radius * 0.72f
                    val outer = radius * 0.78f
                    drawLine(
                        color = Brand.Mint.copy(alpha = 0.22f),
                        start = Offset(centre.x + inner * kotlin.math.cos(a), centre.y + inner * kotlin.math.sin(a)),
                        end = Offset(centre.x + outer * kotlin.math.cos(a), centre.y + outer * kotlin.math.sin(a)),
                        strokeWidth = 1.dp.toPx(),
                    )
                }
            }
            rotate(spin) {
                val a = 0f
                drawCircle(
                    color = Brand.Gold,
                    radius = 3.dp.toPx(),
                    center = Offset(centre.x + radius * 0.80f * kotlin.math.cos(a), centre.y + radius * 0.80f * kotlin.math.sin(a)),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Brand.Gold.copy(alpha = 0.55f), Color.Transparent),
                        center = Offset(centre.x + radius * 0.80f, centre.y),
                        radius = 14.dp.toPx(),
                    ),
                    radius = 14.dp.toPx(),
                    center = Offset(centre.x + radius * 0.80f, centre.y),
                )
            }
        }
        Image(
            painter = painterResource(R.mipmap.ic_launcher),
            contentDescription = null,
            modifier = Modifier.size(72.dp).clip(CircleShape),
        )
    }
}

/** The next prayer, as one quiet line under the medallion: not the screen, just information. */
@Composable
private fun QuietPrayerLine(name: String, time: String, onOpen: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(Brand.Gold),
        )
        Spacer(Modifier.width(8.dp))
        Text(
            text = stringResource(R.string.home_next_prayer_quiet, name, time),
            style = MaterialTheme.typography.labelLarge,
            color = Brand.Mint.copy(alpha = 0.85f),
        )
    }
}

/**
 * آية اليوم. One verse a day, taken from his own site's list of the verses people read most
 * (/ar/explore), stepped by the local date. The daily notification will read the same function, so the
 * card and the notification can never show different verses.
 */
@Composable
private fun DailyVerseCard(onOpen: (Int, Int) -> Unit) {
    val colors = mihrabColors
    val pick = remember { DailyVerse.today() }
    val ayah by produceState<AyahRow?>(initialValue = null, pick) {
        value = withContext(Dispatchers.Default) {
            runCatching { AppGraph.reader.ayahs(pick.first).firstOrNull { it.ayah == pick.second } }.getOrNull()
        }
    }
    val surahName by produceState(initialValue = "", pick) {
        value = withContext(Dispatchers.Default) { runCatching { AppGraph.quran.surah(pick.first)?.nameArabic.orEmpty() }.getOrDefault("") }
    }
    val shape = RoundedCornerShape(22.dp)
    Box(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.surface.copy(alpha = 0.82f))
            .border(1.dp, Brand.Gold.copy(alpha = 0.32f), shape)
            .clickable { onOpen(pick.first, pick.second) },
    ) {
        GoldShimmer(Modifier.matchParentSize().clip(shape), periodMillis = 3_000, alpha = 0.34f)
        Column(Modifier.padding(16.dp)) {
            Text("آية اليوم", style = MaterialTheme.typography.labelLarge, color = Brand.Gold)
            Text(
                text = ayah?.uthmani ?: "",
                style = MaterialTheme.typography.bodyLarge.copy(lineHeight = 34.sp),
                color = colors.text,
                textAlign = TextAlign.Start,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            )
            Text(
                text = "سورة $surahName · الآية ${number(pick.second)}",
                style = MaterialTheme.typography.labelSmall,
                color = colors.textMuted,
                modifier = Modifier.padding(top = 8.dp),
            )
        }
    }
}

/** The five the home leads with, in his order. Swapping one is one line in [homeSections]. */
@Composable
private fun HomeSections(
    onOpenQuran: () -> Unit,
    onListen: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenQibla: () -> Unit,
    onOpenPrayer: () -> Unit,
) {
    val colors = mihrabColors
    val sections = listOf(
        HomeSection("القرآن", Icons.AutoMirrored.Outlined.MenuBook, onOpenQuran),
        HomeSection("الاستماع", Icons.Outlined.Headphones, onListen),
        HomeSection("الأذكار", Icons.Outlined.Spa, onOpenAdhkar),
        HomeSection("القبلة", Icons.Outlined.Explore, onOpenQibla),
        HomeSection("مواقيت الصلاة", Icons.Outlined.AccessTime, onOpenPrayer),
    )
    Column(Modifier.fillMaxWidth()) {
        sections.chunked(3).forEach { row ->
            Row(
                Modifier.fillMaxWidth().padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                row.forEach { section ->
                    Pressable(
                        modifier = Modifier.weight(1f),
                        onClick = section.onClick,
                    ) {
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(colors.surface.copy(alpha = 0.72f))
                                .border(1.dp, Brand.Gold.copy(alpha = 0.22f), RoundedCornerShape(18.dp))
                                .padding(vertical = 14.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Icon(section.icon, contentDescription = section.label, tint = Brand.Gold, modifier = Modifier.size(24.dp))
                            Text(
                                section.label,
                                style = MaterialTheme.typography.labelMedium,
                                color = colors.text,
                                maxLines = 1,
                                modifier = Modifier.padding(top = 6.dp),
                            )
                        }
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

private data class HomeSection(val label: String, val icon: androidx.compose.ui.graphics.vector.ImageVector, val onClick: () -> Unit)

/** His site's own most-read verses (/ar/explore), one per day, by the local date. */
object DailyVerse {
    private val picks = listOf(
        2 to 255, 2 to 285, 18 to 1, 36 to 1, 67 to 1, 55 to 1,
        56 to 1, 73 to 1, 1 to 1, 112 to 1, 113 to 1, 114 to 1,
    )
    fun today(now: Long = System.currentTimeMillis()): Pair<Int, Int> {
        val day = now / 86_400_000L
        return picks[((day % picks.size) + picks.size).toInt() % picks.size]
    }
}

/**
 * The Quran on the home screen: the way in, made the loudest thing here. Two doors — read from where
 * he stopped, or listen — and the whole card also opens the 114, so no tap is a dead end.
 */
@Composable
private fun QuranHeroCard(
    readingName: String?,
    readingAyah: Int?,
    listeningName: String?,
    listeningReciter: String?,
    onRead: () -> Unit,
    onListen: () -> Unit,
    onContinue: () -> Unit,
) {
    val colors = mihrabColors
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(
                Brush.linearGradient(
                    listOf(Color(0xFF0B3B34), Color(0xFF12594E), Color(0xFF0B3B34)),
                ),
            )
            .border(1.dp, Brand.Gold.copy(alpha = 0.45f), RoundedCornerShape(26.dp))
            .clickable(onClick = onContinue)
            .padding(horizontal = 18.dp, vertical = 16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "القرآن الكريم",
                style = MaterialTheme.typography.titleLarge,
                color = colors.onPrimary,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f),
            )
            Icon(
                imageVector = Icons.AutoMirrored.Outlined.MenuBook,
                contentDescription = null,
                tint = Brand.Gold,
                modifier = Modifier.size(26.dp),
            )
        }
        Text(
            text = readingName?.let { "توقفت عند $it ${readingAyah?.let { ayah -> number(ayah) } ?: ""}" }
                ?: "١١٤ سورة، اقرأ أو استمع",
            style = MaterialTheme.typography.bodySmall,
            color = colors.onPrimary.copy(alpha = 0.75f),
            modifier = Modifier.padding(top = 4.dp),
        )
        Row(
            Modifier.fillMaxWidth().padding(top = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            HeroButton(
                modifier = Modifier.weight(1f),
                label = "اقرأ",
                icon = Icons.AutoMirrored.Outlined.MenuBook,
                onClick = onRead,
            )
            HeroButton(
                modifier = Modifier.weight(1f),
                label = listeningReciter?.let { "استمع · $it" } ?: "استمع",
                icon = Icons.Outlined.Headphones,
                onClick = onListen,
            )
        }
    }
}

@Composable
private fun HeroButton(
    modifier: Modifier = Modifier,
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(Brand.Gold.copy(alpha = 0.18f))
            .border(1.dp, Brand.Gold.copy(alpha = 0.55f), RoundedCornerShape(50))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 11.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, tint = Brand.Gold, modifier = Modifier.size(18.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = Brand.Gold,
            modifier = Modifier.padding(start = 8.dp),
            maxLines = 1,
        )
    }
}

@Composable
private fun GlassTile(modifier: Modifier, title: String, body: String, onClick: () -> Unit) {
    Column(
        modifier
            .clip(RoundedCornerShape(22.dp))
            .background(Color.White.copy(alpha = 0.07f))
            .border(1.dp, Color.White.copy(alpha = 0.16f), RoundedCornerShape(22.dp))
            .clickable(onClick = onClick)
            .padding(16.dp),
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelSmall,
            color = Brand.GoldSoft,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = body,
            style = MaterialTheme.typography.titleMedium,
            color = Color(0xFFEAF6F0),
        )
    }
}

@Composable
private fun HomeTopBar(place: String, hijri: String, goalDone: Int, goalTarget: Int) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            Image(
                painter = painterResource(R.mipmap.ic_launcher),
                contentDescription = null,
                modifier = Modifier.size(40.dp).clip(CircleShape),
            )
            Spacer(Modifier.width(10.dp))
            Column {
                Text(
                    text = stringResource(R.string.home_title),
                    style = MaterialTheme.typography.titleMedium,
                    color = Color(0xFFEAF6F0),
                )
                Text(
                    text = stringResource(R.string.home_goal_chip, number(goalDone), number(goalTarget)),
                    style = MaterialTheme.typography.labelSmall,
                    color = Brand.GoldSoft,
                    maxLines = 1,
                    softWrap = false,
                )
            }
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(
                text = place,
                style = MaterialTheme.typography.labelLarge,
                color = Color(0xFFEAF6F0),
            )
            if (hijri.isNotEmpty()) {
                Text(
                    text = hijri,
                    style = MaterialTheme.typography.labelSmall,
                    color = Brand.Mint.copy(alpha = 0.75f),
                )
            }
        }
    }
}

/** The orb that says the sheet is there to be pulled, breathing so it reads as a control. */
@Composable
private fun SwipeOrb(onOpen: () -> Unit) {
    val transition = rememberInfiniteTransition(label = "orb")
    val pulse by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(2_400, easing = Motion.Gentle), RepeatMode.Reverse),
        label = "pulse",
    )
    Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxWidth().height(76.dp)) {
        Canvas(Modifier.size(76.dp)) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Brand.Mint.copy(alpha = 0.16f + 0.12f * pulse),
                        Color.Transparent,
                    ),
                ),
                radius = size.minDimension / 2f,
            )
            drawCircle(
                color = Brand.Mint.copy(alpha = 0.28f + 0.22f * pulse),
                radius = size.minDimension / 2.6f,
                style = Stroke(width = 1.2.dp.toPx()),
            )
        }
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.clickable(onClick = onOpen),
        ) {
            Icon(
                imageVector = Icons.Outlined.KeyboardArrowUp,
                contentDescription = null,
                tint = Brand.Mint,
                modifier = Modifier.size(22.dp),
            )
            Text(
                text = stringResource(R.string.home_swipe_up),
                style = MaterialTheme.typography.labelSmall,
                color = Brand.Mint,
            )
        }
    }
}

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
        // Laid out exactly as the reader lays out a verse: a row, the ayah number medallion, and the
        // text weighted to fill the rest. The reader renders this font correctly; anything else here
        // put the harakat in a row of their own.
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
            Box(Modifier.padding(top = 8.dp, end = 10.dp)) {
                Medallion(text = number(ayah.ayah), size = 30.dp)
            }
            // The reader's own size, not a scaled-down copy: this Uthmani face breaks its marks below the
            // size the reader uses, and a card is not worth broken Quran text.
            QuranVerseText(text = ayah.uthmani, fontSp = 28, modifier = Modifier.weight(1f))
        }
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
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(colors.surfaceAlt.copy(alpha = 0.65f))
            .padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Canvas(Modifier.size(56.dp)) {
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
            }
        }
        Spacer(Modifier.height(10.dp))
        // Two rows of two: four chips do not fit one line on this screen, and a label that breaks in
        // the middle of a word (or a chip sliced by the scroll edge) reads as a mistake.
        options.chunked(2).forEach { pair ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                pair.forEach { (kind, target, label) ->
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
            Spacer(Modifier.height(6.dp))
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
