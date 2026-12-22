package institute.castalia.atlas.player.sky

import org.json.JSONObject
import java.io.File
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

/** Reads the projector's exposed accelerometer sysfs node (Android's SensorManager has no sensors). */
data class ProjectorSensors(
    val x: Double,
    val y: Double,
    val z: Double,
    val reportedAngle: Double?,
    val offset: Double?,
    val type: Int?
) {
    /** Tilt of the projector's sensor Z axis away from vertical, in degrees. */
    val tiltFromVerticalDegrees: Double
        get() = Math.toDegrees(atan2(sqrt(x * x + y * y), abs(z)))

    /** Approximate elevation of the lens axis, assuming the sensor Z axis follows the projector body. */
    val pointingAltitudeDegrees: Double
        get() = (90.0 - tiltFromVerticalDegrees).coerceIn(0.0, 90.0)

    fun toJson(): JSONObject = JSONObject()
        .put("available", true)
        .put("device", "STK83xx accelerometer")
        .put("xyz", "${x.toInt()},${y.toInt()},${z.toInt()}")
        .put("reportedAngle", reportedAngle ?: JSONObject.NULL)
        .put("offset", offset ?: JSONObject.NULL)
        .put("type", type ?: JSONObject.NULL)
        .put("tiltFromVerticalDegrees", tiltFromVerticalDegrees)
        .put("pointingAltitudeDegrees", pointingAltitudeDegrees)

    companion object {
        private const val XYZ = "/sys/devices/platform/prj343x/xyz_data"
        private const val ANGLE = "/sys/devices/platform/prj343x/sensor_angle"
        private const val OFFSET = "/sys/devices/platform/prj343x/sensor_offset"
        private const val TYPE = "/sys/devices/platform/prj343x/sensor_type"

        fun read(): ProjectorSensors? {
            return try {
                val axes = File(XYZ).readText().trim().split(',').map { it.trim().toDouble() }
                if (axes.size != 3) return null
                ProjectorSensors(
                    x = axes[0],
                    y = axes[1],
                    z = axes[2],
                    reportedAngle = File(ANGLE).readText().trim().toDoubleOrNull(),
                    offset = File(OFFSET).readText().trim().toDoubleOrNull(),
                    type = File(TYPE).readText().trim().toIntOrNull()
                )
            } catch (_: Exception) {
                null
            }
        }

        fun unavailableJson(): JSONObject = JSONObject()
            .put("available", false)
            .put("device", "STK83xx accelerometer")
    }
}
