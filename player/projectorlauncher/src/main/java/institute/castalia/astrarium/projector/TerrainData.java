package institute.castalia.astrarium.projector;

import java.io.IOException;
import java.nio.*;

// Read mesh headers once. Vertex slices refer to the uncompressed APK asset.
final class TerrainData {
    static final int STRIDE=24;
    // Validated by CheckTerrainData before packaging. The open shell
    // following the masonry must remain visible from either side.
    static final int OSARIO_BLOCK_INDICES=1052*36;
    static final class Mesh {
        int groupBase,kind,vertices,count,farCount,vertexBase,indexBase;
        float x,y,z,r;
        ByteBuffer points;
        IntBuffer indices;
        // Restrict culling to the surveyed pyramid and stair masonry.
        // Leave the approach floor and two-sided sculptures alone.
        boolean castleMasonry(){
            return kind==2 && y>-.1f && Math.abs(x)<15 && Math.abs(z)<32;
        }

        private void put(ByteBuffer out,int bytes,int absolute){
            int index=absolute-groupBase;
            if(bytes==2){
                if(index<0 || index>=65535)throw new IllegalArgumentException("Index outside vertex group");
                out.putShort((short)index);
            }else out.putInt(index);
        }
        void fill(ByteBuffer out,int bytes){
            out.clear();
            for(int i=0;i<count;i++)put(out,bytes,vertexBase+indices.get(i));
            // Join the apex directly to the widest ring for distant crowns.
            if(farCount>0)for(int base=vertexBase;base<vertexBase+vertices;base+=22){
                for(int j=0;j<7;j++){
                    int a=base+8+j,b=base+8+(j+1)%7;
                    put(out,bytes,base);put(out,bytes,b);put(out,bytes,a);
                    put(out,bytes,a+7);put(out,bytes,b+7);put(out,bytes,a);
                    put(out,bytes,b+7);put(out,bytes,b);put(out,bytes,a);
                }
            }
            out.flip();
        }
    }
    final Mesh[] meshes;
    int vertices,indices,maxIndices,indexBytes=2;
    TerrainData(ByteBuffer data)throws IOException{
        data=data.slice().order(ByteOrder.LITTLE_ENDIAN);
        if(data.remaining()<4)throw new IOException("Missing terrain header");
        int count=data.getInt();
        if(count<1 || count>4096)throw new IOException("Invalid mesh count");
        meshes=new Mesh[count];
        for(int i=0;i<count;i++){
            if(data.remaining()<28)throw new IOException("Missing mesh header");
            Mesh m=meshes[i]=new Mesh();
            m.kind=data.getInt();m.vertices=data.getInt();m.count=data.getInt();
            m.x=data.getFloat();m.y=data.getFloat();m.z=data.getFloat();m.r=data.getFloat();
            if(m.vertices<0 || m.count<0 || m.count%3!=0 ||
                    (long)STRIDE*m.vertices+4L*m.count>data.remaining())throw new IOException("Invalid mesh size");
            m.vertexBase=vertices;m.indexBase=indices;
            m.points=data.slice().order(ByteOrder.LITTLE_ENDIAN);
            m.points.limit(m.vertices*STRIDE);
            data.position(data.position()+m.vertices*STRIDE);
            m.indices=data.asIntBuffer();
            m.indices.limit(m.count);
            data.position(data.position()+4*m.count);
            if(m.kind==12 && m.vertices%22==0 && m.count==m.vertices/22*105)
                m.farCount=m.vertices/22*63;
            if(m.vertices>65535)indexBytes=4;
            vertices+=m.vertices;
            indices+=m.count+m.farCount;
            maxIndices=Math.max(maxIndices,m.count+m.farCount);
        }
        // One attribute origin per group. Reserve 0xffff for primitive restart.
        int base=0;
        for(Mesh m:meshes){
            if(indexBytes==2 && m.vertexBase-base+m.vertices>65535)base=m.vertexBase;
            m.groupBase=base;
        }
        if(data.hasRemaining())throw new IOException("Unexpected terrain bytes");
    }
}
