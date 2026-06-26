// ============================================================
// Snapmaker U1 Top Cover – Acrylic Panel Layouts (2D for DXF)
// ============================================================
// Material: 5mm clear acrylic (or PC for >60°C tolerance)
// Cutter:   xTool P3 80W CO2 + M lens
// Settings: Power 65%, Speed 15 mm/s, 1 pass
//
// HOW TO USE:
//   1. Set 'panel_to_show' to "front" / "back" / "left" / "right" / "top"
//   2. Press F6 (render), then File -> Export -> Export as DXF
//   3. Repeat for each panel
//   4. Or set "all" to see them nested for layout preview
//
// ============================================================

// ===== SELECT PANEL =====
panel_to_show = "all";  // "front" | "back" | "left" | "right" | "top" | "all"

// ===== DIMENSIONS =====
// NOTE: printer_d reduced from 510mm (official) to 455mm to fit P3 work area (458mm).
//       This leaves a ~44mm gap; place it at the BACK of the printer
//       to accommodate cable chain exit + external filament spools.
printer_w = 584;        // U1 outer width  (front-to-front) – fits P3 length axis (915mm)
printer_d = 455;        // Cover depth – fits P3 short axis (458mm). Was 510mm officially.
cover_h   = 250;        // Internal enclosure height (250 = safe for 270 Z + gantry)
t         = 5;          // Acrylic thickness

// ===== FASTENERS =====
screw_d         = 3.5;  // M3 clearance hole
screw_inset     = 15;   // Distance of screw from panel edge
screws_per_long = 3;    // Screw holes along each long edge
screws_per_short= 2;    // Screw holes along each short edge

// ===== OPTIONAL CUTOUTS (default OFF for safety) =====
// Enable AFTER you verify the location on YOUR printer
enable_cable_slot  = false;
enable_dock_access = false;
enable_screen_cut  = false;
enable_ptfe_holes  = true;  // top panel only

// Cable chain slot (left wall)
cable_w  = 80;
cable_h  = 30;
cable_y  = 50;    // from bottom edge

// Toolhead dock access window (right wall)
dock_w   = 100;
dock_h   = 60;
dock_y   = 80;

// Screen cutout (front wall, bottom-center)
screen_w = 120;
screen_h = 50;
screen_y = 30;

// PTFE feed holes (top panel) – 4 holes, evenly spaced
ptfe_d        = 8;
ptfe_spacing  = 70;
ptfe_offset_y = 60;   // from back edge

// Top panel handle slots (for lifting)
handle_enable = true;
handle_w      = 80;
handle_h      = 15;

// =============================================================
//                   DO NOT EDIT BELOW
// =============================================================

$fn = 60;

// --- helpers ---
module edge_holes(w, h) {
    // Screws along bottom and top edges (long edges)
    for (i = [0 : screws_per_long - 1]) {
        x = screw_inset + i * (w - 2*screw_inset) / (screws_per_long - 1);
        translate([x, screw_inset])             circle(d = screw_d);
        translate([x, h - screw_inset])         circle(d = screw_d);
    }
    // Screws along left and right edges (short edges)
    for (i = [0 : screws_per_short - 1]) {
        y = screw_inset + i * (h - 2*screw_inset) / (screws_per_short - 1);
        translate([screw_inset,     y])         circle(d = screw_d);
        translate([w - screw_inset, y])         circle(d = screw_d);
    }
}

// --- FRONT panel (width = printer_w - 2*t to fit between sides) ---
module front_panel() {
    pw = printer_w - 2*t;
    difference() {
        square([pw, cover_h]);
        edge_holes(pw, cover_h);
        if (enable_screen_cut)
            translate([(pw - screen_w)/2, screen_y])
                square([screen_w, screen_h]);
    }
}

// --- BACK panel (same width as front) ---
module back_panel() {
    pw = printer_w - 2*t;
    difference() {
        square([pw, cover_h]);
        edge_holes(pw, cover_h);
    }
}

// --- LEFT side panel (full depth) ---
module left_panel() {
    pd = printer_d;
    difference() {
        square([pd, cover_h]);
        edge_holes(pd, cover_h);
        if (enable_cable_slot)
            translate([(pd - cable_w)/2, cable_y])
                square([cable_w, cable_h]);
    }
}

// --- RIGHT side panel (full depth) ---
module right_panel() {
    pd = printer_d;
    difference() {
        square([pd, cover_h]);
        edge_holes(pd, cover_h);
        if (enable_dock_access)
            translate([(pd - dock_w)/2, dock_y])
                square([dock_w, dock_h]);
    }
}

// --- TOP panel (full footprint, sits on top of walls) ---
module top_panel() {
    difference() {
        square([printer_w, printer_d]);

        // Mounting holes around perimeter
        edge_holes(printer_w, printer_d);

        // PTFE feed holes (4x)
        if (enable_ptfe_holes) {
            cx = printer_w / 2;
            for (i = [-1.5, -0.5, 0.5, 1.5])
                translate([cx + i * ptfe_spacing, printer_d - ptfe_offset_y])
                    circle(d = ptfe_d);
        }

        // Lifting handle slots (2x, near front and back edges)
        if (handle_enable) {
            translate([(printer_w - handle_w)/2, 40])
                offset(r=4) square([handle_w, handle_h]);
            translate([(printer_w - handle_w)/2, printer_d - 40 - handle_h])
                offset(r=4) square([handle_w, handle_h]);
        }
    }
}

// --- Layout selector ---
if (panel_to_show == "front") front_panel();
else if (panel_to_show == "back")  back_panel();
else if (panel_to_show == "left")  left_panel();
else if (panel_to_show == "right") right_panel();
else if (panel_to_show == "top")   top_panel();
else if (panel_to_show == "all") {
    // Nested view (for layout preview only, do NOT export this as DXF)
    front_panel();
    translate([0, cover_h + 20])                     back_panel();
    translate([printer_w + 20, 0])                   left_panel();
    translate([printer_w + 20, cover_h + 20])        right_panel();
    translate([0, 2*(cover_h + 20)])                 top_panel();
}
