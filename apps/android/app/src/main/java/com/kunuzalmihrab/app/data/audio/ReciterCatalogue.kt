package com.kunuzalmihrab.app.data.audio

import android.content.Context
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray

/** One of the ten reciters, as his own catalogue describes them. */
data class Reciter(
    val id: Int,
    val nameAr: String,
    val nameEn: String,
    val riwayahAr: String,
    val server: String,
    val surahs: List<Int>,
) {
    /** MP3Quran lays a recitation out as one file per surah, numbered with three digits. */
    fun urlFor(surah: Int): String = server + String.format(Locale.US, "%03d.mp3", surah)
}

/** The catalogue ships in the APK: ten reciters, one file, read once. */
/** مشاري العفاسي: the voice the app opens with, as he asked. */
const val PREFERRED_RECITER_ID = 123

fun List<Reciter>.preferredReciter(): Reciter? =
    firstOrNull { it.id == PREFERRED_RECITER_ID } ?: firstOrNull()

class ReciterCatalogue(private val context: Context) {

    private var loaded: List<Reciter>? = null

    suspend fun reciters(): List<Reciter> = withContext(Dispatchers.IO) {
        loaded ?: runCatching {
            val body = context.assets.open("audio/reciters.json").bufferedReader().use { it.readText() }
            val array = JSONArray(body)
            (0 until array.length()).map { index ->
                val row = array.getJSONObject(index)
                val surahs = row.optJSONArray("surahs") ?: JSONArray()
                Reciter(
                    id = row.getInt("id"),
                    nameAr = row.getString("nameAr"),
                    nameEn = row.optString("nameEn"),
                    riwayahAr = row.optString("riwayahAr"),
                    server = row.getString("server"),
                    surahs = (0 until surahs.length()).map { surahs.getInt(it) },
                )
            }
        }.getOrDefault(emptyList()).also { loaded = it }
    }

    suspend fun reciter(id: Int): Reciter? = reciters().firstOrNull { it.id == id }
}
