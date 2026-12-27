package com.kunuzalmihrab.app.prayer

import java.io.File
import kotlin.math.abs
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Checks the on-device calculation against the adhan library the site's prayer page uses.
 *
 * The fixture was produced by running adhan itself for ten cities, twice a month through a whole
 * year, and recording the UTC instant of each prayer. A disagreement of more than a minute would
 * mean someone praying to a time this app invented, so the tolerance is one minute and nothing
 * looser. It is a tab-separated file rather than JSON on purpose: the android.jar that unit tests
 * run against has a stubbed org.json, and a test that cannot read its own fixture proves nothing.
 */
class PrayerTimesTest {

    @Test
    fun agreesWithTheReferenceWithinAMinute() {
        val fixture = File("src/test/resources/prayer-matrix.tsv")
        assertTrue("the reference fixture is missing at ${fixture.absolutePath}", fixture.exists())
        var checked = 0
        val failures = StringBuilder()
        fixture.readLines()
            .filter { it.isNotBlank() && !it.startsWith("#") }
            .forEach { line ->
                val cells = line.split("\t")
                val method = PrayerMethod.valueOf(cells[1])
                val (year, month, day) = cells[2].split("-").map { it.toInt() }
                val times = PrayerCalculator.times(
                    latitude = cells[9].toDouble(),
                    longitude = cells[10].toDouble(),
                    year = year, month = month, day = day,
                    method = method,
                )
                val actual = listOf(
                    "fajr" to times.fajr, "sunrise" to times.sunrise, "dhuhr" to times.dhuhr,
                    "asr" to times.asr, "maghrib" to times.maghrib, "isha" to times.isha,
                )
                val expected = cells.subList(3, 9).map { java.time.Instant.parse(it).toEpochMilli() }
                actual.forEachIndexed { index, (name, value) ->
                    checked += 1
                    val drift = abs(value - expected[index])
                    if (drift > 60_000) {
                        failures.append("${cells[0]} ${cells[2]} $name: ${drift / 1000}s off\n")
                    }
                }
            }
        assertTrue("checked $checked times", checked > 100)
        assertTrue("prayer times disagree with the reference:\n$failures", failures.isEmpty())
    }
}
