// Magcubic HY320F visual reference model, based on the user's photo.
// Dimensions are editable estimates. Verify against the physical projector before
// using this model to design a fitted shell or print a replacement enclosure.
// Units: millimeters.

// Fine sphere tessellation keeps the exported shell visually smooth at 160 mm.
$fn = 64;
render_fn = 256;

// Main dimensions (estimated body without the separate stand)
body_diameter = 160;       // shell diameter specified by the user
body_radius = body_diameter / 2;

// The photographed projector is a ball-like housing with a flattened underside.
// Sphere center is the model origin; trim the bottom to form a stable flat edge.
body_cut_z = -63;
body_lift = 18;           // visible clearance between shell and plinth

// Lens assembly, placed on the front upper hemisphere. Adjust lens_axis to match
// the actual projector orientation. In this coordinate system, front is +Y.
lens_axis = [0, 0.978, 0.208];
lens_center_radius = body_radius - 1;
lens_aperture_diameter = 76;
lens_bezel_depth = 8;
lens_bezel_back_depth = 16;
lens_vent_outer_diameter = 62;
lens_vent_inner_diameter = 52;
lens_vent_ring_depth = 3.2;
lens_glass_diameter = 30;
lens_barrel_diameter = 34;
lens_inner_pentagon_diameter = 46;
lens_inner_aperture_pentagon_diameter = 40;
lens_glass_depth = 2;
lens_vent_rows = 4;
vent_slot_diameter = 1.8;
detail_fn = 48;
show_panel_seams = true;
seam_width = 0.75;
show_brand_mark = true;
show_shell_badges = true;

// Separate rotating foot/stand approximation
stand_enabled = true;
stand_height = 24;
stand_outer_diameter = 108;
stand_inner_diameter = 0;
stand_rim_height = 10;

// Side cradle arms and pivot pads from the product reference (estimated).
mounts_enabled = true;
arm_base_z = body_cut_z - 16;
arm_foot_z = body_cut_z - 2;
arm_inner_x = 72;
arm_outer_x = 99;
arm_top_z = 17;
arm_width = 31;
arm_depth = 38;
arm_steps = 24;
arm_curve_steps = 4;
arm_scale_x = 0.77;
arm_cuff_diameter = 50;
arm_cuff_height = 13;
arm_cuff_z = body_cut_z + arm_cuff_height/2;
mount_axis_z = -10 + body_lift;
mount_pivot_diameter = 22;

// Cosmetic and functional vent area on lower front hemisphere
vents_enabled = true;
vent_count = 10;
vent_width = 2.2;
vent_length = 14;
vent_spacing = 5;
vent_depth = 1.6;

// Display toggles
show_body = true;
show_lens = true;
show_stand = true;
show_vent_marks = true;

module clipped_sphere() {
    intersection() {
        sphere(d=body_diameter, $fn=render_fn);
        translate([-body_radius-1, -body_radius-1, body_cut_z])
            cube([body_diameter+2, body_diameter+2, body_diameter-body_cut_z+2]);
    }
}

module projector_shell() {
    // Cut a true lens tunnel into the shell so the opening survives STL export.
    difference() {
        clipped_sphere();
        orient_to_front(lens_axis)
            translate([0,0,lens_center_radius-34])
                cylinder(d=lens_vent_outer_diameter, h=42, $fn=render_fn);
    }
}

function sphere_point(uv, radius) = [
    radius*cos(uv[1])*sin(uv[0]),
    radius*cos(uv[1])*cos(uv[0]),
    radius*sin(uv[1])
];

module seam_curve(points) {
    // Fine, shallow embossed panel join line following the sphere surface.
    color([0.66,0.67,0.68])
        for (i=[0:len(points)-2], j=[0:3]) hull() {
            uv0 = [
                points[i][0] + (points[i+1][0]-points[i][0])*j/4,
                points[i][1] + (points[i+1][1]-points[i][1])*j/4
            ];
            uv1 = [
                points[i][0] + (points[i+1][0]-points[i][0])*(j+1)/4,
                points[i][1] + (points[i+1][1]-points[i][1])*(j+1)/4
            ];
            translate(sphere_point(uv0,body_radius+0.32))
                sphere(d=seam_width,$fn=12);
            translate(sphere_point(uv1,body_radius+0.32))
                sphere(d=seam_width,$fn=12);
        }
}

module panel_seams() {
    // Approximate the molded polygon panel joints visible around the lens.
    seam_curve([[24,48],[34,40],[43,31],[50,20],[52,8]]);
    seam_curve([[52,8],[50,-4],[45,-16],[35,-26],[27,-34]]);
    seam_curve([[-24,48],[-34,40],[-43,31],[-50,20],[-52,8]]);
    seam_curve([[-52,8],[-50,-4],[-45,-16],[-35,-26],[-27,-34]]);
    seam_curve([[-30,-37],[-20,-43],[-9,-46],[4,-46],[17,-42],[29,-35]]);
    seam_curve([[-20,59],[-11,65],[0,67],[12,64],[22,57]]);
}

