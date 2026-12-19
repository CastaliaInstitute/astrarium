package institute.castalia.astrarium.projector;

import java.io.*;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.nio.file.*;

public class CheckTerrainData {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    // The Osario camera looks down through overlapping stone courses.
    // Sort by the lowest point so caps precede sides. Keep coplanar faces in
    // authoring order. Copy whole triples without changing winding.
    static void packOsario(TerrainData.Mesh mesh, ByteBuffer indices, int bytes, ByteBuffer packed) {
        int n=mesh.count/3;
        int blocks=TerrainData.OSARIO_BLOCK_INDICES/3;
        check(n>blocks);
        int[] face={0,2,1,2,3,1};
        for(int i=0;i<TerrainData.OSARIO_BLOCK_INDICES;i++)
            check(mesh.indices.get(i)==4*(i/6)+face[i%6]);
        Integer[] order=new Integer[n];
        float[] height=new float[n];
        ByteBuffer points=mesh.points.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        for(int i=0;i<n;i++){
            order[i]=i;
            float bottom=Float.POSITIVE_INFINITY;
            for(int j=0;j<3;j++)
                bottom=Math.min(bottom,points.getFloat(mesh.indices.get(3*i+j)*TerrainData.STRIDE+4));
            height[i]=bottom;
        }
        java.util.Arrays.sort(order,0,blocks,(a,b)->Float.compare(height[b],height[a]));
        int size=3*bytes;
        check(indices.remaining()==n*size);
        for(int i:order)for(int j=0;j<size;j++)packed.put(indices.get(i*size+j));
    }
    // The stair is approached from the north, toward decreasing local Z.
    // Sort within each mesh so its visibility mask and material stay valid.
    record Position(float x,float y,float z){}
    record Edge(Position from,Position to){}
    static void packStairs(TerrainData.Mesh m, ByteBuffer indices,int bytes,ByteBuffer packed){
        var edges=new java.util.HashMap<Edge,Integer>();
        ByteBuffer points=m.points.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        int n=m.count/3;
        Integer[] order=new Integer[n];
        float[] along=new float[n];
        Position[] p=new Position[3];
        for(int i=0;i<n;i++){
            order[i]=i;
            along[i]=Float.NEGATIVE_INFINITY;
            for(int j=0;j<3;j++){
                int k=m.indices.get(3*i+j)*TerrainData.STRIDE;
                float x=points.getFloat(k),y=points.getFloat(k+4),z=points.getFloat(k+8);
                p[j]=new Position(x+0f,y+0f,z+0f);
                along[i]=Math.max(along[i],.406737f*x-.913545f*z);
            }
            for(int j=0;j<3;j++)
                edges.merge(new Edge(p[j],p[(j+1)%3]),1,Integer::sum);
        }
        edges.forEach((e,c)->check(c.equals(edges.get(new Edge(e.to(),e.from())))));
        java.util.Arrays.sort(order,(a,b)->Float.compare(along[b],along[a]));
        int size=bytes*3;
        check(indices.remaining()==n*size);
        for(int i:order)for(int j=0;j<size;j++)packed.put(indices.get(i*size+j));
    }
    public static void main(String[] args)throws Exception{
        // Force both sides of the 16-bit restart boundary.
        for(int vertices:new int[]{65535,65536}){
            ByteBuffer fixture=ByteBuffer.allocate(32+TerrainData.STRIDE*vertices+12).order(ByteOrder.LITTLE_ENDIAN);
            fixture.putInt(1).putInt(2).putInt(vertices).putInt(3);
            fixture.position(32+TerrainData.STRIDE*vertices);
            fixture.putInt(0).putInt(1).putInt(vertices-1).flip();
            TerrainData sample=new TerrainData(fixture);
            check(sample.indexBytes==(vertices==65535?2:4));
            ByteBuffer output=ByteBuffer.allocateDirect(12).order(ByteOrder.nativeOrder());
            sample.meshes[0].fill(output,sample.indexBytes);
            check((sample.indexBytes==2?Short.toUnsignedInt(output.getShort(4)):output.getInt(8))==vertices-1);
        }
        Path file=Path.of(args[0]);
        try(FileChannel channel=FileChannel.open(file)){
            ByteBuffer source=channel.map(FileChannel.MapMode.READ_ONLY,0,channel.size()).order(ByteOrder.LITTLE_ENDIAN);
            TerrainData terrain=new TerrainData(source);
            int bytes=terrain.indexBytes;
            ByteBuffer out=ByteBuffer.allocateDirect(terrain.maxIndices*bytes).order(ByteOrder.nativeOrder());
            check(terrain.meshes.length==source.getInt());
            // Emit only data that passes the same triangle and restart checks.
            ByteBuffer packed=ByteBuffer.allocate(terrain.indices*bytes);
            int vo=0,io=0;
            for(TerrainData.Mesh m:terrain.meshes){
                int kind=source.getInt(),v=source.getInt(),n=source.getInt();
                check(m.kind==kind && m.count==n && m.vertices==v && m.vertexBase==vo && m.indexBase==io);
                check(m.x==source.getFloat() && m.y==source.getFloat() && m.z==source.getFloat() && m.r==source.getFloat());
                check(m.points.isDirect() && m.points.remaining()==TerrainData.STRIDE*v);
                for(int j=0;j<v*TerrainData.STRIDE;j++)check(m.points.get(j)==source.get());
                m.fill(out,bytes);
                if(kind==10)packOsario(m,out,bytes,packed);
                else if(m.castleMasonry())packStairs(m,out,bytes,packed);
                else packed.put(out.duplicate());
                java.util.function.IntSupplier read=()->m.groupBase+(bytes==2?Short.toUnsignedInt(out.getShort()):out.getInt());
                for(int i=0;i<n;i++){
                    int idx=source.getInt();
                    check(idx>=0 && idx<v && read.getAsInt()==idx+vo);
                }
                if(kind==12 && v%22==0 && n==v/22*105){
                    for(int base=vo;base<vo+v;base+=22)for(int j=0;j<7;j++){
                        int a=base+8+j,b=base+8+(j+1)%7;
                        for(int expected:new int[]{base,b,a,a+7,b+7,a,b+7,b,a})check(read.getAsInt()==expected);
                    }
                }
                check(!out.hasRemaining() && out.limit()==bytes*(n+m.farCount));
                vo+=v;io+=out.limit()/bytes;
            }
            check(!source.hasRemaining() && terrain.vertices==vo && terrain.indices==io);
            check(!packed.hasRemaining() && ByteOrder.nativeOrder()==ByteOrder.LITTLE_ENDIAN);
            if(args.length==2)Files.write(Path.of(args[1]),packed.array());
            source.rewind();source.limit(source.limit()-1);
            try{new TerrainData(source);throw new AssertionError("Truncated mesh accepted");}
            catch(IOException expected){}
            System.out.println(terrain.meshes.length+" meshes, "+vo+" vertices, "+io+" indices, scratch bytes="+bytes*terrain.maxIndices+", index bytes="+bytes*io);
        }
    }
}
