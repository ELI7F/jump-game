// =====================================================
// SLIM Can Holder – 3D Print Model
// =====================================================
// Fits: SLIM cans (Coca-Cola etc.)  ⌀58-60 mm
// Body OD: 74 mm  |  Total H: ~155 mm
// Material: PLA  |  Infill: 15-20%
//
// PRINT EACH PART SEPARATELY (set PART below):
//   PART = 1  → Body + Handle + Hinge posts    (print UPRIGHT)
//   PART = 2  → Base                           (print UPRIGHT)
//   PART = 3  → Top Ring + Snap arm            (print UPSIDE-DOWN)
//   PART = 4  → Hinge Pin  ×1                  (print lying flat)
//   PART = 0  → Assembly preview (all parts)
// =====================================================

PART = 0;   // ← CHANGE THIS before slicing

$fn = 72;
T   = 0.25;   // FDM print tolerance (gap for moving parts)

// ─── Main Dimensions ────────────────────────────────
CAN_D  = 60.0;   // Can outer diameter (SLIM)
CLR    = 1.5;    // Radial clearance around can
WALL   = 4.5;    // Body wall thickness
OD     = 74.0;   // Body outer diameter
BASE_H = 12.0;   // Base height
BODY_H = 140.0;  // Body cylinder height
RING_H = 20.0;   // Top ring height

ID = CAN_D + CLR * 2;   // Inner cavity diameter = 63 mm

// ─── Handle ─────────────────────────────────────────
H_P = 22.0;   // Projection outward from body surface
H_W = 28.0;   // Handle width (side-to-side)
H_T =  7.0;   // Bar thickness
H_H = 65.0;   // Handle overall height
H_Z = 38.0;   // Handle bottom Z position on body

// ─── Hinge (horizontal, X-axis, at back 180°) ───────
HG_PIN =  3.2;   // Pin shaft diameter
HG_OD  =  8.5;   // Knuckle outer diameter
HG_LEN = 24.0;   // Total hinge span (X direction)
HG_GAP =  0.5;   // Gap between each knuckle pair
// 3 equal segments (body gets 2, ring gets 1):
HG_SL  = (HG_LEN - HG_GAP * 2) / 3;   // ≈ 7.67 mm per knuckle

// ─── Snap Latch (front, 0°) ──────────────────────────
SN_W =  16.0;   // Snap width
SN_T =   4.5;   // Snap arm thickness
SN_H =  12.0;   // Snap arm height
SN_HK=   3.0;   // Hook lip depth


// =====================================================
// PART 2 – BASE
// =====================================================
module part_base() {
    difference() {
        union() {
            // Main disc
            cylinder(d = OD + 10, h = BASE_H - 3);
            // Collar – body seats over this
            translate([0, 0, BASE_H - 3])
                cylinder(d = OD + 2, h = 3);
        }
        // Can bottom recess
        translate([0, 0, 4])
            cylinder(d = ID, h = BASE_H);
        // Chamfer bottom rim
        translate([0, 0, -0.01])
            cylinder(d1 = OD + 14, d2 = OD + 10, h = 1.5);
        // 4 drainage slots
        for (a = [0, 90, 180, 270])
            rotate([0, 0, a])
                translate([0, -1.5, -0.1])
                    cube([OD/2 + 7, 3, 4.5]);
    }
}


// =====================================================
// PART 1 – BODY  (+ handle + hinge knuckles)
// =====================================================
module part_body() {
    difference() {
        union() {
            // Main cylinder
            cylinder(d = OD, h = BODY_H);
            // Handle (D-ring, no supports needed)
            handle();
            // Hinge knuckles at back top (2 outer segments)
            rotate([0, 0, 180]) hinge_knuckles_body();
            // Snap hook at front top
            snap_hook_body();
        }
        // Hollow interior
        translate([0, 0, -1])
            cylinder(d = ID, h = BODY_H + 2);
    }
}

// D-ring handle: top bar + bottom bar + outer vertical bar
// Open bottom = no overhang when printing upright
module handle() {
    bx = OD/2 - 1;   // Merge start X (inside body wall by 1 mm)

    // Bottom bar
    translate([bx, -H_W/2, H_Z])
        cube([H_P + 1, H_W, H_T]);

    // Top bar
    translate([bx, -H_W/2, H_Z + H_H - H_T])
        cube([H_P + 1, H_W, H_T]);

    // Outer vertical bar (rounded for ergonomics)
    hull() {
        translate([bx + H_P - H_T/2, -(H_W/2 - H_T/2), H_Z])
            cylinder(r = H_T/2, h = H_H, $fn = 24);
        translate([bx + H_P - H_T/2,   H_W/2 - H_T/2,  H_Z])
            cylinder(r = H_T/2, h = H_H, $fn = 24);
    }
}