module brand_mark() {
    // Small front-facing MAGCUBIC wordmark beneath the lens, as in the photo.
    z = -35;
    y = sqrt(body_radius*body_radius-z*z);
    latitude = asin(z/body_radius);
    translate([0,y+0.32,z])
        rotate([latitude-90,0,0])
            rotate([0,0,180])
            color([0.16,0.17,0.18])
                linear_extrude(height=0.55)
                    text("MAGCUBIC", size=4.0, font="Helvetica:style=Bold",
                         halign="center", valign="center", spacing=1.0);
}

function badge_outline(outer_r, inner_r) = [
    for (i=[0:7]) let(a=i*45, r=(i%2==0 ? outer_r : inner_r))
        [r*cos(a),r*sin(a)]
];

module shell_badge(u,v,scale=1) {
    n = [cos(v)*sin(u),cos(v)*cos(u),sin(v)];
    p = sphere_point([u,v],body_radius+0.24);
    translate(p) orient_to_front(n)
        color([0.12,0.13,0.14])
            linear_extrude(height=0.35)
                union() {
                    polygon(points=badge_outline(7.2*scale,2.8*scale));
                    difference() {
                        circle(d=6.8*scale,$fn=32);
                        circle(d=4.4*scale,$fn=32);
                    }
                    polygon(points=[[0,2.0*scale],[2.0*scale,0],
                                    [0,-2.0*scale],[-2.0*scale,0]]);
                }
}

module shell_badges() {
    // Approximate the small four-point marks printed on the soccer-ball shell.
    shell_badge(-43,31,1.0);
    shell_badge(-47,-31,0.94);
    shell_badge(45,-32,0.94);
}

module orient_to_front(axis) {
    // Rotate local +Z onto requested axis.
    cross_axis = [-axis[1], axis[0], 0];
    if (norm(cross_axis) < 0.0001)
        rotate(a=axis[2] >= 0 ? 0 : 180, v=[1,0,0]) children();
    else
        rotate(a=acos(axis[2]), v=cross_axis) children();
}

module lens_vent_ring() {
    color([0.48,0.49,0.50])
        difference() {
            cylinder(d=lens_vent_outer_diameter, h=lens_vent_ring_depth);
            translate([0,0,-0.1])
                linear_extrude(height=lens_vent_ring_depth+0.2)
                    circle(d=lens_inner_pentagon_diameter, $fn=5);
            // Real through-slots around the vent ring, not painted marks.
            for (i=[0:35]) {
                a = i*10;
                r = (lens_vent_outer_diameter+lens_vent_inner_diameter)/4;
                rotate([0,0,a]) translate([r,0,-0.1])
                    linear_extrude(height=lens_vent_ring_depth+0.2)
                        hull() {
                            translate([-1.4,0]) circle(d=vent_slot_diameter);
                            translate([ 1.4,0]) circle(d=vent_slot_diameter);
                        }
            }
        }
}

module lens_assembly() {
    orient_to_front(lens_axis)
        translate([0, 0, lens_center_radius]) {
            // Annular bezel: the circular opening stays physically open.
            color([0.055,0.055,0.06])
                translate([0,0,-lens_bezel_back_depth])
                    difference() {
                        cylinder(d=lens_aperture_diameter,
                                 h=lens_bezel_depth+lens_bezel_back_depth);
                        translate([0,0,-0.1])
                            cylinder(d=lens_vent_outer_diameter-2,
                                     h=lens_bezel_depth+lens_bezel_back_depth+0.2);
                    }
            // Circular perforated plate, inset into the aperture.
            translate([0,0,lens_bezel_depth-0.8]) lens_vent_ring();
            // Dark circular lens barrel sits inside the ring's pentagonal opening.
            translate([0,0,lens_bezel_depth+2.3])
                color([0.035,0.035,0.04])
                    cylinder(d=lens_barrel_diameter, h=5.5);
            // Contrasting pentagonal bezel makes the inner shape legible inside
            // the large circular opening, as in the product reference.
            translate([0,0,lens_bezel_depth+7.4])
                color([0.28,0.29,0.31])
                    linear_extrude(height=2.8)
                        difference() {
                            circle(d=lens_inner_pentagon_diameter, $fn=5);
                            // Pentagonal opening makes the inner shape legible in
                            // a monochrome STL, while leaving clearance around the lens.
                            circle(d=lens_inner_aperture_pentagon_diameter, $fn=5);
                        }
            translate([0,0,lens_bezel_depth+8.7])
                color([0.035,0.04,0.05])
                    cylinder(d=lens_glass_diameter+6, h=1.2);
            translate([0,0,lens_bezel_depth+8.7])
                color([0.14,0.32,0.62,0.88])
                    sphere(d=lens_glass_diameter+4, $fn=detail_fn);
            translate([0,0,lens_bezel_depth+10.5])
                color([0.025,0.06,0.12])
                    cylinder(d=lens_glass_diameter, h=1.4);
        }
}

