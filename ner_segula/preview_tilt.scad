// תצוגה מקדימה בלבד — בסיס + שלט מוטה (להמחשת ההטיה)
tilt=10; base_l=200; base_w=75; base_h=12; slot_x=135; slot_y=57; $fn=64;
module rrect(l,w,r){hull(){translate([r,r])circle(r);translate([l-r,r])circle(r);translate([l-r,w-r])circle(r);translate([r,w-r])circle(r);}}
// בסיס
color("dimgray") linear_extrude(base_h) rrect(base_l,base_w,6);
// שלט מוטה אחורה
color("wheat")
translate([slot_x, slot_y, base_h])
  rotate([-tilt,0,0])
    translate([-42.5,-1.5,-6]) cube([85,3,136]);
// מחזיק קריסטל (סימון)
color("lightblue",0.5) translate([45,37,base_h]) cylinder(d=58,h=18);
