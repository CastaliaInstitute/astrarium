// One 100 ms window. Timestamp only energy transitions near the controller.
static void timing(uint8_t channel) {
  uint32_t begin[128], width[128], n = 0;
  uint8_t level[128];
  unsigned peak = 127;
  bool high = false;
  CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;
  DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;
  NRF_RADIO->POWER = 1;
  NRF_RADIO->SHORTS = 0;
  NRF_RADIO->MODE = RADIO_MODE_MODE_Nrf_2Mbit;
  NRF_RADIO->FREQUENCY = channel;
  NRF_RADIO->EVENTS_READY = 0;
  NRF_RADIO->TASKS_RXEN = 1;
  if (!wait_event(&NRF_RADIO->EVENTS_READY))
    goto error;
  uint32_t t = ticks, origin = DWT->CYCCNT;
  while (ticks - t < 100 && n < 128) {
    NRF_RADIO->EVENTS_RSSIEND = 0;
    NRF_RADIO->TASKS_RSSISTART = 1;
    if (!wait_event(&NRF_RADIO->EVENTS_RSSIEND))
      goto error;
    unsigned r = NRF_RADIO->RSSISAMPLE;
    uint32_t now = DWT->CYCCNT - origin;
    if (!high && r <= 60) {
      begin[n] = now;
      high = true;
      peak = r;
    }
    if (high && r < peak)
      peak = r;
    if (high && r > 64) {
      high = false;
      width[n] = now - begin[n];
      level[n++] = peak;
    }
    if (!high && (ticks - t) % 5 == 0)
      tud_task();
  }
  NRF_RADIO->TASKS_RSSISTOP = 1;
  NRF_RADIO->EVENTS_DISABLED = 0;
  NRF_RADIO->TASKS_DISABLE = 1;
  if (!wait_event(&NRF_RADIO->EVENTS_DISABLED))
    goto error;
  for (unsigned i = 0; i < n && tud_cdc_connected(); i++) {
    if (tud_cdc_write_available() < 48) {
      tud_cdc_write_flush();
      tud_task();
      if (tud_cdc_write_available() < 48)
        break;
    }
    say("P ");
    hex(channel, 2);
    say(" ");
    hex(begin[i], 8);
    say(" ");
    hex(width[i], 6);
    say(" ");
    hex(level[i], 2);
    say("\r\n");
  }
  say("END\r\n");
  return;
error:
  NRF_RADIO->POWER = 0;
  NRF_RADIO->POWER = 1;
  say("radio timeout\r\n");
}
