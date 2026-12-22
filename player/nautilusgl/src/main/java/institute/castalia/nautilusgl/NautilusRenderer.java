package institute.castalia.nautilusgl;

import android.content.res.AssetManager;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import static android.opengl.GLES30.*;

public final class NautilusRenderer implements GLSurfaceView.Renderer {
    public interface Scene {
        default void requestFrame() {}
        void load(NautilusRenderer renderer) throws IOException;
        void render(NautilusRenderer renderer, long frameTimeNs);
    }

    public static final class Mesh {
        private final int vao, indexType, indexBytes;
        private final int[] counts;
        private final float[] bounds;

        private Mesh(int vao, int vertices, int[] counts, float[] bounds) {
            this.vao = vao;
            indexType = vertices <= 65535 ? GL_UNSIGNED_SHORT : GL_UNSIGNED_INT;
            indexBytes = vertices <= 65535 ? 2 : 4;
            this.counts = counts;
            this.bounds = bounds;
        }
    }

    private final AssetManager assets;
    private final Scene scene;
    private final float[] projection = new float[16];
    private final float[] viewProjection = new float[16];
    private final float[] transform = new float[16];
    private int program, matrixLocation, wetLocation;
    private float farPlane=5600;
    /** Set during scene load, before the first surface size callback. */
    public void setFarPlane(float distance){
        if(!(distance>1)||Float.isInfinite(distance))throw new IllegalArgumentException("Invalid far plane");
        farPlane=distance;
    }
    void immersion(float amount){
        glUniform1f(wetLocation,amount);
        glClearColor(.64f-.58f*amount,.78f-.45f*amount,.83f-.47f*amount,1);
    }

    public NautilusRenderer(AssetManager assets, Scene scene) {
        this.assets = assets;
        this.scene = scene;
    }

    public void requestFrame(){ scene.requestFrame(); }

    public ByteBuffer read(String path) throws IOException {
        try (InputStream stream = assets.open(path)) {
            ByteBuffer data = ByteBuffer.allocateDirect(stream.available()).order(ByteOrder.LITTLE_ENDIAN);
            byte[] block = new byte[16384];
            int bytes;
            while ((bytes = stream.read(block)) != -1) data.put(block, 0, bytes);
            data.flip();
            return data;
        }
    }

