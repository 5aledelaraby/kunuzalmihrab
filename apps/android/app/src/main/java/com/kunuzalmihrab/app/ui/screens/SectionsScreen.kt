package com.kunuzalmihrab.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Spa
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.LibraryBooks
import androidx.compose.material.icons.outlined.Radio
import androidx.compose.material.icons.outlined.SelfImprovement
import androidx.compose.material.icons.outlined.VolunteerActivism
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Article
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.TravelExplore
import androidx.compose.material.icons.outlined.Category
import androidx.compose.material.icons.outlined.RecordVoiceOver
import androidx.compose.material.icons.outlined.FormatListNumbered
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.Psychology
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.ui.components.StaggeredItem
import com.kunuzalmihrab.app.ui.components.number
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors

/** One section of the app: the site's own sections, as they land in the phone one by one. */
data class AppSection(
    val title: String,
    val body: String,
    val icon: ImageVector,
    val open: () -> Unit,
)

/**
 * الأقسام: the index of everything the app can actually do. Only sections that exist are listed:
 * a tile that opens a "coming soon" page is the dead icon this whole programme is fixing, so a
 * section appears here on the day it works.
 */
@Composable
fun SectionsScreen(
    onBack: () -> Unit,
    onOpenSearch: () -> Unit,
    onOpenMemorisation: () -> Unit,
    onOpenQuiz: () -> Unit,
    onOpenQibla: () -> Unit,
    onOpenKhatma: () -> Unit,
    onOpenHijri: () -> Unit,
    onOpenTajweed: () -> Unit,
    onOpenNames: () -> Unit,
    onOpenAdhkar: () -> Unit,
    onOpenAudioReview: () -> Unit,
    onOpenReciters: () -> Unit,
    onOpenRadio: () -> Unit,
    onOpenFahras: () -> Unit,
    onOpenJuz: () -> Unit,
    onOpenSajdah: () -> Unit,
    onOpenSources: () -> Unit,
    onOpenDuas: () -> Unit,
    onOpenStories: () -> Unit,
    onOpenTopics: () -> Unit,
    onOpenGuides: () -> Unit,
    onOpenMushaf: () -> Unit,
    onOpenHadith: () -> Unit,
    onOpenEncyclopedia: () -> Unit,
    onOpenAyahVideo: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenLibrary: () -> Unit,
) {
    val colors = mihrabColors
    val sections = listOf(
        AppSection("إذاعة القرآن", "تلاوات متواصلة بلا توقف: سور وقرّاء", Icons.Outlined.Radio, onOpenRadio),
        AppSection("فيديو الآيات", "فيديو للآيات على جهازك، بلا رفع", Icons.Outlined.Movie, onOpenAyahVideo),
        AppSection("الموسوعة", "١٦ باباً، ١٧٩ موضوعاً بآياته وكتبه", Icons.Outlined.TravelExplore, onOpenEncyclopedia),
        AppSection("الأحاديث", "١٠ كتب، ٣١٦٣٠ حديثاً", Icons.Outlined.MenuBook, onOpenHadith),
        AppSection("المصحف صفحات", "٦٠٤ صفحة بآياتها", Icons.AutoMirrored.Outlined.MenuBook, onOpenMushaf),
        AppSection("الأدلة والمقالات", "٦ مقالات تشرح الأقسام", Icons.Outlined.Article, onOpenGuides),
        AppSection("مواضيع القرآن", "٢١١ موضوعاً بآياته", Icons.Outlined.Category, onOpenTopics),
        AppSection("قصص القرآن", "٣٤ قصة بآياتها وتفسيرها", Icons.Outlined.AutoStories, onOpenStories),
        AppSection("أدعية القرآن", "٣٤ دعاءً من الآيات، بأسمائه", Icons.Outlined.VolunteerActivism, onOpenDuas),
        AppSection("السجدات", "١٤ موضع سجدة بتفسيرها", Icons.Outlined.SelfImprovement, onOpenSajdah),
        AppSection("المصادر", "من أين جاء كل نص في الموقع", Icons.Outlined.LibraryBooks, onOpenSources),
        AppSection("القرّاء", "٢٤٧ قارئاً، وسور كل واحد منهم", Icons.Outlined.RecordVoiceOver, onOpenReciters),
        AppSection("فهرس السور", "١١٤ سورة بالآيات والنزول والجزء والصفحات", Icons.Outlined.FormatListNumbered, onOpenFahras),
        AppSection("الأجزاء", "٣٠ جزءاً ومن أي آية يبدأ كل جزء", Icons.Outlined.Layers, onOpenJuz),
        AppSection("مراجعة الصوت", "اسمع الآية وتابعها وعلّم ما راجعته", Icons.Outlined.Headphones, onOpenAudioReview),
        AppSection("الحفظ والتسميع", "علّم ما حفظته، وسمّع نفسك بصوتك", Icons.Outlined.Psychology, onOpenMemorisation),
        AppSection("اختبر حفظك", "أسئلة من نص القرآن نفسه", Icons.Outlined.Quiz, onOpenQuiz),
        AppSection("الأذكار", "٢٥ باباً بعدّاد لكل ذكر", Icons.Outlined.Spa, onOpenAdhkar),
        AppSection("أسماء الله الحسنى", "٩٩ اسماً بمعانيها ونطقها", Icons.Outlined.AutoAwesome, onOpenNames),
        AppSection("تعليم التجويد", "١٢ درساً من الموقع، بأمثلتها", Icons.Outlined.School, onOpenTajweed),
        AppSection("التاريخ الهجري", "اليوم والشهر الهجري وتقويمه", Icons.Outlined.CalendarMonth, onOpenHijri),
        AppSection("ختمة القرآن", "تقدّمك في المصحف ووردك اليومي", Icons.Outlined.AutoStories, onOpenKhatma),
        AppSection("القبلة", "اتجاه الكعبة من موقعك، بلا إنترنت", Icons.Outlined.Explore, onOpenQibla),
        AppSection("البحث", "نص القرآن، والسور، وعناوين الكتب", Icons.Outlined.Search, onOpenSearch),
        AppSection("المصحف", "السور والتفسير والاستماع", Icons.AutoMirrored.Outlined.MenuBook, onOpenQuran),
        AppSection("المكتبة", "٥٩٥ كتاباً، ٥٢٤ منها على جهازك", Icons.Outlined.LocalLibrary, onOpenLibrary),
    )
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 20.dp, top = 10.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            androidx.compose.material3.IconButton(onClick = onBack) {
                Icon(
                    Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = "رجوع",
                    tint = colors.text,
                )
            }
            Column(Modifier.weight(1f)) {
                Text("الأقسام", style = MaterialTheme.typography.titleLarge, color = colors.text, fontWeight = FontWeight.SemiBold)
                Text(
                    "${number(sections.size)} أقسام تعمل الآن، والباقي يُبنى واحداً واحداً",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textMuted,
                )
            }
        }
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 8.dp, bottom = 28.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            itemsIndexed(sections) { index, section ->
                StaggeredItem(index) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .height(132.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(colors.surface.copy(alpha = 0.78f))
                            .border(1.dp, Brand.Gold.copy(alpha = 0.28f), RoundedCornerShape(20.dp))
                            .clickable(onClick = section.open)
                            .padding(14.dp),
                    ) {
                        Box(
                            Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Brand.Gold.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(section.icon, contentDescription = null, tint = Brand.Gold, modifier = Modifier.size(20.dp))
                        }
                        Spacer(Modifier.height(10.dp))
                        Text(section.title, style = MaterialTheme.typography.titleSmall, color = colors.text)
                        Text(
                            section.body,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.textMuted,
                            maxLines = 2,
                        )
                    }
                }
            }
        }
    }
}
