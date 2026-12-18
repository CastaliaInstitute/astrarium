import {lowerSlopeRoutes} from './summit.js'
import {wallEast,railJunctions,roadStation} from './parcels.js'
import {recoilDistance,ridgeSmoke,westernGuns} from './chronology.js'
import {coatPanelGLSL,fitSleeve} from './garment.js'
import {splitInstances} from './visibility.js'
import * as T from '../vendor/three.module.js'
import {packPanelGLSL,skinLight,armGLSL,slungArm,rifleSling,whiskers,fieldFaces,simplify,blanketGeometry,skinGLSL,eyeColorGLSL,eyeLightGLSL,facialMotion,brassReflection} from './people.js'
import {sampleStride,plantedFoot,plantedStance} from './stride.js'

// A single indexed mesh for the crowd. Signed joint numbers distinguish
// left/right. Absolute values 1–3 are the thigh, shin and shoe, 4–5 are
// upper and lower arm, 6–8 the head, hat and brim, 9 the pack, 10 the hand,
// 11 and 12 continuous trousers and sleeves on the nearest figures,
// 13 the rolled blanket, 14 the long arm and -14 its leather sling.
// 15 the closed grip and 16 the loose sling in the hand-carried pose.
const shoulder=.202
const handShare=.375
function silhouette(detail,variant,portrait){
  const points=[],colors=[],normals=[],joints=[],indices=[]
  function shape(g,x,y,z,w,h,d,tint,joint=0,finish=0,lid=false){
    // 1 wool, 2 leather and felt, 3 metal, 4 complexion, 5 distant face,
    // 6 close face, 7 beard, 8 brow, 9–11 stock, iron and sling.
    const id=Math.abs(joint)
    if([1,2,4,5,11,12].includes(id)) finish=1
    if([3,7,8,9].includes(id) && !finish) finish=2
    if(id===10 || id===15) finish=4
    const base=points.length/3
    // Store lid displacement before translating the mesh into body space.
    const closed=lid?g.morphAttributes.position[1]:null
    const delta=closed?Array.from({length:closed.count},(_,i)=>[
      closed.getY(i)-g.attributes.position.getY(i),closed.getZ(i)-g.attributes.position.getZ(i)]):null
    // Reuse the foreground displacement fields. Hair uses the root
    // weights for every vertex of a strand so it follows the jaw intact.
    if(finish===7)facialMotion(g,true)
    const motion=finish===6 || finish===7 || finish===8?g.morphAttributes.position:null
    g.scale(w,h,d).translate(x,y,z)
    points.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    if(g.index) for(const i of g.index.array) indices.push(base+i)
    else for(let i=0;i<g.attributes.position.count;i++) indices.push(base+i)
    const color=new T.Color(tint)
    for(let i=0;i<g.attributes.position.count;i++){
      const shade=g.attributes.color
      colors.push(color.r*(shade?.getX(i)??1),color.g*(shade?.getY(i)??1),color.b*(shade?.getZ(i)??1))
      // Fractional finish codes select whole accessories without adding
      // vertex attributes or splitting a portrait into more draw calls.
      const part=finish===7?7+g.userData.regions[Math.floor(i/6)]*.125:
        id===14 && detail?8+g.attributes.armPoint.getW(i):id===16?11:finish
      joints.push(joint===14 && i>=g.userData.slingStart?-14:joint,part)
      if(finish===12)joints.push(x,0) // Eye center in head space.
      else if(motion)joints.push(motion[0].getY(i)+motion[1].getY(i),motion[2].getY(i))
      else if(detail)joints.push(delta?.[i][0]??0,delta?.[i][1]??0)
    }
    g.dispose()
  }
  const tube=(top=.45,bottom=.5)=>new T.CylinderGeometry(top,bottom,1,7)
  const box=()=>new T.BoxGeometry()
  // The arm pivots sit inside the coat. Keep the cuffs and hands on
  // the same axis at both detail levels.
  if(detail){
    const {shapes,eyes}=detail
    const face=fieldFaces[variant],skin=0xd39a74
    const hair=[0x382a20,0x483a30,0x604334,0x745138,0x281f18,0x8d7966][variant]
    for(const side of [-1,1]){
      shape(shapes.walkingLeg.clone(),side*.1,.515,0,1,1,1,0xb2aca1,side*11)
      shape(shapes.sole.clone(),side*.1,.003,0,1,1,1,0x2d241c,side*3)
      shape(shapes.bootUpper.clone(),side*.1,0,0,1,1,1,0x382f2a,side*3)
      for(const [y,z] of [[.098,.115],[.111,.104],[.124,.093],[.137,.083]])
        shape(shapes.lace.clone().rotateZ(.045*side),side*.1,y,z,1,1,1,0x241c16,side*3)
      shape(fitSleeve(shapes.sleeve.clone()),side*shoulder,1.135,0,.91,.91,.92,0xeee8d9,side*12)
      shape(shapes.cuff.clone(),side*shoulder,.869,0,.96,.91,.96,0xdcd5c5,side*5)
      shape(shapes[side>0?'leftHand':'rightHand'].clone(),side*shoulder,.854,0,.9,.9,.9,skin,side*10)
      const eye=eyes[face]*side
      shape(new T.SphereGeometry(.5,18,12),eye,1.605,.076,.031,.029,.033,0xffffff,6,12)
      shape(shapes.eyelid.clone(),eye,1.605,0,1,1,1,skin,6,4,true)
    }
    shape(shapes.grip.clone(),shoulder,.854,0,.9,.9,.9,skin,15)
    shape(rifleSling(true,true),0,0,0,1,1,1,0x584232,16)
    const straps=shapes.straps.clone()
    const webbing=straps.attributes.position
    for(let i=0;i<webbing.count;i++){
      const y=webbing.getY(i)
      webbing.setY(i,y-.026*T.MathUtils.smoothstep(y,1.35,1.46))
    }
    straps.computeVertexNormals()
    shape(straps,0,0,0,1,1,1,0x6e513b,9)
    for(const x of [-.124,.124]){
      for(const edge of [-1,1]){
        shape(shapes.buckle.clone(),x,1.208+edge*.013,.158,.043,.004,.006,0xb18b54,9,3)
        shape(shapes.buckle.clone(),x+edge*.02,1.208,.158,.004,.029,.006,0x9a7848,9,3)
      }
      shape(shapes.buckle.clone(),x,1.208,.159,.004,.024,.004,0xb18b54,9,3)
    }
    const coat=shapes.tunic.clone()
    const panel=coat.attributes.position
    for(let i=0;i<panel.count;i++){
      const x=Math.abs(panel.getX(i)),y=panel.getY(i)
      const shoulderFall=T.MathUtils.smoothstep(y,.19,.42)*T.MathUtils.smoothstep(x,.17,.5)
      panel.setY(i,y-.05*shoulderFall)
    }
    coat.computeVertexNormals()
    shape(coat,0,1.117,0,.454,.713,.326,0xeee8d9,0,1)
    // The raised front follows the same center seam as the field coat.
    // The shoulder alteration above starts outside the strip.
    shape(shapes.placket.clone(),0,1.117,0,.454,.713,.326,0xeee8d9,0,1)
    shape(shapes.waistBelt.clone(),0,1,0,.454/.474,1,1,0x48382a,0,2)
    shape(shapes.buckle.clone(),0,1,.179,.068,.052,.018,0xab8554,0,3)
    const depth=y=>.326*shapes.placket.userData.depthAt((y-1.117)/.713)
    for(let j=0;j<5;j++){
      const y=1.068+j*.074
      const pitch=Math.atan2(depth(y+.009)-depth(y-.009),.018)
      shape(shapes.coatButton.clone().rotateX(pitch),0,y,depth(y)+.001,1,1,1,0xb09363,0,3)
    }
    shape(shapes.pack.clone(),0,1.24,-.2,.344,.36,.178,0x766855,9,2.0625)
    shape(shapes.pack.clone(),0,1.34,-.288,.334,.132,.023,0x69553c,9,2.1875)
    for(const x of [-.107,.107]){
      shape(box(),x,1.24,-.297,.024,.345,.013,0x392a1f,9)
      shape(box(),x,1.415,-.206,.024,.012,.183,0x392a1f,9)
      for(const edge of [-1,1]){
        shape(box(),x+edge*.016,1.23,-.307,.005,.039,.006,0xb39257,9,3)
        shape(box(),x,1.23+edge*.017,-.307,.031,.005,.006,0xb39257,9,3)
      }
    }
    shape(shapes.neck.clone(),0,1.684,0,1,1,1,skin,6,4)
    shape(shapes.collar.clone(),0,1.463,0,1,1,1,0xdedacc,0,1)
    shape(shapes['face'+face].clone(),0,1.606,0,1,1,1,skin,6,6)
    shape(shapes['hairBase'+face].clone(),0,1.606,0,1,1,1,hair,6)
    shape(whiskers(shapes['face'+face],true,'brow'),0,1.606,0,1,1,1,hair,6,8)
    shape(whiskers(shapes['face'+face],false,'crowd'),0,1.606,0,1,1,1,hair,6,7)
    shape(shapes.cap.clone(),0,1.657,0,1,1,1,0xddd5c4,7,2.125)
    shape(shapes.capStrap.clone(),0,1.657,0,1,1,1,0x392e27,-7,2.125)
    for(const side of [-1,1])
      shape(shapes.capButton.clone().rotateY(side*1.27),side*.097,1.6606,.042,.66,.66,.77,0xc89951,-7,3.125)
    shape(shapes.visor.clone(),0,1.657,0,1,1,1,0x372b20,-7,2.125)
    shape(shapes.wideCrown.clone(),0,1.657,0,1,1,1,0x8c7660,7,2.25)
    shape(shapes.brim.clone(),0,1.657,0,1,.78,1,0x78624a,8,2.25)
    shape(shapes.hatBand.clone(),0,1.657,0,1,1,1,0x483328,-7)
  }else{
    for(const side of [-1,1]){
      shape(tube(.52,.43),side*.1,.716,0,.183,.46,.226,0xb2aca1,side)
      shape(tube(.46,.4),side*.1,.319,0,.18,.448,.194,0xb2aca1,side*2)
      shape(box(),side*.1,.069,.051,.133,.135,.273,0x382f2a,side*3)
      shape(tube(.5,.4),side*shoulder,1.275,0,.143,.315,.167,0xdedacc,side*4)
      shape(tube(.48,.41),side*shoulder,.986,0,.146,.293,.146,0xdedacc,side*5)
      shape(box(),side*shoulder,.79,.018,.09,.135,.107,0xd29872,side*10)
      shape(box().rotateZ(-side*.11),side*.126,1.246,.148,.032,.426,.015,0x6e513b,9)
    }
    shape(tube(.5,.44),0,1.221,0,.448,.483,.327,0xeee8d9,0,1)
    shape(tube(.42,.52),0,.897,0,.48,.242,.362,0xe4decb,0,1)
    shape(tube(),0,1,0,.486,.069,.355,0x514234,0,2)
    shape(box(),0,1.24,-.2,.344,.36,.178,0x766855,9)
    shape(tube(),0,1.474,0,.142,.113,.157,0xa97853,6,4)
    if(portrait) shape(portrait,0,1.606,0,1,1,1,0xd39a74,6,5)
    else shape(new T.SphereGeometry(.5,8,6),0,1.59,0,.175,.25,.21,0xd39a74,6,4)
    shape(tube(),0,1.702,0,.208,.112,.249,0x8c7660,7)
    shape(tube(),0,1.654,0,.372,.016,.395,0x78624a,8)
  }
  shape(slungArm(!!detail),0,0,0,1,1,1,0xffffff,14)
  shape(detail?blanketGeometry(36,8):blanketGeometry(12,4),0,0,0,1,1,1,0xddd3be,13,1)
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  // Share one attribute slot on WebGL devices with a 16-slot limit.
  g.setAttribute('joint',detail?new T.Float32BufferAttribute(joints,4):new T.Int8BufferAttribute(joints,2))
  return g
}
const figures=silhouette()
const cloth=new T.MeshLambertMaterial({vertexColors:true})
const closeCloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
cloth.onBeforeCompile=closeCloth.onBeforeCompile=depth.onBeforeCompile=shader=>{
  // Compute each joint's rotation once for both its position and normal.
  const closeUp=shader.vertexShader.includes('#define STANDARD')
  const lit=closeUp || shader.vertexShader.includes('#define LAMBERT')
  shader.vertexShader=`
    attribute vec4 joint;
    ${coatPanelGLSL}
    vec3 walkingHem(vec3 p,vec2 slope,float cut){
      float hem=1.-smoothstep(.76,.99,p.y);
      p.y+=hem*(.073-.162*cut);
      p.xz*=1.+hem*(.09*cut-.04);
      // Loose wool gathers below the belt. Alternate compression and
      // release on the two sides as the thighs pass each other. Fade
      // through the center seam and keep the belt and placket fixed.
      float side=smoothstep(-.046,.046,p.x);
      float stride=clamp(mix(slope.x-slope.y,slope.y-slope.x,side),-1.,1.);
      float fold=hem*smoothstep(.018,.087,abs(p.x));
      float wave=39.*abs(p.x)+6.*p.y+5.4*cut+.87*stride;
      float pleat=sin(wave)+.42*sin(2.*wave-.68);
      float depth=(.008+.004*stride)*fold*pleat;
      p.z+=depth*clamp(p.z*6.,-1.,1.);
      p.x+=fold*(.007*stride+.009*(cut-.5))+depth*p.x;
      // Release the side seams around the outside of each moving thigh.
      p.x*=1.+.062*(1.-smoothstep(.82,.982,p.y));
      p.y+=fold*(.006*pleat+.013*stride*stride);
      return coatPanel(p,slope);
    }
    // Far instances provide only visibility. Near instances also carry
    // lid closure and eye offsets, without consuming another attribute.
    attribute vec4 hiddenFigure;
    // x is 1 for culled figures, 0 for distant ones, negative jaw weight up close.
    varying vec4 fabricPoint;
    attribute vec4 leftPose,rightPose,bearing,posture,gesture;
    // The integer part of 6*seed identifies the face. Subdivide each
    // interval for headwear and hair, consistently in both detail passes.
    float wardrobeSeed(){return fract(6.*bearing.y);}
    bool wearsCap(){return wardrobeSeed()>=.5;}
    float facialHair(){return floor(fract(wardrobeSeed()*2.)*4.);}
    mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `+shader.vertexShader
    .replace(lit?'#include <beginnormal_vertex>':'#include <begin_vertex>',`
      vec3 objectNormal=normal;
      vec3 posed=position;
      float id=abs(joint.x);
      bool inHand=posture.w<${handShare};
      bool carried=(joint.x==14. || id==16.) && inHand;
      vec4 pose=joint.x<0.?leftPose:rightPose;
      float elbow=joint.x<0.?gesture.x:gesture.y;
      // Use the same rest-space alterations for shadows and both detail levels.
      if(id==0. && joint.y==1. && position.y<.99){
        float cut=fract(7.31*posture.w+3.12*bearing.z);
        vec2 slope=-tan(vec2(leftPose.x,rightPose.x));
        posed=walkingHem(position,slope,cut);
        ${lit?`
          vec3 du=walkingHem(position+vec3(.001,0.,0.),slope,cut)-posed;
          vec3 dv=walkingHem(position+vec3(0.,.001,0.),slope,cut)-posed;
          vec3 dw=walkingHem(position+vec3(0.,0.,.001),slope,cut)-posed;
          objectNormal=normalize(mat3(cross(dv,dw),cross(dw,du),cross(du,dv))*objectNormal);
        `:''}
      }
      if(carried){
        // Recover stock coordinates, then place the balance point at the
        // closed fingers. The hand and rifle share elbow and shoulder pivots.
        vec3 local=vec3(position.z+.183+.121*(position.y-1.4),position.y-1.2,.235-position.x);
        vec3 n=vec3(objectNormal.z,objectNormal.y-.121*objectNormal.z,-objectNormal.x);
        if(id==16.){local=position;n=objectNormal;}
        posed=vec3(${shoulder}-.031*.9,.854-.081*.9,0.)+vec3(-local.z,-local.x,local.y-.06);
        objectNormal=vec3(-n.z,-n.x,n.y);
      }
      if(id==11. || id==12.){
        // Blend each ring along a quadratic arc tangent to both bones.
        // Straight sections use the exact same pivots as the hands and feet.
        bool leg=id==11.;
        float upper=leg?pose.x:pose.w;
        float bend=leg?pose.y:elbow;
        float offset=position.y-(leg?.515:1.135);
        // Compress the fabric on the inside of the joint. Keep the
        // outside under tension and stop well short of the cuffs.
        float side=sign(joint.x);
        float axisX=side*(leg?.1:${shoulder});
        float radial=position.x-axisX;
        float inside=smoothstep(-.052,.053,leg?-position.z:position.z);
        float flex=smoothstep(.12,1.17,abs(bend));
        float width=leg?.146:.125;
        float falloff=1.-smoothstep(.024,width,abs(offset));
        float wave=(leg?61.:79.)*offset+side*radial*34.+posture.w*6.28+.92*flex;
        float depth=flex*inside*(leg?.068:.094);
        float compression=1.+depth*falloff*sin(wave);
        // The coat compresses the top of the trouser leg. Taper the
        // cloth around its own centerline without changing either joint.
        if(leg)compression*=1.-.13*smoothstep(.68,.87,position.y);
        posed.x=axisX+radial*compression;
        float derivative=depth*falloff*(leg?61.:79.)*cos(wave);
        objectNormal.y-=derivative*(objectNormal.x*radial+objectNormal.z*position.z);
        float span=.09+.055*abs(bend);
        float t=clamp(.5-.5*offset/span,0.,1.);
        vec2 down=turn(bend)*vec2(-1.,0.);
        vec2 axis=vec2(span*(1.-t)*(1.-t)+max(0.,offset-span),0.)
                 +down*(span*t*t+max(0.,-offset-span));
        // Hold the crown in the jacket frame. Let the sleeve take up
        // the swing below the seam, clear of the elbow bend.
        float socketWeight=leg?0.:smoothstep(1.29,1.41,position.y);
        float swing=upper*(1.-socketWeight);
        mat2 ring=turn(swing+t*bend);
        vec2 root=vec2(leg?.92:1.41,0.);
        posed.yz=root+turn(swing)*(vec2(leg?-.405:-.275,0.)+axis)
                 +ring*vec2(0.,position.z*compression);
        objectNormal.yz=ring*objectNormal.yz;
      }else if(id>0. && id<=3.){
        vec2 pivot=vec2(.92,0.);
        mat2 hip=turn(pose.x);
        mat2 shin=turn(pose.x+pose.y);
        mat2 basis=hip;
        float rest=.92;
        if(id>=2.){
          pivot+=hip*vec2(-.405,0.);
          basis=shin;
          rest=.515;
        }
        if(id==3.){
          pivot+=shin*vec2(-.395,0.);
          basis=turn(pose.z);
          rest=.12;
        }
        vec2 localFoot=position.yz-vec2(rest,0.);
        if(id==3. && localFoot.x>0.){
          // Above the ankle, flex leather and laces toward the shin.
          // Shear along shoe Z so even a steep step preserves sole contact.
          // The reciprocal shear keeps normals perpendicular to the shaft.
          float tilt=tan(clamp(pose.x+pose.y-pose.z,-.78,.78));
          localFoot.y+=localFoot.x*tilt;
          objectNormal.y-=objectNormal.z*tilt;
        }
        posed.yz=pivot+basis*localFoot;
        objectNormal.yz=basis*objectNormal.yz;
      }else if(carried || id==4. || id==5. || id==10. || id==15.){
        mat2 shoulder=turn(pose.w);
        vec2 pivot=vec2(1.41,0.);
        float rest=1.41;
        if(id!=4.){
          pivot+=shoulder*vec2(-.275,0.);
          shoulder*=turn(elbow);
          rest=1.135;
        }
        posed.yz=pivot+shoulder*(posed.yz-vec2(rest,0.));
        objectNormal.yz=shoulder*objectNormal.yz;
      }else if(id>=6. && id<=8.){
        if(id==6.){
          float tension=clamp(.22+.72*abs(bearing.x)+.32*hiddenFigure.y,0.,1.);
          if(joint.y==6. || floor(joint.y)==7. || joint.y==8.){
            float jaw=joint.w*max(0.,-hiddenFigure.x);
            posed.yz+=vec2(joint.z*tension+jaw,.57*jaw);
          }
          else if(joint.y!=12.)posed.yz+=joint.zw*hiddenFigure.y;
        }
        if(id==8.){
          if(wearsCap()){
            // The distant disc becomes the projecting peak of a cap.
            posed.xz=posed.xz*vec2(.53,.32)+vec2(0.,.096);
            posed.y-=.014;
          }else{
            posed.xz*=.79+.37*fract(wardrobeSeed()*8.);
            float rim=smoothstep(.095,.17,length(posed.xz));
            posed.y+=rim*(.024*sin(bearing.z*16.)+.12*posed.x*cos(posture.w*15.));
          }
        }
        if(joint.x==7.) posed.y=1.645+(posed.y-1.645)*(.72+.38*bearing.z);
        // Independent, time-invariant proportions from the wardrobe and
        // build seeds. Apply them to the entire assembled head, including
        // blink targets, hair, eye highlights and the distant silhouette.
        vec4 traits=fract(vec4(bearing.z,posture.w,bearing.w,gesture.w)*vec4(7.13,11.41,5.83,23.31)
          +vec4(posture.w,bearing.w,gesture.w,bearing.z)*3.79)-.5;
        float jawWeight=1.-smoothstep(1.539,1.593,position.y);
        float cheekWeight=1.-smoothstep(.006,.041,abs(position.y-1.579));
        float skull=1.+.143*traits.x;
        float breadth=skull+.21*traits.y*jawWeight+.096*traits.z*cheekWeight;
        float heightScale=1.+.125*traits.w;
        float depthScale=1.+.108*traits.z+.092*traits.y*jawWeight;
        vec3 headScale=vec3(breadth,heightScale,depthScale);
        vec3 center=vec3(0.,1.605,0.);
        posed=center+(posed-center)*headScale;
        objectNormal/=headScale;
        // Seat the crown, hatband and peak together. A felt brim may
        // curl independently but always follows the same tilt.
        if(id==7. || id==8.){
          vec3 band=vec3(0.,1.605+.052*heightScale,0.);
          mat2 rake=turn(.184*traits.z-.014);
          mat2 cant=turn(.238*traits.y);
          posed.yz=band.yz+rake*(posed.yz-band.yz);
          posed.xy=band.xy+cant*(posed.xy-band.xy);
          objectNormal.yz=rake*objectNormal.yz;
          objectNormal.xy=cant*objectNormal.xy;
        }
        mat2 nod=turn(posture.z);
        posed.yz=vec2(1.49,0.)+nod*(posed.yz-vec2(1.49,0.));
        objectNormal.yz=nod*objectNormal.yz;
        mat2 look=turn(bearing.x);
        posed.xz=look*posed.xz;
        objectNormal.xz=look*objectNormal.xz;
        // Extend from the collar, with a slight forward carriage on
        // stooped figures. The base of the neck remains inside the coat.
        float extension=smoothstep(1.455,1.535,position.y);
        posed.yz+=extension*vec2(.023+.024*traits.z,.016+.061*posture.y);
      }else if(id==14.){
        // Keep the carry angle stable across the detail transition.
        mat2 slant=turn(.36*(posture.w-.5)-.026);
        mat2 rake=turn(.055+.24*fract(bearing.y*7.19+posture.w*3.1));
        posed.yz=vec2(1.42,-.166)+rake*(posed.yz-vec2(1.42,-.166));
        objectNormal.yz=rake*objectNormal.yz;
        posed.xy=vec2(.19,1.42)+slant*(posed.xy-vec2(.19,1.42));
        objectNormal.xy=slant*objectNormal.xy;
        posed.x+=.20*gesture.w;
        posed.y-=.018+.015*posture.w;
      }else if(id==9. || id==13.){
        // Keep the panel, flap and hardware on a common load envelope.
        // Leave shoulder webbing and the contact surface against the coat fixed.
        if(id==9. && position.z<-.16){
          float fullness=.84+.34*fract(9.37*bearing.z+posture.w);
          posed.z=-.16+(posed.z+.16)*fullness;
          objectNormal.z/=fullness;
        }
        // Collapse unused accessories to a single point, including straps.
        if((id==9. && bearing.z<=.43) || (id==13. && bearing.z>.29))
          posed=vec3(0.,1.22,0.);
      }
      // Slide the leather over the coat with the shoulder. Behind the
      // shoulder, return to the barrel frame at both attachment points.
      float wrap=joint.x==-14.?smoothstep(-.125,-.015,position.z):0.;
      vec3 rigid=posed;
      vec3 rigidNormal=objectNormal;
      if(wrap>0.){
        posed=position;
        objectNormal=normal;
      }
      // When the left foot swings, carry the pelvis over the right
      // boot. Distribute this motion from the ankle to the hip in both
      // trouser meshes. Boots stay in the stride solver's contact frame.
      // The same deformation runs on the depth pass.
      float transfer=clamp(gesture.z*20.,-1.,1.);
      float sway=(.032+.012*posture.w)*transfer;
      if(id==1. || id==2. || id==11.){
        float along=clamp((position.y-.12)/.8,0.,1.);
        posed.x+=sway*along;
        if(along>0. && along<1.){
          float flex=id==11.?clamp(.5-.5*(position.y-.515)/(.09+.055*abs(pose.y)),0.,1.):id-1.;
          objectNormal.yz-=turn(pose.x+flex*pose.y)*vec2(sway*objectNormal.x/.8,0.);
        }
      }
      // Move the coat, head, arms and pack together around the pelvis.
      // The ankle solver retains sole control of leg transforms.
      if(id==0. || (id>=4. && id!=11.)){
        // The shoulder girdle follows the arm swing. Blend the displacement
        // through the coat and straps, leaving the throat and belt fixed.
        bool limb=carried || id==15. || id==4. || id==5. || id==10. || id==12.;
        float swing=limb?pose.w:(position.x<0.?leftPose.w:rightPose.w);
        float slope=.012+.019*posture.w+(bearing.z>.43?.007:0.);
        vec2 socketShift=vec2(.017*abs(swing)-slope,-.044*swing);
        if(id==0. || id==9. || id==13. || wrap>0.){
          float across=clamp((abs(position.x)-.075)/.13,0.,1.);
          float rise=clamp((position.y-1.23)/.18,0.,1.);
          float lateral=across*across*(3.-2.*across);
          float vertical=rise*rise*(3.-2.*rise);
          posed.yz+=socketShift*lateral*vertical;
          // Inverse-transpose of the local shear keeps wool highlights
          // aligned with the sloping shoulders as the torso turns.
          float dx=sign(position.x)*6.*across*(1.-across)*vertical/.13;
          float dy=6.*rise*(1.-rise)*lateral/.18;
          objectNormal.xy-=vec2(dx,dy)*dot(socketShift,objectNormal.yz)/(1.+socketShift.x*dy);
        }
        // Broaden the chest and pack together. Move the shoulder pivot
        // laterally without scaling the hands or changing the hip width.
        if(id==0. || id==9. || id==13. || wrap>0.){
          float width=1.+gesture.w*smoothstep(.99,1.29,position.y);
          posed.x*=width;
          objectNormal.x/=width;
        }else if(limb){
          // Move the entire arm around its shoulder, including cuff and
          // hand. Keep extra clearance for the roll on the right hip.
          float side=sign(joint.x);
          vec2 socket=vec2(side*${shoulder},1.41);
          float bulky=side>0. && bearing.z<=.29?.055:0.;
          float freeArm=id==12.?1.-smoothstep(1.29,1.41,position.y):1.;
          mat2 outward=turn(side*(.139+.042*posture.w+bulky)*freeArm);
          posed.xy=socket+outward*(posed.xy-socket);
          objectNormal.xy=outward*objectNormal.xy;
          posed.x+=side*${shoulder}*gesture.w;
          // A small forward roll follows the arm swing at the socket.
          posed.yz+=socketShift;
        }
        if(wrap>0.){
          posed=mix(rigid,posed,wrap);
          objectNormal=normalize(mix(rigidNormal,objectNormal,wrap));
        }
        mat2 roll=turn(gesture.z);
        posed.xy=vec2(0.,.96)+roll*(posed.xy-vec2(0.,.96));
        objectNormal.xy=roll*objectNormal.xy;
        // The belt transmits less shoulder rotation to the loose hem.
        float trunk=id==0. && joint.y==1.?smoothstep(.71,.995,position.y):1.;
        mat2 twist=turn(posture.x*trunk);
        mat2 lean=turn(posture.y*trunk);
        posed.xz=twist*posed.xz;
        objectNormal.xz=twist*objectNormal.xz;
        posed.yz=vec2(.96,0.)+lean*(posed.yz-vec2(.96,0.));
        objectNormal.yz=lean*objectNormal.yz;
        posed.x+=sway;
      }
      ${closeUp?`
      if(((joint.y==2.125 || joint.y==3.125) && !wearsCap()) || (joint.y==2.25 && wearsCap()))
        posed=vec3(0.,1.,0.);
      if(floor(joint.y)==7.){
        float cut=facialHair();
        float region=fract(joint.y)*8.;
        if(cut==0. || (cut!=3. && cut!=region))posed=vec3(0.,1.,0.);
      }`:''}
      // Reuse one armature for both loads without another draw call.
      if((inHand && joint.x==-14.) || (!inHand && (id==15. || id==16.))
        ${closeUp?'|| (inHand && joint.x==10.)':''})posed=vec3(0.,1.,0.);
      ${lit?'':'vec3 transformed=posed;'}`)
    .replace('#include <begin_vertex>','vec3 transformed=posed;')
    .replace('#include <project_vertex>',`
      #include <project_vertex>
      ${lit?'if(hiddenFigure.x>.5) gl_Position=vec4(2.,2.,2.,1.);':''}
    `)
    .replace('#include <color_vertex>',`
      #include <color_vertex>
      float finish=floor(joint.y);
      // Pass the same face and grooming choices to the distant shader.
      fabricPoint=vec4(position,finish==5.?5.+floor(6.*bearing.y)+.125*facialHair():finish);
      if(finish==6.)fabricPoint.w=12.+posture.w;
      if(finish>=9. && finish<=11.){
        if(finish<11.)fabricPoint.xyz=vec3(position.z+.183+.121*(position.y-1.4),position.y-1.2,.235-position.x);
        fabricPoint.w=8.-finish;
      }
      if(finish==7. || finish==8.)fabricPoint.w=0.;
      if(finish>=4. && finish<=6.)
        vColor.rgb=color.rgb*bearing.w;
      else if(finish!=1.)
        vColor.rgb=color.rgb*(.84+.32*posture.w);
      // Reuse the color varying for the blink and gaze offsets. The
      // iris is shaded per pixel and never slides outside the lid opening.
      if(finish==12.){
        fabricPoint=vec4((position-vec3(joint.z,1.605,.076))/vec3(.0155,.0145,.0165),-4.-posture.w);
        vColor.rgb=hiddenFigure.yzw;
      }
      if(joint.x==9. && finish==2.){
        float dye=fract(17.39*bearing.z+posture.w*2.53);
        vec3 tint=mix(vec3(.22,.24,.27),vec3(1.19,1.03,.83),dye);
        vColor.rgb*=mix(vec3(1.),tint,smoothstep(.11,.19,-position.z));
      }
      if(joint.x==9. && joint.y>2. && joint.y<2.25)fabricPoint.w=joint.y;
      if(abs(joint.x)==13.)
        vColor.rgb=color.rgb*mix(vec3(.13,.16,.18),vec3(.68,.48,.29),posture.w);
      if(joint.x==7. && wearsCap()) vColor.rgb=instanceColor*vec3(.72,.67,.56);
      if(abs(joint.x)==1. || abs(joint.x)==2. || abs(joint.x)==11.)
        vColor.rgb=instanceColor.b>instanceColor.r?
          color.rgb*mix(vec3(.115,.19,.32),vec3(.25,.36,.51),posture.w):
          mix(vColor.rgb,color.rgb*mix(vec3(.134,.156,.19),vec3(.49,.37,.25),posture.w),.73);
    `)
  if(lit) shader.fragmentShader='varying vec4 fabricPoint;\n'+skinGLSL+armGLSL+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=fabricPoint.xyz;
      float footprint=length(fwidth(p));
      vec4 reflectionMask=vec4(0.);
      if(fabricPoint.w<=-4.){
        float lateral=p.x;
        vec2 lidSpace=vec2(p.y,vColor.r);
        vec3 globe=normalize(p-vec3(vColor.gb/vec2(.0155,.0145),0.));
        float hue=fract((-fabricPoint.w-4.)*5.71);
        diffuseColor.rgb=mix(vec3(.092,.046,.024),vec3(.059,.094,.11),smoothstep(.46,.94,hue));
        ${eyeColorGLSL}
      }else if(fabricPoint.w<-.5){
        diffuseColor.rgb=historicFinish(diffuseColor.rgb,p,-fabricPoint.w,footprint);
      }else if(fabricPoint.w>11.5){
        diffuseColor.rgb*=skinTint(p-vec3(0.,1.606,0.),fabricPoint.w-12.);
      }else if(fabricPoint.w>4.5){
        float variant=floor(fabricPoint.w-4.5);
        float cut=floor((fabricPoint.w-5.-variant)*8.+.5);
        float y=p.y-1.606;
        float edge=clamp(footprint*.47,.004,.026);
        float front=smoothstep(.026,.068,p.z);
        float eye=length(vec2(abs(p.x)-.033,(y-.004)*1.75));
        float socket=1.-smoothstep(.009,.022+edge,eye);
        float mouth=1.-smoothstep(.008,.023+edge,length(vec2(p.x,(y+.044)*4.)));
        float beardLine=-.065+.74*abs(p.x);
        float beard=(1.-smoothstep(beardLine-edge,beardLine+edge,y))*
          smoothstep(-.115,-.079,y);
        if(cut==0.)beard=0.;
        if(cut==1.)beard*=smoothstep(.035,.051,abs(p.x))*smoothstep(-.093,-.068,y);
        if(cut==2.)beard=front*(1.-smoothstep(.007,.013+edge,abs(y+.062+.32*abs(p.x))))
          *(1.-smoothstep(.025,.039,abs(p.x)));
        float hair=(1.-smoothstep(-.029,.012,p.z))*smoothstep(-.068,-.024,y);
        vec3 tint=mix(vec3(.038,.022,.012),vec3(.15,.087,.045),variant*.16);
        if(variant>4.5)tint=vec3(.267,.191,.133);
        diffuseColor.rgb*=1.-front*(.69*socket+.39*mouth);
        diffuseColor.rgb=mix(diffuseColor.rgb,tint,max(hair,beard));
      }else if(abs(fabricPoint.w-1.)<.25){
        // Rest coordinates keep folds fixed through arm and leg rotations.
        float crease=sin(74.*p.y+9.*sin(6.*p.x)+19.*p.z);
        float folds=exp(-16.*abs(p.y-1.04))+exp(-22.*abs(p.y-.52))
                   +.6*exp(-24.*abs(p.y-.17));
        float weave=sin(1280.*p.y)*sin(1410.*(p.x+p.z));
        float grain=1.-smoothstep(.0007,.003,footprint);
        float detail=1.-smoothstep(.012,.05,footprint);
        float fade=sin(31.*p.x+17.*p.z)*sin(19.*p.y-13.*p.x);
        diffuseColor.rgb*=1.+.14*weave*grain+(.038*fade+.25*folds*crease)*detail;
        float dust=(1.-smoothstep(.11,.39,p.y+.023*fade))*.32;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.23,.135),dust);
        float overlap=exp(-42.*abs(p.y-.765))*step(.77,p.y+.09);
        diffuseColor.rgb*=1.-.24*overlap;
      }else if(fabricPoint.w>2.03 && fabricPoint.w<2.22){
        float flap=step(2.125,fabricPoint.w);
        float pixel=1000.*footprint;
        vec2 halfHeight=vec2(180.,66.);
        vec3 p=1000.*(fabricPoint.xyz-mix(vec3(0.,1.24,-.2),vec3(0.,1.34,-.288),flap));
        ${packPanelGLSL}
      }else if(abs(fabricPoint.w-2.)<.25 && p.y<.18){
        diffuseColor.rgb+=vec3(.055,.037,.019)*(1.-smoothstep(.016,.12,p.y));
      }
    `)
  if(closeUp){
    skinLight(shader,'fabricPoint.xyz-vec3(0.,1.606,0.)','fabricPoint.w>11.5')
    brassReflection(shader,'brass')
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(fabricPoint.w<=-4.){
        float eyeDay=reflectedDay;
        ${eyeLightGLSL}
      }
      #include <opaque_fragment>
    `)
    shader.uniforms.woolGrain={value:closeCloth.userData.wool}
    shader.uniforms.hideGrain={value:closeCloth.userData.leather}
    shader.fragmentShader='uniform sampler2D woolGrain,hideGrain;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        bool leather=abs(fabricPoint.w-2.)<.25;
        bool brass=abs(fabricPoint.w-3.)<.25;
        if(leather)roughnessFactor=.68;
        if(brass)roughnessFactor=.39;
        if(fabricPoint.w<-.5)roughnessFactor=fabricPoint.w>-1.5?.56:fabricPoint.w>-2.5?.38:.79;
        if(fabricPoint.w<=-4.)roughnessFactor=.29;
        if(fabricPoint.w>11.5)roughnessFactor=skinRoughness(p-vec3(0.,1.606,0.));
        else if(abs(fabricPoint.w-4.)<.25)roughnessFactor=.67;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(brass)metalnessFactor=.61;
        if(abs(fabricPoint.w+2.)<.25)metalnessFactor=.58;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Derive the tangent frame from the moving surface. Texture
        // coordinates remain attached to the original undeformed garment.
        vec2 clothUv=vec2(p.x+.53*p.z,p.y+.32*p.z)*3.8;
        vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
        vec2 du=dFdx(clothUv),dv=dFdy(clothUv);
        float fadeGrain=1.-smoothstep(.002,.015,footprint);
        if((leather || abs(fabricPoint.w-1.)<.25) && fadeGrain>0.){
          vec3 texel=leather?textureGrad(hideGrain,clothUv,du,dv).xyz:
            textureGrad(woolGrain,clothUv,du,dv).xyz;
          vec3 u=cross(dpdy,normal),v=cross(normal,dpdx);
          vec3 tangent=u*du.x+v*dv.x,bitangent=u*du.y+v*dv.y;
          float inv=inversesqrt(max(1.e-18,max(dot(tangent,tangent),dot(bitangent,bitangent))));
          vec2 bump=(texel.xy*2.-1.)*fadeGrain*(leather?.76:.47);
          normal=normalize(normal+inv*(tangent*bump.x+bitangent*bump.y));
        }
      `)
  }
}
// Seven cross sections through each ellipsoid. Sample density in local
// space so an orbit reveals different sides of the same drifting cloud.
// Each section depth-tests against trees, figures and the ground.
export function mistSections(){
  const geometry=new T.BufferGeometry(),points=[],indices=[]
  for(let i=-3;i<=3;i++){
    const z=i*2/7,r=Math.sqrt(1-z*z),n=points.length/3
    points.push(-r,-r,z,r,-r,z,r,r,z,-r,r,z)
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setIndex(indices)
  return geometry
}
export function densityMap(){
  const n=48,values=new Uint8Array(n*n*n)
  let seed=179
  for(let i=0;i<values.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    values[i]=seed>>>24
  }
  const map=new T.Data3DTexture(values,n,n,n)
  map.format=T.RedFormat
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
const wisp=mistSections()
const vapor=new T.ShaderMaterial({
  uniforms:{sunDirection:{value:new T.Vector3(0,1,0)},density:{value:densityMap()},elapsed:{value:0},hazeLoss:{value:.021},tint:{value:new T.Color()},amount:{value:0}},
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
    #ifdef PLUME
      attribute float billowWeight;
      varying float opacityScale;
    #endif
    varying vec3 localPoint,shade,lightStep;
    varying float pathScale,forwardLight;
    varying float phase;
    uniform vec3 sunDirection;
    void main(){
      vec3 origin=instanceMatrix[3].xyz;
      vec3 radius=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z)*.5;
      vec3 eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
      vec3 axis=normalize((eye-origin)/radius);
      vec3 right=normalize(cross(abs(axis.y)>.99?vec3(1,0,0):vec3(0,1,0),axis));
      localPoint=mat3(right,cross(axis,right),axis)*position;
      phase=fract(float(gl_InstanceID)*.618034);
      shade=instanceColor;
      #ifdef PLUME
        opacityScale=billowWeight;
      #endif
      vec3 sun=sunDirection*mat3(modelMatrix);
      lightStep=normalize(sun/radius);
      // The slices are evenly spaced in normalized ellipsoid coordinates.
      // Correct optical depth for the shorter path through the top.
      pathScale=clamp(length(axis*radius)/(.65*radius.x),.52,1.38);
      forwardLight=pow(max(0.,dot(normalize(origin-eye),sun)),4.)*smoothstep(.0,.21,sun.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(origin+radius*localPoint,1.);
    }`,
  fragmentShader:`
    #ifdef PLUME
      varying float opacityScale;
    #endif
    precision highp sampler3D;
    uniform sampler3D density;
    uniform float elapsed,amount,hazeLoss;
    uniform vec3 sunDirection;
    uniform vec3 tint;
    varying float phase;
    varying vec3 localPoint,shade,lightStep;
    varying float pathScale,forwardLight;
    void main(){
      float d=dot(localPoint,localPoint);
      if(d>=1.) discard;
      vec3 uv=localPoint*vec3(.083,.05,.056)+phase;
      uv.x+=.012*sin(4.*localPoint.y+phase*7.+elapsed*.32);
      uv.y-=elapsed*.0026;
      float billow=texture(density,uv).r;
      float detail=texture(density,uv*2.35+vec3(0.,elapsed*.003,phase)).r;
      float fine=texture(density,uv*6.4).r;
      float mass=smoothstep(.26,.73,.57*billow+.29*detail+.14*fine)*(1.-smoothstep(.08,1.,d));
      // Approximate the light lost to thicker billows toward the sun.
      vec3 ahead=lightStep*vec3(.083,.05,.056);
      float shelter=.6*texture(density,uv+ahead*.15).r+.4*texture(density,uv+ahead*.38).r;
      float rim=smoothstep(-.54,.88,dot(localPoint,lightStep));
      float daylight=smoothstep(0.,.18,sunDirection.y);
      float light=.14*localPoint.y+mix(.88,.63+.43*rim+.37*(1.-shelter)+.24*forwardLight,daylight);
      #ifdef PLUME
        // Each plume already fades from its own emission time.
        // Only the initial haze disperses on the scene clock.
        mass*=opacityScale;
      #else
        mass*=exp(-elapsed*hazeLoss);
      #endif
      float alpha=1.-exp(-amount*mass*.26*pathScale);
      gl_FragColor=vec4(tint*shade*light,alpha);
      #include <colorspace_fragment>
    }`
})

