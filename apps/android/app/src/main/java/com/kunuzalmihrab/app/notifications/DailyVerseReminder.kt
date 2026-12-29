package com.kunuzalmihrab.app.notifications

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.kunuzalmihrab.app.MainActivity
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AppGraph
import com.kunuzalmihrab.app.ui.screens.DailyVerse
import java.util.Calendar
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * إشعار آية اليوم: one notification a day, carrying the same verse the home shows.
 *
 * The verse comes from [DailyVerse], the one place that picks it, so the card on the home and the
 * notification can never disagree. It is one alarm re-armed by its own receiver, which is enough for
 * a once-a-day reminder and keeps nothing running in the background between them.
 */
object DailyVerseReminder {

    const val CHANNEL_VERSE = "daily_verse"
    private const val TAG = "mihrab.verse"
    private const val REQUEST = 7300

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_VERSE,
                "آية اليوم",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply { description = "آية واحدة كل يوم، هي نفسها التي تظهر في الرئيسية" },
        )
    }

    /** Arms tomorrow's (or today's, if the hour has not passed) verse notification. */
    fun schedule(context: Context, hour: Int = 7) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, DailyVerseReceiver::class.java).setAction(ACTION)
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val at = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.timeInMillis, pending)
        Log.i(TAG, "next verse notification at ${at.time}")
    }

    fun cancel(context: Context) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, DailyVerseReceiver::class.java).setAction(ACTION)
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        manager.cancel(pending)
        pending.cancel()
        Log.i(TAG, "verse notification cancelled")
    }

    const val ACTION = "com.kunuzalmihrab.app.DAILY_VERSE"

    internal fun post(context: Context, surahName: String, number: Int, text: String) {
        ensureChannel(context)
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_VERSE)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("آية اليوم")
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText("$text\n\nسورة $surahName · الآية $number"))
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        runCatching { NotificationManagerCompat.from(context).notify(REQUEST, notification) }
            .onFailure { Log.i(TAG, "post failed: ${it.javaClass.simpleName} ${it.message}") }
    }
}

/** Fires the day's verse, then arms tomorrow's. */
class DailyVerseReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        val pick = DailyVerse.today()
        CoroutineScope(Dispatchers.IO).launch {
            runCatching {
                val ayah = AppGraph.reader.ayahs(pick.first).firstOrNull { it.ayah == pick.second }
                val surah = AppGraph.quran.surah(pick.first)
                val text = ayah?.uthmani?.trim().orEmpty()
                if (text.isEmpty()) {
                    Log.i("mihrab.verse", "no text for ${pick.first}:${pick.second}")
                } else {
                    DailyVerseReminder.post(
                        context = context,
                        surahName = surah?.nameArabic.orEmpty(),
                        number = pick.second,
                        text = text,
                    )
                    Log.i("mihrab.verse", "posted ${pick.first}:${pick.second}")
                }
            }.onFailure { Log.i("mihrab.verse", "verse failed: ${it.message}") }
            // The next one is armed from inside the alarm, so the chain never depends on the app
            // being opened again.
            runCatching { DailyVerseReminder.schedule(context) }
            pending.finish()
        }
    }
}
