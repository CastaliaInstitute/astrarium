#include "nrf_gzll.h"
#include "tusb.h"
extern hid_gamepad_report_t pad;
extern void tusb_hal_nrf_power_event(uint32_t event);
static volatile uint32_t ticks;
void SysTick_Handler(void) { ticks++; }
void nrf_gzll_device_tx_success(uint32_t p, nrf_gzll_device_tx_info_t t) {}
void nrf_gzll_device_tx_failed(uint32_t p, nrf_gzll_device_tx_info_t t) {}

void nrf_gzll_disabled(void) {}
void nrf_gzll_mode_changed(void) {}
static void say(const char *s) {
  if (tud_cdc_connected())
    tud_cdc_write_str(s);
}
static void hex(uint32_t x, int digits) {
  while (digits--)
    tud_cdc_write_char("0123456789ABCDEF"[(x >> (4 * digits)) & 15]);
}
#include "guitar.h"
#include "survey.h"
#include "timing.h"
static volatile uint32_t frames, drops;
static volatile uint8_t snap[32], sn_len, sn_pipe;
// Handshake adapted from dschrul/gh-dongle (MIT, see upstream-LICENSE).
void nrf_gzll_host_rx_data_ready(uint32_t pipe, nrf_gzll_host_rx_info_t info) {
  uint8_t rx[32], ack[8]; uint32_t len=sizeof rx, size=0;
  if (!nrf_gzll_fetch_packet_from_rx_fifo(pipe,rx,&len)||!len) return;
  frames++;
  sn_pipe=pipe; sn_len=len; for(unsigned i=0;i<len;i++)snap[i]=rx[i];
  if(rx[0]==0 || rx[0]==1) {
    uint8_t a[]={0x0a,0x55,0x0a,0x88,0x30}; memcpy(ack,a,5);size=5;
  } else if((rx[0]==3||rx[0]==6)&&len>=8) {
    ack[0]=rx[0]==3?0x0b:0x0d;memcpy(ack+1,rx+4,4);
    ack[5]=0x32;ack[6]=0x53;ack[7]=0x66;size=8;
  } else if(rx[0]==8&&len>=5) {
    ack[0]=0x0e;ack[1]=0x32;ack[2]=0x53;ack[3]=0x66;
    memcpy(ack+4,rx+1,4);size=8;
    if(pipe>=2&&len>=12) {
      pad.buttons=rx[5]|((uint32_t)rx[6]<<6);
      pad.hat=(rx[7]&15)+1; if(pad.hat>8)pad.hat=0;
      pad.x=rx[9]==0?-127:rx[9]==255?127:0;
      pad.y=(int)rx[10]-128;pad.z=rx[11]<=128?-127:(rx[11]-128)*254/127-127;
      pad.rx=0;
    }
  }
  if(size) nrf_gzll_add_packet_to_tx_fifo(pipe,ack,size);
}
int main(void) {
  SCB->VTOR = 0x1000;
  __DSB();
  __ISB();
  NRF_CLOCK->TASKS_HFCLKSTART = 1;
  while (!(NRF_CLOCK->HFCLKSTAT & CLOCK_HFCLKSTAT_SRC_Msk)) {
  }
  SysTick_Config(64000);
  NVIC_SetPriority(USBD_IRQn, 6);
  tud_init(0);
  tusb_hal_nrf_power_event(0);
  while (!(NRF_POWER->USBREGSTATUS & POWER_USBREGSTATUS_OUTPUTRDY_Msk)) {
  }
  tusb_hal_nrf_power_event(2);
  bool ready = false, claimed = false;
  uint32_t start = 0, last = 0;
  ready=nrf_gzll_init(NRF_GZLL_MODE_HOST);
  claimed=true;
  static uint8_t ch[]={2,25,31,48,79};
  if(ready) {
    nrf_gzll_set_base_address_0(0x0b070504);
    nrf_gzll_set_base_address_1(0x30880a55);
    for(unsigned i=0;i<8;i++) nrf_gzll_set_address_prefix_byte(i,i);
    nrf_gzll_set_channel_table(ch,5);
    nrf_gzll_set_rx_pipes_enabled(255);
    uint8_t zero=0; nrf_gzll_add_packet_to_tx_fifo(0,&zero,1);
    ready=nrf_gzll_enable();
  }
  bool connected = false;
  for (;;) {
    tud_task();
    bool active = tud_cdc_connected();
    if (active && !connected)
      say("GHL lab: ? status, t button, s energy, 1/2 GZP a/b Gazell, x "
          "stop\r\n");
    if (!active && connected) {
      
      pad.buttons = 0;
    }
    connected = active;
    if (active && tud_cdc_available()) {
      int c = tud_cdc_read_char();
      switch (c) {
      case 't':
        start = ticks;
        pad.buttons = 1;
        say("HID button 1 for 500 ms\r\n");
        break;
      case 'p':
      case 'q':
        if (!claimed)
          timing(c == 'p' ? 19 : 59);
        else
          say("Reboot first\r\n");
        break;
      case 's':
        if (!claimed)
          survey();
        else
          say("Replug before survey\r\n");
        break;
      case 'R':
        // Reset to application mode to release the Gazell radio for timing tests.
        if (tud_cdc_available() >= 2 && tud_cdc_read_char() == 'S' &&
            tud_cdc_read_char() == 'T') {
          NRF_POWER->GPREGRET = 0;
          NVIC_SystemReset();
        }
        break;
      case 'U':
        if (tud_cdc_available() >= 2 && tud_cdc_read_char() == 'F' &&
            tud_cdc_read_char() == '2') {
          NRF_POWER->GPREGRET = 0x57;
          NVIC_SystemReset();
        }
        break;
      case '1':
      case '2':
      case 'a':
      case 'b':
      case 'm':
      case 'n':
      case 'g':
        if (!claimed) {
          claimed = true;
          ready = nrf_gzll_init(NRF_GZLL_MODE_HOST) &&
                  nrf_gzll_set_rx_pipes_enabled(255);
        }
        say(ready && configure(c) ? "GHL host started\r\n"
                                  : "Cannot start or already on\r\n");
        break;
      case 'x':
        if (ready && nrf_gzll_is_enabled())
          nrf_gzll_disable();
        say("Stop requested\r\n");
        break;
      case 'd':
        say("DATA ");hex(sn_pipe,2);say(" ");
        for(unsigned i=0;i<sn_len;i++)hex(snap[i],2);
        say("\r\n");break;
      case '?':
        say(!claimed                ? "idle"
            : !ready                ? "init failed"
            : nrf_gzll_is_enabled() ? "host on"
                                    : "host off");
        say(" frames=0x");
        hex(frames, 8);
        say(" log_drops=0x");
        hex(drops, 8);
        say("\r\n");
        break;
      }
    }
    
    if (active)
      tud_cdc_write_flush();
    if (start && ticks - start >= 500 && !frames)
      pad.buttons = 0;
    if (ticks - last >= 8 && tud_hid_ready()) {
      if (tud_hid_report(0, &pad, sizeof pad))
        last = ticks;
    }
  }
}
