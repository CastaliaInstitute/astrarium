package institute.castalia.astrarium.projector;

import java.io.*;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.nio.file.*;

public class CheckTerrainData {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        Path file=Path.of(args[0]);
        try(FileChannel channel=FileChannel.open(file)){
            ByteBuffer source=channel.map(FileChannel.MapMode.READ_ONLY,0,channel.size()).order(ByteOrder.LITTLE_ENDIAN);
            TerrainData terrain=new TerrainData(source);
            IntBuffer out=ByteBuffer.allocateDirect(terrain.maxIndices*4).order(ByteOrder.nativeOrder()).asIntBuffer();
            check(terrain.meshes.length==source.getInt());
            int vo=0,io=0;
            for(TerrainData.Mesh m:terrain.meshes){
                int kind=source.getInt(),v=source.getInt(),n=source.getInt();
                check(m.kind==kind && m.count==n && m.vertices==v && m.vertexBase==vo && m.indexBase==io);
                check(m.x==source.getFloat() && m.y==source.getFloat() && m.z==source.getFloat() && m.r==source.getFloat());
                check(m.points.isDirect() && m.points.remaining()==36*v);
                for(int j=0;j<v*36;j++)check(m.points.get(j)==source.get());
                m.fill(out);
                for(int i=0;i<n;i++){
                    int idx=source.getInt();
                    check(idx>=0 && idx<v && out.get()==idx+vo);
                }
                if(kind==12 && v%22==0 && n==v/22*105){
                    for(int base=vo;base<vo+v;base+=22)for(int j=0;j<7;j++){
                        int a=base+8+j,b=base+8+(j+1)%7;
                        for(int expected:new int[]{base,b,a,a+7,b+7,a,b+7,b,a})check(out.get()==expected);
                    }
                }
                check(!out.hasRemaining() && out.limit()==n+m.farCount);
                vo+=v;io+=out.limit();
            }
            check(!source.hasRemaining() && terrain.vertices==vo && terrain.indices==io);
            source.rewind();source.limit(source.limit()-1);
            try{new TerrainData(source);throw new AssertionError("Truncated mesh accepted");}
            catch(IOException expected){}
            System.out.println(terrain.meshes.length+" meshes, "+vo+" vertices, "+io+" indices, scratch bytes="+4*terrain.maxIndices);
        }
    }
}
