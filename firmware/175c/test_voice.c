// Host-only calibration inputs. Never output or store audio.
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "main/voice_pitch.h"
static voice_state s;
static unsigned onset,release,bend,volume;
static void receive_event(uint8_t status,uint8_t a,uint8_t b){
    assert(a<128&&b<128);
    if(status==0x9e){assert(b>0);onset++;}
    else if(status==0x8e)release++;
    else if(status==0xee)bend=(b<<7)+a;
    else {assert(status==0xbe&&a==11);volume=b;}
}
static void feed(float hz,int level,int ch){
    int16_t input[2*VOICE_FRAMES];
    for(int i=0;i<VOICE_FRAMES;i++){
        input[2*i+ch]=300+level*sinf(6.2831853f*hz*i/16000);
        input[2*i+1-ch]=(rand()%2001)-1000;
    }
    voice_process(&s,input,receive_event);
}
int main(void){
    for(int i=0;i<20;i++)feed(0,0,0);
    assert(!onset);
    for(int ch=0;ch<2;ch++){
        for(int k=40;k<=84;k++){
            float hz=440*exp2f((k-69)/12.f);
            feed(hz,1000,ch);assert(!s.note);
            feed(hz,1000,ch);
            assert(s.note==k&&s.channel==ch&&abs((int)bend-8192)<100);
            unsigned before=volume;
            feed(hz*1.02f,3800,ch);
            assert(bend>8192&&volume>before);
            feed(0,0,ch);feed(0,0,ch);
            assert(s.note==0&&release==onset&&bend==8192);
        }
    }
    assert(onset==90);
    printf("Two-channel selection, 90 onsets, pitch bends, expression, noise and note release passed.\n");
}
