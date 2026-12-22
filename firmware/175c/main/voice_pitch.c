// Single-voice tracker. One 40 ms frame of 16 kHz interleaved signed samples.
// No audio leaves this function. MIDI channel 15, default +/-2 semitone bend.
#include "voice_pitch.h"
#include <math.h>
#include <stdlib.h>

void voice_end(voice_state *s,midi_send send){
    if(s->note){
        send(0x8e,s->note,0);
        send(0xee,0,64);
        send(0xbe,11,127);
    }
    *s=(voice_state){0};
}

static float estimate(const int16_t *pcm,int ch,float *strength,float *confidence){
    float x[VOICE_FRAMES],mean=0,energy=0;
    for(int i=0;i<VOICE_FRAMES;i++)mean+=pcm[2*i+ch];
    mean/=VOICE_FRAMES;
    for(int i=0;i<VOICE_FRAMES;i++){
        x[i]=pcm[2*i+ch]-mean;
        energy+=x[i]*x[i];
    }
    *strength=sqrtf(energy/VOICE_FRAMES);
    *confidence=0;
    if(*strength<95)return 0;
    // Normalized correlation. Prefer the shortest strong local peak.
    float a=0,b=0,best=0,period=0;
    for(int lag=13;lag<=204;lag++){
        float xy=0,xx=0,yy=0;
        for(int i=0;i<VOICE_FRAMES-204;i+=2){
            float u=x[i],v=x[i+lag];
            xy+=u*v;xx+=u*u;yy+=v*v;
        }
        float c=xy/sqrtf(xx*yy+1);
        if(lag>=15&&b>a&&b>=c&&b>.80f&&b>best+.04f){
            period=lag-1+.5f*(a-c)/(a-2*b+c);
            best=b;
            if(b>.93f)break;
        }
        a=b;b=c;
    }
    *confidence=best;
    return period>0?16000.f/period:0;
}

void voice_process(voice_state *s,const int16_t *stereo,midi_send send){
    float level[2],score[2],hz[2];
    for(int c=0;c<2;c++)hz[c]=estimate(stereo,c,&level[c],&score[c]);
    int ch=s->channel;
    if(score[1-ch]>score[ch]+.03f||(!hz[ch]&&hz[1-ch]))ch=1-ch;
    s->channel=ch;s->confidence=score[ch];
    if(!hz[ch]){
        s->count=0;
        if(++s->silence>=2)voice_end(s,send);
        return;
    }
    s->silence=0;
    float n=69+12*log2f(hz[ch]/440);
    int key=lroundf(n);
    int volume=(int)fminf(127,20+24*log2f(level[ch]/95));
    if(!s->note||fabsf(n-s->note)>1.6f){
        if(key!=s->candidate){s->candidate=key;s->count=0;}
        if(++s->count<2)return;
        if(s->note)send(0x8e,s->note,0);
        s->note=key;s->bend=-100;s->level=-10;s->count=0;
    }else s->count=0;
    int onset=s->bend<0;
    int bend=lroundf(8192+4096*(n-s->note));
    if(abs(bend-s->bend)>=48){
        send(0xee,bend&127,bend>>7);s->bend=bend;
    }
    if(abs(volume-s->level)>=3){
        send(0xbe,11,volume);s->level=volume;
    }
    if(onset)send(0x9e,s->note,volume);
}