// Two hinge knuckles on the body (positions 0 and 2 of 3).
// Oriented along X at (Y = -(OD/2 + HG_OD/2 - 1), Z = BODY_H).
module hinge_knuckles_body() {
    hy = -(OD/2 + HG_OD/2 - 1);

    translate([0, hy, BODY_H]) {
        // Backing plate (flat, against body outer wall)
        translate([-HG_LEN/2, 0, -HG_OD/2])
            cube([HG_LEN, HG_OD/2 + 1, HG_OD]);

        // Knuckle A (−X side)
        translate([-(HG_LEN/2 - HG_SL/2), 0, 0])
            rotate([90, 0, 90]) knuckle_cyl(HG_SL);

        // Knuckle B (+X side)
        translate([ (HG_LEN/2 - HG_SL/2), 0, 0])
            rotate([90, 0, 90]) knuckle_cyl(HG_SL);
    }
}

// Snap hook on body – points upward, at front top
module snap_hook_body() {
    translate([OD/2 - SN_T, -SN_W/2, BODY_H - SN_HK]) {
        // Vertical arm
        cube([SN_T, SN_W, SN_H + SN_HK]);
        // Outward hook lip at top
        translate([0, 0, SN_H + SN_HK - SN_HK])
            cube([SN_T + SN_HK, SN_W, SN_HK]);
    }
}


// =====================================================
// PART 3 – TOP RING  (+ hinge ear + snap arm)
// =====================================================
// ⚠ PRINT UPSIDE-DOWN (flat top face on build plate)
module part_ring() {
    difference() {
        union() {
            // Ring body
            cylinder(d = OD + 2, h = RING_H);
            // Top cap rim (flat, sits on build plate when flipped)
            translate([0, 0, RING_H - 2.5])
                cylinder(d = OD + 6, h = 2.5);
            // Hinge ear – hangs below ring (= up when printed flipped)
            rotate([0, 0, 180]) hinge_ear_ring();
            // Snap arm – hangs below ring (= up when printed flipped)
            snap_arm_ring();
        }
        // Central can opening
        translate([0, 0, -1])
            cylinder(d = ID + 4, h = RING_H + 5);
    }
}

// Single hinge knuckle on ring (middle segment, position 1 of 3).
// Hangs 1 knuckle-height below ring bottom – aligns with body column.
module hinge_ear_ring() {
    hy = -(OD/2 + HG_OD/2 - 1);

    translate([0, hy, 0]) {
        // Backing plate
        translate([-(HG_SL/2 + HG_GAP/2), 0, -(HG_OD/2)])
            cube([HG_SL + HG_GAP, HG_OD/2 + 1, HG_OD]);
        // Middle knuckle (fits in gap between body knuckles A and B)
        rotate([90, 0, 90]) knuckle_cyl(HG_SL);
    }
}

// Snap arm on ring – hooks over body's snap, points downward
module snap_arm_ring() {
    translate([OD/2 - SN_T - 0.3, -SN_W/2, -SN_H]) {
        // Arm
        cube([SN_T, SN_W, SN_H]);
        // Inward hook lip at bottom (engages body hook)
        translate([-(SN_HK - 0.3), 0, 0])
            cube([SN_HK + SN_T, SN_W, SN_HK]);
    }
}


// =====================================================
// PART 4 – HINGE PIN
// =====================================================
// Print lying flat on build plate – no supports needed
module part_pin() {
    total = HG_LEN + 8;
    // Shaft
    cylinder(d = HG_PIN, h = total - 2.5);
    // Cap head
    cylinder(d = HG_PIN + 4.5, h = 2.5);
    // Tapered tip (easier insertion)
    translate([0, 0, total - 2.5])
        cylinder(d1 = HG_PIN, d2 = 0.6, h = 2.5);
}


// =====================================================
// Single knuckle cylinder (shared by body + ring)
// =====================================================
module knuckle_cyl(l) {
    difference() {
        cylinder(d = HG_OD, h = l, center = true, $fn = 24);
        cylinder(d = HG_PIN + T * 2, h = l + 1, center = true, $fn = 20);
    }
}


// =====================================================
// RENDER
// =====================================================
if (PART == 2 || PART == 0)
    color([0.92, 0.92, 0.92])
        part_base();

if (PART == 1 || PART == 0)
    color([0.85, 0.06, 0.06])
        translate([0, 0, BASE_H])
            part_body();

if (PART == 3 || PART == 0)
    color([0.92, 0.92, 0.92])
        translate([0, 0, BASE_H + BODY_H])
            part_ring();

if (PART == 4 || PART == 0)
    color([0.65, 0.65, 0.65])
        translate([OD * 1.6, 0, 2])
            part_pin();
