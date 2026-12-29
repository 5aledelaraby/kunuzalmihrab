package com.kunuzalmihrab.app

import android.app.Application
import com.kunuzalmihrab.app.notifications.DailyVerseReminder
import com.kunuzalmihrab.app.notifications.PrayerReminders
import com.kunuzalmihrab.app.ui.AppGraph
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import com.kunuzalmihrab.app.di.appModule
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin

/**
 * Koin holds the app's dependencies. It is pure Kotlin with no annotation processing, which keeps the
 * build independent of the Kotlin/AGP coupling that Hilt's compiler brings.
 */
class MihrabApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startKoin {
            androidContext(this@MihrabApplication)
            modules(appModule)
        }
        // Reminders are re-armed on every start: an alarm can be lost to a reboot, an app update or
        // the system trimming them, and a reminder that silently stops is worse than none at all.
        CoroutineScope(Dispatchers.IO).launch {
            runCatching {
                val settings = AppGraph.settings.current()
                PrayerReminders.ensureChannels(this@MihrabApplication)
                PrayerReminders.schedule(this@MihrabApplication, settings)
                DailyVerseReminder.ensureChannel(this@MihrabApplication)
                if (settings.dailyVerse) {
                    DailyVerseReminder.schedule(this@MihrabApplication)
                } else {
                    DailyVerseReminder.cancel(this@MihrabApplication)
                }
            }
        }
    }
}
