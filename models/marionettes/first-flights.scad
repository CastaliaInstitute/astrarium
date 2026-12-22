// First Flights tabletop marionettes. Millimetres. Every piece sits on z=0.
// openscad -D 'actor="pip"' -o pip.stl first-flights.scad
actor="pip"; // pip, mimo, bruno, lula, mar, sand, pied or handle
bore=2.4; // select by printing cord-test.scad
$fn=32;
bear=actor=="bruno";
robot=actor=="mimo";
pip=actor=="pip";
guide=actor=="mar";
pied=actor=="pied";
H=4;
module oval(x,y,a,b) {translate([x,y])scale([a,b])circle(1);}
module link(x,y,u,v,r){hull(){oval(x,y,r,r);oval(u,v,r,r);}}
module layer(z=0,h=H){translate([0,0,z])linear_extrude(h)children();}
module raised(){layer(H-.1,1.3)children();}
module holes(points){
    for(p=points)translate(p){
        translate([0,0,-1])cylinder(d=bore,h=10);
        translate([0,0,-.01])cylinder(d1=bore+1,d2=bore,h=.51);
    }
}
module head(){
    difference(){
        union(){
            layer(){
                if(robot){
                    // One continuous shell, including the listening pods and aerial.
                    hull()for(s=[-1,1])for(y=[-15,12])oval(s*19,y,9,9);
                    for(s=[-1,1])link(s*28,-5,s*28,4,4.5);
                    link(0,18,0,30,3);
                    oval(0,31,5,5);
                }else oval(0,0,bear?33:31,24);
                if(guide){
                    link(-34,18,34,18,4);
                    hull(){oval(0,20,25,6);oval(0,27,20,9);}
                    for(s=[-1,1])oval(s*28,-1,5,6);
                }
                if(bear)for(s=[-1,1])oval(s*24,17,10,10);
                if(pip)link(-11,17,-16,39,6);
            }
            raised(){
                if(bear)for(s=[-1,1])oval(s*24,17,6,6);
                if(pip)link(-12,21,-16,38,2.6);
                if(guide){
                    link(-22,24,22,24,2);
                    for(s=[-1,1]){
                        link(0,17,s*14,12,3);
                        link(s*14,12,s*18,9,2);
                        link(0,-10,s*6,-8,1);
                    }
                }
                if(!guide && !robot)oval(0,-7,bear?12:9,7);
                if(robot){
                    link(-11,1,11,1,12);
                    for(s=[-1,1])link(s*29,-4,s*29,3,2.3);
                    oval(0,31,3.4,3.4);
                }else for(s=[-1,1]){
                    oval(s*11,3,3,3.7);
                    oval(s*18,-3,3.4,1.6);
                }
            }
            if(!guide && !robot)layer(5.1,1.1)oval(0,-5,3.7,2.2);
        }
        // Paired suspension holes keep the crown centred above the flexible neck.
        holes([[0,-20],[-22,10],[22,10]]);
        if(pip)holes([[12,17]]);
    }
}
module body(){
    w=bear?25:21; // shoulder width parameter, shared with marionette_layout.py
    difference(){
        union(){
            layer(){
                hull(){oval(0,-10,w+3,18);oval(0,13,w-4,14);}
                for(s=[-1,1])link(s*13,12,s*(w+2),13,7);
            }
            raised(){
                if(guide){
                    link(-10,14,10,14,3);
                    link(-10,14,13,-6,1.5);
                    oval(13,-8,10,8);
                }else if(robot){
                    link(-10,14,9,-10,2);
                    translate([-1,-17])square([20,15]);
                }else{
                    link(-10,15,10,15,3.6);
                    if(pip)link(6,14,13,-4,3);
                    if(bear)for(s=[-1,1])link(s*12,9,s*9,-16,1.4);
                    for(y=[4,-6,-16])oval(0,y,2,2);
                }
            }
            if(guide)layer(5.1,1.1)link(7,-6,19,-6,1);
            if(robot)layer(5.1,1.1)oval(9,-8,2,2);
        }
        holes([[0,23]]);
        for(s=[-1,1])holes([[s*(w+4),13],[s*(w-4),15],[s*11,-21]]);
    }
}
module arm(lower=false){
    r=bear?8:6.5;
    difference(){
        union(){
            layer(){
                link(0,-10,0,10,r);
                if(lower)oval(0,-7,r+1.5,10);
            }
            if(robot)raised(){
                for(y=[-4,0])link(-4,y,4,y,1);
            }else if(lower)raised()oval(0,-4,4.2,4.4);
        }
        holes([[0,10],[0,-11]]);
    }
}
module foot(s){
    difference(){
        union(){
            layer(){
                link(0,13,0,-10,bear?9:7);
                oval(4*s,-12,pip?14:12,8);
            }
            raised()oval(6*s,-12,6,3);
        }
        holes([[0,14]]);
    }
}
module ear(){
    difference(){
        union(){
            layer()hull(){oval(0,0,6,6);oval(0,25,8,12);}
            raised()oval(0,16,4,10);
        }
        holes([[0,0],[0,32]]);
    }
}
module flyer(){
    difference(){
        union(){
            layer(){
                oval(0,43,15,11);
                link(0,31,0,-5,12);
                link(0,0,0,-60,5);
            }
            raised(){
                for(s=[-1,1])oval(s*7,43,5,6);
                for(y=[-50:7:-15])link(-3,y,3,y,1);
                oval(0,13,4,9);
            }
        }
        holes([[0,43],[0,-58]]);
        for(s=[-1,1])holes([[s*8,29],[s*8,20],[s*8,5],[s*8,-4]]);
    }
}
module wing(s,fore){
    len=fore?57:51;
    scale([s,1,1])difference(){
        union(){
            layer(0,2.4)hull(){oval(0,0,5,9);oval(len-9,0,13,fore?9:11);}
            layer(2.3,.9){
                link(6,0,len-5,0,.9);
                for(i=[11:9:31])for(j=[-1,1])link(i,0,i+9,j*5,.7);
            }
        }
        holes([[0,4.5],[0,-4.5],[len-2,0]]);
    }
}
// Dogs face left on the assembly sheet. Separate paws allow a loose walking
// swing. The pied dog's ears stand up, the sandy dog's ear lies flat.
module dogHead(){
    difference(){
        union(){
            layer(){
                oval(0,0,18,18);
                link(-12,-6,-25,-6,7);
                oval(12,-5,8,8);
                if(pied) hull(){oval(6,12,8,5); oval(11,27,2.5,2.5);}
            }
            raised(){
                oval(-8,2,2.5,3);
                oval(-27,-4,4,3.5);
                link(-21,-10,-13,-10,.8);
                if(pied) link(6,13,10,22,1.8);
                else link(8,7,11,-7,5.5);
            }
        }
        holes([[14,-6],[-3,12]]);
    }
}
module dogBody(){
    difference(){
        union(){
            layer(){
                hull(){for(s=[-1,1])oval(22*s,0,15,16);}
                for(x=[-27,-11,11,27])oval(x,-12,6,6);
                oval(-33,8,6,6);
            }
            raised(){
                link(-28,11,-32,-7,1.9);
                if(pied){
                    oval(2,5,10,6);
                    oval(14,-4,5,5);
                }else link(-17,-11,16,-11,1.15);
            }
        }
        holes([[-33,8],[31,5],[-22,10],[22,10],[-27,-12],[-11,-12],[11,-12],[27,-12]]);
    }
}
module dogLeg(controlled){
    difference(){
        union(){
            layer(){
                link(0,0,0,-22,5.5);
                oval(-1,-24,6.5,5.5);
            }
            raised()oval(-4,-24,1.3,2.2);
        }
        holes([[0,0]]);
        if(controlled)holes([[-1,-24]]);
    }
}
module dogTail(){
    difference(){
        layer()union(){
            link(0,0,16,4,5);
            link(16,4,26,15,4.5);
        }
        holes([[0,0],[26,15]]);
    }
}
module dogPlate(){
    translate([59,118])dogBody();
    translate([140,115])dogHead();
    translate([121,55])dogTail();
    for(j=[0:3])translate([23+j*21,72])dogLeg(j==0);
}

module handle(){
    difference(){
        layer(0,6){
            link(-64,0,64,0,8);
            link(0,-28,0,28,9);
        }
        holes([[-63,0],[63,0],[0,-28],[0,28]]);
    }
}
// Plate coordinates are also the part anchors in the export script.
if(actor=="handle") translate([90,90])handle();
else if(actor=="sand"||pied)dogPlate();
else if(actor=="lula"){
    translate([90,90])flyer();
    for(s=[-1,1]){
        translate([90+s*18,119])wing(s,true);
        translate([90+s*18,83])wing(s,false);
    }
}else{
    translate([47,125])head();
    translate([47,54])body();
    for(s=[-1,1]){
        translate([117+s*14,139])arm();
        translate([117+s*14,96])arm(true);
        translate([117+s*18,44])foot(s);
    }
    if(pip)translate([160,105])ear();
}
