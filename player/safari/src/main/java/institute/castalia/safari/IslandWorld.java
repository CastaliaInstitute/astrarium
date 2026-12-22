package institute.castalia.safari;

import android.opengl.Matrix;
import static android.opengl.GLES30.*;
import institute.castalia.nautilusgl.AnimatedMeshes;
import institute.castalia.nautilusgl.WeatherParticles;
import institute.castalia.nautilusgl.NautilusRenderer;
import institute.castalia.nautilusgl.WebSceneView;
import java.io.IOException;

final class IslandWorld implements WebSceneView.World {
    private final float[] identity = new float[16];
    private final float[] transform=new float[16];
    private NautilusRenderer.Mesh gate,left,right,piston,wheels;
    private AnimatedMeshes actors;
    private WeatherParticles particles;
    private NautilusRenderer.Mesh island, ship, water;

    @Override public void load(NautilusRenderer renderer) throws IOException {
        // At this depth the terrain shader has fully blended into the sky.
        renderer.setFarPlane(1250);
        actors=new AnimatedMeshes(renderer);
        particles=new WeatherParticles();
        gate=renderer.loadMesh("gate.mesh");
        left=renderer.loadMesh("left.mesh");
        right=renderer.loadMesh("right.mesh");
        piston=renderer.loadMesh("piston.mesh");
        wheels=renderer.loadMesh("wheels.mesh");
        Matrix.setIdentityM(identity,0);
        island = renderer.loadMesh("island.mesh");
        water = renderer.loadMesh("water.mesh");
        ship = renderer.loadMesh("nautilus.mesh");
    }

    @Override public void effects(NautilusRenderer renderer,float time,float rain,float wet,float[] vehicle){
        particles.draw(renderer,time,rain,wet,vehicle);
    }

    @Override public void prefetch(int id) {
        if(actors!=null)actors.prepare(id);
    }

    @Override public void parts(NautilusRenderer renderer,float[] matrices,int length) {
        if(length<32)return;
        renderer.draw(gate,identity);
        for(int i=0;i<length/16;i++){
            System.arraycopy(matrices,i*16,transform,0,16);
            renderer.draw(i==0?left:i==1?right:i%2==0?piston:wheels,transform);
        }
    }

    @Override public void actors(NautilusRenderer renderer,float[] data,int length) {
        actors.draw(renderer,data,length);
        glEnable(GL_BLEND);
        glBlendColor(0,0,0,.62f);
        glBlendFunc(GL_CONSTANT_ALPHA,GL_ONE_MINUS_CONSTANT_ALPHA);
        renderer.draw(water,identity);
        glDisable(GL_BLEND);
    }

    @Override public void draw(NautilusRenderer renderer, long timeNs, float[] vehicle) {
        if (vehicle != null) renderer.draw(ship,vehicle);
        renderer.draw(island,identity);
    }
}
