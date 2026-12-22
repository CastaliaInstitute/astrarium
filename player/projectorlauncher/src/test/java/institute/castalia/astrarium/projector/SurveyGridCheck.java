package institute.castalia.astrarium.projector;
import java.util.BitSet;

// Run with assertions enabled. Every non-degenerate triangle must be in a
// single cell with upward winding. No holes or duplicates across chart seams.
public final class SurveyGridCheck {
    public static void main(String[] args){
        SurveyGrid grid=new SurveyGrid();
        for(boolean close:new boolean[]{false,true})for(float ratio:new float[]{0,.8f,1,1.2f,2,6.18f,12,64,512}){
            grid.build(ratio,close);
            int[] axis=new int[257];int cells=0;
            for(int i=0;i<=256;i++)if(!close||Math.abs(i-128)<=44||i%4==0)axis[i]=cells++;
            cells--;
            BitSet seen=new BitSet();
            for(int pass=0;pass<3;pass++){
                int from=grid.start[pass]/4;
                for(int n=2;n<grid.count[pass];n++){
                    int a=grid.indices.get(from+n-2+(n&1)),b=grid.indices.get(from+n-1-(n&1)),c=grid.indices.get(from+n);
                    if(a==b||a==c||b==c)continue;
                    int x=a%257,y=a/257,u=b%257,v=b/257,r=c%257,s=c/257;
                    assert (v-y)*(r-x)-(u-x)*(s-y)>0;
                    int left=Math.min(x,Math.min(u,r)),top=Math.min(y,Math.min(v,s));
                    assert axis[Math.max(x,Math.max(u,r))]-axis[left]==1;
                    assert axis[Math.max(y,Math.max(v,s))]-axis[top]==1;
                    int bit=2*(axis[top]*cells+axis[left])+(n&1);
                    assert !seen.get(bit);
                    seen.set(bit);
                    for(int index:new int[]{a,b,c}){
                        float edge=Math.max(Math.abs(index%257-128),Math.abs(index/257-128))*ratio;
                        if(pass==0)assert ratio==0 || edge>=128;
                        if(pass==1)assert ratio>0 && edge<=.42f*256;
                    }
                }
            }
            assert seen.cardinality()==2*cells*cells;
        }
        System.out.println("18 full and compact grid cases passed");
    }
}
