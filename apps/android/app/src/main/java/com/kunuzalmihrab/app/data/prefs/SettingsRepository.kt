package com.kunuzalmihrab.app.data.prefs

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.kunuzalmihrab.app.ui.theme.ThemeName
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

/** What the person chose for the app itself, kept on the device. */
data class AppSettings(
    val theme: ThemeName = ThemeName.Light,
    val language: String = "ar",
)

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "mihrab_settings")

class SettingsRepository(private val context: Context) {

    val settings: Flow<AppSettings> = context.dataStore.data.map { prefs ->
        AppSettings(
            theme = prefs[THEME]?.let { name -> ThemeName.entries.firstOrNull { it.name == name } } ?: ThemeName.Light,
            language = prefs[LANGUAGE] ?: "ar",
        )
    }

    suspend fun setTheme(theme: ThemeName) {
        context.dataStore.edit { it[THEME] = theme.name }
    }

    suspend fun setLanguage(language: String) {
        context.dataStore.edit { it[LANGUAGE] = language }
    }

    private companion object {
        val THEME = stringPreferencesKey("theme")
        val LANGUAGE = stringPreferencesKey("language")
    }
}
