import {forestDebris} from './duff.js'
import {summit} from './summit.js'
import {earthProfile,soilGLSL,dirtNormalGLSL} from './earthworks.js'
import {yardGLSL} from './mcclean.js'
import {tracks,carriageTracks,trackGLSL,roadRelief} from './draft.js'
import {brian} from './brian.js'
import {square,streetTexture} from './town.js'
import {width,depth,surveyGLSL,project} from './survey.js'
import {angle,copse,parcelTexture,parcelHeight,valleyOrigin,valleyHeight} from './parcels.js'
import {leister} from './leister.js'
import {canopyGLSL,groundCover,groveCenter,ridgeWindow,slopeCenter} from './landscape.js'
import * as T from '../vendor/three.module.js'

// Local tangent approximation at 39.82° N. Units are metres, north is -Z.
// Oak Ridge and Culp’s Hill use NPS access points. The Angle is an aerial trace.
export const sites = [
  {name:'Oak Ridge',lat:39.84389236,lon:-77.24191725},
  {name:'Culp’s Hill',lat:39.82002410,lon:-77.22013235},
  {name:'Cemetery Ridge',...angle}
]
const n=768
export {project}
export function coordinates(x,z){
  return [(39.82-z/111030).toFixed(5)+'° N',(77.24-x/85590).toFixed(5)+'° W']
}

