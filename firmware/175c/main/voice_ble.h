#pragma once
#include <stdbool.h>
#include <stdint.h>
bool voice_ble_open(void);
bool voice_ble_ready(void);
void voice_ble_close(void);
bool voice_ble_send(uint8_t status,uint8_t a,uint8_t b);
bool setup_ble_open(void);
bool setup_ble_active(void);
int setup_ble_code(void);
void setup_ble_poll(void);
