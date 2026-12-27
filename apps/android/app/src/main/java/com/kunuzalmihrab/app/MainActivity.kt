package com.kunuzalmihrab.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.content.Intent
import android.os.Build
import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import com.kunuzalmihrab.app.ui.MihrabApp
import com.kunuzalmihrab.app.ui.theme.MihrabTheme
import org.koin.core.component.KoinComponent
import java.util.Locale
import org.koin.core.component.inject

class MainActivity : ComponentActivity(), KoinComponent {

    private val settings: SettingsRepository by inject()

    /**
     * The link the app was opened with, if any: the icon's shortcuts and any mihrab:// link both
     * arrive here. The shell reads it once and navigates, so a shortcut opens the same place the
     * link names instead of a second way of getting there.
     */
    private val startLink = mutableStateOf<String?>(null)

    /**
     * Android 13 and later ask before an app may post a notification, and the media notification is
     * how playback is controlled away from the app. Asked once, on first launch, and never again if
     * refused: the player still works, it just loses its notification.
     */
    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    /**
     * Arabic is the app's own language, so it is applied here whatever the phone is set to; the
     * choice made in More is stored and wins. Setting the locale on the configuration is what makes
     * the whole layout run right to left, insets and gestures included.
     */
    override fun attachBaseContext(newBase: Context) {
        // Read from the small mirror SettingsRepository writes, not from DataStore: this runs on the
        // main thread before the first frame, and blocking it on a file read is what made cold start
        // slower than it needed to be.
        val language = newBase.getSharedPreferences("mihrab_language", Context.MODE_PRIVATE)
            .getString("language", "ar") ?: "ar"
        val locale = Locale.forLanguageTag(language)
        val configuration = Configuration(newBase.resources.configuration)
        configuration.setLocale(locale)
        configuration.setLayoutDirection(locale)
        super.attachBaseContext(newBase.createConfigurationContext(configuration))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // The system splash (brand ground and mark) hands over to the Compose shell.
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            // Asked once and remembered, granted or refused. A refusal is an answer: coming back with
            // the same dialog on every launch would nag him about a notification he already declined.
            val asked = getSharedPreferences("mihrab_permission", Context.MODE_PRIVATE)
            if (!asked.getBoolean("notifications_asked", false)) {
                asked.edit().putBoolean("notifications_asked", true).apply()
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        startLink.value = intent?.dataString

        setContent {
            val current by settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
            MihrabTheme(theme = current.theme) {
                MihrabApp(startLink = startLink.value)
            }
        }
    }

    /**
     * The activity is singleTop, so a link that arrives while the app is already open is delivered
     * here rather than starting a second copy of the shell.
     */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        startLink.value = intent.dataString
    }
}
