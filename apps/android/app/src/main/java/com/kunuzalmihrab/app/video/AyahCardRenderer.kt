package com.kunuzalmihrab.app.video

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Typeface
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.res.ResourcesCompat
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AyahRow
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * كارت مشاركة الآية: one verse drawn as a still picture, 1080×1920, for a story or a post.
 *
 * It is the same picture as فيديو الآيات — the same ground, the same rings, the same gold — drawn by
 * the same painter at a larger frame, so a card and a clip of the same verse look like each other.
 * Nothing is uploaded: the picture is drawn on the phone and handed to whatever app he shares it with.
 */
object AyahCardRenderer {

    const val WIDTH = 1080
    const val HEIGHT = 1920

    fun render(context: Context, verse: AyahRow, surahName: String): File {
        val typeface = ResourcesCompat.getFont(context, R.font.amiri_quran_regular) ?: Typeface.SERIF
        val painter = AyahVideoPainter(
            verses = listOf(verse),
            surahName = surahName,
            quranTypeface = typeface,
            width = WIDTH,
            height = HEIGHT,
        )
        val bitmap = painter.draw(0, verse.ayah, 0, progress = false)
        val dir = File(context.filesDir, "cards").apply { mkdirs() }
        val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())
        val out = File(dir, "ayah-$stamp.png")
        out.outputStream().use { stream ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
        }
        painter.release()
        return out
    }

    /** The same file, also kept in the phone's pictures, so it survives the share sheet being closed. */
    fun saveToGallery(context: Context, file: File): Boolean = runCatching {
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, file.name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/png")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/KunuzAlMihrab")
            }
        }
        val uri = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
            ?: return false
        context.contentResolver.openOutputStream(uri)?.use { out ->
            file.inputStream().use { input -> input.copyTo(out) }
        }
        true
    }.getOrDefault(false)
}