export async function loadTerrain(){
  const [response,photo,grass,archive,woods,pasture,insets]=await Promise.all([
    fetch('./elevation.u16'),new T.TextureLoader().loadAsync('./naip.webp'),
    new T.TextureLoader().loadAsync('./grass.jpg'),
    new T.TextureLoader().loadAsync('./warren.jpg'),
    new T.TextureLoader().loadAsync('./woodland.jpg'),
    new T.TextureLoader().loadAsync('./pasture.jpg'),
    new T.TextureLoader().loadAsync('./insets.webp')
  ])
  if(!response.ok) throw Error('Missing elevation grid')
  const data=new Uint16Array(await response.arrayBuffer())
  if(data.length!==(n+1)**2) throw Error('Incorrect elevation grid size')
  archive.colorSpace=T.SRGBColorSpace
  archive.anisotropy=4
  for(const map of [grass,woods,pasture]){
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=4
  }
  insets.colorSpace=T.SRGBColorSpace
  insets.anisotropy=4
  photo.colorSpace=T.SRGBColorSpace
  photo.anisotropy=4
  const geometry=new T.PlaneGeometry(width,depth,n,n).rotateX(-Math.PI/2)
  const pos=geometry.attributes.position
  const colors=new Float32Array(data.length*3)
  for(let i=0;i<data.length;i++){
    pos.setY(i,data[i]/10)
    const x=pos.getX(i), z=pos.getZ(i)
    const tint=.83+.1*Math.sin(x*.017+z*.028)+.07*Math.cos(z*.09-x*.034)
    colors.set([1.25*tint,1.1*tint,.8*tint],i*3)
  }
  geometry.computeVertexNormals()
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const treeCover={value:null},treeSun={value:new T.Vector3()}
  const era={value:0}, mapWeight={value:0}
  const excavation={value:new T.Vector2(1e5,1e5)}
  const parcels=parcelTexture(),streets=streetTexture()
  const farm=project(leister.lat,leister.lon)
  const farmOrigin={value:new T.Vector2(farm.x,farm.z)}
  const debris=forestDebris()
  const material=new T.MeshStandardMaterial({map:photo,vertexColors:true,roughness:1})
  material.onBeforeCompile=shader=>{
    shader.uniforms.roadActive=roadActive
    shader.uniforms.carriageRuns=carriageTracks.runs
    shader.uniforms.carriageActive=carriageTracks.active
    shader.uniforms.teamActive=tracks.active
    shader.uniforms.wheelRuns=tracks.wheels
    shader.uniforms.hoofRuns=tracks.prints
    shader.uniforms.insets={value:insets}
    shader.uniforms.centers={value:[...sites.map(s=>project(s.lat,s.lon)),farm,square,project(brian.lat,brian.lon),project(summit.lat,summit.lon)]
      .map(p=>new T.Vector2(p.x,p.z))}
    shader.uniforms.excavation=excavation
    shader.uniforms.era=era
    shader.uniforms.mapWeight=mapWeight
    shader.uniforms.warren={value:archive}
    shader.uniforms.grassMap={value:grass}
    shader.uniforms.woods={value:woods}
    shader.uniforms.debris={value:debris}
    shader.uniforms.pasture={value:pasture}
    shader.uniforms.cover={value:groundCover}
    shader.uniforms.farmOrigin=farmOrigin
    shader.uniforms.streets={value:streets}
    shader.uniforms.parcels={value:parcels}
    shader.uniforms.treeCover=treeCover
    shader.uniforms.treeSun=treeSun
    shader.fragmentShader=canopyGLSL+'#ifdef LOCAL_SOIL\n'+soilGLSL+'\n#endif\n'+'uniform vec3 carriageRuns['+carriageTracks.runs.value.length+']; uniform bool carriageActive,teamActive,roadActive; uniform vec3 wheelRuns[4],hoofRuns[4]; uniform sampler2D streets,insets; uniform vec2 centers[7]; uniform vec2 farmOrigin; uniform highp sampler2DArray cover; uniform sampler2D woods,pasture,parcels,debris; uniform vec2 excavation; uniform float mapWeight; uniform sampler2D warren; uniform sampler2D grassMap; uniform float era;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 relative = (vMapUv-.5)*vec2(6847.2,-8882.4)-excavation;
        relative=vec2(relative.y,-relative.x);
        #ifndef LOCAL_SOIL
          if(abs(relative.x)<6.6 && abs(relative.y)<2.2) discard;
        #endif
        #ifndef ROAD_RELIEF
          if(roadActive){
            vec2 localRoad=(vMapUv-.5)*vec2(6847.2,-8882.4)-centers[0];
            float lateral=abs(localRoad.x+8.);
            // A discard affects the entire multisampled pixel. Retain
            // the base surface unless the lane covers every sample,
            // especially when viewed almost parallel to the road.
            vec2 guard=fwidth(localRoad)+vec2(.005,.01);
            if(abs(localRoad.y-9.)+guard.y<9.5 &&
              min(abs(lateral-.86),abs(lateral-.182))+guard.x<.12) discard;
          }
        #endif
        vec3 aerial = texture2D(map,vMapUv).rgb;
        // Each PASDA inset spans .006 degrees. Atlas rows start at the north.
        if(era<1.){
          vec2 world=(vMapUv-.5)*vec2(6847.2,-8882.4);
          vec2 tile=vec2(0.);
          float weight=0.;
          for(int i=0;i<6;i++){
            vec2 delta=(world-centers[i])/vec2(513.54,-666.18);
            float edge=max(abs(delta.x),abs(delta.y));
            if(edge<.5 && 1.-smoothstep(.41,.5,edge)>weight){
              weight=1.-smoothstep(.41,.5,edge);
              tile=delta+.5+vec2(i%3,1-i/3);
            }
          }
          aerial=mix(aerial,texture2D(insets,tile/vec2(3.,2.)).rgb,weight);
        }
        vec2 q = vMapUv * vec2(6847.,8882.);
        vec3 detail = texture2D(grassMap,q*.32).rgb;
        vec3 broad = texture2D(grassMap,mat2(.74,.67,-.67,.74)*q*.068).rgb;
        // Each location owns one persistent ground-cover layer. Resolve
        // it by world coordinates, including while another stop is active.
        vec2 worldPoint=(vMapUv-.5)*vec2(6847.2,-8882.4);
        int stopIndex=0;
        vec2 field=worldPoint-centers[0];
        for(int i=1;i<5;i++){
          vec2 offset=worldPoint-centers[i];
          if(dot(offset,offset)<dot(field,field)){
            field=offset;
            stopIndex=i;
          }
        }
        if(stopIndex==1) field=vec2(field.y,-field.x);
        if(stopIndex==2) field=vec2(-field.y,field.x);
        vec2 uvLocal=field/140.;
        vec4 mask=texture(cover,vec3(uvLocal+.5,float(stopIndex)));
        float rangeFade=1.-smoothstep(.41,.5,max(abs(uvLocal.x),abs(uvLocal.y)));
        mask=mix(vec4(.0,.0,.48,1.),mask,rangeFade);
        vec3 dirt=texture2D(woods,q*.248).rgb;
        vec3 shortGrass=texture2D(pasture,q*.276).rgb;
        vec3 grassTint=vColor.rgb;
        #ifdef LOCAL_SOIL
          grassTint=vec3(1.25,1.1,.8)*vColor.b;
        #endif
        vec3 herb=mix(shortGrass*vec3(.83,1.,.68),grassTint*mix(detail,broad,.29),mask.b);
        vec3 meadow=mix(herb,dirt*vec3(.94,.92,.82),mask.r);
        meadow=mix(meadow,dirt*vec3(1.9,1.57,1.18),mask.g)*mask.a;
        // Approximate affine registration from the 3072px NAIP image to Warren's
        // 3840x4258 sheet. Control points and limitations are in the source notes.
        vec2 p = vec2(vMapUv.x,1.-vMapUv.y)*3072.;
        vec2 chart = ${surveyGLSL};
        // Three regions of the Warren sheet share a sampler. Fade each
        // region independently before its UV reaches the packed seam.
        bool northern=chart.y<1700.;
        vec2 extent=northern?vec2(1500.,900.):vec2(1500.);
        vec2 offset=chart-(northern?vec2(1385.,550.):vec2(1448.,1996.));
        vec2 survey=offset/extent;
        vec2 parcelUV=(offset+vec2(0.,northern?1500.:0.))/vec2(1500.,${parcelHeight}.);
        vec3 region=texture2D(parcels,parcelUV).rgb;
        float fieldMix=smoothstep(27.,72.,length(field))*
          (1.-smoothstep(.458,.5,max(abs(survey.x-.5),abs(survey.y-.5))));
        // Overlap the central trace to avoid a seam across the valley.
        vec2 south=chart-vec2(${valleyOrigin[0]-150}.,${valleyOrigin[1]}.);
        vec2 edgeDist=abs(south/vec2(1500.,${valleyHeight}.)-.5);
        float valley=1.-smoothstep(.406,.496,max(edgeDist.x,edgeDist.y));
        vec2 southUV=(south+vec2(0.,2400.))/vec2(1500.,${parcelHeight}.);
        region=mix(region,texture2D(parcels,southUV).rgb,valley);
        fieldMix=max(fieldMix,valley);
        vec3 crops=mix(vec3(.59,.96,.59),vec3(1.49,1.14,.81),region.b)*meadow;
        vec3 woodlandFloor=mix(dirt*vec3(.81,.72,.52),herb*vec3(.53,.66,.43),.32+.28*broad.r);
        // Broad, irregular changes in ground cover remain visible when
        // the metre-scale grass texture has averaged to a uniform color.
        vec2 fieldDrift=texture2D(woods,worldPoint*.0037).rg-.13;
        vec2 swale=mat2(.008,.003,-.003,.008)*worldPoint+.19*fieldDrift;
        float swardTone=texture2D(pasture,swale).g;
        float flecks=texture2D(woods,worldPoint*.042+.12*fieldDrift).r;
        float moisture=smoothstep(.11,.43,swardTone+.46*flecks);
        float coverGain=.71+.42*moisture+.33*flecks;
        crops*=mix(vec3(1.08,.92,.79),vec3(.91,1.06,.92),moisture)*coverGain;
        woodlandFloor*=.75+.52*moisture+.32*flecks;
        // At grazing angles a single ground texel can cover a long
        // strip of field. Preserve mottled tufts between the last modeled
        // blades and the horizon, with the pattern fixed to survey space.
        float fieldDistance=length(worldPoint-cameraPosition.xz);
        float middle=smoothstep(12.,34.,fieldDistance)*(1.-smoothstep(96.,225.,fieldDistance));
        vec2 stalkUV=mat2(.089,.047,-.047,.089)*worldPoint+.21*fieldDrift;
        float straw=texture2D(pasture,stalkUV,-1.25).g;
        float strawDensity=smoothstep(.08,.32,straw+.31*flecks);
        crops*=mix(vec3(1.),mix(vec3(.61,.65,.51),vec3(1.14,1.09,.94),strawDensity),middle*(1.-region.g));
        crops=mix(crops,woodlandFloor,region.r);
        vec2 yard=worldPoint-farmOrigin;
        // Vary the direction of the illustrated planting rows by parcel.
        if(yard.x<12. && yard.x> -390. && yard.y> -155. && yard.y<415.){
          float edge=min(min(yard.x+390.,12.-yard.x),min(yard.y+155.,415.-yard.y));
          vec2 axis=region.b>.5?vec2(.997,-.072):vec2(.087,.996);
          float across=dot(yard,axis),along=dot(yard,axis.yx);
          float row=across+.24*sin(along*.091+across*.032)+.065*sin(along*.31)+.17*sin(across*.54);
          float variation=texture2D(pasture,mat2(.008,.003,-.003,.008)*yard).g;
          float soil=texture2D(woods,yard*.013).r;
          float growth=clamp(.67+.89*variation+.48*soil,.7,1.22);
          float clarity=1.-smoothstep(.12,.62,fwidth(row));
          float ridges=sin(5.4*row)+.43*sin(10.8*row);
          float strip=sin(.71*row+2.*soil)*.53+sin(.23*row+.4*sin(along*.07))*.34;
          float wear=smoothstep(.06,.32,variation+.4*soil);
          float mixField=smoothstep(0.,17.,edge)*(1.-region.g)*(1.-region.r);
          vec3 tint=mix(vec3(.55,.94,.67),vec3(1.28,1.06,.76),region.b);
          tint=mix(tint,vec3(.87,.89,.71),.28*(1.-wear));
          crops*=mix(vec3(1.),tint*growth*(1.+wear*(.065*strip+.117*clarity*ridges)),mixField);
        }
        float localRoad=(1.-smoothstep(115.,238.,abs(yard.y)))*
          (1.-smoothstep(7.,12.,abs(yard.x-20.73-.044*yard.y)));
        // The survey locates the road. Rut spacing and wear are illustrative.
        {
          float lane=region.g;
          float grit=.13*(flecks-.16)+.1*(detail.r-.22);
          float coverage=smoothstep(.21,.58,lane+grit)*(1.-localRoad);
          float sharp=1.-smoothstep(.04,.33,fwidth(lane));
          float ruts=1.-smoothstep(.022,.092,abs(lane-.76+grit*.34));
          float center=smoothstep(.82,.96,lane);
          vec3 road=mix(vec3(.33,.235,.13),dirt*vec3(2.1,1.68,1.26)+.018,.51);
          road*=.87+.33*flecks+.18*moisture-.26*ruts*sharp;
          road=mix(road,crops,.23*center*sharp);
          crops=mix(crops,road,coverage);
        }
        meadow=mix(meadow,crops,fieldMix);
        float duffCover=mix(mask.r*(1.-mask.g),region.r*(1.-smoothstep(.09,.35,region.g)),fieldMix);
        vec2 hill=worldPoint-centers[6]-vec2(${slopeCenter.toFixed(1)},0.);
        float margin=max(abs(hill.x),abs(hill.y));
        if(margin<70.){
          vec4 coverHill=texture(cover,vec3(hill/140.+.5,7.));
          vec3 sunGrass=mix(herb*vec3(1.24,1.02,.68),shortGrass*vec3(.74,.92,.56),coverHill.g);
          vec3 stony=mix(sunGrass,dirt*vec3(1.15,1.02,.84),coverHill.r)*coverHill.a;
          stony*=mix(vec3(1.),vec3(.47,.61,.42),coverHill.b);
          duffCover*=smoothstep(53.,69.,margin);
          meadow=mix(meadow,stony,1.-smoothstep(53.,69.,margin));
        }
        // Retain regional roads and woodland, but blend out the farm
        // furrows where pastureTile supplies individual blades.
        vec2 ridge=(worldPoint-centers[2]).yx*vec2(-1.,1.);
        vec4 bounds=vec4(${ridgeWindow.join(',')});
        vec2 ridgeUV=(ridge-bounds.xy)/bounds.zw;
        if(max(abs(ridgeUV.x-.5),abs(ridgeUV.y-.5))<.5){
          vec4 sward=texture(cover,vec3(ridgeUV,6.));
          float border=smoothstep(-105.,-72.,ridge.x)*(1.-smoothstep(152.,170.,ridge.x))*
            smoothstep(-106.,-80.,ridge.y)*(1.-smoothstep(12.,34.,ridge.y));
          float bend=smoothstep(132.,147.,ridge.x)*(1.-smoothstep(152.,164.,ridge.x))*
            smoothstep(-14.,-5.,ridge.y)*(1.-smoothstep(76.,90.,ridge.y));
          float dry=smoothstep(.27,.76,.68*sward.r+.32*sward.g);
          vec3 turf=mix(shortGrass,detail,.34+.23*sward.a);
          turf*=mix(vec3(.72,.91,.53),vec3(1.34,1.13,.74),dry)*(.77+.42*sward.g);
          float margin=max(border,bend)*(1.-region.r)*(1.-region.g);
          meadow=mix(meadow,turf,margin*fieldMix*.94);
          meadow*=1.-.55*(1.-sward.b)*margin;
        }
        // Scrub and leaf litter interrupt the fields on the shallow rock.
        vec2 thicket=ridge-vec2(${copse.north}.,${copse.east}.);
        float scrub=length(thicket/vec2(${copse.rx}.,${copse.rz}.));
        if(scrub<1.65){
          float edge=scrub+.24*(moisture-.5)+.33*(flecks-.19);
          vec3 floorTint=mix(woodlandFloor,herb*vec3(1.12,1.04,.68),smoothstep(.64,1.21,edge));
          duffCover=max(duffCover,1.-smoothstep(.73,1.23,edge));
          meadow=mix(meadow,floorTint,1.-smoothstep(1.16,1.56,edge));
        }
        vec2 grove=worldPoint-centers[5]-vec2(${groveCenter.x},${groveCenter.z});
        if(max(abs(grove.x),abs(grove.y))<70.){
          vec4 shade=texture(cover,vec3(grove/140.+.5,5.));
          vec3 fragments=texture2D(woods,mat2(.63,.24,-.24,.63)*grove+.16*detail.rg).rgb;
          float canopy=smoothstep(.025,.82,shade.r*(.83+.87*broad.r)+shade.r*fragments.r);
          vec3 duff=mix(dirt,fragments,.42)*vec3(1.16,.96,.74);
          duffCover=max(duffCover,canopy);
          meadow=mix(meadow,duff,canopy)*shade.a;
        }
        // Let the road follow the actual terrain. Two worn tracks and
        // irregular verges fade into the regional field traces.
        if(abs(yard.x)<38. && abs(yard.y)<240.){
          float axis=abs(yard.x-20.73-.044*yard.y);
          float coverage=(1.-smoothstep(2.37,2.95,axis+detail.r*.74))*
            (1.-smoothstep(115.,238.,abs(yard.y)));
          float tracks=1.-smoothstep(.085,.26,abs(axis-.82+.04*sin(yard.y*.61)));
          vec3 road=dirt*vec3(2.1,1.68,1.26)*(.98-.36*tracks)+.018;
          duffCover*=1.-coverage;
          meadow=mix(meadow,road,coverage);
        }
        vec2 town=(vMapUv-.5)*vec2(6847.2,-8882.4)-vec2(${square.x},${square.z});
        if(max(abs(town.x),abs(town.y))<256.){
          vec2 street=texture2D(streets,town/512.+.5).rg;
          vec2 lane=abs(town.x)>abs(town.y)?town:town.yx;
          float wear=.14*sin(lane.x*.31)+.31*sin(lane.x*.083)+.032*sin(lane.x*1.9);
          float axle=abs(lane.y-2.21-wear);
          float other=abs(lane.y+2.32+.21*cos(lane.x*.23)+wear*.56);
          float groove=min(abs(axle-.79),abs(other-.79));
          float blur=min(.48,fwidth(lane.y));
          float ruts=1.-smoothstep(.025,.185+blur,groove+.065*(detail.g-.4));
          float traffic=smoothstep(4.,21.,abs(lane.x))*(.65+.35*sin(.48*lane.x+lane.y));
          ruts*=traffic*clamp(.35+3.*broad.r,.38,1.);
          float gutter=1.-smoothstep(.07,.54,abs(abs(lane.y)-6.31));
          float along=smoothstep(24.,32.,abs(lane.x));
          vec3 grit=texture2D(woods,mat2(.18,.34,-.34,.18)*town).rgb;
          float soilTone=texture2D(woods,town*.037).r;
          vec3 dust=(mix(dirt,grit,.38)*vec3(2.12,1.78,1.48)+.018)
            *clamp(.61+soilTone*2.7,.66,1.19)*(1.-.32*ruts-.49*gutter*along);
          vec3 walk=grit*vec3(1.68,1.39,1.16)+.022;
          float weight=1.-smoothstep(190.,228.,max(abs(town.x),abs(town.y)));
          duffCover*=1.-street.x*weight;
          meadow=mix(meadow,mix(dust,walk,street.y),street.x*weight);
        }
        // Two independently oriented patches break up repeats. Explicit
        // derivatives keep the filtering stable at the edge of woodland.
        float soilRelief=0.;
        vec2 leafUV=worldPoint/3.2;
        vec2 dxLeaf=dFdx(leafUV),dyLeaf=dFdy(leafUV);
        float closeLeaf=1.-smoothstep(.012,.07,max(length(dxLeaf),length(dyLeaf)));
        float coverageLeaf=duffCover*closeLeaf*(1.-mapWeight);
        if(coverageLeaf>.001 && era>0.){
          mat2 turnLeaf=mat2(.74,.45,-.45,.74);
          vec3 first=textureGrad(debris,leafUV,dxLeaf,dyLeaf).rgb;
          vec3 second=textureGrad(debris,turnLeaf*leafUV,turnLeaf*dxLeaf,turnLeaf*dyLeaf).rgb;
          float mass=smoothstep(.12,.36,second.g)*smoothstep(.07,.24,flecks);
          vec3 layer=mix(first,second,mass);
          vec3 tint=vec3(1.24,.86,.51)*layer.r*2.;
          vec3 pigment=mix(meadow*(.25+1.5*layer.r),(.58*meadow+.058)*tint,layer.g);
          meadow=mix(meadow,pigment,coverageLeaf);
          soilRelief=.012*(layer.b-.502)*coverageLeaf*era;
        }
        #ifdef LOCAL_SOIL
          // Continue the surrounding forest floor across the join. Only the
          // exposed interior changes colour, with mottling at two scales.
          vec2 drift=texture2D(woods,relative*.154).rg-.16;
          vec3 grain=texture2D(woods,relative*.84+drift*.16).rgb;
          vec3 crumbs=texture2D(woods,mat2(.31,.49,-.49,.31)*relative).rgb;
          float weather=smoothstep(.05,.37,crumbs.r+grain.r*.33);
          vec3 clay=mix(grain,crumbs,.45)*mix(vec3(1.08,.92,.77),vec3(1.62,1.17,.81),weather);
          float disturbed=smoothstep(.04,.93,vColor.r+.19*(weather-.5));
          vec3 finishSoil=soilFinish(vec3(relative.x,vColor.g,relative.y));
          soilRelief=mix(soilRelief,finishSoil.y*era*(1.-mapWeight),disturbed);
          float damp=1.-smoothstep(-.47,-.07,vColor.g+drift.y*.26);
          clay*=mix(vec3(1.13,1.06,.94),vec3(.56,.54,.51),damp);
          // Project across the steep faces using distance down the cut
          // to keep the forest-floor texture from stretching over the lip.
          float depthBelow=clamp(-vColor.g,0.,.52);
          float face=smoothstep(.16,.55,abs(dFdy(depthBelow))+abs(dFdx(depthBelow)));
          vec2 cutUV=vec2(relative.x,depthBelow+.06*drift.x+.02*relative.y);
          vec3 bankGrain=texture2D(woods,cutUV*vec2(1.24,1.8)).rgb;
          float lip=smoothstep(.0,.065,depthBelow)*(1.-smoothstep(.33,.48,depthBelow));
          vec3 bankTone=mix(vec3(.61,.49,.39),vec3(1.67,1.15,.72),
                            smoothstep(.055,.145,cutUV.y+.06*crumbs.r));
          clay=mix(clay,bankGrain*bankTone,.72*lip*(1.-face));
          float shade=.96+.18*max(vColor.g,0.)-.63*depthBelow;
          meadow=mix(meadow,clay*shade*finishSoil.x*(1.-.31*finishSoil.z),disturbed);
        #endif
        ${yardGLSL}
        ${trackGLSL}
        if(era>0. && mapWeight<1.){
          float outside=1.;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vec4 lightSpace=vDirectionalShadowCoord[0];
            outside=outsideShadow(lightSpace.xyz/lightSpace.w);
          #endif
          meadow*=canopyLight(worldPoint,outside);
        }
        vec2 uvChart = chart/vec2(3840.,4258.);
        vec3 paper = texture2D(warren,vec2(uvChart.x,1.-uvChart.y)).rgb;
        float inside = smoothstep(.079,.09,uvChart.y)*smoothstep(.04,.055,1.-uvChart.y);
        diffuseColor.rgb *= mix(aerial,mix(meadow,paper,mapWeight*inside),era);`)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        ${dirtNormalGLSL}
      `)
  }
  // Tiles share vertex data. Only submit nearby indices once fog hides the horizon.
  const mesh=new T.Group()
  const indices=geometry.index.array
  const tile=64
  for(let row=0;row<n;row+=tile) for(let col=0;col<n;col+=tile){
    const g=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(geometry.attributes)) g.setAttribute(key,attr)
    const local=new Uint32Array(tile*tile*6)
    for(let j=0;j<tile;j++){
      const start=((row+j)*n+col)*6
      local.set(indices.subarray(start,start+tile*6),j*tile*6)
    }
    g.setIndex(new T.BufferAttribute(local,1))
    const center=new T.Vector3(((col+tile/2)/n-.5)*width,160,((row+tile/2)/n-.5)*depth)
    g.boundingSphere=new T.Sphere(center,510)
    const patch=new T.Mesh(g,material)
    patch.receiveShadow=true
    mesh.add(patch)
  }
  // Share the base elevation triangles with the unlit archival pass.
  // The road and the illustrative excavations are later additions.
  const relief=mesh.children.map(patch=>patch.geometry)
  function limitTerrain(camera,distance){
    for(const patch of mesh.children) if(patch!==earth && !patch.isGroup)
      patch.visible=patch.geometry.boundingSphere.center.distanceTo(camera.position)<distance+510
  }
  // Match PlaneGeometry's diagonal so boots and wheels sit on the drawn surface.
  function height(x,z){
    const u=T.MathUtils.clamp((x/width+.5)*n,0,n-1e-6)
    const v=T.MathUtils.clamp((z/depth+.5)*n,0,n-1e-6)
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*(n+1)+i
    return (a+b<=1 ? data[k]*(1-a-b)+data[k+1]*a+data[k+n+1]*b :
      data[k+n+2]*(a+b-1)+data[k+1]*(1-b)+data[k+n+1]*(1-a))/10
  }
  // A local, illustrative earthwork replaces a small rectangle on the survey.
  // Keep the original DEM unmodified for comparison and coordinate readouts.
  const cut=new T.PlaneGeometry(13.24,4.44,264,88).rotateX(-Math.PI/2)
  const bankMaterial=material.clone()
  bankMaterial.defines={...material.defines,LOCAL_SOIL:1}
  bankMaterial.onBeforeCompile=material.onBeforeCompile
  const earth=new T.Mesh(cut,bankMaterial)
  earth.name='Culp’s Hill soil'
  earth.rotation.y=-Math.PI/2
  earth.receiveShadow=true
  const bank=cut.attributes.position
  const soil=new Float32Array(bank.count*3)
  const original=new Float32Array(bank.count)
  const offsets=new Float32Array(bank.count)
  cut.setAttribute('color',new T.BufferAttribute(soil,3))
  mesh.add(earth)
  const roadActive={value:false}
  const roadMaterial=material.clone()
  roadMaterial.defines={...material.defines,ROAD_RELIEF:1}
  roadMaterial.flatShading=true
  roadMaterial.onBeforeCompile=material.onBeforeCompile
  const road=roadRelief(project(sites[0].lat,sites[0].lon),height,width,depth,roadMaterial)
  mesh.add(road.group)
  let lastAmount,enabled
  function setEarthwork(anchor,active){
    enabled=active
    earth.visible=active
    if(!active){
      excavation.value.set(1e5,1e5)
      return
    }
    excavation.value.set(anchor.x,anchor.z)
    earth.position.set(anchor.x,0,anchor.z)
    lastAmount=-1
    for(let i=0;i<bank.count;i++){
      const x=bank.getX(i),z=bank.getZ(i)
      const wx=anchor.x-z,wz=anchor.z+x
      cut.attributes.uv.setXY(i,wx/width+.5,.5-wz/depth)
      original[i]=height(wx,wz)
      const {rim,wear,offset}=earthProfile(x,z)
      offsets[i]=offset
      const tint=.83+.1*Math.sin(wx*.017+wz*.028)+.07*Math.cos(wz*.09-wx*.034)
      soil.set([rim*wear,offset,tint],i*3)
    }
    cut.attributes.uv.needsUpdate=true
    cut.attributes.color.needsUpdate=true
  }
  function updateEarthwork(){
    road.update(era.value*(1-mapWeight.value))
    roadActive.value=road.group.visible
    if(!enabled) return
    const amount=era.value*(1-mapWeight.value)
    earth.visible=amount>0
    if(!earth.visible){
      excavation.value.set(1e5,1e5)
      return
    }
    excavation.value.set(earth.position.x,earth.position.z)
    if(lastAmount===amount) return
    lastAmount=amount
    for(let i=0;i<bank.count;i++) bank.setY(i,original[i]+offsets[i]*lastAmount)
    bank.needsUpdate=true
    cut.computeVertexNormals()
    cut.computeBoundingSphere()
  }
  // Sample the full historical mesh for the loose material on its surface.
  function soilHeight(x,z,amount=1){
    if(!enabled || Math.abs(x)>=6.6 || Math.abs(z)>=2.2)
      return height(earth.position.x-z,earth.position.z+x)
    const u=(x/13.24+.5)*264,v=(z/4.44+.5)*88
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*265+i
    const h=q=>original[q]+amount*offsets[q]
    return a+b<=1?h(k)*(1-a-b)+h(k+1)*a+h(k+265)*b:
      h(k+266)*(a+b-1)+h(k+1)*(1-b)+h(k+265)*(1-a)
  }
  return {mesh,treeCover,treeSun,parcels,relief,height,soilHeight,era,mapWeight,limitTerrain,setEarthwork,updateEarthwork}
}
