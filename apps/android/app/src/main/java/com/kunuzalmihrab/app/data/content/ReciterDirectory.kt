package com.kunuzalmihrab.app.data.content

import android.content.Context
import com.kunuzalmihrab.app.data.audio.Reciter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One riwayah a reciter has recorded, with his own server and the surahs that really exist on it. */
data class ReciterMoshaf(
    val rewaya: String,
    val server: String,
    val surahs: List<Int>,
)

/** A reciter from the owner's directory: his name, his letter, and what he has recorded. */
data class ReciterEntry(
    val id: Int,
    val name: String,
    val letter: String,
    val moshafs: List<ReciterMoshaf>,
) {
    val rewaya: String get() = moshafs.firstOrNull()?.rewaya.orEmpty()
    val surahCount: Int get() = moshafs.maxOfOrNull { it.surahs.size } ?: 0

    /** The player's own shape, so a reciter chosen here plays exactly like one from the player. */
    fun asReciter(index: Int = 0): Reciter? {
        val moshaf = moshafs.getOrNull(index) ?: return null
        return Reciter(
            id = id,
            nameAr = name,
            nameEn = "",
            riwayahAr = moshaf.rewaya,
            server = moshaf.server,
            surahs = moshaf.surahs,
        )
    }
}

/**
 * دليل القرّاء: ٢٤٧ قارئًا as the site lists them, with the surahs each one actually has. A tap here
 * plays a file that exists; nothing is assembled from a guessed file name.
 */
class ReciterDirectory(private val context: Context) {

    private var cache: List<ReciterEntry>? = null

    suspend fun all(): List<ReciterEntry> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("reciters")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val moshafs = row.getJSONArray("moshafs")
                ReciterEntry(
                    id = row.getInt("id"),
                    name = row.getString("name"),
                    letter = row.optString("letter"),
                    moshafs = (0 until moshafs.length()).map { position ->
                        val moshaf = moshafs.getJSONObject(position)
                        val surahs = moshaf.getJSONArray("surahs")
                        ReciterMoshaf(
                            rewaya = moshaf.getString("rewaya"),
                            server = moshaf.getString("server"),
                            surahs = (0 until surahs.length()).map { surahs.getInt(it) },
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun reciter(id: Int): ReciterEntry? = all().firstOrNull { it.id == id }

    private fun read(): String =
        context.assets.open("content/reciters.json").bufferedReader().use { it.readText() }
}
