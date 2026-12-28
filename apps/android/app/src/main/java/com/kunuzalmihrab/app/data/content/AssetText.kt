package com.kunuzalmihrab.app.data.content

import android.content.Context
import android.util.Log
import java.io.InputStream
import java.util.zip.GZIPInputStream

/**
 * Reads one of the big text assets, whether the APK kept it gzipped or not.
 *
 * The files are stored in the repo as `name.txt.gz`, but AAPT unpacks a `.gz` asset at build time and
 * drops the suffix: inside the APK it is `name.txt` in plain text. Two screens asked for the `.gz`
 * name and got FileNotFoundException on the device while the same read worked in a unit test, which
 * is how صحيح البخاري opened at «٠ حديثاً» and the coloured mushaf drew no colours at all. So try
 * the plain name first, then the gzipped one, and say in the log which one answered.
 */
object AssetText {

    fun open(context: Context, base: String, tag: String): InputStream? {
        val assets = context.assets
        val plain = runCatching { assets.open("$base.txt") }.getOrNull()
        if (plain != null) {
            Log.i(tag, "asset $base.txt (plain)")
            return plain
        }
        val gzipped = runCatching { assets.open("$base.txt.gz") }.getOrNull()
        if (gzipped != null) {
            Log.i(tag, "asset $base.txt.gz (gzip)")
            return GZIPInputStream(gzipped)
        }
        Log.i(tag, "asset missing: $base.txt and $base.txt.gz")
        return null
    }
}
