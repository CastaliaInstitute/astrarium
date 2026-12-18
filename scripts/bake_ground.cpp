// Offline horizon visibility for the plaza, paths and forest floor.
// Build with c++ -std=c++17 -O3 scripts/bake_ground.cpp -o /tmp/bake-ground
// Run from the repository root after exporting terrain.bin and canopy.py.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <vector>
using namespace std;
constexpr int N=1536;
constexpr float step=1600.f/N;
struct Point {float x,y,z;};
struct Vertex {Point p,n,color;};
struct Part {int32_t kind,vertices,indices;Point center;float radius;};
static_assert(sizeof(Vertex)==36 && sizeof(Part)==28);
static float topo[N][N];
static uint8_t lightmap[N][N];

void raster(Point a, Point b, Point c){
    for(auto p:{&a,&b,&c}){
        p->x=(p->x+800)/step-.5f;
        p->z=(p->z+932)/step-.5f;
    }
    float bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
    float d=bx*cz-bz*cx;
    if(abs(d)<1.e-5f)return;
    int x0=max(0,int(floor(min({a.x,b.x,c.x})))),x1=min(N-1,int(ceil(max({a.x,b.x,c.x}))));
    int z0=max(0,int(floor(min({a.z,b.z,c.z})))),z1=min(N-1,int(ceil(max({a.z,b.z,c.z}))));
    for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){
        float u=((x-a.x)*cz-(z-a.z)*cx)/d,v=((z-a.z)*bx-(x-a.x)*bz)/d;
        if(u>=0 && v>=0 && u+v<=1)
            topo[z][x]=max(topo[z][x],a.y+u*(b.y-a.y)+v*(c.y-a.y));
    }
}
int main(){
    string folder="player/projectorlauncher/src/main/assets/scene/";
    ifstream input(folder+"terrain.bin",ios::binary);
    input.exceptions(ios::badbit|ios::failbit);
    int count;input.read((char*)&count,4);
    for(int i=0;i<count;i++){
        Part p;input.read((char*)&p,sizeof p);
        vector<Vertex> v(p.vertices);
        vector<uint32_t> idx(p.indices);
        input.read((char*)v.data(),sizeof(Vertex)*v.size());
        input.read((char*)idx.data(),4*idx.size());
        if(p.kind!=2 && p.kind!=3 && p.kind!=10 && p.kind!=12)continue;
        for(int j=0;j<p.indices;j+=3)
            raster(v.at(idx.at(j)).p,v.at(idx.at(j+1)).p,v.at(idx.at(j+2)).p);
    }
    // Integrate 16 azimuths with decreasing influence from distant occluders.
    struct Sample {int dx,dz;float inv,weight;};
    vector<Sample> rays[16];
    for(int i=0;i<16;i++){
        float angle=i*6.2831853f/16;
        for(float r:{1.f,2.f,3.f,5.f,8.f,12.f,18.f,27.f})
            rays[i].push_back({int(round(r*cos(angle))),int(round(r*sin(angle))),1/(step*r),1/(1+.053f*r)});
    }
    for(int z=0;z<N;z++)for(int x=0;x<N;x++){
        float occlusion=0;
        for(auto &ray:rays){
            float horizon=0;
            for(auto s:ray){
                int j=x+s.dx,k=z+s.dz;
                if(j<0||j>=N||k<0||k>=N)continue;
                float slope=max(0.f,topo[k][j]-.25f)*s.inv;
                horizon=max(horizon,s.weight*slope*slope/(1+slope*slope));
            }
            occlusion+=horizon;
        }
        lightmap[z][x]=uint8_t(round(255*(1-.72f*occlusion/16)));
    }
    ofstream output(folder+"ground.r8",ios::binary);
    output.write((char*)lightmap,sizeof lightmap);
    return output?0:1;
}