    public Mesh loadMesh(String path) throws IOException {
        ByteBuffer data = read(path);
        int vertices = data.getInt(), count = data.getInt(), ranges = data.getInt();
        int indexBytes = vertices <= 65535 ? 2 : 4;
        if (vertices < 0 || count < 0 || ranges < 1 ||
                vertices * 16L + count * (long)indexBytes + ranges * 28L != data.remaining())
            throw new IOException("Malformed mesh " + path);
        int[] counts = new int[ranges];
        float[] bounds = new float[ranges * 6];
        int remaining = count;
        for (int i = 0; i < ranges; i++) {
            counts[i] = data.getInt();
            if (counts[i] < 0 || counts[i] > remaining || counts[i] % 3 != 0)
                throw new IOException("Invalid mesh range " + path);
            remaining -= counts[i];
            for (int j = 0; j < 6; j++) bounds[i*6+j] = data.getFloat();
        }
        if (remaining != 0) throw new IOException("Incomplete mesh " + path);
        int indexOffset = data.position() + vertices * 16;
        int[] buffers = new int[2], vao = new int[1];
        glGenVertexArrays(1, vao, 0);
        glBindVertexArray(vao[0]);
        glGenBuffers(2, buffers, 0);
        glBindBuffer(GL_ARRAY_BUFFER, buffers[0]);
        glBufferData(GL_ARRAY_BUFFER, vertices * 16, data, GL_STATIC_DRAW);
        glEnableVertexAttribArray(0);
        glVertexAttribPointer(0, 3, GL_FLOAT, false, 16, 0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 3, GL_UNSIGNED_BYTE, true, 16, 12);
        data.position(indexOffset);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, buffers[1]);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, count * indexBytes, data, GL_STATIC_DRAW);
        glBindVertexArray(0);
        return new Mesh(vao[0], vertices, counts, bounds);
    }

    private static int shader(int type, String source) {
        int shader = glCreateShader(type);
        glShaderSource(shader, source);
        glCompileShader(shader);
        int[] ok = new int[1];
        glGetShaderiv(shader, GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException(glGetShaderInfoLog(shader));
        return shader;
    }

    static int link(String vertex,String fragment) {
        return linkCompiled(shader(GL_VERTEX_SHADER,vertex),shader(GL_FRAGMENT_SHADER,fragment));
    }

    private static int linkCompiled(int vertex,int fragment) {
        int program = glCreateProgram();
        glAttachShader(program, vertex);
        glAttachShader(program, fragment);
        glLinkProgram(program);
        int[] linked = new int[1];
        glGetProgramiv(program, GL_LINK_STATUS, linked, 0);
        if (linked[0] == 0) throw new IllegalStateException(glGetProgramInfoLog(program));
        glDeleteShader(vertex);
        glDeleteShader(fragment);
        return program;
    }

    @Override public void onSurfaceCreated(GL10 gl, EGLConfig config) {
        int vertex = shader(GL_VERTEX_SHADER, """
            #version 300 es
            layout(location=0) in vec3 position;
            layout(location=1) in vec3 color;
            uniform mat4 transform;
            uniform float wet;
            out lowp vec3 tint;
            void main(){
                gl_Position=transform*vec4(position,1.);
                tint=mix(color,vec3(.64,.78,.83),smoothstep(80.,1250.,gl_Position.w));
                tint=mix(tint,vec3(.06,.33,.36),wet*(.15+.85*smoothstep(4.,98.,gl_Position.w)));
            }
            """);
        int fragment = shader(GL_FRAGMENT_SHADER, """
            #version 300 es
            precision lowp float;
            in vec3 tint;
            out vec4 pixel;
            void main(){ pixel=vec4(tint,1.); }
            """);
        program = linkCompiled(vertex,fragment);
        wetLocation=glGetUniformLocation(program,"wet");
        matrixLocation = glGetUniformLocation(program, "transform");
        glEnable(GL_DEPTH_TEST);
        glClearColor(.64f,.78f,.83f,1);
        try { scene.load(this); }
        catch (IOException error) { throw new IllegalStateException(error); }
    }

    @Override public void onSurfaceChanged(GL10 gl, int width, int height) {
        glViewport(0,0,width,height);
        Matrix.perspectiveM(projection,0,46,(float)width/height,1,farPlane);
        android.util.Log.i("NautilusGL", "Viewport " + width + "x" + height);
    }

    private final float[] cameraMatrix = new float[16];
    float[] cameraMatrix() { return cameraMatrix; }

    public void camera(float[] view) {
        System.arraycopy(view,0,cameraMatrix,0,16);
        Matrix.multiplyMM(viewProjection,0,projection,0,view,0);
    }

    void setViewProjection(int location) { glUniformMatrix4fv(location,1,false,viewProjection,0); }
    void restoreProgram() { glUseProgram(program); }

    public void draw(Mesh mesh, float[] model) {
        Matrix.multiplyMM(transform,0,viewProjection,0,model,0);
        drawClip(mesh, transform);
    }

    /** Draw a model whose double-precision host already composed the clip matrix. */
    public void drawClip(Mesh mesh, float[] transform) {
        glUseProgram(program);
        glUniformMatrix4fv(matrixLocation,1,false,transform,0);
        glBindVertexArray(mesh.vao);
        int first = 0, run = 0;
        for (int i = 0; i < mesh.counts.length; i++) {
            if (mesh.counts.length == 1 || intersectsClipVolume(mesh.bounds,i*6,transform)) {
                run += mesh.counts[i];
            } else {
                if (run > 0) glDrawElements(GL_TRIANGLES,run,mesh.indexType,first * mesh.indexBytes);
                first += run + mesh.counts[i];
                run = 0;
            }
        }
        if (run > 0) glDrawElements(GL_TRIANGLES,run,mesh.indexType,first * mesh.indexBytes);
    }

    // Test each box against the six clip planes in model coordinates.
    static boolean intersectsClipVolume(float[] box, int i, float[] transform) {
        for (int axis = 0; axis < 3; axis++) {
            for (int sign = -1; sign <= 1; sign += 2) {
                float x = transform[3] + sign * transform[axis];
                float y = transform[7] + sign * transform[axis+4];
                float z = transform[11] + sign * transform[axis+8];
                float distance = x*box[i] + y*box[i+1] + z*box[i+2] +
                        transform[15] + sign * transform[axis+12];
                float radius = Math.abs(x)*box[i+3] + Math.abs(y)*box[i+4] + Math.abs(z)*box[i+5];
                if (distance + radius < -.001f) return false;
            }
        }
        return true;
    }

    private final int[] transientAttachments = { GL_DEPTH };

    @Override public void onDrawFrame(GL10 gl) {
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        glUseProgram(program);
        scene.render(this,System.nanoTime());
        // The next frame clears depth. Avoid storing depth tiles to system memory.
        glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientAttachments,0);
    }
}
