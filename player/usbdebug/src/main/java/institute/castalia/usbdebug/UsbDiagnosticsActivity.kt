package institute.castalia.usbdebug

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.input.InputManager
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class UsbDiagnosticsActivity : Activity() {
    private lateinit var usbManager: UsbManager
    private lateinit var inputManager: InputManager
    private lateinit var report: TextView
    private lateinit var eventLog: TextView
    private val eventLines = ArrayDeque<String>()
    private val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private var receiverRegistered = false

    private val usbReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val action = intent?.action ?: return
            val device = if (Build.VERSION.SDK_INT >= 33) {
                intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(UsbManager.EXTRA_DEVICE)
            }
            addEvent("$action${device?.let { " — ${deviceLabel(it)}" }.orEmpty()}")
            refreshReport()
        }
    }

    private val refreshTask = object : Runnable {
        override fun run() {
            refreshReport()
            mainHandler.postDelayed(this, 1_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        usbManager = getSystemService(USB_SERVICE) as UsbManager
        inputManager = getSystemService(INPUT_SERVICE) as InputManager
        window.decorView.setBackgroundColor(0xFF10151B.toInt())

        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(20), dp(24), dp(20))
        }
        val title = text("USB Diagnostics", 28f, 0xFFFFFFFF.toInt())
        content.addView(title)
        content.addView(text("Connected USB hardware and controller input", 15f, 0xFFB8C5D1.toInt()))

        val refresh = Button(this).apply {
            text = "Refresh now"
            setOnClickListener { refreshReport(); addEvent("Manual refresh") }
        }
        content.addView(refresh, LinearLayout.LayoutParams(-2, -2).apply { topMargin = dp(12) })

        report = text("Checking connected devices…", 16f, 0xFFE9EEF3.toInt()).apply {
            setTextIsSelectable(true)
            setPadding(0, dp(16), 0, dp(16))
        }
        content.addView(report)
        content.addView(text("Live input activity", 20f, 0xFFFFFFFF.toInt()))
        eventLog = text("Move a stick or press a button to see activity here.", 14f, 0xFF80D8A5.toInt()).apply {
            setTextIsSelectable(true)
            setPadding(0, dp(8), 0, 0)
        }
        content.addView(eventLog)

        val scroll = ScrollView(this).apply { isFillViewport = true; addView(content) }
        setContentView(scroll)

        val filter = IntentFilter().apply {
            addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED)
            addAction(UsbManager.ACTION_USB_DEVICE_DETACHED)
        }
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(usbReceiver, filter, Context.RECEIVER_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            registerReceiver(usbReceiver, filter)
        }
        receiverRegistered = true
        refreshReport()
    }

    override fun onResume() {
        super.onResume()
        mainHandler.removeCallbacks(refreshTask)
        mainHandler.post(refreshTask)
    }

    override fun onPause() {
        mainHandler.removeCallbacks(refreshTask)
        super.onPause()
    }

    override fun onDestroy() {
        if (receiverRegistered) unregisterReceiver(usbReceiver)
        super.onDestroy()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (event?.deviceId != KeyCharacterMap.VIRTUAL_KEYBOARD) {
            addEvent("Button ${KeyEvent.keyCodeToString(keyCode)} · ${inputName(event?.deviceId)}")
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
        if (event?.deviceId != KeyCharacterMap.VIRTUAL_KEYBOARD) {
            addEvent("Released ${KeyEvent.keyCodeToString(keyCode)} · ${inputName(event?.deviceId)}")
        }
        return super.onKeyUp(keyCode, event)
    }

    override fun onGenericMotionEvent(event: MotionEvent): Boolean {
        if (event.source and (InputDevice.SOURCE_JOYSTICK or InputDevice.SOURCE_GAMEPAD) != 0) {
            val axes = event.device?.motionRanges.orEmpty()
                .filter { it.source and event.source != 0 }
                .mapNotNull { range ->
                    val value = event.getAxisValue(range.axis)
                    if (kotlin.math.abs(value) > 0.03f) "${MotionEvent.axisToString(range.axis)} ${"%.2f".format(Locale.US, value)}" else null
                }
            addEvent("${inputName(event.deviceId)}: ${axes.ifEmpty { listOf("stick centered") }.joinToString(" · ")}")
            return true
        }
        return super.onGenericMotionEvent(event)
    }

    private fun refreshReport() {
        val usbDevices = usbManager.deviceList.values.sortedBy { it.deviceName }
        val inputDevices = inputManager.inputDeviceIds.asSequence().mapNotNull { id -> inputManager.getInputDevice(id) }
            .filterNot { it.isVirtual }
            .sortedBy { it.name }
            .toList()
        val usbText = if (usbDevices.isEmpty()) {
            "No USB device has enumerated.\nOnly the projector’s built-in USB host controllers are visible."
        } else usbDevices.joinToString("\n\n") { formatUsbDevice(it) }
        val inputsText = if (inputDevices.isEmpty()) "No physical input devices are registered." else
            inputDevices.joinToString("\n\n") { formatInputDevice(it) }
        report.text = "Updated ${SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())}\n\n" +
            "USB DEVICES (${usbDevices.size})\n$usbText\n\nINPUT DEVICES (${inputDevices.size})\n$inputsText"
    }

    private fun formatUsbDevice(device: UsbDevice): String = buildString {
        appendLine(deviceLabel(device))
        appendLine("ID ${hex(device.vendorId)}:${hex(device.productId)} · bus path ${device.deviceName}")
        appendLine("Class ${hex(device.deviceClass)} / subclass ${hex(device.deviceSubclass)} / protocol ${hex(device.deviceProtocol)}")
        append("${device.interfaceCount} interface(s)")
        for (index in 0 until device.interfaceCount) {
            val intf = device.getInterface(index)
            appendLine()
            append("  Interface $index: class ${hex(intf.interfaceClass)}, subclass ${hex(intf.interfaceSubclass)}, " +
                "protocol ${hex(intf.interfaceProtocol)}, ${intf.endpointCount} endpoint(s)")
        }
    }

    private fun formatInputDevice(device: InputDevice): String {
        val kind = when {
            device.sources and InputDevice.SOURCE_JOYSTICK == InputDevice.SOURCE_JOYSTICK -> "Joystick"
            device.sources and InputDevice.SOURCE_GAMEPAD == InputDevice.SOURCE_GAMEPAD -> "Gamepad"
            device.sources and InputDevice.SOURCE_KEYBOARD == InputDevice.SOURCE_KEYBOARD -> "Keyboard"
            device.sources and InputDevice.SOURCE_MOUSE == InputDevice.SOURCE_MOUSE -> "Mouse"
            else -> "Input device"
        }
        val axes = device.motionRanges.joinToString { MotionEvent.axisToString(it.axis) }.ifEmpty { "none" }
        return "$kind: ${device.name}\nID ${hex(device.vendorId)}:${hex(device.productId)} · device ${device.id}\nAxes: $axes"
    }

    private fun deviceLabel(device: UsbDevice): String = listOfNotNull(device.manufacturerName, device.productName)
        .filter { it.isNotBlank() }.joinToString(" ").ifBlank { "USB device" }

    private fun inputName(id: Int?): String = id?.let { inputManager.getInputDevice(it)?.name } ?: "unknown input"

    private fun addEvent(message: String) {
        val time = SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())
        eventLines.addFirst("$time  $message")
        while (eventLines.size > 10) eventLines.removeLast()
        eventLog.text = eventLines.joinToString("\n")
    }

    private fun text(value: String, size: Float, color: Int) = TextView(this).apply {
        text = value
        textSize = size
        setTextColor(color)
        gravity = Gravity.START
    }

    private fun hex(value: Int) = "0x%04x".format(Locale.US, value)
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
