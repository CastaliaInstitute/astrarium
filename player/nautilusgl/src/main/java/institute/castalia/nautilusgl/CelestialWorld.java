package institute.castalia.nautilusgl;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import static android.opengl.GLES30.*;

/** Sky layers use the host camera's full view-projection matrix, including its lens. */
public final class CelestialWorld implements WebSceneView.World {
    public enum Layer { EARTH, GAIA }
    private final Layer layer;
    private int program, vao, texture, vertices, transform;

    public CelestialWorld(Layer layer) { this.layer = layer; }

    private static FloatBuffer buffer(int floats) {
        return ByteBuffer.allocateDirect(floats * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
    }

    private FloatBuffer globe(NautilusRenderer renderer) throws IOException {
        ByteBuffer image = renderer.read("sky/planets/earth-blue-marble.jpg");
        byte[] bytes = new byte[image.remaining()];
        image.get(bytes);
        Bitmap bitmap = BitmapFactory.decodeByteArray(bytes,0,bytes.length);
        if (bitmap == null) throw new IOException("Unable to decode Earth texture");
        int[] ids = new int[1];
        glGenTextures(1,ids,0);
        texture = ids[0];
        glBindTexture(GL_TEXTURE_2D,texture);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        GLUtils.texImage2D(GL_TEXTURE_2D,0,bitmap,0);
        bitmap.recycle();
        glGenerateMipmap(GL_TEXTURE_2D);
        FloatBuffer data = buffer(96*48*6*5);
        int[] dx = {0,0,1,1,0,1}, dy = {0,1,0,0,1,1};
        for (int row=0; row<48; row++) {
            for (int col=0; col<96; col++) {
                for (int i=0; i<6; i++) {
                    float u=(col+dx[i])/96f, v=(row+dy[i])/48f;
                    double lon=u*2*Math.PI, polar=v*Math.PI;
                    data.put((float)(-Math.cos(lon)*Math.sin(polar)));
                    data.put((float)Math.cos(polar));
                    data.put((float)(Math.sin(lon)*Math.sin(polar)));
                    data.put(u).put(v);
                }
            }
        }
        return data;
    }

    private FloatBuffer stars(NautilusRenderer renderer) throws IOException {
        FloatBuffer catalog = renderer.read("sky/gaia-dr3-bright.f32").asFloatBuffer();
        if (catalog.remaining()%5 != 0) throw new IOException("Incomplete Gaia records");
        FloatBuffer data = buffer(catalog.remaining()/5*6);
        while (catalog.hasRemaining()) {
            double ra=catalog.get(), dec=catalog.get();
            float magnitude=catalog.get(), color=catalog.get();
            catalog.get(); // Parallax is unused for the fixed sky sphere.
            double hue=Float.isNaN(color)?.42:Math.min(1,Math.max(0,(color+.3)/3.5));
            double light=Math.max(.015,Math.min(1,.29*Math.pow(10,-.16*(magnitude-5))));
            data.put((float)(7000*Math.cos(dec)*Math.cos(ra)));
            data.put((float)(7000*Math.sin(dec)));
            data.put((float)(7000*Math.cos(dec)*Math.sin(ra)));
            data.put(srgb(light*(.73+.27*hue))).put(srgb(light*(.94-.20*hue))).put(srgb(light*(1-.49*hue)));
        }
        return data;
    }

    private static float srgb(double value) {
        return (float)(1.055*Math.pow(value,1/2.4)-.055);
    }

    @Override public void load(NautilusRenderer renderer) throws IOException {
        boolean earth = layer == Layer.EARTH;
        FloatBuffer data = earth ? globe(renderer) : stars(renderer);
        int stride = earth ? 5 : 6;
        vertices = data.position()/stride;
        data.flip();
        program = NautilusRenderer.link("""
            #version 300 es
            layout(location=0) in vec3 position;
            layout(location=1) in vec3 attributeValue;
            uniform mat4 transform;
            out mediump vec3 value;
            void main(){
                gl_Position=transform*vec4(position,1.);
                gl_PointSize=1.6;
                value=attributeValue;
            }
            """, earth ? """
            #version 300 es
            precision mediump float;
            in vec3 value;
            uniform sampler2D atlas;
            out vec4 pixel;
            void main(){pixel=texture(atlas,value.xy);}
            """ : """
            #version 300 es
            precision mediump float;
            in vec3 value;
            out vec4 pixel;
            void main(){pixel=vec4(value,1.);}
            """);
        transform=glGetUniformLocation(program,"transform");
        int[] ids=new int[1];
        glGenVertexArrays(1,ids,0);
        vao=ids[0];
        glBindVertexArray(vao);
        glGenBuffers(1,ids,0);
        glBindBuffer(GL_ARRAY_BUFFER,ids[0]);
        glBufferData(GL_ARRAY_BUFFER,data.remaining()*4,data,GL_STATIC_DRAW);
        glEnableVertexAttribArray(0);
        glVertexAttribPointer(0,3,GL_FLOAT,false,stride*4,0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1,stride-3,GL_FLOAT,false,stride*4,12);
        glClearColor(earth?.569f:.008f,earth?.733f:.016f,earth?.839f:.039f,1);
    }

    @Override public void draw(NautilusRenderer renderer,long timeNs,float[] vehicle) {
        glUseProgram(program);
        glUniformMatrix4fv(transform,1,false,renderer.cameraMatrix(),0);
        glBindVertexArray(vao);
        if(layer==Layer.EARTH)glBindTexture(GL_TEXTURE_2D,texture);
        glDrawArrays(layer==Layer.EARTH?GL_TRIANGLES:GL_POINTS,0,vertices);
    }
}