const poseKeys=['leftPose','rightPose','bearing','posture','gesture']
// Time is sampled directly so crossing the detail boundary never restarts a blink.
// The road sequence spans several separated volleys. Each response
// finishes (including stride recovery) before another can begin.
function responseAt(actor,time){
  if(!actor.responses)return actor.report
  for(const cue of actor.responses){
    const age=time-cue.at
    if(age<-.65)break
    if(age<=2.64)return cue
  }
}
export function walkerBlink(actor,time){
  const period=2.6+actor.dye*1.37
  const clock=time+actor.phase
  const t=clock+.19*Math.sin(clock*1.51+actor.x)
  const phase=t-period*Math.floor(t/period)
  const natural=T.MathUtils.smoothstep(phase,0,.063)*(1-T.MathUtils.smoothstep(phase,.098,.21))
  const report=responseAt(actor,time)
  if(!report)return natural
  const age=time-report.at
  const reflex=T.MathUtils.smoothstep(age,0,.05)*(1-T.MathUtils.smoothstep(age,.09,.22))
  // Suppress the ordinary blink if its peak would fall within the reflex.
  // Evaluate the same warped clock at the reflex peak, even across a wrap.
  const peak=report.at+.07+actor.phase
  const separation=t-phase+.08-(peak+.19*Math.sin(peak*1.51+actor.x))
  return Math.max(natural*T.MathUtils.smoothstep(Math.abs(separation),.2,.34),reflex)
}

