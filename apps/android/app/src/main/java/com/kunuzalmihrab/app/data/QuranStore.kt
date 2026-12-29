package com.kunuzalmihrab.app.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import java.io.File

/** One surah's row in the bundled Quran database. */
data class SurahRow(
    val number: Int,
    val nameArabic: String,
    val nameSimple: String,
    val revelationPlace: String,
    val versesCount: Int,
    val pageStart: Int,
    val pageEnd: Int,
)

/** One ayah: the Uthmani text and its translation, as they were bundled. */
data class AyahRow(
    val surah: Int,
    val ayah: Int,
    val uthmani: String,
    val translation: String?,
)

/**
 * The Quran, its translation and tafsir al-Muyassar, shipped as a prepared and indexed SQLite file
 * in assets rather than as JSON parsed at runtime. The file is copied into the app's own storage on
 * first use (and again when its version changes) and then opened read-only, so a query is a lookup
 * and not a parse. User data never lives here: bookmarks, positions and marks stay in Room.
 */
class QuranStore(private val context: Context) {

    private val database: SQLiteDatabase by lazy { openWithRecovery() }

    /**
     * A copy interrupted by a full disk, or a file damaged on the way, must not crash the app on
     * open. One retry from assets, then the error is reported to the caller as a failed read.
     */
    private fun openWithRecovery(): SQLiteDatabase {
        return try {
            openBundledDatabase()
        } catch (first: Exception) {
            runCatching {
                File(context.filesDir, "quran.db").delete()
                File(context.filesDir, "quran.db.version").delete()
            }
            try {
                openBundledDatabase()
            } catch (second: Exception) {
                throw IllegalStateException("The bundled Quran database could not be opened", second)
            }
        }
    }

