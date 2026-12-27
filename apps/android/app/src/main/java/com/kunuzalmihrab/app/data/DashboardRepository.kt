package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.ReadMarkDao
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.DailyGoalEntity
import com.kunuzalmihrab.app.data.local.ListenPositionEntity
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** What the dashboard shows: the last place, the last listen, the goal and the bookmark count. */
data class DashboardState(
    val reading: ReadingPositionEntity? = null,
    val listening: ListenPositionEntity? = null,
    val goal: DailyGoalEntity = DailyGoalEntity(),
    val favourites: Int = 0,
    /** Verses reached today, summed from the marks the reader leaves as it moves. */
    val versesToday: Int = 0,
    /** Minutes listened today. */
    val minutesToday: Int = 0,
)

class DashboardRepository(
    private val progress: ProgressDao,
    private val bookmarks: BookmarkDao,
    private val marks: ReadMarkDao,
) {
    private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    /**
     * The day is a flow, not a value read once at construction: an app left open past midnight used
     * to keep counting yesterday's verses and minutes until it was restarted. It re-reads the date
     * once a minute, which is enough to turn the counters over shortly after the day does.
     */
    private val day: Flow<String> = flow {
        while (true) {
            emit(today())
            delay(60_000L)
        }
    }.distinctUntilChanged()

    @OptIn(ExperimentalCoroutinesApi::class)
    val state: Flow<DashboardState> = day.flatMapLatest { today ->
        combine(
            // Five flows fit one combine; the sixth is layered on top rather than pushing this into
            // the untyped vararg overload.
            combine(
                progress.observeReading(),
                progress.observeListening(),
                progress.observeGoal(),
                bookmarks.observeAll(),
                marks.observeMarks(today),
            ) { reading, listening, goal, allBookmarks, dayMarks ->
                DashboardState(
                    reading = reading,
                    listening = listening,
                    goal = goal ?: DailyGoalEntity(),
                    favourites = allBookmarks.size,
                    versesToday = dayMarks.sumOf { it.maxAyah },
                )
            },
            marks.observeMinutes(today),
        ) { base, minutes ->
            base.copy(minutesToday = minutes ?: 0)
        }
    }

    /** The last thing heard, so the dashboard's card can offer it back. */
    suspend fun saveListening(reciter: String, surah: Int, surahName: String, positionMs: Long) {
        progress.saveListening(
            ListenPositionEntity(
                surah = surah,
                surahName = surahName,
                reciter = reciter,
                positionMs = positionMs,
            ),
        )
    }

    /** One minute of listening, counted towards a minutes goal. */
    suspend fun addListeningMinute() {
        marks.addListenedMinute(today())
    }

    suspend fun setGoal(kind: String, target: Int) {
        progress.saveGoal(DailyGoalEntity(kind = kind, target = target))
    }
}
