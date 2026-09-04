// ============================================================
// Snapmaker U1 Top Cover – 3D Printed Brackets
// ============================================================
// Material:      ASA, PETG, or PC  (chamber reaches 60°C, NOT PLA)
// Print on:      Snapmaker U1 itself
// Recommended:   ASA – matches user_profile, UV stable, 100°C tolerance
//
// Quantities:
//   l_bracket()    x 8   (4 bottom corners + 4 top corners)
//   ptfe_adapter() x 4   (in top panel PTFE holes)
//   lift_handle()  x 2   (on top panel for removal)
//
// Hardware:
//   - 32x  M3 heat-set inserts (5mm depth, 4mm OD)
//   - 32x  M3 x 12mm machine screws (countersunk or pan head)
//
// ============================================================

// ===== SELECT PART =====
part = "all";  // "l_bracket" | "ptfe_adapter" | "lift_handle" | "all"

// ===== PARAMETERS =====
panel_t       = 5;       // Acrylic thickness (matches panels.scad)
bracket_leg   = 40;      // Bracket leg length along the wall
bracket_h     = 30;      // Bracket height (along wall vertical)
wall_t        = 8;       // Bracket material thickness
insert_d      = 4.0;     // M3 heat-set insert OD (typical 4.0mm)
insert_depth  = 6;       // Insert depth into bracket
screw_offset  = 10;      // From corner

// PTFE adapter
ptfe_panel_d  = 8;       // Matches hole in top panel
ptfe_tube_id  = 6.2;     // 6mm PTFE tube + clearance
ptfe_collar_d = 14;
ptfe_total_h  = 12;
ptfe_collar_h = 3;

// Lift handle
handle_panel_w = 80;     // Matches slot in top panel
handle_panel_h = 15;
handle_grip_h  = 18;     // Above panel
handle_skirt   = 4;      // Lip below panel (clamps acrylic)
handle_thick   = 12;

$fn = 64;

// ============================================================
//                       L-BRACKET
// ============================================================
// Internal 90° corner bracket. Two flat walls join at 90°.
// Acrylic panels sit on the OUTSIDE of the bracket.
// M3 screws pass from outside through acrylic into bracket inserts.
// ============================================================
module l_bracket() {
    difference() {
        union() {
            // Leg A: along X-axis (will sit against +Y panel)
            cube([bracket_leg, wall_t, bracket_h]);
            // Leg B: along Y-axis (will sit against +X panel)
            cube([wall_t, bracket_leg, bracket_h]);
        }

        // Inserts in Leg A (drilled in +Y direction, accessible after print)
        for (x = [screw_offset, bracket_leg - screw_offset])
            for (z = [bracket_h/2 - 8, bracket_h/2 + 8])
                translate([x, wall_t + 0.01, z])
                    rotate([90, 0, 0])
                        cylinder(d = insert_d, h = insert_depth + 0.1);

        // Inserts in Leg B
        for (y = [screw_offset, bracket_leg - screw_offset])
            for (z = [bracket_h/2 - 8, bracket_h/2 + 8])
                translate([wall_t + 0.01, y, z])
                    rotate([0, -90, 0])
                        cylinder(d = insert_d, h = insert_depth + 0.1);

        // Small chamfer on the open inside corner to make assembly easier
        translate([wall_t, wall_t, -0.5])
            rotate([0, 0, 45])
                cube([3, 3, bracket_h + 1], center = false);
    }
}

// ============================================================
//                     PTFE ADAPTER
// ============================================================
// Press-fits into Ø8mm hole in top panel.
// Holds 6mm OD PTFE tube. Has a collar that rests on the panel.
// ============================================================
module ptfe_adapter() {
    difference() {
        union() {
            // Collar (sits ABOVE panel)
            translate([0, 0, panel_t])
                cylinder(d = ptfe_collar_d, h = ptfe_collar_h);
            // Through-shaft (fits through panel)
            cylinder(d = ptfe_panel_d - 0.1, h = panel_t + ptfe_collar_h + 0.1);
            // Lower retaining flange (BELOW panel, snaps in)
            translate([0, 0, -1.5])
                cylinder(d = ptfe_collar_d - 2, h = 1.5);
        }
        // PTFE through hole
        translate([0, 0, -2])
            cylinder(d = ptfe_tube_id, h = ptfe_total_h + 4);
    }
}

// ============================================================
//                      LIFT HANDLE
// ============================================================
// Clips into the rectangular handle slot in the top panel.
// Provides a grip area above the panel + retaining lip below.
// ============================================================
module lift_handle() {
    // Panel-thickness slot interface
    rounded_rect_extrude(handle_panel_w, handle_panel_h, panel_t, r = 4);

    // Lower retaining skirt (below panel) – slightly larger
    translate([0, 0, -handle_skirt])
        rounded_rect_extrude(handle_panel_w + 4, handle_panel_h + 4, handle_skirt, r = 5);

    // Grip above panel
    translate([0, 0, panel_t])
        rounded_rect_extrude(handle_panel_w, handle_thick, handle_grip_h, r = 4);
}

module rounded_rect_extrude(x, y, h, r = 3) {
    linear_extrude(height = h)
        offset(r = r)
            offset(r = -r)
                square([x, y], center = true);
}

// ============================================================
//                       LAYOUT
// ============================================================
if (part == "l_bracket")        l_bracket();
else if (part == "ptfe_adapter") ptfe_adapter();
else if (part == "lift_handle")  lift_handle();
else if (part == "all") {
    l_bracket();
    translate([60, 0, 0])       ptfe_adapter();
    translate([0, 70, 0])       lift_handle();
}
