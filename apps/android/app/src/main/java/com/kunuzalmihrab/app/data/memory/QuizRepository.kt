package com.kunuzalmihrab.app.data.memory

import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.QuranStore
import com.kunuzalmihrab.app.data.SurahRow
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.random.Random

/** One question, with its options already shuffled and the index of the right one. */
data class QuizQuestion(
    val kind: String,
    val prompt: String,
    val options: List<String>,
    val correct: Int,
    val reference: String,
    val ayahText: String?,
)

/**
 * اختبر حفظك. Every question is built from the bundled Quran itself, so there is no hand-written
 * question bank to fall out of date and no answer that was not in the text: the wrong options are
 * other real ayat, and the right one is the text itself.
 */
class QuizRepository(private val store: QuranStore) {

    suspend fun question(kind: String): QuizQuestion? = withContext(Dispatchers.IO) {
        runCatching {
            when (kind) {
                "surah" -> whichSurah()
                "next" -> nextAyah()
                else -> completeAyah()
            }
        }.onFailure { Log.e("mihrab.quiz", "question($kind) failed", it) }.getOrNull()
    }

    private fun surahs(): List<SurahRow> = store.surahs()

    /** Which surah is this ayah from? */
    private fun whichSurah(): QuizQuestion? {
        val ayah = store.randomAyah(minWords = 4) ?: return null
        val all = surahs()
        val right = all.firstOrNull { it.number == ayah.surah } ?: return null
        val wrong = all.filter { it.number != right.number }.shuffled().take(3)
        if (wrong.size < 3) return null
        val options = (wrong + right).shuffled()
        return QuizQuestion(
            kind = "surah",
            prompt = "من أي سورة هذه الآية؟",
            options = options.map { it.nameArabic },
            correct = options.indexOfFirst { it.number == right.number },
            reference = "${right.nameArabic} · الآية ${ayah.ayah}",
            ayahText = ayah.uthmani,
        )
    }

    /** What comes after this ayah? */
    private fun nextAyah(): QuizQuestion? {
        val ayah = store.randomAyah(minWords = 4) ?: return null
        val count = store.ayahCount(ayah.surah)
        if (ayah.ayah >= count) return null
        val next = store.ayah(ayah.surah, ayah.ayah + 1) ?: return null
        val decoys = (1..4).mapNotNull {
            store.randomAyah(minWords = 3)?.takeIf { row -> row.uthmani != next.uthmani }
        }.distinctBy { it.uthmani }.take(3)
        if (decoys.size < 3) return null
        val options = (decoys.map { it.uthmani } + next.uthmani).shuffled()
        val name = surahs().firstOrNull { it.number == ayah.surah }?.nameArabic ?: "سورة ${ayah.surah}"
        return QuizQuestion(
            kind = "next",
            prompt = "ما الآية التي بعدها؟",
            options = options,
            correct = options.indexOf(next.uthmani),
            reference = "$name · الآية ${ayah.ayah + 1}",
            ayahText = ayah.uthmani,
        )
    }

    /** Complete the ayah: its first words are shown, its last words are the answer. */
    private fun completeAyah(): QuizQuestion? {
        val ayah = store.randomAyah(minWords = 8) ?: return null
        val words = ayah.uthmani.split(" ").filter { it.isNotBlank() }
        if (words.size < 7) return null
        val cut = words.size * 2 / 3
        val head = words.take(cut).joinToString(" ")
        val tail = words.drop(cut).joinToString(" ")
        val decoys = (1..6).mapNotNull { index ->
            store.randomAyah(minWords = 3)?.let { other ->
                val otherWords = other.uthmani.split(" ").filter { it.isNotBlank() }
                val otherTail = otherWords.drop(otherWords.size * 2 / 3).joinToString(" ")
                otherTail.takeIf { it.isNotBlank() && it != tail }
            }
        }.distinct().take(3)
        if (decoys.size < 3) return null
        val options = (decoys + tail).shuffled()
        val name = surahs().firstOrNull { it.number == ayah.surah }?.nameArabic ?: "سورة ${ayah.surah}"
        return QuizQuestion(
            kind = "complete",
            prompt = "أكمل الآية",
            options = options,
            correct = options.indexOf(tail),
            reference = "$name · الآية ${ayah.ayah}",
            ayahText = "$head …",
        )
    }

    /** The next question's kind, rotating so one round is not five of the same thing. */
    fun nextKind(previous: String?): String {
        val kinds = listOf("surah", "complete", "next")
        val index = kinds.indexOf(previous)
        return kinds[(index + 1 + Random.nextInt(kinds.size - 1)) % kinds.size]
    }
}