// Both smoke color and reflected light sample the same short pulse.
let flashes=true
export function showFlashes(value){flashes=value}
export function firePulse(age){
  if(!flashes || age<=0 || age>=.16)return 0
  return T.MathUtils.smoothstep(age,0,.018)*(1-T.MathUtils.smoothstep(age,.022,.16))
}

// Metres north and east of the ridge stop. The central scene owns the
// guns, withdrawal and wall crossing. Keep the corner and guidon clear.
// Gaps, strength, and individual stances are illustrative.
function ridgeLine(height,moment,volley){
  const line=[]
  let seed=18630703
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const midday=moment?.id==='midday'
  const quiet=moment?.id==='evening' || moment?.id==='morning'
  const reports=midday?ridgeSmoke.map(([time,x,z])=>({time,point:{x,z}})):volley
  for(const [left,right] of [[-101,-80],[-76,-48],[-45,-21],[21,51],[54,76],[81,111],[115,132]]){
    for(let file=0;left+file*1.14<right;file++)for(let row=0;row<2;row++){
      const x=left+file*1.14+.24*row+.24*rand()
      const z=wallEast(x)+1.08+row*1.48+.43*rand()+.11*Math.sin(x*.63)
      const present=rand()>(row?.28:.07)
      const phase=rand()*Math.PI*2,scale=.92+.15*rand(),width=.91+.17*rand()
      const dye=rand(),style=rand(),variant=Math.floor(6*rand())
      const hat=(variant+.51+.48*rand())/6
      const skin=.55+.54*rand()
      const yaw=Math.PI+.34*(rand()-.5)+.12*Math.sin(.51*x)
      const y=height(x,z)
      const rest=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(width,scale,1)).setPosition(x,y,z)
      const stance=.055+rand()*.095
      const feet=[-1,1].map(side=>{
        const restZ=side*stance
        const sample=dz=>new T.Vector3(side*.1,0,restZ+dz).applyMatrix4(rest)
        const ground=dz=>{const p=sample(dz);return height(p.x,p.z)}
        return {restZ,grade:ground(0)-y,pitch:-Math.atan2(ground(.09)-ground(-.09),.18)}
      })
      const cues=[]
      for(const {time,point} of reports){
        const distance=Math.hypot(x-point.x,z-point.z)
        if(distance>(midday?79:46) || Math.sin(x*5.24+time+phase)<-.31)continue
        cues.push({at:time+distance/343+.09+.036*phase,weight:1-distance/(midday?96:59)})
      }
      // The road approach replaces the nearest rank at the firing
      // stations with articulated figures. Retain the second rank.
      if(moment?.id==='fences' && !row && volley.some(s=>Math.abs(s.point.x-x)<.89))continue
      if(!present || quiet && row || railJunctions.some(north=>Math.abs(north-x)<.89))continue
      line.push({x,z,rest,feet,scale,phase,dye,style,hat,skin,variant,cues,row,
        body:rest.clone(),bend:(quiet?.032:midday?.185:row?.064:.128)+.087*style,
        turnAt:1.25+phase*1.53,lookWidth:.52+.43*dye,direction:phase<Math.PI?1:-1,
        breathRate:1.35+.9*dye,color:[0x283953,0x263650,0x2b3b56][variant%3]})
    }
  }
  return line
}

