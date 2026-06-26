// ============================================================
//  מעמד נר סגולה — בסיס מודפס (פרמטרי) ל-Onshape/הדפסה
//  פתח ב-OpenSCAD → F6 (render) → File > Export > Export as STL
//  כל המידות במ"מ. תואם לשלט/MDF שבקובץ ה-SVG.
// ============================================================

// ===== פרמטרים (שנה כרצונך) =====
base_l      = 200;   // אורך הבסיס
base_w      = 75;    // עומק הבסיס
base_h      = 12;    // גובה הבסיס
corner_r    = 6;     // רדיוס פינות אנכיות (תואם MDF R6)

// חריץ ללשונית השלט (3mm עובי MDF)
slot_l      = 30.3;  // אורך (30 + 0.3 מרווח)
slot_w      = 3.3;   // רוחב (= עובי השלט 3 + 0.3 מרווח)
slot_depth  = 6;     // עומק לתוך הבסיס (אחיזה לשלט המוטה)
tilt        = 10;    // הטיה אחורה במעלות (0 = ישר עומד). הגדל ל-12-15 ליותר נטייה
slot_x      = 135;   // מרכז החריץ מהקצה השמאלי
slot_y      = 57;    // מרכז החריץ מהקצה הקדמי (y=0 קדמי, y=75 אחורי)

// שקע למחזיק הקריסטל (אופציונלי)
crystal       = true;  // true = עם שקע, false = בלי
crystal_d     = 62;    // קוטר השקע (⚠️ מדוד את הקריסטל שלך!)
crystal_depth = 1.5;   // עומק השקע
crystal_x     = 45;    // מרכז השקע מהקצה השמאלי
crystal_y     = 37;    // מרכז השקע מהקצה הקדמי

$fn = 96;  // חלקות עיגולים

// ===== מודל =====
module rrect(l, w, r) {
  hull() {
    translate([r,   r  ]) circle(r);
    translate([l-r, r  ]) circle(r);
    translate([l-r, w-r]) circle(r);
    translate([r,   w-r]) circle(r);
  }
}

difference() {
  linear_extrude(height = base_h)
    rrect(base_l, base_w, corner_r);

  // חריץ ללשונית — מוטה אחורה ב-tilt מעלות (השלט יישען אחורה)
  translate([slot_x, slot_y, base_h])
    rotate([-tilt, 0, 0])
      translate([-slot_l/2, -slot_w/2, -slot_depth])
        cube([slot_l, slot_w, slot_depth + 3]);

  // שקע קריסטל
  if (crystal)
    translate([crystal_x, crystal_y, base_h - crystal_depth])
      cylinder(d = crystal_d, h = crystal_depth + 0.1);
}
