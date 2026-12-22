// Death Star shell conversion for the HY320F stand and side cradle.
// The source shell is scaled to a 160 mm sphere, clipped at the same lower
// mounting plane as the projector housing, and oriented to face its laser dish
// forward. Units: millimeters.
use <hy320f_reference.scad>;

$fn = 64;
render_fn = 256;

// Projector cradle and stand parameters reused from the HY320F reference model.
body_diameter = 160;
body_radius = body_diameter/2;
body_cut_z = -63;
body_lift = 18;
arm_curve_steps = 4;
arm_scale_x = 0.77;
arm_cuff_diameter = 50;
arm_cuff_height = 13;
arm_cuff_z = body_cut_z + arm_cuff_height/2;
arm_outer_x = 99;
mount_axis_z = -10 + body_lift;
mount_pivot_diameter = 22;
stand_height = 24;
stand_outer_diameter = 108;

// Dish center estimated from the recessed radial patch in the source STL.
// Rotate its source azimuth -173 degrees onto the HY320F front (+Y) direction.
laser_axis = [-0.904, -0.105, 0.423];
laser_shell_rotation = 263;
laser_hole_diameter = 28;
laser_hole_start = 45;
laser_hole_depth = 50;

// Compact lens insert sized to sit within the Death Star's roughly 60 mm dish.
laser_lens_mount_radius = 62;

// Source mesh bounds are about 322.6 x 322.6 x 320 mm. Uniform scaling keeps
// its proportions while bringing the sphere to approximately 160 mm diameter.
deathstar_scale = 160/322.613;

module deathstar_shell() {
    translate([0,0,body_lift])
        rotate([0,0,laser_shell_rotation])
            difference() {
                intersection() {
                    color([0.72,0.73,0.75])
                        scale([deathstar_scale,deathstar_scale,deathstar_scale])
                            translate([0,0,-160])
                                import("assets/deathstar_1_5_10_5.stl");
                    translate([-100,-100,body_cut_z])
                        cube([200,200,240]);
                }
                orient_to_front(laser_axis)
                    translate([0,0,laser_hole_start])
                        cylinder(d=laser_hole_diameter,
                                 h=laser_hole_depth,$fn=128);
            }
}

module deathstar_lens_insert() {
    orient_to_front(laser_axis)
        translate([0,0,laser_lens_mount_radius]) {
            // Circular outer bezel and perforated annulus fit inside the dish.
            color([0.055,0.055,0.06])
                translate([0,0,-8])
                    difference() {
                        cylinder(d=52,h=16,$fn=128);
                        translate([0,0,-0.1]) cylinder(d=42,h=16.2,$fn=128);
                    }
            color([0.48,0.49,0.50])
                translate([0,0,7.2])
                    difference() {
                        cylinder(d=44,h=2.8,$fn=128);
                        translate([0,0,-0.1])
                            linear_extrude(height=3)
                                circle(d=42,$fn=5);
                        for (i=[0:35]) {
                            a=i*10;
                            rotate([0,0,a]) translate([20.5,0,-0.1])
                                linear_extrude(height=3)
                                    hull() {
                                        translate([-0.9,0]) circle(d=1.5,$fn=16);
                                        translate([ 0.9,0]) circle(d=1.5,$fn=16);
                                    }
                        }
                    }
            // Pentagon-shaped inner opening frames the round projector optic.
            color([0.28,0.29,0.31])
                translate([0,0,10])
                    linear_extrude(height=3)
                        difference() {
                            circle(d=42,$fn=5);
                            circle(d=36,$fn=5);
                        }
            color([0.035,0.035,0.04])
                translate([0,0,10]) cylinder(d=26,h=5,$fn=96);
            color([0.14,0.32,0.62])
                translate([0,0,14]) sphere(d=26,$fn=96);
            color([0.025,0.06,0.12])
                translate([0,0,17]) cylinder(d=22,h=1.5,$fn=96);
        }
}

// Preserve the 18 mm clearance above the white plinth and retain the HY320F
// hand-like supports. The optic assembly and shell share the laser rotation.
deathstar_shell();
translate([0,0,body_lift])
    rotate([0,0,laser_shell_rotation])
        deathstar_lens_insert();
stand_model();
cradle_arm(1);
cradle_arm(-1);
