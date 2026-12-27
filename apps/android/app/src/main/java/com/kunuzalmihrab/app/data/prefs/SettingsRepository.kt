package com.kunuzalmihrab.app.data.prefs

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.kunuzalmihrab.app.ui.theme.ThemeName
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

/** What the person chose for the app itself, kept on the device. */
data class AppSettings(
    val theme: ThemeName = ThemeName.Light,
    val language: String = "ar",
    /** Whether the translation shows under each ayah. Remembered, because it is a reading habit. */
    val showTranslation: Boolean = true,
)

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "mihrab_settings")

class SettingsRepository(private val context: Context) {

    val settings: Flow<AppSettings> = context.dataStore.data.map { prefs ->
        AppSettings(
            theme = prefs[THEME]?.let { name -> ThemeName.entries.firstOrNull { it.name == name } } ?: ThemeName.Light,
            language = prefs[LANGUAGE] ?: "ar",
            showTranslation = prefs[SHOW_TRANSLATION] ?: true,
        )
    }

    suspend fun setTheme(theme: ThemeName) {
        context.dataStore.edit { it[THEME] = theme.name }
    }

    suspend fun setLanguage(language: String) {
        context.dataStore.edit { it[LANGUAGE] = language }
        // A small mirror so the activity can apply the language at start without waiting on DataStore.
        context.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE)
            .edit()
            .putString(PREF_LANGUAGE, language)
            .apply()
    }

    suspend fun setShowTranslation(show: Boolean) {
        context.dataStore.edit { it[SHOW_TRANSLATION] = show }
    }

    private companion object {
        const val PREFS = "mihrab_language"
        const val PREF_LANGUAGE = "language"
        val THEME = stringPreferencesKey("theme")
        val LANGUAGE = stringPreferencesKey("language")
        val SHOW_TRANSLATION = booleanPreferencesKey("show_translation")
    }
}
