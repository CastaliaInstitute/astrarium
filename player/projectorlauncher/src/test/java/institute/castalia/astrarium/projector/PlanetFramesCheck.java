package institute.castalia.astrarium.projector;

// Run with java -ea after compiling alongside PlanetFrames.java.
public class PlanetFramesCheck {
    private static void reject(float[] input){
        try{
            new PlanetFrames(input,0);
            throw new AssertionError("Malformed camera data accepted");
        }catch(IllegalArgumentException expected){}
    }
    public static void main(String[] args){
        float[] values=new float[56*8],out=new float[56];
        for(int i=0;i<8;i++){
            values[i*56+34]=100+i;
            values[i*56+52]=i/30f;
            values[i*56+53]=1;
            values[i*56+54]=i<3?1:2;
        }
        PlanetFrames sequence=new PlanetFrames(values,100);
        assert sequence.sample(0,out) && out[34]==100;
        assert sequence.sample(50_000_100L,out) && out[34]==101.5f;
        assert sequence.sample(90_000_100L,out) && out[34]==102 && out[54]==1;
        assert sequence.sample(100_000_100L,out) && out[54]==2;
        assert !sequence.sample(500_000_100L,out) && out[34]==107;
        assert !new PlanetFrames(out.clone(),0).sample(1,out);
        reject(new float[57]);
        values[109]=2;
        reject(values);
        values[109]=1;
        values[102]=Float.NaN;
        reject(values);
    }
}
