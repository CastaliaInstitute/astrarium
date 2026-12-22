// Observed on this guitar. The ordering and Gazell hypothesis need live
// verification.
static uint8_t channels[] = {2, 19, 31, 59, 79};
// A local receiver address chosen so SDK gzp_generate_channels gives the same
// table.
static uint8_t local_address[] = {0x5a, 49, 61, 74};
static bool pairing;
static bool configure(int mode) {
  bool slow = mode == '1' || mode == 'a';
  // Measured retry interval on both 2419 and 2459 MHz. Test independently of SDK defaults.
  unsigned period = (mode == 'm' || mode == 'n') ? 756 : (slow ? 900 : 600);
  pairing = mode == '1' || mode == '2' || mode == 'm';
  if (nrf_gzll_is_enabled())
    return false;
  for (unsigned p = 0; p < 8; p++) {
    nrf_gzll_flush_tx_fifo(p);
    nrf_gzll_flush_rx_fifo(p);
  }
  if (!nrf_gzll_set_timeslot_period(900) ||
      !nrf_gzll_set_datarate(slow ? NRF_GZLL_DATARATE_1MBIT
                                  : NRF_GZLL_DATARATE_2MBIT) ||
      !nrf_gzll_set_timeslot_period(period) ||
      !nrf_gzll_set_channel_table(channels, sizeof channels) ||
      !nrf_gzll_set_base_address_0(pairing ? 0x0a080604 : 0x0d0a0704) ||
      !nrf_gzll_set_base_address_1(pairing ? 0x4a3d315a : 0x0e0b0805))
    return false;
  for (unsigned p = 0; p < 8; p++)
    if (!nrf_gzll_set_address_prefix_byte(p, pairing ? p : p + 1))
      return false;
  return nrf_gzll_set_rx_pipes_enabled(255) && nrf_gzll_enable();
}
static void address_request(uint8_t pipe, uint8_t *msg, unsigned len) {
  if (!pairing || pipe || len != 1 || msg[0])
    return;
  uint8_t reply[5] = {8};
  memcpy(reply + 1, local_address, 4);
  nrf_gzll_flush_tx_fifo(0);
  if (nrf_gzll_add_packet_to_tx_fifo(0, reply, sizeof reply))
    say("GZP address queued\r\n");
}
