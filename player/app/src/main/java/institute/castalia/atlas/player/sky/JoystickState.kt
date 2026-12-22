package institute.castalia.atlas.player.sky

import org.json.JSONObject

/** Latest physical joystick axes, exposed to the local dashboard for live feedback. */
object JoystickState {
    @Volatile private var name = ""
    @Volatile private var x = 0f
    @Volatile private var y = 0f
    @Volatile private var throttle = 0f
    @Volatile private var lastMotionAt = 0L
    @Volatile private var attached = false
    @Volatile private var remote = false
    @Volatile private var remoteAxes = emptyList<Float>()
    @Volatile private var remoteButtons = emptyList<Float>()

    fun attach(deviceName: String) {
        name = deviceName
        attached = true
    }

    fun detach() {
        attached = false
        remote = false
        remoteAxes = emptyList()
        remoteButtons = emptyList()
        name = ""
        x = 0f
        y = 0f
        throttle = 0f
        lastMotionAt = 0L
    }

    fun update(deviceName: String, horizontal: Float, vertical: Float, throttlePosition: Float? = null) {
        name = deviceName
        attached = true
        x = horizontal.coerceIn(-1f, 1f)
        y = vertical.coerceIn(-1f, 1f)
        if (throttlePosition != null) throttle = throttlePosition.coerceIn(0f, 1f)
        lastMotionAt = System.currentTimeMillis()
        remote = false
    }

    /** Accepts axes from a paired phone dashboard over the projector's local HTTP API. */
    fun updateRemote(horizontal: Float, vertical: Float, throttlePosition: Float?) {
        updateRemote(horizontal, vertical, throttlePosition, "Phone Bluetooth joystick", emptyList(), emptyList())
    }

    fun updateRemote(horizontal: Float, vertical: Float, throttlePosition: Float?, deviceName: String, axes: List<Float>, buttons: List<Float>) {
        name = deviceName.take(120).ifBlank { "Phone Bluetooth gamepad" }
        attached = true
        remote = true
        remoteAxes = axes.take(32).map { it.coerceIn(-1f, 1f) }
        remoteButtons = buttons.take(64).map { it.coerceIn(0f, 1f) }
        x = horizontal.coerceIn(-1f, 1f)
        y = vertical.coerceIn(-1f, 1f)
        if (throttlePosition != null) throttle = throttlePosition.coerceIn(0f, 1f)
        lastMotionAt = System.currentTimeMillis()
    }

    fun remoteAxes(): Triple<Float, Float, Boolean> {
        val active = remote && lastMotionAt > 0L && System.currentTimeMillis() - lastMotionAt < 1500L
        return Triple(if (active) x else 0f, if (active) y else 0f, active)
    }

    fun consumeRemoteExpiry(): Boolean {
        if (!remote || lastMotionAt == 0L || System.currentTimeMillis() - lastMotionAt < 1500L) return false
        remote = false
        attached = false
        remoteAxes = emptyList()
        remoteButtons = emptyList()
        x = 0f
        y = 0f
        return true
    }

    fun toJson(): JSONObject {
        val age = if (lastMotionAt == 0L) Long.MAX_VALUE else System.currentTimeMillis() - lastMotionAt
        return JSONObject()
            .put("connected", attached)
            .put("remote", remote && lastMotionAt > 0L && System.currentTimeMillis() - lastMotionAt < 1500L)
            .put("axes", org.json.JSONArray(remoteAxes))
            .put("buttons", org.json.JSONArray(remoteButtons))
            .put("device", name)
            .put("x", x.toDouble())
            .put("y", y.toDouble())
            .put("throttle", throttle.toDouble())
            .put("ageMs", if (age == Long.MAX_VALUE) JSONObject.NULL else age)
            .put("mapping", "X axis → pan · Y axis → tilt · throttle → warp 1–10×")
    }
}
