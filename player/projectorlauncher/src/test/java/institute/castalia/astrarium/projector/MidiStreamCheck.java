package institute.castalia.astrarium.projector;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class MidiStreamCheck {
    public static void main(String[] args) {
        List<String> messages=new ArrayList<>();
        MidiStream stream=new MidiStream(bytes->messages.add(Arrays.toString(bytes)));
        byte[] first={(byte)0x90,60,(byte)0xf8};
        byte[] second={100,62,90,(byte)0xc0,5,6,(byte)0xf0,1,2,(byte)0xf8,(byte)0xf7,60,70,(byte)0x80,60,0};
        stream.accept(first,0,first.length);
        stream.accept(second,0,second.length);
        List<String> expected=List.of("[248]","[144, 60, 100]","[144, 62, 90]",
            "[192, 5]","[192, 6]","[248]","[128, 60, 0]");
        if(!messages.equals(expected)) throw new AssertionError(messages);
    }
}
