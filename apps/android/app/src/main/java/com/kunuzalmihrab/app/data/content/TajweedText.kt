package com.kunuzalmihrab.app.data.content

import android.content.Context
import java.util.zip.GZIPInputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One run of letters and the rule it carries, or no rule at all. */
data class TajweedSpan(val text: String, val rule: String)

/**
 * المصحف الملوّن: the same text his reader colours, from Quran Foundation's own tajweed markup. The rules
 * are theirs and the colours are his; the app only draws them.
 */
class TajweedText(private val context: Context) {

    private var cache: Map<String, List<TajweedSpan>>? = null

    suspend fun spans(surah: Int, ayah: Int): List<TajweedSpan> = withContext(Dispatchers.IO) {
        val all = cache ?: runCatching {
            val stream = GZIPInputStream(context.assets.open("content/quran_tajweed.json.gz"))
            val body = stream.bufferedReader().use { it.readText() }
            val verses = JSONObject(body).getJSONObject("verses")
            verses.keys().asSequence().associateWith { key -> parse(verses.getString(key)) }
        }.getOrDefault(emptyMap()).also { cache = it }
        all["$surah:$ayah"].orEmpty()
    }

    /** `<tajweed class=ghunnah>نَّ</tajweed>` becomes a run with its rule; the rest is plain text. */
    private fun parse(markup: String): List<TajweedSpan> {
        val spans = mutableListOf<TajweedSpan>()
        var index = 0
        val open = Regex("<tajweed class=([a-z_]+)>")
        val close = "</tajweed>"
        while (index < markup.length) {
            val start = markup.indexOf("<tajweed", index)
            if (start < 0) {
                val rest = markup.substring(index)
                if (rest.isNotEmpty()) spans.add(TajweedSpan(rest, ""))
                break
            }
            if (start > index) spans.add(TajweedSpan(markup.substring(index, start), ""))
            val match = open.find(markup, start)
            if (match == null) {
                spans.add(TajweedSpan(markup.substring(start), ""))
                break
            }
            val textStart = match.range.last + 1
            val end = markup.indexOf(close, textStart)
            if (end < 0) {
                spans.add(TajweedSpan(markup.substring(textStart), match.groupValues[1]))
                break
            }
            spans.add(TajweedSpan(markup.substring(textStart, end), match.groupValues[1]))
            index = end + close.length
        }
        // Quran Foundation's markup also carries its own verse-number span and, in places, other tags.
        // They are dropped here: the app draws its own number, and a tag left in the text would be
        // read out as letters.
        return spans
            .map { span -> span.copy(text = span.text.replace(Regex("<[^>]*>"), "")) }
            .filter { span -> span.text.isNotEmpty() }
    }

    companion object {
        /** His palette, class by class, as his own stylesheet draws it. */
        fun colour(rule: String, fallback: Int): Int = when (rule) {
            "ham_wasl", "slnt", "laam_shamsiyah", "idgham_wo_ghunnah", "idgham_mutajanisayn",
            "idgham_mutaqaribayn", "c_silent" -> 0xFFA0A4AB.toInt()
            "madda_normal", "c_madd2" -> 0xFFC39A2B.toInt()
            "madda_permissible", "c_munfasil" -> 0xFFEA8031.toInt()
            "madda_obligatory", "c_muttasil" -> 0xFFDF3129.toInt()
            "madda_necessary", "c_lazim" -> 0xFF9C1C17.toInt()
            "ghunnah", "ikhafa", "ikhafa_shafawi", "idgham_ghunnah", "idgham_shafawi", "iqlab",
            "c_ghunnah" -> 0xFF3A9C2E.toInt()
            "qalaqah", "qalqalah", "c_qalqalah" -> 0xFF3797E4.toInt()
            else -> fallback
        }

        val legend: List<Pair<String, Int>> = listOf(
            "غنة وإخفاء وإقلاب" to 0xFF3A9C2E.toInt(),
            "مدّ طبيعي" to 0xFFC39A2B.toInt(),
            "مدّ منفصل" to 0xFFEA8031.toInt(),
            "مدّ متصل" to 0xFFDF3129.toInt(),
            "مدّ لازم" to 0xFF9C1C17.toInt(),
            "قلقلة" to 0xFF3797E4.toInt(),
            "حرف لا يُنطق" to 0xFFA0A4AB.toInt(),
        )
    }
}
