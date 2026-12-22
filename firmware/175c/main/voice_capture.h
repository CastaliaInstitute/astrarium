#pragma once
#include "driver/i2c_master.h"
#include "voice_pitch.h"
bool voice_capture_start(i2c_master_bus_handle_t bus);
int voice_capture_read(int16_t **pcm);
void voice_capture_stop(void);