// Choose a file once. Switching to the nearest man every frame would
// snap the head between adjacent walkers as their strides alternate.
function watchApproach(line,walkers){
  for(const a of line){
    let closest=Infinity
    const sector=a.x+12*Math.sin(2.71*a.phase)
    for(const walker of walkers){
      if(walker.wave!==a.row)continue
      const lateral=Math.abs(walker.origin.elements[12]-sector)
      if(lateral<closest){
        closest=lateral
        a.watch=walker
      }
    }
    if(closest>38)a.watch=null
    // A nearby discharge can close the eyes before the knees bend.
    a.responses=[]
    for(const cue of a.cues){
      if(cue.weight<.45 || cue.at-(a.responses.at(-1)?.at??-Infinity)<3.4)continue
      a.responses.push({at:cue.at,strength:cue.weight,side:0})
    }
  }
}

function holdLine(batch,line,time){
  const {poses,crowd}=batch
  for(const [i,a] of line.entries()){
    const breath=Math.sin(time*a.breathRate+a.phase)
    const glance=Math.exp(-(((time-a.turnAt)/a.lookWidth)**2))
    let brace=0
    for(const cue of a.cues){
      const t=time-cue.at
      brace=Math.max(brace,cue.weight*T.MathUtils.smoothstep(t,0,.19)*
        (1-T.MathUtils.smoothstep(t,.27,1.24)))
    }
    let turn=0,pitch=0,cover=0
    if(a.watch){
      const p=a.watch.body.elements,r=a.rest.elements
      const dx=p[12]-a.x,dz=p[14]-a.z
      const range=Math.hypot(dx,dz)
      const near=1-T.MathUtils.smoothstep(range,15,79)
      // Keep the bearing through a flinch. The blink and knee bend
      // take the impulse without snapping the head back to center.
      const attention=.45+.53*near
      // Resolve the sightline in the defender's own frame. The shader's
      // positive rotation carries the face toward local negative X.
      turn=attention*T.MathUtils.clamp(Math.atan2(r[8]*dz-r[10]*dx,r[8]*dx+r[10]*dz),-.75,.75)
      pitch=attention*Math.atan2(r[13]+(1.55-a.bend)*a.scale-p[13]-1.49*p[5],range)
      // Vary how long each man stays low between looks over the wall.
      const peek=.5+.5*Math.sin(time*(.76+.38*a.style)+a.phase+Math.sin(time*.37+a.x))
      cover=near*(a.row?.39:.78)*(.48+.52*a.dye)*(1-peek**4)
    }
    const lean=plantedStance(a,time,brace*.62+cover,.042*cover)+.016*breath
    crowd.setMatrixAt(i,a.body)
    for(let side=0;side<2;side++){
      const f=a.feet[side]
      poses[side].setXYZW(i,f.hip,f.knee,f.pitch,.13+.14*a.style+.043*breath-.31*lean)
    }
    poses[2].setXYZW(i,.13*Math.sin(a.phase+time*.7)+.48*a.direction*glance+.76*turn,a.hat,a.style,a.skin)
    poses[3].setXYZW(i,.06*breath+.13*a.direction*glance+.24*turn,lean,-.73*lean+.19*brace+.04*breath+pitch,a.dye)
    poses[4].setXYZW(i,-.33-.19*a.dye,-.47-.31*a.style-.2*brace,.02*breath,.067*Math.sin(a.phase))
  }
  for(const pose of poses)pose.needsUpdate=true
  crowd.instanceMatrix.needsUpdate=true
}

