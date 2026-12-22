// Run only before Gazell takes ownership of RADIO. Measure energy, no
// demodulation.
static bool wait_event(volatile uint32_t *event) {
  uint32_t t = ticks;
  while (!*event)
    if (ticks - t >= 3)
      return false;
  return true;
}
static void survey(void) {
  uint8_t peak[78];
  memset(peak, 127, sizeof peak);
  NRF_RADIO->POWER = 1;
  NRF_RADIO->SHORTS = 0;
  NRF_RADIO->MODE = RADIO_MODE_MODE_Nrf_1Mbit;
  for (unsigned k = 0; k < 16; k++) {
    for (unsigned i = 0; i < 78; i++) {
      NRF_RADIO->FREQUENCY = i + 2;
      NRF_RADIO->EVENTS_READY = 0;
      NRF_RADIO->TASKS_RXEN = 1;
      if (!wait_event(&NRF_RADIO->EVENTS_READY))
        goto fail;
      NRF_RADIO->EVENTS_RSSIEND = 0;
      NRF_RADIO->TASKS_RSSISTART = 1;
      if (!wait_event(&NRF_RADIO->EVENTS_RSSIEND))
        goto fail;
      unsigned r = NRF_RADIO->RSSISAMPLE;
      if (r < peak[i])
        peak[i] = r;
      NRF_RADIO->TASKS_RSSISTOP = 1;
      NRF_RADIO->EVENTS_DISABLED = 0;
      NRF_RADIO->TASKS_DISABLE = 1;
      if (!wait_event(&NRF_RADIO->EVENTS_DISABLED))
        goto fail;
      tud_task();
    }
  }
  say("RSSI ");
  for (unsigned i = 0; i < 78; i++)
    hex(peak[i], 2);
  say("\r\n");
  return;
fail:
  NRF_RADIO->POWER = 0;
  NRF_RADIO->POWER = 1;
  say("radio timeout\r\n");
}
