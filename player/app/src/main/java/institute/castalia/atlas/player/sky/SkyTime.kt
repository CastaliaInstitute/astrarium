package institute.castalia.atlas.player.sky

import android.os.SystemClock
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/** One accelerated astronomical clock shared by the Earth-sky and 3D renderers. */
object SkyTime {
    private val utc = TimeZone.getTimeZone("UTC")
    private val lock = Any()
    // Measure warp duration monotonically so wall-clock/NTP changes cannot jump
    // the simulated sky epoch while it is running.
    private var realAnchorElapsedMs = SystemClock.elapsedRealtime()
    private var simulationAnchorMs = System.currentTimeMillis()
    private var rate = 1.0

    fun setYear(astronomicalYear: Int): Long = synchronized(lock) {
        require(astronomicalYear in MIN_YEAR..MAX_YEAR)
        val elapsedNow = SystemClock.elapsedRealtime()
        val now = nowLocked(elapsedNow)
        val calendar = calendarAt(now)
        if (calendarYear(calendar) != astronomicalYear) {
            val month = calendar.get(Calendar.MONTH)
            val day = calendar.get(Calendar.DAY_OF_MONTH)
            // Avoid lenient Calendar rollover (Feb 29 -> Mar 1) when the target
            // year cannot represent the current month/day combination.
            calendar.set(Calendar.DAY_OF_MONTH, 1)
            setYear(calendar, astronomicalYear)
            calendar.set(Calendar.MONTH, month)
            calendar.set(Calendar.DAY_OF_MONTH, minOf(day, calendar.getActualMaximum(Calendar.DAY_OF_MONTH)))
            reanchor(calendar.timeInMillis, elapsedNow)
        } else {
            reanchor(now, elapsedNow)
        }
        rate = 0.0
        simulationAnchorMs
    }

    fun setInstant(epochMs: Long): Long = synchronized(lock) {
        val clamped = epochMs.coerceIn(minEpochMs(), maxEpochMs())
        reanchor(clamped, SystemClock.elapsedRealtime())
        rate = 0.0
        clamped
    }

    fun setRate(newRate: Double) = synchronized(lock) {
        val realNow = SystemClock.elapsedRealtime()
        val current = nowLocked(realNow)
        simulationAnchorMs = current
        realAnchorElapsedMs = realNow
        rate = when {
            !newRate.isFinite() -> 1.0
            else -> newRate.coerceIn(-1000.0, 1000.0)
        }
    }

    fun nowMillis(): Long = synchronized(lock) { nowLocked(SystemClock.elapsedRealtime()) }

    fun rate(): Double = synchronized(lock) { rate }

    fun calendar(): Calendar = calendarAt(nowMillis())

    /** Astronomical decimal year, including the selected month, day, and time. */
    fun decimalYear(): Double = decimalYearAt(nowMillis())

    /** Astronomical decimal year at an exact simulated UTC instant. */
    fun decimalYearAt(epochMs: Long): Double {
        val cal = calendarAt(epochMs)
        val y = calendarYear(cal)
        val start = calendarAtYear(y, cal.timeZone).timeInMillis
        val next = calendarAtYear(y + 1, cal.timeZone).timeInMillis
        val duration = (next - start).toDouble()
        return y + ((cal.timeInMillis - start) / duration).coerceIn(0.0, 1.0)
    }

    fun calendarYear(): Int = calendarYear(calendar())

    private fun nowLocked(realNow: Long): Long {
        val delta = ((realNow - realAnchorElapsedMs).toDouble() * rate).toLong()
        val candidate = if (delta > 0 && simulationAnchorMs > Long.MAX_VALUE - delta) Long.MAX_VALUE
            else if (delta < 0 && simulationAnchorMs < Long.MIN_VALUE - delta) Long.MIN_VALUE
            else simulationAnchorMs + delta
        val clamped = candidate.coerceIn(minEpochMs(), maxEpochMs())
        if (clamped != candidate) reanchor(clamped, realNow)
        return clamped
    }

    private fun reanchor(simMs: Long, realElapsedMs: Long) {
        simulationAnchorMs = simMs
        realAnchorElapsedMs = realElapsedMs
    }

    private fun calendarAt(epochMs: Long): GregorianCalendar =
        GregorianCalendar(utc).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = epochMs
        }

    private fun calendarAtYear(year: Int, zone: TimeZone): GregorianCalendar =
        GregorianCalendar(zone).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            clear()
            set(Calendar.ERA, if (year <= 0) GregorianCalendar.BC else GregorianCalendar.AD)
            set(Calendar.YEAR, if (year <= 0) 1 - year else year)
            set(Calendar.MONTH, Calendar.JANUARY)
            set(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 0)
        }

    private fun setYear(calendar: Calendar, astronomicalYear: Int) {
        if (astronomicalYear <= 0) {
            calendar.set(Calendar.ERA, GregorianCalendar.BC)
            calendar.set(Calendar.YEAR, 1 - astronomicalYear)
        } else {
            calendar.set(Calendar.ERA, GregorianCalendar.AD)
            calendar.set(Calendar.YEAR, astronomicalYear)
        }
    }

    private fun calendarYear(calendar: Calendar): Int =
        if (calendar.get(Calendar.ERA) == GregorianCalendar.BC) 1 - calendar.get(Calendar.YEAR)
        else calendar.get(Calendar.YEAR)

    private fun minEpochMs(): Long = calendarAtYear(MIN_YEAR, utc).timeInMillis
    private fun maxEpochMs(): Long = calendarAtYear(MAX_YEAR + 1, utc).timeInMillis - 1L

    const val MIN_YEAR = -3000
    const val MAX_YEAR = 3000
}
