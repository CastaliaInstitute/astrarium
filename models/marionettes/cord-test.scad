// First Flights cord gauge, millimetres. Print flat at 100%.
// The clipped corner marks the smallest hole. No supports, lettering or loose pins.
$fn=48;
diameters=[1.6,2.0,2.4,2.8,3.2];
difference(){
    linear_extrude(4) polygon([[0,4],[4,0],[56,0],[56,16],[0,16]]);
    for(i=[0:len(diameters)-1]){
        x=8+10*i;
        d=diameters[i];
        translate([x,8,-1]) cylinder(h=6,d=d);
        // Flare both mouths to ease threading.
        translate([x,8,-.01]) cylinder(h=.61,d1=d+1.2,d2=d);
        translate([x,8,3.4]) cylinder(h=.61,d1=d,d2=d+1.2);
    }
}
