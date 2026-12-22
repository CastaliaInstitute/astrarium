#pragma once
#include <stdint.h>
#define VOICE_FRAMES 640
typedef void (*midi_send)(uint8_t status,uint8_t data1,uint8_t data2);
typedef struct {
    int note, candidate, count, silence, level, bend, channel;
    float confidence;
} voice_state;
void voice_end(voice_state *s,midi_send send);
void voice_process(voice_state *s,const int16_t *stereo,midi_send send);
