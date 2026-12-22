package institute.castalia.atlas.player.audio

import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.sin

/** Soft synthesized arpeggio; 600 ms loop is the same pulse used by FireworksView. */
class FireworksMusic {
    @Volatile private var playing = false
    private var track: AudioTrack? = null
    private var worker: Thread? = null

    @Synchronized fun start() {
        if (playing) return
        playing = true
        worker = thread(name = "astrarium-fireworks-music") {
            val sampleRate = 22050
            val frames = sampleRate * 3 / 5
            val samples = ShortArray(frames)
            val notes = intArrayOf(261, 329, 392, 523, 392, 329, 294, 440, 587, 440, 349, 523)
            for (i in samples.indices) {
                val t = i.toDouble() / sampleRate
                val noteIndex = ((t / 0.15).toInt() % notes.size)
                val local = t % 0.15
                val envelope = (1.0 - local / 0.15) * 0.28
                val fundamental = sin(2 * PI * notes[noteIndex] * t)
                val overtone = sin(2 * PI * notes[noteIndex] * 2 * t) * 0.24
                samples[i] = ((fundamental + overtone) * envelope * Short.MAX_VALUE).toInt().toShort()
            }
            try {
                val minBuffer = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
                val audio = AudioTrack(AudioManager.STREAM_MUSIC, sampleRate, AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, maxOf(minBuffer, frames * 2), AudioTrack.MODE_STREAM)
                track = audio
                audio.play()
                while (playing) audio.write(samples, 0, samples.size)
                audio.stop(); audio.release(); track = null
            } catch (_: Exception) { playing = false }
        }
    }

    @Synchronized fun stop() {
        playing = false
        runCatching { track?.pause(); track?.flush(); track?.stop(); track?.release() }
        track = null
        worker?.interrupt()
        worker = null
    }
}
