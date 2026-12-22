package institute.castalia.astrarium.projector;

import java.util.Arrays;

/** Frames MIDI 1.0 byte streams, including running status and interleaved real-time bytes. */
final class MidiStream {
    interface Sink { void message(int[] bytes); }
    private final Sink sink;
    private final int[] buffer=new int[3];
    private int running, status, needed, count;
    private boolean sysex;
    MidiStream(Sink sink) { this.sink=sink; }
    private static int length(int status) {
        if(status<0xf0) return (status&0xe0)==0xc0?2:3;
        return switch(status) { case 0xf1,0xf3 -> 2; case 0xf2 -> 3; default -> 1; };
    }
    synchronized void accept(byte[] data,int offset,int size) {
        for(int i=offset;i<offset+size;i++) {
            int b=data[i]&255;
            if(b>=0xf8) { sink.message(new int[]{b}); continue; }
            if(b>=0x80) {
                if(b==0xf0) { sysex=true; running=status=count=0; continue; }
                if(b==0xf7) { sysex=false; running=status=count=0; continue; }
                sysex=false;
                running=b<0xf0?b:0;
                status=b; needed=length(b); count=1; buffer[0]=b;
            } else {
                if(sysex) continue;
                if(count==0) {
                    if(running==0) continue;
                    status=running; needed=length(status); count=1; buffer[0]=status;
                }
                buffer[count++]=b;
            }
            if(count==needed) {
                sink.message(Arrays.copyOf(buffer,count));
                count=0;
            }
        }
    }
}
