package institute.castalia.astrarium.projector;

import java.io.IOException;
import java.nio.*;

// Read mesh headers once. Vertex slices refer to the uncompressed APK asset.
final class TerrainData {
    static final class Mesh {
        int kind,vertices,count,farCount,vertexBase,indexBase;
        float x,y,z,r;
        ByteBuffer points;
        IntBuffer indices;

        void fill(IntBuffer out){
            out.clear();
            for(int i=0;i<count;i++)out.put(vertexBase+indices.get(i));
            // Join the apex directly to the widest ring for distant crowns.
            if(farCount>0)for(int base=vertexBase;base<vertexBase+vertices;base+=22){
                for(int j=0;j<7;j++){
                    int a=base+8+j,b=base+8+(j+1)%7;
                    out.put(base).put(b).put(a);
                    out.put(a+7).put(b+7).put(a);
                    out.put(b+7).put(b).put(a);
                }
            }
            out.flip();
        }
    }
    final Mesh[] meshes;
    int vertices,indices,maxIndices;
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
                    36L*m.vertices+4L*m.count>data.remaining())throw new IOException("Invalid mesh size");
            m.vertexBase=vertices;m.indexBase=indices;
            m.points=data.slice().order(ByteOrder.LITTLE_ENDIAN);
            m.points.limit(m.vertices*36);
            data.position(data.position()+m.vertices*36);
            m.indices=data.asIntBuffer();
            m.indices.limit(m.count);
            data.position(data.position()+4*m.count);
            if(m.kind==12 && m.vertices%22==0 && m.count==m.vertices/22*105)
                m.farCount=m.vertices/22*63;
            vertices+=m.vertices;
            indices+=m.count+m.farCount;
            maxIndices=Math.max(maxIndices,m.count+m.farCount);
        }
        if(data.hasRemaining())throw new IOException("Unexpected terrain bytes");
    }
}
