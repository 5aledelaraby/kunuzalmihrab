package com.kunuzalmihrab.app.video

import android.graphics.Bitmap
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.util.Log
import java.io.File
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What the clip is made of: the verses, the reciter's file, and the span inside it to record. */
data class VideoRequest(
    val surahName: String,
    val verses: List<com.kunuzalmihrab.app.data.AyahRow>,
    val windows: List<Pair<Int, LongRange>>,
    val audioFile: File,
    val startMs: Long,
    val endMs: Long,
    val outFile: File,
)

/** One encoded sample, waiting for the other track so both can be written in time order. */
private class Sample(val data: ByteArray, val ptsUs: Long, val flags: Int)

/**
 * فيديو الآيات on the phone: the frames are drawn with Canvas, the video is encoded by the system's own
 * H.264 encoder, the reciter's MP3 is cut to the chosen verses and re-encoded to AAC, and MediaMuxer
 * writes the two tracks into one MP4. No third-party library: everything here is part of Android.
 *
 * It encodes offline rather than in real time, so a thirty-second clip does not take thirty seconds.
 */
class AyahVideoEncoder {

    private val width = 720
    private val height = 1280
    private val frameRate = 30
    private val videoBitrate = 4_000_000

    suspend fun render(
        request: VideoRequest,
        painter: AyahVideoPainter,
        onProgress: (Float) -> Unit,
        cancelled: () -> Boolean,
    ): File = withContext(Dispatchers.Default) {
        val totalMs = (request.endMs - request.startMs).coerceAtLeast(1000L)
        val videoSamples = mutableListOf<Sample>()
        val audioSamples = mutableListOf<Sample>()
        val muxer = MediaMuxer(request.outFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var videoTrack = -1
        var audioTrack = -1
        var muxerStarted = false
        var videoFormat: MediaFormat? = null
        var audioFormat: MediaFormat? = null

        fun drain(force: Boolean) {
            // Write whichever track is behind, so the muxer never holds more than a moment of both.
            while (true) {
                val v = videoSamples.firstOrNull()
                val a = audioSamples.firstOrNull()
                val takeVideo = when {
                    v == null -> false
                    a == null -> force
                    else -> v.ptsUs <= a.ptsUs
                }
                val takeAudio = when {
                    a == null -> false
                    v == null -> force
                    else -> a.ptsUs < v.ptsUs
                }
                if (!takeVideo && !takeAudio) return
                val video = v
                val audio = a
                if (takeVideo && video != null) {
                    videoSamples.removeAt(0)
                    if (muxerStarted) {
                        muxer.writeSampleData(
                            videoTrack,
                            ByteBuffer.wrap(video.data),
                            bufferInfo(video.ptsUs, video.flags, video.data.size),
                        )
                    }
                } else if (audio != null) {
                    audioSamples.removeAt(0)
                    if (muxerStarted) {
                        muxer.writeSampleData(
                            audioTrack,
                            ByteBuffer.wrap(audio.data),
                            bufferInfo(audio.ptsUs, audio.flags, audio.data.size),
                        )
                    }
                }
            }
        }

        try {
            // ---- the sound first: cut the reciter's file to the verses and re-encode it as AAC.
            val pcm = decodeWindow(request.audioFile, request.startMs, request.endMs)
            if (pcm.samples.isEmpty()) {
                throw IllegalStateException("no audio in the chosen span")
            }
            val aac = encodeAac(pcm.samples, pcm.sampleRate, pcm.channels) { sample, pts, flags ->
                audioSamples.add(Sample(sample, pts, flags))
            }
            aac?.let { audioFormat = it }
            onProgress(0.15f)

            // ---- then the picture, frame by frame, from the same painter the preview uses.
            val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
                setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
                setInteger(MediaFormat.KEY_BIT_RATE, videoBitrate)
                setInteger(MediaFormat.KEY_FRAME_RATE, frameRate)
                setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
            }
            val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
            encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            encoder.start()
            val info = MediaCodec.BufferInfo()
            val frames = ((totalMs * frameRate) / 1000L).toInt().coerceAtLeast(1)
            Log.i(
                "mihrab.video",
                "start ${request.outFile.name} ms=$totalMs frames=$frames ${width}x$height audio=${pcm.samples.size}",
            )

            for (frame in 0 until frames) {
                if (cancelled()) throw Cancelled()
                val elapsed = frame * 1000L / frameRate
                val bitmap = painter.draw(
                    elapsed,
                    painter.activeAyah(elapsed, request.windows),
                    totalMs,
                )
                val inputIndex = encoder.dequeueInputBuffer(20_000)
                if (inputIndex >= 0) {
                    val image = encoder.getInputImage(inputIndex)
                    if (image != null) {
                        fillYuv(image, bitmap)
                        encoder.queueInputBuffer(
                            inputIndex,
                            0,
                            image.width * image.height * 3 / 2,
                            frame * 1_000_000L / frameRate,
                            0,
                        )
                    }
                }
                while (true) {
                    val outIndex = encoder.dequeueOutputBuffer(info, 0)
                    if (outIndex == MediaCodec.INFO_TRY_AGAIN_LATER) break
                    if (outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        videoFormat = encoder.outputFormat
                    } else if (outIndex >= 0) {
                        val buffer = encoder.getOutputBuffer(outIndex) ?: continue
                        if (info.size > 0) {
                            val bytes = ByteArray(info.size)
                            buffer.position(info.offset)
                            buffer.get(bytes)
                            videoSamples.add(Sample(bytes, info.presentationTimeUs, info.flags))
                        }
                        encoder.releaseOutputBuffer(outIndex, false)
                    }
                }
                if (frame % 15 == 0) onProgress(0.15f + 0.80f * frame / frames)
                if (frame % 300 == 0) Log.i("mihrab.video", "frame $frame/$frames")
            }

            // Flush the encoder.
            val flushIndex = encoder.dequeueInputBuffer(20_000)
            if (flushIndex >= 0) {
                encoder.queueInputBuffer(flushIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            }
            while (true) {
                val outIndex = encoder.dequeueOutputBuffer(info, 20_000)
                if (outIndex == MediaCodec.INFO_TRY_AGAIN_LATER) continue
                if (outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    videoFormat = encoder.outputFormat
                    continue
                }
                if (outIndex < 0) continue
                val buffer = encoder.getOutputBuffer(outIndex) ?: continue
                if (info.size > 0) {
                    val bytes = ByteArray(info.size)
                    buffer.position(info.offset)
                    buffer.get(bytes)
                    videoSamples.add(Sample(bytes, info.presentationTimeUs, info.flags))
                }
                val eos = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
                encoder.releaseOutputBuffer(outIndex, false)
                if (eos) break
            }
            encoder.stop()
            encoder.release()

            // ---- both tracks into one file, in time order.
            val vf = videoFormat ?: throw IllegalStateException("the encoder produced no video format")
            videoTrack = muxer.addTrack(vf)
            audioTrack = audioFormat?.let { muxer.addTrack(it) } ?: -1
            muxer.start()
            muxerStarted = true
            drain(force = true)
            onProgress(1f)
            muxer.stop()
            Log.i(
                "mihrab.video",
                "rendered ${request.outFile.name} bytes=${request.outFile.length()} " +
                    "ms=${totalMs} frames=$frames video=${videoSamples.size} audio=${audioSamples.size} " +
                    "from=${request.verses.firstOrNull()?.ayah} to=${request.verses.lastOrNull()?.ayah}",
            )
            request.outFile
        } finally {
            if (muxerStarted) runCatching { muxer.stop() }
            runCatching { muxer.release() }
        }
    }

    class Cancelled : Exception("cancelled")

    private fun bufferInfo(ptsUs: Long, flags: Int, size: Int) = MediaCodec.BufferInfo().apply {
        set(0, size, ptsUs, flags)
    }

    /** The chosen span of the reciter's own file as 16-bit PCM, cut to the millisecond asked for. */
    private fun decodeWindow(file: File, startMs: Long, endMs: Long): Pcm {
        val extractor = MediaExtractor()
        extractor.setDataSource(file.absolutePath)
        var trackIndex = -1
        var format: MediaFormat? = null
        for (index in 0 until extractor.trackCount) {
            val candidate = extractor.getTrackFormat(index)
            val mime = candidate.getString(MediaFormat.KEY_MIME).orEmpty()
            if (mime.startsWith("audio/")) {
                trackIndex = index
                format = candidate
                break
            }
        }
        if (trackIndex < 0 || format == null) {
            extractor.release()
            throw IllegalStateException("no audio track in the reciter's file")
        }
        extractor.selectTrack(trackIndex)
        extractor.seekTo(startMs * 1000L, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
        val sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        val channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        val decoder = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
        decoder.configure(format, null, null, 0)
        decoder.start()

        val out = ByteArrayOutputStream()
        val info = MediaCodec.BufferInfo()
        var inputDone = false
        var outputDone = false
        var idle = 0
        val bytesPerFrame = 2 * channels
        while (!outputDone) {
            if (!inputDone) {
                val inIndex = decoder.dequeueInputBuffer(10_000)
                if (inIndex >= 0) {
                    val buffer = decoder.getInputBuffer(inIndex)!!
                    val size = extractor.readSampleData(buffer, 0)
                    if (size < 0) {
                        decoder.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                        inputDone = true
                    } else {
                        decoder.queueInputBuffer(inIndex, 0, size, extractor.sampleTime, 0)
                        extractor.advance()
                    }
                }
            }
            val outIndex = decoder.dequeueOutputBuffer(info, 10_000)
            if (outIndex >= 0) {
                val buffer = decoder.getOutputBuffer(outIndex)
                if (buffer != null && info.size > 0) {
                    val bufferStartMs = info.presentationTimeUs / 1000L
                    val frames = info.size / bytesPerFrame
                    val bufferEndMs = bufferStartMs + frames * 1000L / sampleRate
                    if (bufferEndMs > startMs && bufferStartMs < endMs) {
                        val fromFrame = (((startMs - bufferStartMs) * sampleRate) / 1000L).toInt().coerceIn(0, frames)
                        val toFrame = (((endMs - bufferStartMs) * sampleRate) / 1000L).toInt().coerceIn(fromFrame, frames)
                        val bytes = ByteArray((toFrame - fromFrame) * bytesPerFrame)
                        buffer.position(info.offset + fromFrame * bytesPerFrame)
                        buffer.get(bytes)
                        out.write(bytes)
                    }
                    if (bufferStartMs >= endMs) outputDone = true
                }
                decoder.releaseOutputBuffer(outIndex, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                idle = 0
            } else if (outIndex == MediaCodec.INFO_TRY_AGAIN_LATER) {
                // An empty poll after the last input is not the end of the sound: the decoder may still
                // be holding frames. It gives up only after a long quiet stretch.
                if (inputDone) {
                    idle += 1
                    if (idle > 400) outputDone = true
                }
            }
        }
        decoder.stop()
        decoder.release()
        extractor.release()
        return Pcm(out.toByteArray(), sampleRate, channels)
    }

    private class Pcm(val samples: ByteArray, val sampleRate: Int, val channels: Int)

    /** The cut PCM as AAC, so the MP4 carries one audio track every player understands. */
    private fun encodeAac(
        pcm: ByteArray,
        sampleRate: Int,
        channels: Int,
        sink: (ByteArray, Long, Int) -> Unit,
    ): MediaFormat? {
        val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sampleRate, channels).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, 128_000)
            setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
        }
        val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        encoder.start()
        val info = MediaCodec.BufferInfo()
        val bytesPerFrame = 2 * channels
        val chunkFrames = 1024
        var offset = 0
        var totalFrames = 0L
        var outputFormat: MediaFormat? = null

        fun drain() {
            while (true) {
                val outIndex = encoder.dequeueOutputBuffer(info, 0)
                if (outIndex == MediaCodec.INFO_TRY_AGAIN_LATER) return
                if (outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    outputFormat = encoder.outputFormat
                    continue
                }
                if (outIndex < 0) continue
                val buffer = encoder.getOutputBuffer(outIndex) ?: continue
                if (info.size > 0) {
                    val bytes = ByteArray(info.size)
                    buffer.position(info.offset)
                    buffer.get(bytes)
                    sink(bytes, info.presentationTimeUs, info.flags)
                }
                encoder.releaseOutputBuffer(outIndex, false)
            }
        }

        while (offset < pcm.size) {
            val inIndex = encoder.dequeueInputBuffer(20_000)
            if (inIndex < 0) {
                drain()
                continue
            }
            val buffer = encoder.getInputBuffer(inIndex)!!
            buffer.clear()
            val take = minOf(pcm.size - offset, chunkFrames * bytesPerFrame)
            buffer.put(pcm, offset, take)
            encoder.queueInputBuffer(inIndex, 0, take, totalFrames * 1_000_000L / sampleRate, 0)
            totalFrames += (take / bytesPerFrame).toLong()
            offset += take
            drain()
        }
        val flushIndex = encoder.dequeueInputBuffer(20_000)
        if (flushIndex >= 0) {
            encoder.queueInputBuffer(flushIndex, 0, 0, totalFrames * 1_000_000L / sampleRate, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
        }
        while (true) {
            val outIndex = encoder.dequeueOutputBuffer(info, 20_000)
            if (outIndex == MediaCodec.INFO_TRY_AGAIN_LATER) continue
            if (outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                outputFormat = encoder.outputFormat
                continue
            }
            if (outIndex < 0) continue
            val buffer = encoder.getOutputBuffer(outIndex) ?: continue
            if (info.size > 0) {
                val bytes = ByteArray(info.size)
                buffer.position(info.offset)
                buffer.get(bytes)
                sink(bytes, info.presentationTimeUs, info.flags)
            }
            val eos = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
            encoder.releaseOutputBuffer(outIndex, false)
            if (eos) break
        }
        encoder.stop()
        encoder.release()
        return outputFormat
    }

    /** The frame as the encoder's YUV plane layout expects it, whatever that layout is on this phone. */
    private fun fillYuv(image: android.media.Image, bitmap: Bitmap) {
        val w = image.width
        val h = image.height
        val pixels = IntArray(w * h)
        bitmap.getPixels(pixels, 0, w, 0, 0, w, h)
        val yPlane = image.planes[0]
        val uPlane = image.planes[1]
        val vPlane = image.planes[2]
        val yBuffer = yPlane.buffer
        val uBuffer = uPlane.buffer
        val vBuffer = vPlane.buffer
        for (row in 0 until h) {
            val rowStart = row * w
            val yRow = row * yPlane.rowStride
            for (col in 0 until w) {
                val c = pixels[rowStart + col]
                val r = (c shr 16) and 0xFF
                val g = (c shr 8) and 0xFF
                val b = c and 0xFF
                val y = ((66 * r + 129 * g + 25 * b + 128) shr 8) + 16
                yBuffer.put(yRow + col * yPlane.pixelStride, y.coerceIn(0, 255).toByte())
            }
        }
        for (row in 0 until h step 2) {
            val uvRow = (row / 2) * uPlane.rowStride
            for (col in 0 until w step 2) {
                var r = 0
                var g = 0
                var b = 0
                for (dy in 0..1) {
                    val r0 = (row + dy).coerceAtMost(h - 1) * w
                    for (dx in 0..1) {
                        val c = pixels[r0 + (col + dx).coerceAtMost(w - 1)]
                        r += (c shr 16) and 0xFF
                        g += (c shr 8) and 0xFF
                        b += c and 0xFF
                    }
                }
                r /= 4
                g /= 4
                b /= 4
                val u = (((-38 * r - 74 * g + 112 * b + 128) shr 8) + 128).coerceIn(0, 255)
                val v = (((112 * r - 94 * g - 18 * b + 128) shr 8) + 128).coerceIn(0, 255)
                val index = uvRow + (col / 2) * uPlane.pixelStride
                uBuffer.put(index, u.toByte())
                vBuffer.put((row / 2) * vPlane.rowStride + (col / 2) * vPlane.pixelStride, v.toByte())
            }
        }
    }
}
