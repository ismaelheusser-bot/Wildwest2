"use strict";
/* Dusty Gulch – Berufe, Handel, Inventar, Ereignisse */
function buergerRede(f){ const b=f.b; if(b.ruf<-20){ sprich(f.name,"Mit dir rede ich nicht."); return; } sprich(f.name,[f.name+", "+b.beruf+".",waehle(GRUSS())]); }

los();