    fun surahs(): List<SurahRow> =
        database.rawQuery(
            "SELECT number, nameArabic, nameSimple, revelationPlace, versesCount, pageStart, pageEnd FROM surahs ORDER BY number",
            null,
        ).use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(
                        SurahRow(
                            number = cursor.getInt(0),
                            nameArabic = cursor.getString(1),
                            nameSimple = cursor.getString(2).orEmpty(),
                            revelationPlace = cursor.getString(3).orEmpty(),
                            versesCount = cursor.getInt(4),
                            pageStart = cursor.getInt(5),
                            pageEnd = cursor.getInt(6),
                        ),
                    )
                }
            }
        }

    fun surah(number: Int): SurahRow? =
        database.rawQuery(
            "SELECT number, nameArabic, nameSimple, revelationPlace, versesCount, pageStart, pageEnd FROM surahs WHERE number = ?",
            arrayOf(number.toString()),
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            SurahRow(
                number = cursor.getInt(0),
                nameArabic = cursor.getString(1),
                nameSimple = cursor.getString(2).orEmpty(),
                revelationPlace = cursor.getString(3).orEmpty(),
                versesCount = cursor.getInt(4),
                pageStart = cursor.getInt(5),
                pageEnd = cursor.getInt(6),
            )
        }

    fun ayahs(surah: Int): List<AyahRow> =
        database.rawQuery(
            "SELECT surah, ayah, uthmani, translation FROM ayahs WHERE surah = ? ORDER BY ayah",
            arrayOf(surah.toString()),
        ).use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(
                        AyahRow(
                            surah = cursor.getInt(0),
                            ayah = cursor.getInt(1),
                            uthmani = cursor.getString(2),
                            translation = cursor.getString(3),
                        ),
                    )
                }
            }
        }

    /**
     * Ayahs whose text contains [query] once both are folded by [ArabicSearch]. The folded text is a
     * column of the bundled file, so this is one scan of 6,236 short rows and not a parse.
     */
    fun searchAyahs(query: String, limit: Int = 40): List<AyahRow> {
        val folded = ArabicSearch.normalize(query)
        if (folded.isEmpty()) return emptyList()
        return database.rawQuery(
            "SELECT a.surah, a.ayah, a.uthmani, a.translation FROM ayah_search s " +
                "JOIN ayahs a ON a.surah = s.surah AND a.ayah = s.ayah " +
                "WHERE s.norm LIKE ? ORDER BY a.surah, a.ayah LIMIT ?",
            arrayOf("%$folded%", limit.toString()),
        ).use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(AyahRow(cursor.getInt(0), cursor.getInt(1), cursor.getString(2), cursor.getString(3)))
                }
            }
        }
    }

    /**
     * Ayahs whose English translation contains [query]. His site carries the translation under the
     * verse, so a reader who remembers an English phrase should find it; the Arabic column cannot
     * answer that, which is why البحث في الترجمة is its own pass over the same 6,236 rows.
     */
    fun searchTranslations(query: String, limit: Int = 40): List<AyahRow> {
        val needle = query.trim()
        if (needle.length < 2) return emptyList()
        return database.rawQuery(
            "SELECT surah, ayah, uthmani, translation FROM ayahs " +
                "WHERE translation LIKE ? ORDER BY surah, ayah LIMIT ?",
            arrayOf("%$needle%", limit.toString()),
        ).use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(AyahRow(cursor.getInt(0), cursor.getInt(1), cursor.getString(2), cursor.getString(3)))
                }
            }
        }
    }

    /** One ayah by its address, for the quiz's "next verse" questions. */
    fun ayah(surah: Int, ayah: Int): AyahRow? =
        database.rawQuery(
            "SELECT surah, ayah, uthmani, translation FROM ayahs WHERE surah = ? AND ayah = ?",
            arrayOf(surah.toString(), ayah.toString()),
        ).use { cursor ->
            if (!cursor.moveToFirst()) null
            else AyahRow(cursor.getInt(0), cursor.getInt(1), cursor.getString(2), cursor.getString(3))
        }

    fun ayahCount(surah: Int): Int =
        database.rawQuery("SELECT versesCount FROM surahs WHERE number = ?", arrayOf(surah.toString()))
            .use { cursor -> if (cursor.moveToFirst()) cursor.getInt(0) else 0 }

    /**
     * A random ayah from the whole Quran, with a floor on its length so a question built from it has
     * something to hide. The database does the picking, so no row is favoured by a bug in the app.
     */
    fun randomAyah(minWords: Int = 6): AyahRow? =
        database.rawQuery(
            // The floor is inlined as a number: bound as a string, SQLite compares an INTEGER column
            // with TEXT and every row fails the test, which is why the quiz found no question at all.
            "SELECT surah, ayah, uthmani, translation FROM ayahs WHERE length(uthmani) > ${minWords * 4} " +
                "ORDER BY RANDOM() LIMIT 1",
            null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) null
            else AyahRow(cursor.getInt(0), cursor.getInt(1), cursor.getString(2), cursor.getString(3))
        }

    fun tafsir(surah: Int, ayah: Int): String? =
        database.rawQuery(
            "SELECT body FROM tafsir WHERE surah = ? AND ayah = ?",
            arrayOf(surah.toString(), ayah.toString()),
        ).use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }

    /**
     * Copies the bundled file out of assets the first time, and again whenever the bundle version
     * changes. A half-written copy leaves the stamp absent, so the next open copies it again.
     */
    private fun openBundledDatabase(): SQLiteDatabase {
        val target = File(context.filesDir, "quran.db")
        val stamp = File(context.filesDir, "quran.db.version")
        val current = runCatching { stamp.readText().trim() }.getOrDefault("")
        if (!target.exists() || current != BUNDLE_VERSION) {
            val temp = File(context.filesDir, "quran.db.tmp")
            try {
                context.assets.open("quran/quran.db").use { input ->
                    temp.outputStream().use { output -> input.copyTo(output) }
                }
            } catch (failure: Exception) {
                // A copy that ran out of space must not leave its half file filling the disk: the
                // next open starts from nothing rather than from a truncated database.
                temp.delete()
                throw failure
            }
            if (target.exists()) target.delete()
            if (!temp.renameTo(target)) {
                temp.copyTo(target, overwrite = true)
                temp.delete()
            }
            stamp.writeText(BUNDLE_VERSION)
        }
        return SQLiteDatabase.openDatabase(target.path, null, SQLiteDatabase.OPEN_READONLY)
    }

    private companion object {
        /** Bump this whenever quran.db in assets changes, so an installed app picks the new file up. */
        const val BUNDLE_VERSION = "2"
    }
}
