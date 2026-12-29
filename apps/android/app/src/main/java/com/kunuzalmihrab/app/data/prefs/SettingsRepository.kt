package com.kunuzalmihrab.app.data.prefs

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.doublePreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.kunuzalmihrab.app.ui.theme.ThemeName
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

/** What the person chose for the app itself, kept on the device. */
data class AppSettings(
    val theme: ThemeName = ThemeName.Light,
    val language: String = "ar",
    /** Whether the translation shows under each ayah. Remembered, because it is a reading habit. */
    // Off by default: his site's Arabic reader shows the Arabic only, and the toggle stays in the
    // reader's own bar for anyone who wants the English under the verse.
    val showTranslation: Boolean = false,
    /** Prayer reminders, off until they are asked for. */
    val prayerReminders: Boolean = false,
    /** How many minutes before the prayer the reminder arrives. */
    val prayerLeadMinutes: Int = 10,
    /** The calculation the person follows, as the site names them. */
    val prayerMethod: String = "MuslimWorldLeague",
    /** The place the times are worked out for, once the phone has told us where it is. */
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val placeName: String = "",
    /** Morning and evening adhkar, off until they are asked for. */
    val adhkarReminders: Boolean = false,
    /** إشعار آية اليوم, off until it is asked for. */
    val dailyVerse: Boolean = false,
)

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "mihrab_settings")

class SettingsRepository(private val context: Context) {

    val settings: Flow<AppSettings> = context.dataStore.data.map { prefs ->
        AppSettings(
            theme = prefs[THEME]?.let { name -> ThemeName.entries.firstOrNull { it.name == name } } ?: ThemeName.Light,
            language = prefs[LANGUAGE] ?: "ar",
            showTranslation = prefs[SHOW_TRANSLATION] ?: false,
            prayerReminders = prefs[PRAYER_REMINDERS] ?: false,
            prayerLeadMinutes = prefs[PRAYER_LEAD] ?: 10,
            prayerMethod = prefs[PRAYER_METHOD] ?: "MuslimWorldLeague",
            latitude = prefs[LATITUDE] ?: 0.0,
            longitude = prefs[LONGITUDE] ?: 0.0,
            placeName = prefs[PLACE] ?: "",
            adhkarReminders = prefs[ADHKAR] ?: false,
            dailyVerse = prefs[DAILY_VERSE] ?: false,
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

    /** The settings as they are now, for the places that cannot collect a flow (the boot receiver). */
    suspend fun current(): AppSettings = settings.first()

    suspend fun setPrayerReminders(on: Boolean) {
        context.dataStore.edit { it[PRAYER_REMINDERS] = on }
    }

    suspend fun setPrayerLead(minutes: Int) {
        context.dataStore.edit { it[PRAYER_LEAD] = minutes }
    }

    suspend fun setPrayerMethod(method: String) {
        context.dataStore.edit { it[PRAYER_METHOD] = method }
    }

    suspend fun setPlace(latitude: Double, longitude: Double, name: String) {
        context.dataStore.edit {
            it[LATITUDE] = latitude
            it[LONGITUDE] = longitude
            it[PLACE] = name
        }
    }

    suspend fun setAdhkarReminders(on: Boolean) {
        context.dataStore.edit { it[ADHKAR] = on }
    }

    suspend fun setDailyVerse(on: Boolean) {
        context.dataStore.edit { it[DAILY_VERSE] = on }
    }

    private companion object {
        const val PREFS = "mihrab_language"
        const val PREF_LANGUAGE = "language"
        val THEME = stringPreferencesKey("theme")
        val LANGUAGE = stringPreferencesKey("language")
        val SHOW_TRANSLATION = booleanPreferencesKey("show_translation")
        val PRAYER_REMINDERS = booleanPreferencesKey("prayer_reminders")
        val PRAYER_LEAD = intPreferencesKey("prayer_lead_minutes")
        val PRAYER_METHOD = stringPreferencesKey("prayer_method")
        val LATITUDE = doublePreferencesKey("latitude")
        val LONGITUDE = doublePreferencesKey("longitude")
        val PLACE = stringPreferencesKey("place_name")
        val ADHKAR = booleanPreferencesKey("adhkar_reminders")
        val DAILY_VERSE = booleanPreferencesKey("daily_verse")
    }
}