// Soft occlusion under the marchers remains visible outside the directional
// shadow map. Two overlapping lobes per sole share a single instanced draw.
const soleShade=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms:{amount:{value:1}},
  vertexShader:`
    attribute float clearance;
    varying vec2 local;
    varying float weight;
    void main(){
      vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
      local=position.xz;
      weight=(1.-smoothstep(.006,.108,clearance))*(1.-smoothstep(74.,175.,-p.z));
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    uniform float amount;
    varying vec2 local;
    varying float weight;
    void main(){
      vec2 q=local-vec2(0.,.045);
      float core=max(0.,1.-dot(q*q,vec2(34.,15.)));
      float soft=max(0.,1.-dot(q*q,vec2(5.6,4.9)));
      gl_FragColor=vec4(0.,0.,0.,amount*weight*(.39*core*core+.18*soft*soft));
    }`
})
function marchShadows(field,count){
  if(!count)return
  const patch=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const clearance=new T.InstancedBufferAttribute(new Float32Array(count*2),1)
  patch.setAttribute('clearance',clearance.setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(patch,soleShade,count*2)
  mesh.name='Marching foot shadows'
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.addEventListener('dispose',()=>patch.dispose())
  field.add(mesh)
  const frame=new T.Matrix4()
  return {
    place(index,actor,foot,ground){
      const {x,z,groundY:y}=foot
      const dx=(ground(x+.14,z)-y)/.14
      const dz=foot.rise/.12
      const w=actor.width,h=actor.scale
      frame.set(w,0,0,x,dx*w,1,dz*h,y+.005,0,0,h,z,0,0,0,1)
      if(actor.origin)frame.premultiply(actor.origin)
      mesh.setMatrixAt(index,frame)
      clearance.setX(index,Math.max(0,foot.y-.12*h-y))
    },
    upload(){mesh.instanceMatrix.needsUpdate=clearance.needsUpdate=true}
  }
}

export function backgroundScene(location,field,height,date=location,moment,detail,volley=[]){
  let seed=location*70429+date*81
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const walkers=[],clouds=[]
  const palette=[0xa8a198,0x867f72,0x74716b,0xb49a79,0x94877a]
  function walker(x,z,group,row,lane,north,phase){
    const scale=.91+rand()*.18,width=.9+rand()*.21
    const length=.395+rand()*.046
    const speed=.77+.048*Math.sin(x*.17+group)+rand()*.038
    const actor={x,z,width,scale,length,duration:length/speed,steps:north?32:Math.round((17+group%5*1.24)/length),
      delay:-rand()*.82,phase:rand()*6.28,style:rand(),hat:rand(),skin:.46+rand()*.65,
      // Hip and knee angles are solved in stature units. Only the
      // lateral axis varies with build. Scaling stride by chest width
      // makes planted soles drift in both detail levels.
      body:new T.Matrix4().makeScale(width,scale,scale),doubleSupport:.075,
      feet:[-1,1].map(side=>({side,x:x+side*.1*width})),
      color:palette[Math.floor(rand()*palette.length)]}
    // Derive variation without advancing the seed used by the landscape.
    // A check in pace passes from front to rear, then eases away.
    // Offset stride time itself so planted feet and audio stay in sync.
    actor.checkAt=1.35+4.65*(.5+.5*Math.sin(phase*3.26))+.36*row+.11*lane
    actor.lag=.25+.63*(.5+.5*Math.cos(phase*5.93))+.08*Math.sin(actor.phase)
    actor.variant=Math.floor(actor.hat*6)
    actor.dye=Math.fround((actor.phase*2.319)%1)
    actor.chest=.105*Math.cos(actor.phase*5+actor.x)
    actor.carry=.25+.33*((actor.phase*1.17)%1)
    actor.tempo=.64+.56*actor.dye
    // Independent motion cues, stable under camera changes and seeking.
    const cue=n=>.5+.5*Math.sin(x*17.21+z*8.53+n*actor.phase)
    const timing=actor.phase*3.39+x*.54
    actor.turnAt=1.45+9.05*(timing-Math.floor(timing))
    actor.lookWidth=.38+.58*cue(11)
    actor.turnSize=.27+.37*cue(5)
    actor.follow=.11+.16*cue(19)
    actor.breathRate=1.5+.83*cue(23)
    actor.checkGround=cue(31)>.56
    actor.direction=actor.phase<Math.PI?1:-1
    return {actor,cue,length,speed}
  }
  // A nearby report interrupts the advance briefly. Estimate the
  // listener's location along the stride path at emission, including
  // oblique groups. Use independent, repeatable cues per listener.
  function hearReport(actor,cue){
    const {x,z,length}=actor
    let response
    const responses=moment?.id==='fences'?[]:null
    for(const [index,{point,time}] of volley.entries()){
      const u=actor.origin?.elements
      const travel=length*T.MathUtils.clamp((clock(actor,time)-actor.delay)/actor.duration-.5,0,actor.steps)
      const dx=point.x-(u?u[12]+u[8]*travel:x)
      const dz=point.z-(u?u[14]+u[10]*travel:z+travel)
      const range=Math.hypot(dx,dz)
      if(range>=84 || cue(39+index)<.47)continue
      const strength=(1-T.MathUtils.smoothstep(range,24,84))*(.45+.55*cue(51+index))
      if(strength<.14 || (!responses && strength<=(response?.strength??0)))continue
      // Project onto the marcher's own lateral axis. In the shader
      // positive xz rotation turns the face toward negative X.
      const lateral=u?u[0]*dx+u[2]*dz:dx
      const heard={at:time+range/343+.075+.18*cue(62+index),strength,
        side:-lateral/Math.max(range,1),release:.86+.56*cue(73)}
      if(!responses)response=heard
      else if(!responses.length || heard.at-responses.at(-1).at>3.4)
        responses.push({...heard,index,range})
    }
    if(responses?.length)actor.responses=responses
    else actor.report=response
  }
  function orient(actor,x,z,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    actor.origin=new T.Matrix4().makeRotationY(yaw).setPosition(x,0,z)
    actor.ground=(u,v)=>height(x+c*u+s*v,z-s*u+c*v)
    actor.rest=actor.body.clone()
    for(const foot of actor.feet)foot.x-=actor.x
    actor.x=actor.z=0
  }
  // Scatter several irregular groups with clear breaks between them.
  const continuation=location===3 && date===3 && moment?.id==='crossing'
  const oak=location===1 && date===1 && moment?.id==='featured'
  const offsetSeconds=continuation?12:0
  if(oak || location===3 && date===3 && (!moment || moment.advance || continuation)){
    // Extend the illustrative crowd along the open stretch toward the
    // Angle. Each 12-column window remains a separate culling patch.
    let atmosphereSeed=seed
    for(let group=0;group<(oak?2:15);group++){
      const north=group===14
      if(north)atmosphereSeed=seed
      const cx=(group%5-2)*52+12*(rand()-.5)
      const cz=-46-28*Math.floor(group/5)-14*rand()
      // Break each frontage at two different columns. Varying the local
      // depth and direction avoids repeating a single wave across the field.
      const splitA=7+group*7%9,splitB=21+group*5%8
      const gapA=1.1+2.7*Math.sin(group*3.7+.4)**2
      const gapB=1.2+2.3*Math.cos(group*5.28)**2
      for(let i=0;i<108;i++){
        const row=Math.floor(i/36),col=i%36
        const patch=Math.floor(col/12)
        // Offset successive rows and leave uneven gaps between clusters.
        const lane=col%12
        const spread=lane*1.39+(lane>3?1.8:0)+(lane>8?2.1:0)-9.6
        const section=Number(col>=splitA)+Number(col>=splitB)
        const phase=group*4.67+section*1.78
        const spacing=1.015+.031*Math.cos(phase)
        const offset=(col<splitA?0:gapA)+(col<splitB?0:gapB)-(gapA+gapB)/2
        const x=north?[40,85,134][patch]+spread+[0,2.2,-2.6][row]+rand()*.46+.18*Math.sin(col*.62+row):
          cx+(col-17.5)*spacing+offset+rand()*.15+.13*Math.sin(col*.46+row+phase)
        const front=2.85*Math.sin(phase)+.19*(col-17.5)*Math.sin(group*1.39)
          +1.43*Math.sin(x*.23+phase)+.43*Math.cos(col*.84+phase)
        const interval=3.32+.38*Math.sin(x*.32+phase)+.27*Math.cos(phase)
        const z=north?[-23,-28,-24][patch]-row*4.3+Math.sin(x*.31)*1.93+rand()*1.59:
          cz+front-row*interval+rand()*.86
        const {actor,cue,length,speed}=walker(x,z,group,row,lane,north,phase)
        if(!oak){
          // Plan for both twelve-second chapters. Keep the northern
          // flank clear of the wall as the main field continues east.
          const reach=north?Math.min(22,(wallEast(x)??-1)-6-2.6*row-z):22
          actor.steps=Math.floor(reach/length)
          actor.scanAt=13.6+8.7*cue(33)
          actor.scanSide=lane<6?1:-1
        }
        // South of the central approach, illustrate the leftward shift
        // of Pickett’s brigades. +X points north and +Z east. Keep the
        // stride solver in its own frame, including both foot contacts.
        if(oak || !north && group%5<2){
          // At Oak Ridge the field frame is east/south. Two groups
          // approach the ridge from the northwest in the open field.
          const yaw=oak?1.12:group%5===0?.25:.16
          const c=Math.cos(yaw),s=Math.sin(yaw)
          const startX=(oak?-89+group*22:cx)+c*(x-cx)+s*(z-cz)
          const startZ=(oak?80-group*44:cz)-s*(x-cx)+c*(z-cz)
          if(oak && volley.length){
            // The first report reaches each group after a short delay.
            // A break in pace spreads back through adjacent ranks. Stop
            // only on completed strides, with both feet on the surface.
            let heard=Infinity
            for(const {point,time} of volley){
              heard=Math.min(heard,time+Math.hypot(point.x-startX,point.z-startZ)/343)
            }
            actor.startle=heard+.12+.22*actor.dye+.094*row
            actor.hesitation=.4+.59*cue(26)
            const laneResponse=.5+.5*Math.sin(group*4.9+col*1.17)
            if(laneResponse>.23)actor.steps=Math.round((6.83+laneResponse*.94)/length)
          }
          orient(actor,startX,startZ,yaw)
        }
        if(!oak && !continuation && volley.length)hearReport(actor,cue)
        walkers.push(actor)
      }
    }
    seed=atmosphereSeed
  }
  // Reorder once into compact 12-column patches spanning all three rows.
  // Keep the tracked subject by reference so the camera follows the same person.
  const subject=walkers[oak?17:233]
  for(let start=0;start<walkers.length;start+=108){
    const rows=walkers.slice(start,start+108)
    for(let i=0;i<108;i++){
      const column=Math.floor(i/36)*12+i%12
      const row=Math.floor(i/12)%3
      walkers[start+i]=rows[row*36+column]
    }
  }
  if(location===3 && date===3 && moment?.id==='fences'){
    // Two uneven waves are already beyond the roadside fences. Keep
    // open corridors for the three tracked files. Each twelve-column
    // section shares a heading so adjacent files cannot cut across one
    // another, and a file shares speed from front to rear.
    const saved=seed
    const [north,east]=roadStation(0)
    const [n1,e1]=roadStation(1)
    const skew=(e1-east)/(n1-north)
    const fronts=[[-3,.038,154],[12,.032,152],[48,-.002,141],
      [63,-.006,134],[110,-.021,120],[126,-.027,111]]
    for(const [section,[left,yaw,arrival]] of fronts.entries()){
      for(let wave=0;wave<2;wave++){
        // Stand in gaps in the two ranks. The fourth section has
        // less room between files, so stay ahead of the rear rank.
        const postNorth=[8,19.9,52.38,68.38,113.63,129.37][section]
        const post={north:postNorth,east:wallEast(postNorth)+(section===3?2.04:2.55),file:[]}
        for(let row=0;row<3;row++)for(let lane=0;lane<12;lane++){
          const phase=section*2.34+lane*.42
          const x=left+lane*1.07+.21*Math.sin(phase*2)+.12*rand()
          const front=east+(x-north)*skew+32+2.65*Math.sin(phase)
          const spacing=3.1+.38*Math.cos(phase)
          const setback=wave*12.4+row*spacing
          const z=front-setback+.43*rand()
          const {actor,cue,length}=walker(x,z,section,row,lane,false,phase)
          const finish=wallEast(x)-9-1.8*Math.sin(phase+.77)**2
          const travel=finish-front
          actor.duration=length*(arrival+2.2*Math.sin(phase*1.5))/travel
          actor.steps=Math.floor((travel-.6*rand())/length)
          actor.halt=actor.delay+(actor.steps+1)*actor.duration+.45+.93*cue(21)
          actor.arrival=Math.ceil(actor.halt+2)
          actor.section=section
          actor.wave=wave
          actor.post=post
          post.file.push(actor)
          actor.coverDepth=.072+.206*cue(25)
          actor.scanAt=arrival-8-11*cue(33)
          actor.scanSide=lane<6?1:-1
          actor.turnAt+=cue(35)*(arrival-14)
          orient(actor,x,z,yaw)
          hearReport(actor,cue)
          walkers.push(actor)
        }
      }
    }
    seed=saved
  }
  if(location===7 && date===2 && moment?.id==='featured'){
    // The western face uses east/south axes. Keep the lower groups in
    // their three spatial batches and preserve the original haze seed.
    const saved=seed
    for(const [i,path] of lowerSlopeRoutes().entries()){
      const {x,z,yaw,duration,delay,length,steps}=path
      const {actor,cue}=walker(x,z,Math.floor(i/36),i%3,i%12,false,Math.floor(i/12)*1.78)
      Object.assign(actor,{duration,delay,length,steps,checkGround:true})
      orient(actor,x,z,yaw)
      hearReport(actor,cue)
      walkers.push(actor)
    }
    seed=saved
  }
  if(moment?.mist!==undefined || (location!==4 && (location===date || (location===3 && date===2)))){
    for(let i=0;i<(moment?.mist??(location===3 && date===3?74:26));i++){
      // Carry a share of the same drifting haze north along the wall.
      // Keep the random stream and the expected cloud count unchanged.
      const north=location===3 && date===3 && i%6===0
      const x=oak?-24-rand()*82:location===7?-32-rand()*83:north?124+rand()*58:(rand()-.5)*(location===2?76:244)
      const z=oak?5+rand()*113:location===7?rand()*105-35:north?-16-rand()*52:location===2?-7-rand()*36:-28-rand()*92
      const lift=rand()**2
      const w=oak?8+rand()*16:location===2?7+rand()*15:15+rand()*37
      const h=w*(.23+rand()*.36)
      const y=height(x,z)+(location===2?h*.42+lift*3:1.7+lift*8)
      clouds.push({x,y,z,w,h,lift,base:height(x,z),phase:rand()*6.28})
    }
  }
  const longMarch=location===3 && date===3 && moment?.id==='fences'
  if(longMarch){
    // Residual powder haze beyond the marching files. Start upwind
    // so that banks drift into the road view as the column moves east.
    for(let i=0;i<26;i++){
      const x=-173+rand()*330,z=-310+rand()*112
      const base=height(x,z),lift=rand()**2,w=42+rand()*62
      clouds.push({x,z,y:base+3+lift*9,w,h:10+rand()*15,lift,base,phase:rand()*6.28})
    }
  }
  if(location===3 && date===3 && moment?.id==='midday'){
    const origin=westernGuns[0]
    for(let i=0;i<48;i++){
      const x=origin.north+(rand()-.5)*348,z=origin.east+30+rand()*118
      const base=height(x,z),lift=rand()**2,w=19+rand()*33
      clouds.push({x,z,y:base+2+lift*8,w,h:w*(.22+rand()*.26),lift,base,phase:rand()*6.28})
    }
  }
  const m=new T.Matrix4()
  function batch(name,geometry,material,items){
    const mesh=new T.InstancedMesh(geometry,material,items.length)
    mesh.name=name
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(items.length) field.add(mesh)
    return mesh
  }
  let sceneTime=0
  function figureBatches(walkers,union=false){
    if(walkers.length && detail){
      detail.farTemplate??=silhouette(null,0,simplify(detail.shapes.face0,.045))
    }
    const geometry=walkers.length?(detail?.farTemplate??figures).clone():figures
    const poses=poseKeys.map(name=>{
      const data=new T.InstancedBufferAttribute(new Float32Array(4*walkers.length),4)
      data.setUsage(T.DynamicDrawUsage)
      if(walkers.length) geometry.setAttribute(name,data)
      return data
    })
    const crowd=batch(union?'Union line':'Distant figures',geometry,cloth,walkers)
    crowd.castShadow=crowd.receiveShadow=true
    crowd.customDepthMaterial=depth
    if(walkers.length) crowd.addEventListener('dispose',()=>geometry.dispose())
    const close=[],windows=[]
    const hidden=new T.InstancedBufferAttribute(new Float32Array(walkers.length),1)
    if(walkers.length){
      geometry.setAttribute('hiddenFigure',hidden)
      if(detail){
        closeCloth.userData.wool=detail.wool
        closeCloth.userData.leather=detail.leather
        // Cache the merged character templates across timeline changes.
        detail.templates??=fieldFaces.map((_,i)=>silhouette(detail,i))
        for(const [i,template] of detail.templates.entries()){
          // Share the immutable character buffers between both sides.
        // Only transforms and per-instance poses differ between groups.
        const g=new T.BufferGeometry().setIndex(template.index)
        for(const [key,attribute] of Object.entries(template.attributes))g.setAttribute(key,attribute)
          for(const name of poseKeys)
            g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(4*walkers.length),4))
          g.setAttribute('hiddenFigure',new T.InstancedBufferAttribute(new Float32Array(4*walkers.length),4))
          const mesh=batch((union?'Union defenders ':'Field walkers ')+i,g,closeCloth,walkers)
          mesh.count=0
          mesh.customDepthMaterial=depth
          // At ~5 cm per shadow texel the distant silhouette already
          // covers the whole cast. Keep portraits in the color pass only.
          mesh.castShadow=false
          mesh.receiveShadow=true
          mesh.addEventListener('dispose',()=>g.dispose())
          close.push(mesh)
          windows.push(splitInstances(mesh,1,.32))
        }
      }
    }
    const tint=new T.Color(),center=new T.Vector3()
    function selectDetail(camera){
      if(!close.length) return
      for(const mesh of close) mesh.count=0
      for(let i=0;i<walkers.length;i++){
        const actor=walkers[i]
        center.setFromMatrixPosition(actor.body)
        center.y+=1
        const distance=center.distanceToSquared(camera)
        // Keep the same identity and pose on both sides of the threshold.
        const near=distance<144
        hidden.setX(i,near?1:0)
        if(!near) continue
        const mesh=close[actor.variant],k=mesh.count++
        const dt=(sceneTime-actor.turnAt)/actor.lookWidth
        const lead=.0036*actor.direction*dt*Math.exp(-dt*dt)
        const blink=walkerBlink(actor,sceneTime)
        const breath=Math.sin(sceneTime*actor.breathRate+actor.phase)
        const report=responseAt(actor,sceneTime)
        const age=report?sceneTime-report.at:0
        // The eyes lead the head after reopening. Relax the jaw as
        // the shoulders settle back into the march.
        const alert=report?report.strength*T.MathUtils.smoothstep(age,.14,.26)*
          (1-T.MathUtils.smoothstep(age,.44,.84)):0
        const orient=report?alert*report.side:0
        const jaw=.36+.29*breath+.19*Math.exp(-dt*dt)+.15*alert
        mesh.geometry.attributes.hiddenFigure.setXYZW(k,-jaw,blink,
          lead+.00049*Math.sin(sceneTime*2.2+actor.phase)-.0023*orient,
          -.00068*Math.sin(sceneTime*1.44+actor.phase))
        mesh.setMatrixAt(k,actor.body)
        mesh.setColorAt(k,tint.set(actor.color))
        for(const name of poseKeys)
          mesh.geometry.attributes[name].copyAt(k,geometry.attributes[name],i)
      }
      hidden.needsUpdate=true
      updateSections()
      for(const mesh of close){
        if(!mesh.count) continue
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
        mesh.geometry.attributes.hiddenFigure.needsUpdate=true
        for(const name of poseKeys) mesh.geometry.attributes[name].needsUpdate=true
      }
      for(const update of windows) update()
    }
    walkers.forEach((o,i)=>crowd.setColorAt(i,new T.Color(o.color)))
    const updateSections=close.length?splitInstances(crowd,union?16:36,.8):null
    return {crowd,poses,selectDetail}
  }
  const march=figureBatches(walkers)
  const shadows=marchShadows(field,walkers.length)
  const {crowd,poses}=march
  const line=location===3 && date===3?ridgeLine(height,moment,volley):[]
  if(longMarch)watchApproach(line,walkers)
  const defense=line.length?figureBatches(line,true):null
  function selectDetail(camera){
    march.selectDetail(camera)
    defense?.selectDetail(camera)
  }
  const mist=batch('Atmosphere',wisp,vapor,clouds)
  let updateSmoke
  if(volley.length || location===3 && date===3 && moment?.id==='midday'){
    const sections=mistSections()
    const lobes=volley.length?volley.flatMap(({time,point,axis},k)=>
      Array.from({length:3},(_,j)=>({start:time,point,axis,j,angle:k*3.7+j*2.4}))):ridgeSmoke.flatMap(([start,north,east,gun])=>
      Array.from({length:6},(_,j)=>({start,north,east,gun,j,angle:start+j*2.4})))
    // Sample the moving muzzle at emission, then let the smoke travel
    // independently. Append after the main jets to preserve their noise seeds.
    if(!volley.length)for(const [time,north,east,gun] of ridgeSmoke){
      if(!gun)continue
      const sign=gun.west?1:-1
      for(const lag of [.052,.15,.28,.46,.72,1.05]){
        lobes.push({start:time+lag,north,east:east-sign*recoilDistance(lag),
          source:gun,lag,sign,angle:time+lag*19})
      }
    }
    const weights=new T.InstancedBufferAttribute(new Float32Array(lobes.length),1)
    sections.setAttribute('billowWeight',weights.setUsage(T.DynamicDrawUsage))
    const material=new T.ShaderMaterial({
      defines:{PLUME:1},uniforms:vapor.uniforms,vertexShader:vapor.vertexShader,
      fragmentShader:vapor.fragmentShader,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true
    })
    const smoke=batch(volley.length?(oak?'Oak Ridge volley':location===7?'Summit smoke':location===3?'Wall volley':'Hill smoke'):'Ridge smoke',sections,material,lobes)
    smoke.renderOrder=1
    smoke.addEventListener('dispose',()=>{sections.dispose();material.dispose()})
    const earth=new T.Color(0x94897a),white=new T.Color(0xeee9dd)
    lobes.forEach(({j},i)=>smoke.setColorAt(i,j<2?earth:white))
    const litSmoke=location===7 || location===2 && (moment?.id==='predawn' || moment?.id==='evening')
    const glow=moment?.id==='predawn'?new T.Color(11,2.7,.44):new T.Color(3,1.24,.29)
    // Fixed slots keep the noise phase stable as earlier plumes disappear.
    const powder=new T.Color(0xdad5c5),flash=new T.Color(4.1,1.73,.39),tone=new T.Color()
    updateSmoke=t=>{
      smoke.count=0
      lobes.forEach(({start,north,east,gun,j=0,angle,point,axis,source,lag,sign},i)=>{
        const age=t-start-j*(gun?.022:.07)
        if(gun)smoke.setColorAt(i,tone.copy(powder).lerp(flash,firePulse(age)))
        if(point && litSmoke)smoke.setColorAt(i,tone.copy(j<2?earth:white).lerp(glow,firePulse(t-start)))
        const trail=longMarch && point && j===1
        if(age<=0 || age>=(source?3.65:trail?23:6)){
          weights.setX(i,0)
          m.makeScale(.01,.01,.01)
        }else if(source){
          smoke.count=i+1
          const lift=Math.sqrt(age)
          const gust=.16*Math.sin(age*2.1+angle)
          const drift=age*(1-Math.exp(-age*1.6))
          const jet=(1-Math.exp(-age*4.8))*Math.exp(-lag*2.4)
          const x=north+.76*drift+lift*gust
          const y=height(north,source.east)+1.01+.29*lift+.34*age
          const z=east+sign*(.045+.58*jet)+.31*drift+.12*lift*Math.sin(angle)
          const w=.14+lift*(1.13+.17*Math.cos(angle))
          m.makeScale(w,w*.94,w+.24+.29*jet).setPosition(x,y,z)
          const release=T.MathUtils.smoothstep(age,0,.065)
          const fade=1-T.MathUtils.smoothstep(age,.14,3.65)
          weights.setX(i,release*fade*2.6*Math.exp(-lag*1.85))
        }else if(point){
          smoke.count=i+1
          const size=Math.sqrt(age),drift=1-Math.exp(-age*4)
          // The initial puff travels west from the wall. Once it slows,
          // carry it north and east with the broader bank of ridge haze.
          const ridge=location===3
          const wind=ridge?(.42+.13*j)*age:.45*age
          // The western hillside has no single line orientation. Follow
          // each raised rifle briefly before the puff merges into the haze.
          const crest=location===7 && axis
          const push=(.8+j*.62)*drift
          const x=point.x+(crest?axis.x*push+age*.41+.19*size*Math.cos(angle):oak?-(.8+j*.62)*drift+.39*age:.32*size*Math.cos(angle)+wind)
          const wake=trail?T.MathUtils.smoothstep(age,1.5,6):0
          const y=point.y+size*(.12+.22*j)+(.3-.12*wake)*age
          const z=point.z+(crest?axis.z*push+.21*size*Math.sin(angle)+.16*age:oak?size*.38*Math.cos(angle)-.45*age:-(.8+j*.62)*drift+(ridge?.39*wind:-.39*age))
          const w=.25+size*(1.63+.22*Math.sin(angle))
          m.makeScale(w+.29+.38*age*wake,w*(.86-.34*wake),w+.16*age*wake).setPosition(x,y,z)
          const puff=(3.1+6*Math.exp(-age*5))*(1-T.MathUtils.smoothstep(age,.31,5))
          weights.setX(i,puff+.68*wake*(1-T.MathUtils.smoothstep(age,5,23)))
        }else if(gun){
          smoke.count=i+1
          // A short dense burst follows the barrel, then lifts and drifts with
          // the other smoke. Anchor the first slices at the actual muzzle.
          const size=Math.sqrt(age),jet=1-Math.exp(-age*5)
          const spread=size*(.29+.15*j)
          const x=north+.76*age+spread*Math.cos(angle)
          const z=east+(gun.west?1:-1)*jet*(.74+j*.58)+.31*age+spread*Math.sin(angle)
          const y=height(north,gun.east)+1.01+size*(.12+j*.16)+.36*age
          const width=.29+size*(1.75+.32*Math.sin(angle))
          m.makeScale(width,width*.88,width+.38+.5*jet).setPosition(x,y,z)
          weights.setX(i,(4.8+8*Math.exp(-age*6))*(1-T.MathUtils.smoothstep(age,.48,6)))
        }else{
          smoke.count=i+1
          const size=Math.sqrt(age)
          const spread=j===0?0:size*1.62
          const x=north+.76*age+spread*Math.cos(angle)
          const z=east+.31*age+spread*Math.sin(angle)
          const y=height(x,z)+.52+size*(.6+j*.49)
          const width=1+size*(3.4+.9*Math.sin(angle))
          m.makeScale(width*1.25,width*.91,width).setPosition(x,y,z)
          weights.setX(i,3.6*T.MathUtils.smoothstep(age,0,.32)*(1-T.MathUtils.smoothstep(age,1,6)))
        }
        smoke.setMatrixAt(i,m)
      })
      smoke.instanceColor.needsUpdate=weights.needsUpdate=smoke.instanceMatrix.needsUpdate=true
    }
  }
  clouds.forEach((o,i)=>mist.setColorAt(i,new T.Color(i%2?0xc2bba9:0xe4dfd6)))
  function clock(a,t){
    const u=t-a.checkAt
    const check=T.MathUtils.smoothstep(u,0,2.2)*(1-T.MathUtils.smoothstep(u,2.4,5.6))
    const local=t+.17*(Math.sin(t*a.tempo+a.phase)-Math.sin(a.phase))-a.lag*check
    const report=responseAt(a,t)
    if(report){
      // Ease back onto the original clock so the next chapter starts on
      // the same foot. Bound the slowdown even during a rank-wide check.
      const age=t-report.at
      return local-.062*report.strength*T.MathUtils.smoothstep(age,0,.85)*
        (1-T.MathUtils.smoothstep(age,.89,2.64))
    }
    if(!a.startle)return local
    const pause=T.MathUtils.smoothstep(t-a.startle,0,1.82)
    return local-.43*a.hesitation*pause
  }
  function footsteps(previous,emit){
    for(const a of walkers){
      const foot=plantedFoot(a,clock(a,previous+offsetSeconds))
      if(foot)emit(foot,a)
    }
  }
  function animate(seconds){
    const t=seconds+offsetSeconds
    sceneTime=t
    for(let i=0;i<walkers.length;i++){
      const a=walkers[i]
      // A monotonic local clock changes cadence without sliding planted feet.
      const local=clock(a,t)
      const ground=a.ground??height
      if(a.origin)a.body.copy(a.rest)
      // Once the rear foot has settled, take cover in stages. Sample
      // directly from time so a rewind restores both feet and posture.
      let cover=0
      if(a.halt && t>a.halt){
        const age=t-a.halt
        const peek=.5+.5*Math.sin(age*(.86+.34*a.style)+a.phase)
        cover=T.MathUtils.smoothstep(age,0,.64+.58*a.dye)*(1-.57*peek**5)
      }
      a.phaseStep=sampleStride(a,local,ground,cover)
      const glance=Math.exp(-(((t-a.turnAt)/a.lookWidth)**2))
      const follow=Math.exp(-(((t-a.turnAt-a.follow)/(a.lookWidth+.12))**2))
      const breath=Math.sin(t*a.breathRate+a.phase)
      // Sample across multiple steps so a triangle boundary does not snap
      // the spine. The head steadies against trunk rotation during a turn.
      const z=a.body.elements[14]
      const grade=T.MathUtils.clamp((ground(a.x,z+1.65)-ground(a.x,z-.55))/2.2,-.22,.22)
      if(a.origin)a.body.premultiply(a.origin)
      const report=responseAt(a,t)
      const age=report?t-report.at:0
      const recoil=report?report.strength*T.MathUtils.smoothstep(age,.04,.24)*
        (1-T.MathUtils.smoothstep(age,.29,report.release)):0
      const orient=report?report.side*report.strength*T.MathUtils.smoothstep(age,.23,.7)*
        (1-T.MathUtils.smoothstep(age,.78,1.82)):0
      const flinch=a.startle?a.hesitation*T.MathUtils.smoothstep(t-a.startle,0,.18)*
        (1-T.MathUtils.smoothstep(t-a.startle,.31,1.15)):recoil
      const effort=.64*grade+.012*breath+.27*flinch+.31*cover
      const down=a.checkGround?Math.exp(-(((t-(12-a.turnAt))/.74)**2)):0
      const swing=(a.feet[0].forward-a.feet[1].forward)/a.length
      crowd.setMatrixAt(i,a.body)
      for(let side=0;side<2;side++){
        const f=a.feet[side]
        shadows.place(2*i+side,a,f,ground)
        let arm=.08+.12*a.dye+f.forward*(.65+.69*a.style)*(1-.34*glance)
          +f.side*.045*Math.sin(a.phase+local*1.48)
        arm+=cover*(.31+.08*f.side)
        // Flex as the hand comes forward, then open on the backswing.
        f.elbow=-a.carry+.49*(arm-.14)-.18*glance*(f.side===a.direction?1:0)-.26*recoil
        if(side===1 && a.dye<handShare){
          // A loaded arm swings less. Counter the forward lean so the
          // long axis stays near level even when the marcher ducks.
          arm=.08+.24*arm
          f.elbow=-.27-arm-effort+.059*Math.sin(a.phase+local*2.8)
        }
        poses[side].setXYZW(i,f.hip,f.knee,f.pitch,arm)
      }
      // A slope can bend the planted knee more than the swinging one.
      // Use the same footfall phase as the sole solver instead of inferring
      // support from knee angles. Settle over both feet at either end.
      const moving=T.MathUtils.smoothstep(Math.min(a.phaseStep,a.steps+1-a.phaseStep),0,.68)
      const transfer=Math.sin(Math.PI*a.phaseStep)
      const roll=moving*(.042+.009*a.style+.004*breath)*transfer
      poses[4].setXYZW(i,a.feet[0].elbow,a.feet[1].elbow,roll,a.chest)
      const look=.11*Math.sin(a.phase+t*.61)+.08*Math.sin((a.origin?.elements[12]??a.x)+t*.36)
      // As the line closes, look toward the interior of the file.
      // Delay the shoulders so the eyes and head lead the movement.
      const scanTime=t-(a.scanAt??Infinity)
      const scan=scanTime>-1 && scanTime<1.75?
        a.scanSide*(.33+.27*a.dye)*T.MathUtils.smoothstep(scanTime,-1,-.12)*
        (1-T.MathUtils.smoothstep(scanTime,.27,1.15)):0
      const shoulder=scanTime>-.76 && scanTime<1.75?
        a.scanSide*.105*T.MathUtils.smoothstep(scanTime,-.76,.15)*
        (1-T.MathUtils.smoothstep(scanTime,.52,1.54)):0
      const twist=.105*swing+.23*a.turnSize*a.direction*follow+shoulder
      poses[2].setXYZW(i,look+scan+a.turnSize*a.direction*glance-.61*twist+.26*orient,a.hat,a.style,a.skin)
      poses[3].setXYZW(i,twist,
        .028+.105*a.style+.021*Math.cos(2.8*local+a.phase)+effort,
        .045*Math.sin(a.phase+local*1.37)-.075*a.style+.19*down+.05*glance-.76*effort+.32*flinch,a.dye)
    }
    for(const pose of poses) pose.needsUpdate=true
    // Read the current marching poses even on a seek or rewind.
    if(defense)holdLine(defense,line,t)
    shadows?.upload()
    crowd.instanceMatrix.needsUpdate=true
    updateSmoke?.(t)
    vapor.uniforms.elapsed.value=t
    vapor.uniforms.hazeLoss.value=longMarch?.0065:.021
    const dispersion=longMarch?72*(1-Math.exp(-t/72)):t
    for(let i=0;i<clouds.length;i++){
      const a=clouds[i]
      // Sample the local grade under each drifting center. A low bank
      // follows the terrain more closely than the upper, faster wisps.
      const gust=Math.sin(a.phase+t*.54)-Math.sin(a.phase)
      const drift=t*(.42+.51*a.lift+.09*Math.sin(a.phase))+.33*gust
      const x=a.x+drift,z=a.z+.39*drift+.26*gust
      const rise=dispersion*(.046+.111*a.lift)+.24*gust
      const ground=height(x,z)
      const y=Math.max(ground+.46,a.y+rise+.68*(ground-a.base)*(1-a.lift))
      m.makeScale(a.w*(1+.011*dispersion),a.h*(1+.008*dispersion)+rise,a.w*(.64+.004*dispersion)).setPosition(x,y,z)
      mist.setMatrixAt(i,m)
    }
    mist.instanceMatrix.needsUpdate=true
  }
  animate(0)
  // Resolve landings directly from stride phase so seeking backward
  // never leaves impressions from later in the march.
  const printPoint=new T.Vector3()
  function landings(emit){
    for(const a of walkers){
      const step=Math.floor(a.phaseStep)
      for(let k=Math.min(step+1,a.steps);k>=Math.max(0,step-5);k--){
        const age=a.phaseStep-k
        if(age<-.29)continue
        const pressure=age<0?T.MathUtils.smoothstep(age,-.29,0):
          1-T.MathUtils.smoothstep(age,.85,5)
        if(pressure<=0)continue
        printPoint.set(a.feet[k%2?0:1].x,0,a.z+k*a.length+.05*a.scale)
        if(a.origin)printPoint.applyMatrix4(a.origin)
        emit(printPoint.z,-printPoint.x,pressure)
      }
    }
  }
  return {animate,selectDetail,landings,footsteps,
    marchPositions(emit){
      if(moment?.id!=='fences')return
      for(let i=0;i<walkers.length;i++)
        emit(crowd.instanceMatrix.array,16*i+12,false,null,crowd,walkers[i])
    },
    subject(){
    return [subject.x,subject.body.elements[14],1.24*subject.scale,.26,5.4,.058]
  },fade(value,sun){
    if(sun)vapor.uniforms.sunDirection.value.copy(sun)
    soleShade.uniforms.amount.value=value
    vapor.uniforms.tint.value.set(moment?.id==='predawn'?0x61718b:moment?.id==='evening'?0xc4a388:0xffffff)
    vapor.uniforms.amount.value=value*(location===3 && date===3?.46:.22)
    cloth.opacity=closeCloth.opacity=value
    cloth.transparent=closeCloth.transparent=value<1
  }}
}
