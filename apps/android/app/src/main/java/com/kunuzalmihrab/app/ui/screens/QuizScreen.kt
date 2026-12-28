package com.kunuzalmihrab.app.ui.screens

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kunuzalmihrab.app.data.memory.QuizQuestion
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.AppGraph
import com.kunuzalmihrab.app.ui.components.QuranVerseText
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.coroutines.launch

/**
 * اختبر حفظك: a quiz built from the Quran's own text. Each round asks one of three things, and the
 * wrong options are real ayat, so nothing here can teach a wrong answer.
 */
@Composable
fun QuizScreen(onBack: () -> Unit) {
    val colors = mihrabColors
    val repository = AppGraph.quiz
    val scope = rememberCoroutineScope()
    var question by remember { mutableStateOf<QuizQuestion?>(null) }
    var kind by remember { mutableStateOf<String?>(null) }
    var chosen by remember { mutableStateOf<Int?>(null) }
    var score by remember { mutableIntStateOf(0) }
    var asked by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(true) }

    fun next() {
        loading = true
        chosen = null
        scope.launch {
            val nextKind = repository.nextKind(kind)
            val built = repository.question(nextKind)
            question = built
            kind = nextKind
            asked += 1
            loading = false
        }
    }

    LaunchedEffect(Unit) { next() }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "رجوع", tint = colors.text)
            }
            Column(Modifier.weight(1f)) {
                Text("اختبر حفظك", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "صحّحت ${number(score)} من ${number(asked)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }

        val current = question
        if (loading || current == null) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (loading) CircularProgressIndicator(color = colors.primary)
                else Text("تعذّر تجهيز سؤال، أعد المحاولة.", color = colors.textMuted)
            }
            return@Column
        }

        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
        ) {
            Text(current.prompt, style = MaterialTheme.typography.titleMedium, color = Brand.Gold)
            Spacer(Modifier.height(12.dp))
            current.ayahText?.let { text ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(colors.surface.copy(alpha = 0.80f))
                        .border(1.dp, colors.border.copy(alpha = 0.7f), RoundedCornerShape(20.dp))
                        .padding(16.dp),
                ) {
                    QuranVerseText(text, fontSp = 26)
                }
            }
            Spacer(Modifier.height(16.dp))
            current.options.forEachIndexed { index, option ->
                val answered = chosen != null
                val isCorrect = index == current.correct
                val isChosen = index == chosen
                val border by animateColorAsState(
                    when {
                        !answered -> colors.border.copy(alpha = 0.6f)
                        isCorrect -> Brand.Gold
                        isChosen -> colors.primary
                        else -> colors.border.copy(alpha = 0.35f)
                    },
                    label = "optionBorder",
                )
                Column(
                    Modifier
                        .fillMaxWidth()
                        .padding(bottom = 10.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(
                            when {
                                answered && isCorrect -> Brand.Gold.copy(alpha = 0.16f)
                                answered && isChosen -> colors.primary.copy(alpha = 0.12f)
                                else -> colors.surface.copy(alpha = 0.78f)
                            },
                        )
                        .border(1.dp, border, RoundedCornerShape(16.dp))
                        .clickable(enabled = !answered) {
                            chosen = index
                            if (isCorrect) score += 1
                        }
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                ) {
                    Text(
                        option,
                        style = if (current.kind == "surah") MaterialTheme.typography.titleMedium
                        else MaterialTheme.typography.bodyLarge.copy(fontSize = 20.sp),
                        color = colors.text,
                    )
                }
            }
            if (chosen != null) {
                Text(
                    if (chosen == current.correct) "صحيح · ${current.reference}" else "الصحيح: ${current.options[current.correct]} · ${current.reference}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (chosen == current.correct) Brand.Gold else colors.textMuted,
                    modifier = Modifier.padding(top = 4.dp, bottom = 12.dp),
                )
                Button(
                    onClick = { next() },
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.primary),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Text("سؤال آخر", color = colors.surface, fontWeight = FontWeight.SemiBold)
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}
