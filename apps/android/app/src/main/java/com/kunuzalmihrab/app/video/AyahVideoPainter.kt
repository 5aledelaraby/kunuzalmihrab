package com.kunuzalmihrab.app.video

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import com.kunuzalmihrab.app.data.AyahRow
import kotlin.math.min

/**
 * Draws one frame of فيديو الآيات: the verses on his مِحراب ground, the verse being recited in gold,
 * and the surah and verse line under them. The site draws the same frame on a canvas in the browser;
 * this is the same picture drawn on the phone, at 720×1280 as the site's portrait shape.
 */
class AyahVideoPainter(
    private val verses: List<AyahRow>,
    private val surahName: String,
    private val quranTypeface: Typeface,
    val width: Int = 720,
    val height: Int = 1280,
) {
    // The picture is designed at 720×1280; a bigger frame (the share card is 1080×1920) scales every
    // measure with it, so the words keep the same weight against the frame at any size.
    private val s = width / 720f

    private val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    private val canvas = Canvas(bitmap)

    private val body = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = quranTypeface
        textAlign = Paint.Align.CENTER
        textSize = 44f * s
    }
    private val current = Paint(body).apply { color = Color.parseColor("#E6C77D") }
    private val quiet = Paint(body).apply { color = Color.parseColor("#F3EDE1") }
    private val reference = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#E6C77D")
        textAlign = Paint.Align.CENTER
        textSize = 26f * s
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
    }
    private val note = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#B9C7BF")
        textAlign = Paint.Align.CENTER
        textSize = 20f * s
    }

    // One line per verse: a verse is short enough to read, and a wrapped paragraph would make the
    // highlight jump between lines for no reason.
    private val lines: List<List<String>> = verses.map { verse ->
        wrap(verse.uthmani)
    }

    private fun wrap(text: String): List<String> {
        val words = text.split(' ').filter { it.isNotBlank() }
        val out = mutableListOf<String>()
        var line = StringBuilder()
        for (word in words) {
            val candidate = if (line.isEmpty()) word else "$line $word"
            if (body.measureText(candidate) <= width - 120f * s || line.isEmpty()) {
                line = StringBuilder(candidate)
            } else {
                out.add(line.toString())
                line = StringBuilder(word)
            }
        }
        if (line.isNotEmpty()) out.add(line.toString())
        return out
    }

    /** The ground: his emerald with the gold ring the app uses everywhere, drawn once per frame. */
    private fun ground() {
        canvas.drawRect(
            0f,
            0f,
            width.toFloat(),
            height.toFloat(),
            Paint().apply {
                shader = LinearGradient(
                    0f,
                    0f,
                    0f,
                    height.toFloat(),
                    Color.parseColor("#0B3B34"),
                    Color.parseColor("#06231F"),
                    Shader.TileMode.CLAMP,
                )
            },
        )
        val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 2f
            color = Color.parseColor("#4DE6C77D")
        }
        // The rings sit behind the verses, and the verse block is centred inside them, so nothing
        // in the frame is an empty panel: the picture is the words and the ground they stand on.
        canvas.drawCircle(width / 2f, height * 0.40f, width * 0.44f, ring)
        canvas.drawCircle(width / 2f, height * 0.40f, width * 0.32f, ring)
    }

    /**
     * One frame at [elapsedMs] into the clip. [activeAyah] is the verse being recited, or 0 when the
     * sound has not reached one yet.
     */
    fun draw(elapsedMs: Long, activeAyah: Int, totalMs: Long, progress: Boolean = true): Bitmap {
        ground()
        // A band of light crossing the frame and a slow push-in on the words. A clip that only moves
        // a highlight from verse to verse reads as a picture with a cursor on it; the travelling
        // light is what makes a shared clip read as a clip.
        val push = 1f + 0.05f * (elapsedMs.toFloat() / totalMs.coerceAtLeast(1L).toFloat()).coerceIn(0f, 1f)
        val phase = (elapsedMs % 4_200L).toFloat() / 4_200f
        val bandX = (-0.3f + 1.6f * phase) * width
        canvas.drawRect(
            0f,
            0f,
            width.toFloat(),
            height.toFloat(),
            Paint().apply {
                shader = LinearGradient(
                    bandX - width * 0.30f, 0f,
                    bandX + width * 0.30f, height * 0.55f,
                    intArrayOf(Color.TRANSPARENT, Color.parseColor("#2EE6C77D"), Color.TRANSPARENT),
                    floatArrayOf(0f, 0.5f, 1f),
                    Shader.TileMode.CLAMP,
                )
            },
        )
        canvas.save()
        canvas.scale(push, push, width / 2f, height * 0.40f)
        // The verse block is measured first, then placed so its middle sits on the rings' centre.
        val blockHeight = lines.fold(0f) { total, block -> total + block.size * 62f * s + 26f * s }
        var y = (height * 0.40f - blockHeight / 2f + 48f * s).coerceAtLeast(140f * s)
        verses.forEachIndexed { index, verse ->
            val isActive = verse.ayah == activeAyah
            val paint = if (isActive) current else quiet
            if (isActive) {
                // A gold halo breathing behind the verse being recited, so the eye is led even in a
                // clip watched with the sound off.
                val pulse = 0.5f + 0.5f * kotlin.math.sin(elapsedMs / 300.0).toFloat()
                val glowCentre = y + lines[index].size * 62f * s / 2f
                val radius = width * 0.42f
                canvas.drawCircle(
                    width / 2f,
                    glowCentre,
                    radius,
                    Paint(Paint.ANTI_ALIAS_FLAG).apply {
                        shader = RadialGradient(
                            width / 2f,
                            glowCentre,
                            radius,
                            Color.argb((255 * (0.10f + 0.18f * pulse)).toInt(), 0xE6, 0xC7, 0x7D),
                            Color.TRANSPARENT,
                            Shader.TileMode.CLAMP,
                        )
                    },
                )
            }
            lines[index].forEach { line ->
                canvas.drawText(line, width / 2f, y, paint)
                y += 62f * s
            }
            y += 26f * s
        }
        canvas.restore()
        // The caption follows the verse being recited, and names the whole span on the second line,
        // so a clip shared without sound still says what it holds.
        val shown = if (activeAyah > 0) activeAyah else verses.first().ayah
        val span = if (verses.size > 1) {
            "الآيات ${arabic(verses.first().ayah)}–${arabic(verses.last().ayah)}"
        } else {
            "الآية ${arabic(verses.first().ayah)}"
        }
        canvas.drawText(
            "سورة $surahName — الآية ${arabic(shown)}",
            width / 2f,
            height - 104f * s,
            reference,
        )
        canvas.drawText(
            span,
            width / 2f,
            height - 66f * s,
            note,
        )
        canvas.drawText(
            "كنوز المحراب · فيديو الآيات",
            width / 2f,
            height - 30f * s,
            note,
        )
        // The clip's own progress: a hairline that fills as the recitation goes, so a shared clip shows
        // where it has got to even with the sound off.
        if (progress) {
            val fraction = if (totalMs > 0) (elapsedMs.toFloat() / totalMs).coerceIn(0f, 1f) else 0f
            canvas.drawRect(0f, height - 6f * s, width * fraction, height.toFloat(), Paint().apply {
                color = Color.parseColor("#E6C77D")
            })
        }
        return bitmap
    }

    private fun arabic(value: Int): String =
        value.toString().map { digit -> ('\u0660' + (digit - '0')) }.joinToString("")

    /** The verse being recited at [elapsedMs], given each verse's window in the surah's file. */
    fun activeAyah(elapsedMs: Long, windows: List<Pair<Int, LongRange>>): Int =
        windows.firstOrNull { elapsedMs in it.second }?.first ?: 0

    fun release() {
        if (!bitmap.isRecycled) bitmap.recycle()
    }

    companion object {
        fun clamp(bitmap: Bitmap, width: Int, height: Int): Bitmap =
            if (bitmap.width == width && bitmap.height == height) bitmap
            else Bitmap.createScaledBitmap(bitmap, width, height, true).also { min(it.width, it.height) }
    }
}
