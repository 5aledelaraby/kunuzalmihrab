package com.kunuzalmihrab.app.data

/**
 * Arabic as people type it, matched against Arabic as the Uthmani text carries it.
 *
 * The Quran's own text is fully vocalised and spells some words with a superscript alef (مِيثَٰق)
 * rather than a full one, so a search for "ميثاقكم" finds nothing if it is compared literally. This
 * folds both sides to one plain form: marks removed, alef forms unified, ة to ه, ى to ي, hamza
 * carriers to their seat, and the superscript alef turned back into an alef before the marks go.
 *
 * The bundled database ships the same fold as a column (ayah_search.norm), built by the same rules,
 * so a query and the text it is compared with are always reduced the same way.
 */
object ArabicSearch {

    private val marks = Regex("[\\u0610-\\u061A\\u064B-\\u065F\\u06D6-\\u06ED\\u0640\\u06DF\\u06E0-\\u06E4\\u06E7\\u06E8\\u06EA-\\u06ED]")

    fun normalize(input: String): String {
        if (input.isEmpty()) return ""
        var text = input
            .replace('\u0670', 'ا') // superscript alef: مِيثَٰق -> ميثاق
            .replace('\u06E5', 'و')
            .replace('\u06E6', 'ي')
        text = marks.replace(text, "")
        text = text
            .replace('أ', 'ا')
            .replace('إ', 'ا')
            .replace('آ', 'ا')
            .replace('ٱ', 'ا')
            .replace('ة', 'ه')
            .replace('ى', 'ي')
            .replace('ؤ', 'و')
            .replace('ئ', 'ي')
            .replace('ء', "")
        return text.replace(Regex("\\s+"), " ").trim()
    }
}
