package com.kunuzalmihrab.app.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The link rules, tested without a phone: a shortcut that lands on the wrong surah or a link that
 * silently does nothing are both failures a reader would notice, and neither needs Android to check.
 */
class LinksTest {

    @Test
    fun `a surah link carries its number and verse`() {
        assertEquals(
            MihrabTarget.Surah(2, 255),
            parseMihrabLink("mihrab://surah/2?ayah=255"),
        )
        assertEquals(MihrabTarget.Surah(114), parseMihrabLink("mihrab://surah/114"))
    }

    @Test
    fun `a surah outside the mushaf is refused`() {
        assertNull(parseMihrabLink("mihrab://surah/0"))
        assertNull(parseMihrabLink("mihrab://surah/115"))
        assertNull(parseMihrabLink("mihrab://surah/two"))
    }

    @Test
    fun `the places the shortcuts name`() {
        assertEquals(MihrabTarget.Place("quran"), parseMihrabLink("mihrab://quran"))
        assertEquals(MihrabTarget.Place("library"), parseMihrabLink("MIHRAB://Library/"))
        assertEquals(MihrabTarget.Place("home"), parseMihrabLink("mihrab://home"))
    }

    @Test
    fun `a book link keeps its slug`() {
        assertEquals(MihrabTarget.Book("al-ubudiyyah"), parseMihrabLink("mihrab://book/al-ubudiyyah"))
    }

    @Test
    fun `anything else opens nothing`() {
        assertNull(parseMihrabLink(null))
        assertNull(parseMihrabLink(""))
        assertNull(parseMihrabLink("https://kunuzalmihrab.com/ar/quran/2/255"))
        assertNull(parseMihrabLink("mihrab://book/"))
        assertNull(parseMihrabLink("mihrab://elsewhere"))
    }
}
