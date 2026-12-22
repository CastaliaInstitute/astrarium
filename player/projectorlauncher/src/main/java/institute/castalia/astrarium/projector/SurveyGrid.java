package institute.castalia.astrarium.projector;

import java.nio.*;

// Split the elevation grid along existing rows and columns. Only the small
// ring crossing the chart boundary needs both textures and seam blending.
final class SurveyGrid {
    static final int N=257;
    final IntBuffer indices=ByteBuffer.allocateDirect(4*256*(2*N+20))
            .order(ByteOrder.nativeOrder()).asIntBuffer();
    final int[] start=new int[3],count=new int[3];
    private final int[] axis=new int[N];
    private final int[] staging=new int[indices.capacity()];
    private int size,used;
    private void strip(int row,int first,int last,int base){
        if(last<=first)return;
        int a=axis[row]*N,b=axis[row+1]*N;
        if(used>base){
            staging[used]=staging[used-1];
            used++;
            staging[used++]=a+axis[first];
        }
        for(int k=first;k<=last;k++){
            staging[used++]=a+axis[k];
            staging[used++]=b+axis[k];
        }
    }
    void build(float ratio,boolean close){
        indices.clear();
        used=0;
        size=0;
        for(int i=0;i<N;i++)
            if(!close || Math.abs(i-128)<=44 || i%4==0)axis[size++]=i;
        int last=size-1;
        // Symmetric cell intervals. The outer square includes cells with
        // any node in the detail chart, the inner requires all four nodes.
        int inner=last/2,outer=last/2;
        if(ratio>0){
            while(inner>0 && (128-axis[inner-1])*ratio<=.42f*256)inner--;
            while(outer>0 && (128-axis[outer])*ratio<128)outer--;
        }
        for(int pass=0;pass<3;pass++){
            int base=used;
            for(int j=0;j<last;j++){
                boolean outside=ratio<=0 || j<outer || j>=last-outer;
                boolean inside=ratio>0 && j>=inner && j<last-inner;
                if(pass==0){
                    if(outside)strip(j,0,last,base);
                    else{
                        strip(j,0,outer,base);
                        strip(j,last-outer,last,base);
                    }
                }else if(pass==1){
                    if(inside)strip(j,inner,last-inner,base);
                }else if(!outside){
                    if(!inside)strip(j,outer,last-outer,base);
                    else{
                        strip(j,outer,inner,base);
                        strip(j,last-inner,last-outer,base);
                    }
                }
            }
            start[pass]=base*4;
            count[pass]=used-base;
        }
        indices.put(staging,0,used).flip();
    }
}
