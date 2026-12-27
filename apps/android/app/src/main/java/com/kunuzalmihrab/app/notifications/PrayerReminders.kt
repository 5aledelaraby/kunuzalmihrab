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
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.prayer.PrayerCalculator
import com.kunuzalmihrab.app.prayer.PrayerMethod
import java.util.Calendar
import java.util.TimeZone

/**
 * The adhan and the adhkar reminders, on the device and nowhere else.
 *
 * Each prayer is one alarm, set for the day it falls on. There is no server, no push, and no
 * background polling: when the alarm rings the receiver posts the notification, and the next
 * scheduling pass is what keeps the chain going. A reboot is handled by the same receiver.
 */
object PrayerReminders {

    const val CHANNEL_PRAYER = "prayer"
    const val CHANNEL_ADHKAR = "adhkar"
    private const val TAG = "mihrab.prayer"
    private const val REQUEST_BASE = 7100
    private const val ADHKAR_REQUEST = 7190

    /** The five prayers, in the order they happen, with the names the notification shows. */
    private val prayers = listOf("fajr", "dhuhr", "asr", "maghrib", "isha")

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_PRAYER,
                "مواقيت الصلاة",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply { description = "تنبيه قبل كل صلاة بوقت تحدده أنت" },
        )
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_ADHKAR,
                "أذكار الصباح والمساء",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply { description = "تذكير بأذكار الصباح والمساء" },
        )
    }

    /** Schedules the next seven days, so a phone left alone keeps its reminders without a server. */
    fun schedule(context: Context, settings: AppSettings) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        cancelAll(context)
        if (!settings.prayerReminders && !settings.adhkarReminders) {
            Log.i(TAG, "reminders off, nothing scheduled")
            return
        }
        if (settings.prayerReminders && settings.latitude == 0.0) {
            // Saying nothing here would look identical to a working schedule, and the person would
            // wait for an adhan that was never set.
            Log.i(TAG, "reminders are on but the phone has no place yet, nothing scheduled")
        }
        if (settings.prayerReminders && settings.latitude != 0.0) {
            val method = runCatching { PrayerMethod.valueOf(settings.prayerMethod) }
                .getOrDefault(PrayerMethod.MuslimWorldLeague)
            val zone = TimeZone.getDefault()
            var scheduled = 0
            for (dayOffset in 0..6) {
                val day = Calendar.getInstance(zone).apply {
                    add(Calendar.DAY_OF_MONTH, dayOffset)
                    set(Calendar.HOUR_OF_DAY, 12)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }
                val times = PrayerCalculator.times(
                    latitude = settings.latitude,
                    longitude = settings.longitude,
                    year = day.get(Calendar.YEAR),
                    month = day.get(Calendar.MONTH) + 1,
                    day = day.get(Calendar.DAY_OF_MONTH),
                    method = method,
                )
                val instants = mapOf(
                    "fajr" to times.fajr, "dhuhr" to times.dhuhr, "asr" to times.asr,
                    "maghrib" to times.maghrib, "isha" to times.isha,
                )
                for ((index, name) in prayers.withIndex()) {
                    val at = (instants[name] ?: continue) - settings.prayerLeadMinutes * 60_000L
                    if (at <= System.currentTimeMillis()) continue
                    setAlarm(
                        context, manager, at,
                        requestCode = REQUEST_BASE + dayOffset * 10 + index,
                        prayerName = name,
                    )
                    scheduled += 1
                }
            }
            Log.i(TAG, "scheduled $scheduled prayer reminders, ${
                settings.prayerLeadMinutes} minutes before, method ${settings.prayerMethod}")
        }
        if (settings.adhkarReminders) {
            scheduleAdhkar(context, manager)
        }
    }

    private fun setAlarm(
        context: Context,
        manager: AlarmManager,
        at: Long,
        requestCode: Int,
        prayerName: String,
    ) {
        val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
            action = ACTION_PRAYER
            putExtra(EXTRA_PRAYER, prayerName)
        }
        val pending = PendingIntent.getBroadcast(
            context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        // Exact when the system allows it, and a little less precise when it does not: a reminder
        // that arrives a few minutes late is better than one that never arrives at all.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
        } else {
            manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
        }
    }

    private fun scheduleAdhkar(context: Context, manager: AlarmManager) {
        val morning = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_MONTH, if (get(Calendar.HOUR_OF_DAY) >= 6) 1 else 0)
            set(Calendar.HOUR_OF_DAY, 6)
            set(Calendar.MINUTE, 30)
            set(Calendar.SECOND, 0)
        }
        val evening = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_MONTH, if (get(Calendar.HOUR_OF_DAY) >= 17) 1 else 0)
            set(Calendar.HOUR_OF_DAY, 17)
            set(Calendar.MINUTE, 30)
            set(Calendar.SECOND, 0)
        }
        listOf(morning to "الصباح", evening to "المساء").forEachIndexed { index, (calendar, name) ->
            val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
                action = ACTION_ADHKAR
                putExtra(EXTRA_ADHKAR, name)
            }
            val pending = PendingIntent.getBroadcast(
                context, ADHKAR_REQUEST + index, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, calendar.timeInMillis, pending)
        }
        Log.i(TAG, "scheduled adhkar reminders for morning and evening")
    }

    fun cancelAll(context: Context) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        for (dayOffset in 0..6) {
            for (index in prayers.indices) {
                val intent = Intent(context, PrayerAlarmReceiver::class.java).apply { action = ACTION_PRAYER }
                val pending = PendingIntent.getBroadcast(
                    context, REQUEST_BASE + dayOffset * 10 + index, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
                manager.cancel(pending)
            }
        }
        for (index in 0..1) {
            val intent = Intent(context, PrayerAlarmReceiver::class.java).apply { action = ACTION_ADHKAR }
            manager.cancel(
                PendingIntent.getBroadcast(
                    context, ADHKAR_REQUEST + index, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                ),
            )
        }
    }

    const val ACTION_PRAYER = "com.kunuzalmihrab.app.PRAYER"
    const val ACTION_ADHKAR = "com.kunuzalmihrab.app.ADHKAR"
    const val EXTRA_PRAYER = "prayer"
    const val EXTRA_ADHKAR = "adhkar"
}