module stand_model() {
    // White, low-profile solid plinth. The housing's flattened underside rests
    // directly on its top surface; cradle arms bridge the seam at the sides.
    translate([0,0,body_cut_z-stand_height]) {
        color([0.92,0.93,0.94])
            cylinder(d=stand_outer_diameter, h=stand_height);
    }
}

function catmull_node(a,b,c,d,t) = [
    for (k=[0:3])
        0.5*((2*b[k]) + (-a[k]+c[k])*t
        + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t
        + (-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)
];

module tapered_sweep(nodes, side=1, depth_scale=0.72) {
    // Catmull-Rom interpolation smooths the hand contour between profile nodes.
    for (i=[0:len(nodes)-2], j=[0:arm_curve_steps-1]) {
        p0 = nodes[i==0 ? 0 : i-1];
        p1 = nodes[i];
        p2 = nodes[i+1];
        p3 = nodes[i+2<len(nodes) ? i+2 : len(nodes)-1];
        a = catmull_node(p0,p1,p2,p3,j/arm_curve_steps);
        b = catmull_node(p0,p1,p2,p3,(j+1)/arm_curve_steps);
        hull() {
            translate([side*a[0]*arm_scale_x,a[1],a[2]])
                scale([1,depth_scale,1]) sphere(d=a[3],$fn=64);
            translate([side*b[0]*arm_scale_x,b[1],b[2]])
                scale([1,depth_scale,1]) sphere(d=b[3],$fn=64);
        }
    }
}

module cradle_arm(side=1) {
    // Rounded hand-like support, swept as a chain of overlapping spheres.
    // The path moves forward from the base to wrap around the shell's front edge.
    nodes = [
        [37,  0, arm_cuff_z, 34],
        [49, 20, -51,        40],
        [64, 34, -38,        42],
        [79, 39, -18,        42],
        [89, 41,   2,        38],
        [87, 47,  20,        34],
        [75, 56,  36,        28],
        [68, 60,  42,        22]
    ];
    // Inner thumb spur curves forward over the sphere edge, like the raised
    // thumb visible on each cupping hand in the product photo.
    thumb_nodes = [
        [89, 41,  2, 34],
        [84, 53, 20, 30],
        [72, 60, 37, 24],
        [61, 56, 48, 18]
    ];
    color([0.92,0.93,0.94]) tapered_sweep(nodes,side,0.72);
    color([0.92,0.93,0.94]) tapered_sweep(thumb_nodes,side,0.70);
    // Rounded cuff collars at the base of each arm.
    translate([side*37*arm_scale_x,0,arm_cuff_z])
        color([0.93,0.94,0.95])
            difference() {
                cylinder(d=arm_cuff_diameter,h=arm_cuff_height,center=true);
                translate([0,0,-arm_cuff_height/2-0.1])
                    cylinder(d=arm_cuff_diameter-8,h=arm_cuff_height+0.2);
            }
    // Small round pivot cap on the outer side of each arm.
    translate([side*arm_outer_x*arm_scale_x, 0, mount_axis_z])
        rotate([0,90*side,0])
            color([0.80,0.81,0.82])
                cylinder(d=mount_pivot_diameter, h=4, center=false);
}

module vent_marks() {
    // Shallow dark slots arranged as a visible grille on the lower front.
    // They are surface details, not validated airflow openings.
    for (i=[0:vent_count-1]) {
        x = (i-(vent_count-1)/2) * vent_spacing;
        z = body_cut_z+11 + abs(i-(vent_count-1)/2)*0.7;
        y = sqrt(body_radius*body_radius-x*x-z*z);
        tangent_angle = atan2(y,-z);
        translate([x, y+0.28*y/body_radius, z+0.28*z/body_radius])
            rotate([tangent_angle,0,0])
                color([0.08,0.08,0.09])
                    linear_extrude(height=vent_depth)
                        hull() {
                            translate([0, -vent_length/2+vent_width/2]) circle(d=vent_width);
                            translate([0,  vent_length/2-vent_width/2]) circle(d=vent_width);
                        }
    }
}

// Lift the complete projector shell above the stationary plinth. Lens, seams,
// badges, branding and vents share the same transform so their registration
// remains fixed to the housing.
translate([0,0,body_lift]) {
    if (show_body)
        color([0.92,0.93,0.94]) projector_shell();
    if (show_panel_seams) panel_seams();
    if (show_shell_badges) shell_badges();
    if (show_lens) lens_assembly();
    if (show_brand_mark) brand_mark();
    if (vents_enabled && show_vent_marks) vent_marks();
}
if (stand_enabled && show_stand) stand_model();
if (mounts_enabled) {
    cradle_arm(1);
    cradle_arm(-1);
}
