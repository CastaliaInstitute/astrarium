#include "nrf.h"
#include "tusb.h"
static tusb_desc_device_t const dev = {.bLength = 18,
                                       .bDescriptorType = TUSB_DESC_DEVICE,
                                       .bcdUSB = 0x0200,
                                       .bDeviceClass = TUSB_CLASS_MISC,
                                       .bDeviceSubClass = 2,
                                       .bDeviceProtocol = 1,
                                       .bMaxPacketSize0 = 64,
                                       .idVendor = 0xcafe,
                                       .idProduct = 0x4005,
                                       .bcdDevice = 0x0100,
                                       .iManufacturer = 1,
                                       .iProduct = 2,
                                       .iSerialNumber = 3,
                                       .bNumConfigurations = 1};
static uint8_t const report[] = {TUD_HID_REPORT_DESC_GAMEPAD()};
static uint8_t const cfg[] = {
    TUD_CONFIG_DESCRIPTOR(
        1, 3, 0, TUD_CONFIG_DESC_LEN + TUD_CDC_DESC_LEN + TUD_HID_DESC_LEN, 0,
        100),
    TUD_CDC_DESCRIPTOR(0, 0, 0x81, 8, 0x02, 0x82, 64),
    TUD_HID_DESCRIPTOR(2, 0, HID_ITF_PROTOCOL_NONE, sizeof report, 0x83, 16,
                       4)};
uint8_t const *tud_descriptor_device_cb(void) { return (void *)&dev; }
uint8_t const *tud_descriptor_configuration_cb(uint8_t i) {
  return i ? NULL : cfg;
}
uint8_t const *tud_hid_descriptor_report_cb(uint8_t i) { return report; }
uint16_t const *tud_descriptor_string_cb(uint8_t i, uint16_t lang) {
  static uint16_t buf[32];
  const char *names[] = {"", "Atlas", "GHL Gazell Lab"};
  unsigned n = 0;
  if (!i)
    buf[++n] = 0x409;
  else if (i == 3) {
    for (unsigned k = 0; k < 16; k++)
      buf[++n] =
          "0123456789ABCDEF"[(NRF_FICR->DEVICEID[k / 8] >> (4 * (k % 8))) & 15];
  } else if (i < 3) {
    while (names[i][n]) {
      buf[n + 1] = names[i][n];
      n++;
    }
  } else
    return NULL;
  buf[0] = 0x0300 | (2 * n + 2);
  return buf;
}
hid_gamepad_report_t pad;
uint16_t tud_hid_get_report_cb(uint8_t i, uint8_t id, hid_report_type_t type,
                               uint8_t *buf, uint16_t len) {
  if (type != HID_REPORT_TYPE_INPUT)
    return 0;
  if (len > sizeof pad)
    len = sizeof pad;
  memcpy(buf, &pad, len);
  return len;
}
void tud_hid_set_report_cb(uint8_t i, uint8_t id, hid_report_type_t t,
                           uint8_t const *b, uint16_t l) {}
void USBD_IRQHandler(void) { tud_int_handler(0); }