/** Posts the reminder when its alarm rings. */
class PrayerAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val manager = NotificationManagerCompat.from(context)
        val open = PendingIntent.getActivity(
            context, 0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        when (intent.action) {
            PrayerReminders.ACTION_ADHKAR -> {
                val when_ = intent.getStringExtra(PrayerReminders.EXTRA_ADHKAR).orEmpty()
                val notification = NotificationCompat.Builder(context, PrayerReminders.CHANNEL_ADHKAR)
                    .setSmallIcon(R.drawable.ic_stat_mihrab)
                    .setContentTitle("أذكار $when_")
                    .setContentText("خذ دقيقة لأذكار $when_.")
                    .setContentIntent(open)
                    .setAutoCancel(true)
                    .build()
                runCatching { manager.notify(1000, notification) }
                Log.i("mihrab.prayer", "posted adhkar reminder for $when_")
            }
            else -> {
                val name = intent.getStringExtra(PrayerReminders.EXTRA_PRAYER).orEmpty()
                val label = when (name) {
                    "fajr" -> "الفجر"
                    "dhuhr" -> "الظهر"
                    "asr" -> "العصر"
                    "maghrib" -> "المغرب"
                    "isha" -> "العشاء"
                    else -> name
                }
                val notification = NotificationCompat.Builder(context, PrayerReminders.CHANNEL_PRAYER)
                    .setSmallIcon(R.drawable.ic_stat_mihrab)
                    .setContentTitle("اقتربت صلاة $label")
                    .setContentText("موعد صلاة $label بعد قليل.")
                    .setContentIntent(open)
                    .setAutoCancel(true)
                    .build()
                runCatching { manager.notify(1001, notification) }
                Log.i("mihrab.prayer", "posted prayer reminder for $name")
            }
        }
    }
}

/** A reboot clears every alarm, so the reminders are set again when the phone comes back. */
class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val settings = com.kunuzalmihrab.app.ui.AppGraph.settings
        kotlinx.coroutines.runBlocking {
            val current = settings.current()
            PrayerReminders.ensureChannels(context)
            PrayerReminders.schedule(context, current)
        }
    }
}
