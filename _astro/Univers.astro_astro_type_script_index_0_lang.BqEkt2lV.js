var e=4.6,t=.4,n=.62,r=.04,i=[[-.3,.5,.06],[.5,.3,-.04],[.3,-.5,.09],[-.5,-.3,0]],a=[[-.3,1,.12],[1,.3,-.1],[.3,-1,.14],[-1,-.3,-.08]].map(e=>{let t=Math.hypot(e[0],e[1],e[2]);return[e[0]/t,e[1]/t,e[2]/t]}),o=[[.49,.29,.36],[.29,.49,.46],[.49,.29,.3],[.29,.49,.4]],s=[1.1,1.25,1.25,.5],c=[1,1,1,.1],l=[[.03,0],[0,-.13],[-.15,-.02],[0,.04]],u=[[.03,0],[0,-.13],[0,-.09],[0,.04]],d=0,f=1,p=2,m=3,h=4,g=5,_=6,v=7,y=8,b=12,x=16,S=20,C=24,ee=25,te=29,w=30,T=34,ne=38,E=39,D=40,O=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),k=e=>e*e*(3-2*e),A=e=>e<.5?4*e*e*e:1-(-2*e+2)**3/2,re=e=>1-(1-e)**4,ie=e=>1+2.4*(e-1)**3+1.4*(e-1)**2;function j(j,M,ae){let N=j.canvas.getContext(`webgl`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`high-performance`});if(!N)return null;let oe=(e,t)=>{let n=N.createShader(e);if(N.shaderSource(n,t),N.compileShader(n),!N.getShaderParameter(n,N.COMPILE_STATUS))throw Error(N.getShaderInfoLog(n)||`shader`);return n},P;try{if(P=N.createProgram(),N.attachShader(P,oe(N.VERTEX_SHADER,`
attribute vec2 a;
void main(){ gl_Position = vec4(a, 0., 1.); }
`)),N.attachShader(P,oe(N.FRAGMENT_SHADER,`
precision highp float;

uniform vec2 uRes;      // taille du tampon
uniform vec2 uCentre;   // centre de projection, en pixels du tampon (origine en bas à gauche)
uniform float uDemi;    // échelle de projection, en pixels du tampon
uniform float uFov;
uniform vec3 uCam;      // caméra, repère du monde ; elle regarde vers -z
uniform mat3 uRot;      // objet vers monde
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec4 uPorte;    // profondeur de la salle de chaque pièce, 0 (façade pleine) à 1
uniform vec4 uLum;      // lumière de chaque salle
uniform vec4 uVoile;    // 1 = pièce présente, 0 = fondue dans le noir
uniform vec2 uTour;     // cosinus et sinus de la rotation du cœur
uniform float uRayon;   // sphère englobante
uniform float uCoeur;   // intensité du cœur
uniform float uSel;     // pièce choisie, -1 si aucune
uniform float uSelF;    // force du choix, 0 à 1
uniform float uSurvol;  // contour des façades, 0 à 1
uniform float uT;
uniform vec2 uTour2;    // rotation du second anneau
uniform float uAnn;     // déploiement des anneaux du cœur, 0 (rentrés) à 1
uniform float uOnde;    // onde de choc partie du cœur, 0 à 1 (0 : aucune)
uniform vec4 uHolo;     // salle encore à l'état de projection, 0 (matière) à 1 (hologramme)
uniform vec4 uArr;      // matérialisation du contenu de chaque salle, 0 à 1
uniform float uLent;    // déformation de vitesse pendant un voyage

const float AR = 0.026;
const float EP = 0.04;     // épaisseur des parois d'une salle
const float FOND = 0.07;   // épaisseur du mur du fond
const vec3 B0 = vec3(0.49, 0.29, 0.36);
const vec3 B1 = vec3(0.29, 0.49, 0.46);
const vec3 B2 = vec3(0.49, 0.29, 0.30);
const vec3 B3 = vec3(0.29, 0.49, 0.40);
const vec3 BN = vec3(0.168);
const vec3 VIOLET = vec3(0.50, 0.30, 1.0);
const vec3 BLEU = vec3(0.17, 0.38, 1.0);

float bo(vec3 p, vec3 b, float r){
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r;
}
float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float bruit(float x){
  float i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(h1(i), h1(i + 1.), f);
}
float comp(vec4 v, float i){ return i < .5 ? v.x : i < 1.5 ? v.y : i < 2.5 ? v.z : v.w; }
vec3 centreDe(float i){ return i < .5 ? uC0 : i < 1.5 ? uC1 : i < 2.5 ? uC2 : uC3; }
vec3 demiDe(float i){ return i < .5 ? B0 : i < 1.5 ? B1 : i < 2.5 ? B2 : B3; }
// pièce à laquelle appartient une surface : coque 0-3, parois de salle 10-13, objets 20+ (dév), 30+ (revente), 40+ (avis)
float num(float id){
  if (id < 9.5) return id;
  if (id < 19.5) return id - 10.;
  if (id < 29.5) return 0.;
  if (id < 39.5) return 1.;
  return 3.;
}

/* ---------- objets des salles (repère de la pièce) ; a = apparition, 0 à 1 ---------- */
float plaque(vec3 q, vec3 c, vec2 h, float a){ return bo(q - c, vec3(h * a, .006), .003); }

vec2 objetsDev(vec3 q, float a){
  vec2 m = vec2(plaque(q, vec3(-.17, .015, -.05), vec2(.20, .125), a), 20.);
  float d = plaque(q, vec3(.21, -.035, .12), vec2(.14, .09), a); if (d < m.x) m = vec2(d, 21.);
  d = plaque(q, vec3(.10, .11, -.20), vec2(.12, .075), a); if (d < m.x) m = vec2(d, 22.);
  return m;
}

// une pile de boîtes : répétition bornée le long de la hauteur, chaque boîte un peu décalée
float pile(vec3 q, vec2 xz, vec3 h, float n, float graine, float a){
  float visibles = floor(n * a + .001);
  if (visibles < 1.) return 1e3;
  float pas = h.y * 2. + .002;
  float y0 = -B1.y + EP;
  float k = clamp(floor((q.y - y0) / pas), 0., visibles - 1.);
  vec3 r = vec3(
    q.x - xz.x - (h1(k * 7.3 + graine) - .5) * .022,
    q.y - (y0 + (k + .5) * pas),
    q.z - xz.y - (h1(k * 3.1 + graine + 5.) - .5) * .020);
  return bo(r, h - .002, .004);
}
float tore(vec3 p, float R, float r){ return length(vec2(length(p.xz) - R, p.y)) - r; }

vec2 objetsRevente(vec3 q, float a){
  vec2 m = vec2(pile(q, vec2(-.125, .17), vec3(.085, .030, .125), 5., 1., a), 30.);
  float d = pile(q, vec2(.125, -.12), vec3(.085, .030, .125), 9., 2., a); if (d < m.x) m = vec2(d, 31.);
  d = pile(q, vec2(-.105, -.22), vec3(.125, .034, .085), 4., 3., a); if (d < m.x) m = vec2(d, 32.);
  return m;
}

vec2 objetsAvis(vec3 q, float a){
  vec2 m = vec2(plaque(q, vec3(-.07, .25, .12), vec2(.115, .062), a), 40.);
  float d = plaque(q, vec3(.085, .08, -.06), vec2(.105, .056), a); if (d < m.x) m = vec2(d, 41.);
  d = plaque(q, vec3(-.095, -.09, .02), vec2(.095, .052), a); if (d < m.x) m = vec2(d, 42.);
  d = plaque(q, vec3(.07, -.26, .17), vec2(.12, .064), a); if (d < m.x) m = vec2(d, 43.);
  d = plaque(q, vec3(-.02, -.01, -.25), vec2(.085, .046), a); if (d < m.x) m = vec2(d, 44.);
  return m;
}

// Une pièce : la coque, moins sa salle ouverte vers +z, plus ce que la salle contient.
// Hors de la coque, sa distance suffit (tout le reste est dedans) : le détail ne coûte que près de la pièce.
vec2 piece(vec3 q, vec3 b, float porte, float id){
  float ext = bo(q, b, AR);
  if (ext > .03 || porte < .004) return vec2(ext, id);
  float prof = porte * (2. * b.z - FOND);
  float hz = prof * .5 + .01;
  float s = bo(q - vec3(0., 0., b.z + .02 - hz), vec3(b.xy - EP, hz), .01);
  vec2 m = vec2(max(ext, -s), (-s > ext) ? id + 10. : id);
  float a = smoothstep(.55, 1., porte);
  if (a > .02 && s < .03) {
    vec2 o = vec2(1e3, 0.);
    if (id < .5) o = objetsDev(q, a);
    else if (id < 1.5) o = objetsRevente(q, a * uArr.y);
    else if (id > 2.5) o = objetsAvis(q, a);
    if (o.x < m.x) m = o;
  }
  return m;
}

vec2 carte(vec3 p){
  vec2 m = piece(p - uC0, B0, uPorte.x, 0.);
  vec2 k = piece(p - uC1, B1, uPorte.y, 1.); if (k.x < m.x) m = k;
  k = piece(p - uC2, B2, uPorte.z, 2.); if (k.x < m.x) m = k;
  k = piece(p - uC3, B3, uPorte.w, 3.); if (k.x < m.x) m = k;
  // le cœur tourne sur lui-même : c'est le mécanisme qu'on aperçoit entre les pièces
  vec3 pc = vec3(p.x * uTour.x - p.z * uTour.y, p.y, p.x * uTour.y + p.z * uTour.x);
  float d = bo(pc, BN, .022); if (d < m.x) m = vec2(d, 4.);
  // les anneaux du réacteur : rentrés dans le cœur tant que le bloc est fermé, déployés ensuite
  if (uAnn > .03) {
    vec3 pa = vec3(pc.x, pc.y * .82 - pc.z * .57, pc.y * .57 + pc.z * .82);
    d = tore(pa, mix(.13, .345, uAnn), .0075); if (d < m.x) m = vec2(d, 5.);
    vec3 pb = vec3(p.y, p.x * uTour2.x - p.z * uTour2.y, p.x * uTour2.y + p.z * uTour2.x);
    d = tore(pb, mix(.11, .275, uAnn), .006); if (d < m.x) m = vec2(d, 5.);
  }
  return m;
}
float champ(vec3 p){ return carte(p).x; }

vec3 normale(vec3 p, float e){
  const vec2 k = vec2(1., -1.);
  return normalize(
    k.xyy * champ(p + k.xyy * e) + k.yyx * champ(p + k.yyx * e) +
    k.yxy * champ(p + k.yxy * e) + k.xxx * champ(p + k.xxx * e));
}

// Studio sombre : boîte à lumière en haut, grande fenêtre de face, bande froide à gauche, contre-jour violet.
vec3 studio(vec3 r, vec3 pw, float rug){
  r = normalize(r + pw * 0.34);
  float k = mix(40., 5., rug);
  vec3 c = vec3(0.012, 0.013, 0.019);
  c += vec3(1.00, 0.98, 0.95) * 1.9 * pow(max(dot(r, normalize(vec3(0.16, 0.93, 0.32))), 0.), k);
  c += vec3(0.46, 0.58, 1.00) * 1.35 * pow(max(dot(r, normalize(vec3(-0.90, 0.20, 0.38))), 0.), k * 0.8);
  c += vec3(0.58, 0.38, 1.00) * 0.9 * pow(max(dot(r, normalize(vec3(0.86, -0.06, -0.50))), 0.), k * 1.3);
  float f = pow(max(dot(r, normalize(vec3(-0.28, 0.46, 0.84))), 0.), mix(7., 2.5, rug));
  c += vec3(0.80, 0.84, 0.96) * 0.62 * f;
  c += vec3(0.085, 0.095, 0.125) * exp(-abs(r.y) * 5.);
  c += vec3(0.028, 0.030, 0.042) * smoothstep(0.2, -1., r.y);
  return c;
}

/* ---------- matières des salles ---------- */
// un écran : barre de titre, lignes de longueurs inégales. uv de -1 à 1 ; fin = taille d'un pixel, en hauteurs d'écran
vec3 ecran(vec2 uv, float g, float fin, float arr){
  float x = uv.x * .5 + .5;
  float y = .5 - uv.y * .5;
  vec3 c = vec3(.016, .022, .036);
  if (y < .13) {
    c = vec3(.045, .055, .080);
  } else {
    float pas = .092;
    float ry = (y - .19) / pas;
    float r = floor(ry);
    float fy = fract(ry);
    float retrait = .07 + .07 * floor(h1(r * 1.37 + g * 3.1) * 3.);
    float longueur = .16 + .58 * h1(r * 3.71 + g * 11.3);
    float trait = step(retrait, x) * step(x, retrait + longueur) * step(.26, fy) * step(fy, .62) * step(0., ry) * step(r, 7.5);
    trait *= step(r + .5, arr * 9.);
    trait = mix(trait, .18 * arr, smoothstep(.25, .9, fin / pas));
    c += vec3(.80, .86, 1.) * .50 * trait * (.45 + .55 * h1(r * 2.3 + g));
  }
  c *= 1. - .6 * smoothstep(.93, 1., max(abs(uv.x), abs(uv.y)));
  return c;
}
// une plaque d'avis : papier clair, trois lignes sombres
vec3 plaqueAvis(vec2 uv, float g, float fin){
  float x = uv.x * .5 + .5;
  float y = .5 - uv.y * .5;
  vec3 c = vec3(.80, .78, .73) * .34;
  float ry = (y - .22) / .17;
  float r = floor(ry);
  float fy = fract(ry);
  float longueur = r > 2.5 ? 0. : .78 - .34 * h1(r * 5.1 + g * 7.) * step(1.5, r);
  float trait = step(.11, x) * step(x, .11 + longueur) * step(.3, fy) * step(fy, .62) * step(0., ry);
  trait = mix(trait, .2, smoothstep(.25, .9, fin / .17));
  return c * (1. - .55 * trait);
}
vec3 parquet(vec2 xz, float pxl){
  float lx = xz.x / .042;
  float col = floor(lx);
  float lz = xz.y / .26 + h1(col) * 3.;
  float t = h1(col * 13.1 + floor(lz) * 7.7);
  vec3 bois = mix(vec3(.40, .27, .16), vec3(.56, .41, .26), t);
  float joint = max(smoothstep(.45, .5, abs(fract(lx) - .5)), smoothstep(.49, .5, abs(fract(lz) - .5)));
  joint *= 1. - smoothstep(.2, .8, pxl / .004);
  return bois * (1. - .5 * joint);
}
vec3 boite(vec3 q, float id, vec3 n, float pxl){
  vec2 xz = id < 30.5 ? vec2(-.125, .17) : id < 31.5 ? vec2(.125, -.12) : vec2(-.105, -.22);
  float hy = id < 31.5 ? .030 : .034;
  float graine = id - 29.;
  float pas = hy * 2. + .002;
  float ky = (q.y + B1.y - EP) / pas;
  float k = floor(ky);
  float fy = fract(ky);
  float t = h1(k * 5.3 + graine * 17.1);
  vec3 c = t < .30 ? vec3(.46, .33, .21) : t < .52 ? vec3(.74, .73, .70) : t < .70 ? vec3(.05, .052, .058) : t < .86 ? vec3(.50, .12, .075) : vec3(.09, .15, .38);
  // le couvercle descend au tiers haut de la boîte
  float couv = smoothstep(.60, .64, fy) * (1. - smoothstep(.64, .68, fy));
  c *= 1. - .30 * couv * (1. - smoothstep(.2, .8, pxl / .003));
  // étiquette claire sur le petit côté tourné vers la porte
  if (n.z > .5) {
    float lx = abs(q.x - xz.x - (h1(k * 7.3 + graine) - .5) * .022 - .03);
    float et = (1. - smoothstep(.020, .024, lx)) * step(.18, fy) * step(fy, .5);
    c = mix(c, vec3(.82, .81, .78), et * .9 * (1. - smoothstep(.3, 1., pxl / .006)));
  }
  return c;
}

// lumière d'une salle : une source proche, avec ombre douce marchée dans le champ
vec3 eclaire(vec3 p, vec3 n, vec3 lp, vec3 lc){
  vec3 l = lp - p;
  float d2 = dot(l, l);
  l *= inversesqrt(d2);
  float nl = max(dot(n, l), 0.);
  if (nl <= 0.) return vec3(0.);
  float o = 1.;
  float t = .02;
  for (int i = 0; i < 10; i++) {
    float h = champ(p + n * .004 + l * t);
    o = min(o, 7. * h / t);
    t += clamp(h, .012, .07);
    if (t * t > d2 || o < .02) break;
  }
  return lc * nl * clamp(o, 0., 1.) / (.05 + d2);
}

vec3 teinteSalle(vec3 p, vec3 n, vec3 v, float id, float pxl){
  float i = num(id);
  vec3 b = demiDe(i);
  vec3 ce = centreDe(i);
  vec3 q = p - ce;
  float lum = comp(uLum, i);
  float zb = b.z - comp(uPorte, i) * (2. * b.z - FOND);
  vec3 alb = vec3(.05, .052, .060);
  vec3 emi = vec3(0.);
  vec3 lp = vec3(0., .18, .10);
  vec3 lc = vec3(.60, .72, 1.) * .05;
  vec3 amb = vec3(.012, .013, .017);

  if (i < .5) {
    // développement : trois écrans dans une salle sombre, trame au fond
    if (id > 19.5) {
      vec3 cc = id < 20.5 ? vec3(-.17, .015, -.05) : id < 21.5 ? vec3(.21, -.035, .12) : vec3(.10, .11, -.20);
      vec2 hh = id < 20.5 ? vec2(.20, .125) : id < 21.5 ? vec2(.14, .09) : vec2(.12, .075);
      alb = vec3(.02);
      if (n.z > .5) emi = ecran((q.xy - cc.xy) / hh, id, pxl / hh.y, uArr.x);
    } else if (n.z > .5) {
      vec2 g = abs(fract(q.xy / .09) - .5);
      float l = smoothstep(.47, .5, max(g.x, g.y)) * (1. - smoothstep(.3, 1., pxl / .004));
      emi = vec3(.50, .62, 1.) * .014 * l;
    }
  } else if (i < 1.5) {
    // achat-revente : une pièce claire, parquet, plafonnier chaud, piles de boîtes
    lp = vec3(0., b.y - EP - .06, .04);
    lc = vec3(1., .86, .68) * .20;
    amb = vec3(.035, .030, .024);
    alb = vec3(.36, .34, .31);
    if (id > 29.5) alb = boite(q, id, n, pxl);
    else if (n.y > .5) alb = parquet(q.xz, pxl);
    else if (n.y < -.5) {
      vec2 e = abs(q.xz - vec2(0., .04)) - vec2(.09, .16);
      emi = vec3(1., .90, .74) * 1.6 * (1. - smoothstep(0., .006, max(e.x, e.y)));
    }
  } else if (i < 2.5) {
    // contact : une salle calme et claire, une porte de lumière au fond, son reflet au sol
    lp = vec3(0., -.03, zb + .10);
    lc = vec3(1., .95, .87) * .36;
    amb = vec3(.022, .021, .020);
    alb = vec3(.25, .245, .235);
    if (n.z > .5) {
      // la porte s'ouvre : d'abord un trait de lumière, puis toute sa largeur
      float dr = max(abs(q.x) - mix(.004, .105, uArr.z), max(q.y - .13, -(q.y + b.y - EP)));
      emi = vec3(1., .96, .89) * (2.6 * (1. - smoothstep(-.004, .004, dr)) + .55 * exp(-max(dr, 0.) * 16.));
    } else if (n.y > .5) {
      alb = vec3(.15, .147, .14);
      emi = vec3(1., .96, .89) * .62 * exp(-abs(q.x) * 8.) * exp(-(q.z - zb) * 2.6);
    }
  } else {
    // avis : des plaques claires qui flottent dans une salle sombre
    lp = vec3(0., .34, .10);
    lc = vec3(.95, .92, .88) * .07;
    if (id > 39.5) {
      vec3 cc = id < 40.5 ? vec3(-.07, .25, .12) : id < 41.5 ? vec3(.085, .08, -.06) : id < 42.5 ? vec3(-.095, -.09, .02) : id < 43.5 ? vec3(.07, -.26, .17) : vec3(-.02, -.01, -.25);
      vec2 hh = id < 40.5 ? vec2(.115, .062) : id < 41.5 ? vec2(.105, .056) : id < 42.5 ? vec2(.095, .052) : id < 43.5 ? vec2(.12, .064) : vec2(.085, .046);
      alb = vec3(.30);
      if (n.z > .5) emi = plaqueAvis((q.xy - cc.xy) / hh, id, pxl / hh.y) * smoothstep(0., .12, uArr.w - (id - 40.) * .17);
    }
  }

  float occ = clamp(champ(p + n * .045) / .045, 0., 1.);
  vec3 col = alb * (eclaire(p, n, ce + lp, lc * lum) + amb * lum) * mix(.4, 1., occ) + emi * lum;
  float ho = comp(uHolo, i);
  if (ho > .003) {
    float trame = .6 + .4 * sin(q.y * 430. + uT * 7.);
    trame = mix(trame, .78, smoothstep(.3, 1., pxl / .005));
    float bord = pow(1. - abs(dot(n, v)), 2.);
    vec3 projete = mix(VIOLET, vec3(.80, .74, 1.), .35) * (.05 + .55 * bord + .9 * dot(emi, vec3(.33)) + .3 * dot(alb, vec3(.33))) * trame;
    col = mix(col, projete, ho);
  }
  return col;
}

vec3 teinte(vec3 p, vec3 rd, float id, float pxl){
  vec3 n = normale(p, max(pxl * 0.5, 0.0006));
  vec3 v = -rd;
  if (id > 9.5) return teinteSalle(p, n, v, id, pxl);
  if (id > 4.5) {
    // anneaux : de la lumière pure, plus vive sur la tranche
    return mix(VIOLET * 1.6, vec3(.93, .90, 1.) * 2.6, .35 + .5 * pow(1. - abs(dot(n, v)), 2.)) * (.35 + .65 * min(uCoeur, 1.4));
  }

  float ndv = max(dot(n, v), 0.);
  float rug = 0.36;
  vec3 f0 = vec3(0.60, 0.60, 0.64);
  float creux = 0.;

  if (id < 0.5) {
    // brossé : stries fines le long de la pièce
    vec3 q = p - uC0;
    float a = (1. - smoothstep(0.25, 0.9, pxl * 84.)) * 0.055;
    n = normalize(n + vec3(0., (bruit(q.y * 84. + q.z * 31.) - 0.5) * a, (bruit(q.z * 84. - q.y * 37.) - 0.5) * a));
    rug = 0.44;
  } else if (id < 1.5) {
    // rainuré : lignes gravées, filtrées à la taille du pixel
    vec3 q = p - uC1;
    float pas = 0.07;
    float fr = abs(fract(q.y / pas) - 0.5);
    float w = pxl / pas;
    float lw = 0.11;
    float g = clamp((lw - fr) / max(w, 0.0001) + 0.5, 0., 1.);
    g = mix(g, lw * 2., smoothstep(0.45, 1.1, w));
    creux = g * (1. - abs(n.y));
    rug = 0.30;
  } else if (id < 2.5) {
    // microbillé : mat
    rug = 0.72;
    f0 = vec3(0.44, 0.44, 0.48);
  } else if (id < 3.5) {
    // poli
    rug = 0.10;
    f0 = vec3(0.52, 0.54, 0.62);
  }

  vec3 nw = uRot * n;
  vec3 vw = uRot * v;
  vec3 r = reflect(-vw, nw);
  float fre = pow(1. - ndv, 5.);
  vec3 col = studio(r, uRot * p, rug) * mix(f0, vec3(1.), fre);
  col += f0 * 0.030 * (0.6 + 0.4 * nw.y);
  // ombre de contact dans les joints entre pièces
  float occ = clamp(champ(p + n * 0.07) / 0.07, 0., 1.);
  col *= mix(0.42, 1., occ);
  col *= 1. - 0.62 * creux;

  // lumière du cœur sur les faces intérieures
  float d2 = dot(p, p);
  float nl = max(dot(n, -p * inversesqrt(max(d2, 0.0001))), 0.);
  vec3 lueur = mix(VIOLET, vec3(0.78, 0.72, 1.0), 0.3);
  col += lueur * uCoeur * nl * 0.62 / (0.07 + d2 * 2.1);
  col += lueur * uCoeur * creux * (0.05 + 0.22 * uSurvol);

  if (id > 3.5) {
    // le cœur : métal éteint au départ, puis source de lumière
    float c = smoothstep(0.086, 0.028, d2);
    float bat = 0.86 + 0.14 * sin(uT * 1.6);
    float lame = 0.78 + 0.22 * smoothstep(0.30, 0.42, abs(fract(p.y * 14.) - 0.5) + pxl * 6.);
    vec3 emi = mix(VIOLET * 1.5, vec3(0.93, 0.90, 1.0) * 2.4, c) * bat * lame;
    col = col * (1. - 0.85 * min(uCoeur, 1.)) + emi * uCoeur;
  } else {
    // façade : le contour de la porte s'allume quand on approche, avant qu'elle ne recule
    vec3 b = demiDe(id);
    vec3 q = p - centreDe(id);
    if (n.z > .9) {
      float dr = max(abs(q.x) - (b.x - EP), abs(q.y) - (b.y - EP));
      float l = 1. - smoothstep(0., max(pxl * 1.6, .005), abs(dr));
      col += lueur * l * uSurvol * 1.5 * (1. - smoothstep(0., .08, comp(uPorte, id)));
    }
    // pièce choisie : le métal prend la couleur de l'action, les arêtes s'allument
    float choisi = (1. - step(0.5, abs(id - uSel))) * uSelF;
    col = mix(col, col * vec3(0.62, 0.86, 1.55) + BLEU * 0.045, 0.7 * choisi);
    col += BLEU * choisi * 0.9 * pow(1. - ndv, 4.);
  }
  return col;
}

vec3 ton(vec3 c){
  c = 1. - exp(-c * 1.3);
  return pow(c, vec3(0.4545));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCentre) / uDemi;
  // vitesse : l'image s'étire vers les bords pendant un voyage
  vec2 ue = (gl_FragCoord.xy - uCentre) / (min(uRes.x, uRes.y) * .5);
  uv *= 1. + uLent * .30 * dot(ue, ue);
  vec3 rdw = normalize(vec3(uv * uFov, -1.));
  vec3 ro = uCam * uRot;   // monde vers objet (transposée)
  vec3 rd = rdw * uRot;
  float pxu = uFov / uDemi;

  // halo du cœur : plus proche passage du rayon par le centre
  float b = dot(ro, rd);
  float h2 = dot(ro, ro) - b * b;
  float tc = -b;
  vec3 halo = (VIOLET * 0.55 + vec3(0.10, 0.14, 0.42)) * uCoeur * (0.55 * exp(-h2 * 9.) + 0.06 * exp(-h2 * 1.9)) * step(0., tc);

  float disc = b * b - (dot(ro, ro) - uRayon * uRayon);
  vec3 col = vec3(0.);
  float cov = 0.;
  float tHit = 1e9;
  float voile = 1.;

  if (disc > 0.) {
    float sq = sqrt(disc);
    float t = max(-b - sq, 0.);
    float tfin = -b + sq;
    float proche = 1e9;
    float tp = t;
    float idp = 0.;
    bool touche = false;
    for (int i = 0; i < 96; i++) {
      vec2 m = carte(ro + rd * t);
      float px = max(t, .02) * pxu;
      float rel = m.x / px;
      if (rel < proche) { proche = rel; tp = t; idp = m.y; }
      if (m.x < px * 0.5) { touche = true; break; }
      t += m.x * 0.9;
      if (t > tfin) break;
    }
    cov = touche ? 1. : 1. - smoothstep(0., 1., proche);
    if (cov > 0.002) {
      tHit = tp;
      col = teinte(ro + rd * tp, rd, idp, max(tp, .02) * pxu);
      if (idp < 3.5 || idp > 9.5) voile = comp(uVoile, num(idp));
    }
  }

  // fond : le noir du site, un peu plus clair derrière le bloc
  float rs = length(gl_FragCoord.xy - uCentre) / min(uRes.x, uRes.y);
  vec3 fond = mix(vec3(0.074, 0.071, 0.116), vec3(0.039, 0.043, 0.051), smoothstep(0., .62, rs));
  float devant = smoothstep(-0.12, 0.12, tHit - tc);
  vec3 vide = fond + ton(halo);
  vec3 surf = mix(fond, ton(col + halo * devant), voile);
  vec3 c = mix(vide, surf, cov);
  // onde de choc : une sphère de lumière qui part du cœur quand les verrous sautent
  if (uOnde > .001 && tc > 0.) {
    float ro2 = sqrt(max(h2, 0.));
    float front = uOnde * 3.4;
    float w = exp(-pow((ro2 - front) * 9., 2.)) + .35 * exp(-pow((ro2 - front * .82) * 5., 2.));
    c += mix(VIOLET, vec3(.85, .8, 1.), .5) * w * (1. - uOnde) * (1. - uOnde) * .55;
  }
  // trame fixe : casse les paliers du dégradé sombre
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  gl_FragColor = vec4(c, 1.);
}
`)),N.linkProgram(P),!N.getProgramParameter(P,N.LINK_STATUS))throw Error(N.getProgramInfoLog(P)||`liaison`)}catch(e){return console.warn(`[univers] WebGL indisponible, page classique affichée.`,e),null}N.useProgram(P),N.bindBuffer(N.ARRAY_BUFFER,N.createBuffer()),N.bufferData(N.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),N.STATIC_DRAW);let se=N.getAttribLocation(P,`a`);N.enableVertexAttribArray(se),N.vertexAttribPointer(se,2,N.FLOAT,!1,0,0),N.disable(N.DEPTH_TEST),N.disable(N.BLEND);let F=e=>N.getUniformLocation(P,e),I={res:F(`uRes`),centre:F(`uCentre`),demi:F(`uDemi`),fov:F(`uFov`),cam:F(`uCam`),rot:F(`uRot`),c:[F(`uC0`),F(`uC1`),F(`uC2`),F(`uC3`)],porte:F(`uPorte`),lum:F(`uLum`),voile:F(`uVoile`),tour:F(`uTour`),rayon:F(`uRayon`),coeur:F(`uCoeur`),sel:F(`uSel`),selF:F(`uSelF`),survol:F(`uSurvol`),t:F(`uT`),tour2:F(`uTour2`),ann:F(`uAnn`),onde:F(`uOnde`),holo:F(`uHolo`),arr:F(`uArr`),lent:F(`uLent`)},ce=matchMedia(`(pointer: coarse)`).matches,le=1,L=1,R=1,z=1,ue=.5,de=e,B=!0,et=!0,V=new Float32Array(D),H=`intro`,U=null,W=null,G=M?99:0,tt=0,nt=0,K=!1,rt=!1,it=!1,q=0,J=0,at=0,Y=null,ot=-1,X=0,st=0,ct=0,lt=0,ut=0,dt=!1,en=0,tn=0,nn=0,rn=0,an=0,Z=new Float32Array(9),on=[new Float32Array(3),new Float32Array(3),new Float32Array(3),new Float32Array(3)],sn=new Float32Array(4),cn=e=>[0,1,2].map(t=>i[e][t]+a[e][t]*ue);function ln(){let n=j.cadre.getBoundingClientRect();L=Math.max(1,n.width),R=Math.max(1,n.height),B=L>=900&&L>R*1.15,ue=B?.5:.36;let r=0,i=0;for(let e=0;e<4;e++){let t=cn(e);r=Math.max(r,Math.abs(t[0])+o[e][0]),i=Math.max(i,Math.abs(t[1])+o[e][1])}let a=B?O(L*.21,250,440):16,s=B?Math.max(84,R*.1):Math.max(150,R*.2),c=Math.min((L/2-a)/r,(R/2-s)/i,300);z=c*e*t;let l=Math.min(Math.min(L,R)*(B?.27:.36),c/1.12);de=z/(l*t);let u=Math.min(Math.max(window.devicePixelRatio||1,1),1.5);le=Math.min(u,Math.sqrt(28e5/(L*R)))*.78**rn,j.cadre.style.setProperty(`--u-bloc`,`${(l*1.9).toFixed(1)}px`),j.cadre.dataset.legendes=B?`cotes`:`haut-bas`,j.cibles.forEach(e=>{let t=o[Number(e.dataset.piece)];e.style.width=`${(t[0]*2*c*1.08).toFixed(1)}px`,e.style.height=`${(t[1]*2*c*1.08).toFixed(1)}px`}),et=!0}function un(){let e=new Float32Array(D);e[p]=de,e[m]=t,e[h]=-.56,e[g]=.34,e[v]=1,e[C]=1;for(let t=0;t<4;t++)e[x+t]=1,e[w+t]=1;return e}function dn(){let n=new Float32Array(D);n[p]=e,n[m]=t,n[h]=-.1,n[g]=.07,n[_]=1,n[v]=.85,n[C]=.32,n[te]=1;for(let e=0;e<4;e++)n[y+e]=1,n[b+e]=1,n[x+e]=1,n[T+e]=.5;return n}function er(e){let t=new Float32Array(D),i=cn(e),a=o[e],h=B?l[e]:u[e],g=h[1],C=h[0]+en*a[0]*.36,ee=.62*Math.min((a[0]-r-Math.abs(C))*z/(L/2*n),(a[1]-r-Math.abs(g))*z/(R/2*n));t[d]=i[0]+C,t[f]=i[1]+g,t[p]=i[2]+a[2]+ee,t[m]=n,t[_]=1,t[v]=.2,t[te]=1;for(let n=0;n<4;n++)t[T+n]=n===e?c[e]:.5,t[y+n]=1,t[b+n]=n===e?s[e]:.3,t[x+n]=+(n===e),t[S+n]=n===e?0:1;return t}let tr=()=>H===`intro`?un():H===`choix`?dn():er(U??0);function nr(){let e=V[C],t=Math.min(1,e*3)*V[_],n=at*(1-V[_]),r=V[h]+e*(.17*Math.sin(G*.33)+lt*.3),s=V[g]+e*(.05*Math.sin(G*.27+1.2)-ut*.2),c=Math.cos(r),l=Math.sin(r),u=Math.cos(s),d=Math.sin(s);Z[0]=c,Z[1]=d*l,Z[2]=-u*l,Z[3]=0,Z[4]=u,Z[5]=d,Z[6]=l,Z[7]=-d*c,Z[8]=u*c;let f=0;for(let e=0;e<4;e++){let r=ue*V[_]+1.5*V[S+e]+.07*n,s=V[ee+e]+(e===ot?X*.09*V[_]:0),c=on[e];c[0]=i[e][0]+a[e][0]*r,c[1]=i[e][1]+a[e][1]*r+.014*Math.sin(G*.7+e*1.9)*t,c[2]=i[e][2]+a[e][2]*r+s,f=Math.max(f,Math.hypot(c[0],c[1],c[2])+Math.hypot(o[e][0],o[e][1],o[e][2]))}return{rayon:f+.06,coeur:V[v]*(1+.45*n),ap:n}}function rr(e,t,n){let r=Z[0]*e+Z[3]*t+Z[6]*n,i=Z[1]*e+Z[4]*t+Z[7]*n,a=Z[2]*e+Z[5]*t+Z[8]*n,o=z/(Math.max(V[p]-a,.05)*V[m]);return[L/2+(r-V[d])*o,R/2-(i-V[f])*o,o]}function ir(){for(let e=0;e<j.legendes.length;e++){let t=j.legendes[e],n=Number(t.dataset.piece),r=on[n],i=o[n],a=r[2]+i[2],s=n===0||n===3,c,l;if(B){let[t,n]=rr(r[0]+(s?-i[0]:i[0]),r[1],a);c=t+(s?-34:34),l=n;let o=j.traits[e];o&&(o.style.transform=`translate(${(s?t-28:t+6).toFixed(1)}px,${n.toFixed(1)}px) scaleX(22)`)}else{let e=n===0||n===1,[t,o]=rr(r[0]+(n===0||n===3?-i[0]:i[0]),r[1]+(e?i[1]:-i[1]),a);c=t,l=o+(e?-12:12)}c=(B?s:!s)?Math.min(c,L-8):Math.max(c,8),t.style.transform=`translate(${c.toFixed(1)}px,${l.toFixed(1)}px)`}for(let e of j.cibles){let t=Number(e.dataset.piece),[n,r]=rr(on[t][0],on[t][1],on[t][2]+o[t][2]);e.style.transform=`translate(${n.toFixed(1)}px,${r.toFixed(1)}px)`}}function ar(){if(it)return;if(et){let e=Math.max(1,Math.round(L*le)),t=Math.max(1,Math.round(R*le));(j.canvas.width!==e||j.canvas.height!==t)&&(j.canvas.width=e,j.canvas.height=t),et=!1}let{rayon:e,coeur:t,ap:n}=nr(),r=j.canvas.width,i=j.canvas.height;N.viewport(0,0,r,i),N.uniform2f(I.res,r,i),N.uniform2f(I.centre,r/2,i/2),N.uniform1f(I.demi,z*le),N.uniform1f(I.fov,V[m]),N.uniform3f(I.cam,V[d],V[f],V[p]),N.uniformMatrix3fv(I.rot,!1,Z);for(let e=0;e<4;e++)N.uniform3fv(I.c[e],on[e]);N.uniform4fv(I.porte,V.subarray(y,12));for(let e=0;e<4;e++)sn[e]=V[b+e]*(H!==`choix`||ot<0?1:e===ot?1+.5*X:1-.4*X);N.uniform4fv(I.lum,sn),N.uniform4fv(I.voile,V.subarray(x,20)),N.uniform2f(I.tour,Math.cos(tt),Math.sin(tt)),N.uniform1f(I.rayon,e),N.uniform1f(I.coeur,t),N.uniform1f(I.sel,H===`choix`?ot:-1),N.uniform1f(I.selF,H===`choix`?X:0),N.uniform1f(I.survol,n),N.uniform1f(I.t,G),N.uniform2f(I.tour2,Math.cos(-tt*.63+1),Math.sin(-tt*.63+1)),N.uniform1f(I.ann,V[te]),N.uniform1f(I.onde,V[ne]),N.uniform4fv(I.holo,V.subarray(w,34)),N.uniform4fv(I.arr,V.subarray(T,38)),N.uniform1f(I.lent,V[E]),N.drawArrays(N.TRIANGLES,0,3),dt&&ir()}function or(e){G+=e,at+=(J-at)*(1-Math.exp(-e*5)),X+=((Y===null?0:1)-X)*(1-Math.exp(-e*9)),lt+=(st-lt)*(1-Math.exp(-e*4)),ut+=(ct-ut)*(1-Math.exp(-e*4)),tt+=e*(.12+1.5*at*(1-V[_])+(W?1.1:0));let t=W;if(!t)return;t.t+=e;let n=O(t.t/t.duree);for(let e=0;e<D;e++){let[r,i]=t.fenetre(e);V[e]=t.de[e]+(t.a[e]-t.de[e])*t.courbe(O((n-r)/(i-r)))}if(t.extra?.(n),t.aMi&&n>=t.seuil){let e=t.aMi;t.aMi=void 0,e()}n>=1&&(W=null,V.set(t.a),t.fin())}function sr(e){if(q=0,!K)return;let t=e-nt,n=Math.min(t,50)/1e3;nt=e,or(n),ar(),rn<2&&G>2.6&&t<400&&(tn++,t>24&&nn++,an=Math.max(an,t),tn===40&&(nn>26&&(rn++,ln()),tn=0,nn=0)),Q(),K&&(q=requestAnimationFrame(sr))}let cr=()=>!!W||V[C]>.01&&!rt||Math.abs(J-at)>.003||Math.abs((Y===null?0:1)-X)>.003;function Q(){let e=!document.hidden&&!it&&!M&&cr();e&&!K?(K=!0,nt=performance.now(),q=requestAnimationFrame(sr)):!e&&K&&(K=!1,q&&cancelAnimationFrame(q),q=0)}function lr(){K||(M&&(at=J,X=Y===null?0:1),ar())}function $(e,t,n,r={}){return new Promise(i=>{M||n?.immediat||it?(W=null,V.set(e),n?.aMi?.(),Q(),lr(),i()):(W={de:Float32Array.from(V),a:e,duree:t,t:0,fenetre:r.fenetre??(()=>[0,1]),courbe:r.courbe??A,extra:r.extra,seuil:r.seuil??.6,aMi:n?.aMi,fin:i},Q())})}let ur=e=>e===h||e===g?[.1,.7]:e===d||e===f||e===p||e===m?[.05,.78]:e===_?[.14,.7]:e>=y&&e<12?[.5+(e-y)*.05,.84+(e-y)*.04]:e>=b&&e<16?[.6+(e-b)*.05,.93+(e-b)*.02]:e===te?[.26,.7]:e>=w&&e<34?[.7+(e-w)*.035,.96+(e-w)*.01]:e>=T&&e<38?[.78,1]:[0,1],dr=e=>{for(let t=0;t<4;t++){let n=ie(O((e-t*.035)/.07));V[ee+t]=.085*(e<t*.035?0:n)*(1-k(O((e-.3)/.32)))}V[v]+=.9*Math.exp(-(((e-.34)/.16)**2)),V[ne]=O((e-.13)/.5),V[E]=.3*Math.sin(Math.PI*O((e-.05)/.72))**2},ei=e=>t=>{V[E]=e*Math.sin(Math.PI*t)**1.5},ti=(e,t)=>t?.rapide?e*.6:e,ni=e=>e===d||e===f?[0,.74]:e===p?[.06,1]:e===m?[.25,1]:e===h||e===g?[0,.6]:e>=S&&e<24?[0,.8]:e>=x&&e<20?[.05,.55]:e>=T&&e<38?[.42,1]:[0,.8],ri=e=>e===p||e===m?[0,.8]:e===d||e===f?[.16,1]:e>=x&&e<20?[.35,.9]:e>=S&&e<24?[.15,1]:[.1,1];function ii(e,t){H=e,U=t}let ai={etat:()=>H,piece:()=>U,ouvrir(e){return ii(`choix`,null),J=0,$(dn(),ti(2.8,e),e,{fenetre:ur,extra:dr,seuil:.76})},fermer(e){return ii(`intro`,null),ai.designer(null),$(un(),1.5,e)},entrer(e,t){return ii(`monde`,e),Y=null,$(er(e),ti(1.9,t),t,{fenetre:ni,extra:ei(.85),seuil:.58})},sortir(e){return ii(`choix`,null),$(dn(),ti(1.45,e),e,{fenetre:ri,extra:ei(.5),seuil:.4})},traverser(e,t){let r=U??e;ii(`monde`,e);let i=er(e),a=Math.sign(cn(e)[0]-cn(r)[0])||1;return $(i,ti(2.3,t),t,{seuil:.7,extra:t=>{let i=Math.sin(Math.PI*t)**1.25;V[E]=i,V[w+e]=1-k(O((t-.5)/.36)),V[T+e]=.5+(c[e]-.5)*k(O((t-.62)/.38)),V[p]+=2.3*i,V[m]=n+-.21999999999999997*i,V[h]=-.16*a*Math.sin(Math.PI*t)*(1-t);for(let n=0;n<4;n++){let a=n===e?k(O((t-.2)/.3)):n===r?1-k(O((t-.5)/.3)):.5*i;V[x+n]=a,V[S+n]=n===e||n===r?0:1-.6*i}}})},approcher(e){J=e&&H===`intro`?1:0,Q(),lr()},designer(e){(Y=H===`choix`?e:null)!==null&&(ot=Y),j.legendes.forEach(e=>e.classList.toggle(`est-designee`,Y!==null&&Number(e.dataset.piece)===Y)),Q(),lr()},finir(){W&&(W.t=W.duree)},pause(e){rt=e,Q()},enPause:()=>rt,zone(e,t){let n=t>1?e/(t-1)-.5:0;n!==en&&(en=n,H===`monde`&&U!==null&&(W?W.a=er(U):$(er(U),.9,void 0)))},legendes(e){dt=e,e&&(nr(),ir())},image(){ar()},infos(){return{etat:H,piece:U,enMarche:K,enPause:rt,mouvement:W?+(W.t/W.duree).toFixed(2):null,reduit:M,echelle:+le.toFixed(2),baisses:rn,pire:Math.round(an),tampon:[j.canvas.width,j.canvas.height],demi:Math.round(z),cotes:B,camera:[+V[d].toFixed(2),+V[f].toFixed(2),+V[p].toFixed(2)],ouv:+V[_].toFixed(2),portes:Array.from(V.subarray(y,12)).map(e=>+e.toFixed(2)),perdu:it,rendu:N.getParameter(N.RENDERER)}}};return new ResizeObserver(()=>{ln(),W?W.a=tr():V.set(tr()),K||ar()}).observe(j.cadre),document.addEventListener(`visibilitychange`,()=>{Q(),document.hidden||lr()}),window.addEventListener(`pageshow`,()=>lr()),j.canvas.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),it=!0,Q(),ae()}),!ce&&!M&&window.addEventListener(`pointermove`,e=>{if(st=O((e.clientX-L/2)/(L*.5),-1,1),ct=O((e.clientY-R/2)/(R*.5),-1,1),H===`intro`&&!W){let t=Math.min(L,R)*.3,n=Math.hypot(e.clientX-L/2,e.clientY-R/2)<t;J>.5!==n&&ai.approcher(n)}},{passive:!0}),ln(),V.set(un()),M||(V[p]=de*1.35,V[v]=0,V[h]=-1.5,$(un(),2.2,void 0,{courbe:re})),ar(),Q(),ai}var M=document.documentElement;function ae(){M.classList.remove(`univers`,`univers-pret`,`dans-monde`,`u-revele`),delete M.dataset.univers,delete M.dataset.monde,delete M.dataset.zone,document.querySelectorAll(`.monde-actif, .zone-active`).forEach(e=>e.classList.remove(`monde-actif`,`monde-part`,`zone-active`)),document.querySelector(`[data-u-destinations]`)?.close(),document.dispatchEvent(new Event(`univers:abandon`))}(function(){if(!M.classList.contains(`univers`))return;let e=document.querySelector(`.u-scene`),t=document.querySelector(`[data-univers-canvas]`),n=document.querySelector(`[data-u-hud]`),r=document.querySelector(`[data-u-destinations]`);if(!e||!t||!n||!r)return ae();let i=matchMedia(`(prefers-reduced-motion: reduce)`).matches,a=[...e.querySelectorAll(`.u-monde`)],o=j({canvas:t,cadre:e,bloc:e.querySelector(`.u-bloc`),legendes:a,traits:[...e.querySelectorAll(`.u-trait`)],cibles:[...e.querySelectorAll(`.u-cible`)]},i,ae);if(!o)return ae();let s=o;clearTimeout(window.__universFilet),M.classList.add(`univers-pret`),window.__univers=s,`scrollRestoration`in history&&(history.scrollRestoration=`manual`);let c=[];a.forEach(e=>{let t=document.getElementById(e.dataset.monde);if(!t)return;let n=[];t.querySelectorAll(`[data-vue]`).forEach(e=>{let t=n.find(t=>t.id===e.dataset.vue);t||n.push(t={id:e.dataset.vue,nom:``,info:``,ancre:``,elements:[]}),t.elements.push(e),t.nom||=e.dataset.vueNom||``,t.info||=e.dataset.vueInfo||``,t.ancre||=e.id}),c.push({id:e.dataset.monde,nom:e.dataset.nom||``,piece:Number(e.dataset.piece),lien:e,section:t,zones:n})});let l=n.querySelector(`[data-u-monde]`),u=n.querySelector(`[data-u-zone]`),d=n.querySelector(`[data-u-info]`),f=n.querySelector(`[data-u-zones]`),p=n.querySelector(`[data-u-commande]`),m=`intro`,h=null,g=null,_=0,v=e=>{m=e,M.dataset.univers=e},y=e=>{M.classList.toggle(`u-revele`,e),s.legendes(e)},b=(e,t=!1)=>{location.hash!==e&&history[t?`replaceState`:`pushState`](null,``,e||location.pathname+location.search)};function x(e){let t=e.replace(/^#/,``);try{t=decodeURIComponent(t)}catch{}let n=t?document.getElementById(t):null,r=n?c.find(e=>e.section.contains(n)):void 0;return n&&r?{m:r,el:n}:null}let S=(e,t)=>t&&e.zones.find(e=>e.elements.some(e=>e===t||e.contains(t)))||e.zones[0]||null;function C(e,t){l.textContent=e.nom,u.textContent=e.zones.length>1&&t?t.nom:``,d.textContent=t?.info||``;let n=f.firstElementChild;f.dataset.monde!==e.id&&(f.dataset.monde=e.id,n.replaceChildren(...e.zones.map(e=>{let t=document.createElement(`li`),n=document.createElement(`a`);return n.href=`#${e.ancre}`,n.textContent=e.nom,n.dataset.uZone=e.id,t.append(n),t})),f.hidden=e.zones.length<2),n.querySelectorAll(`a`).forEach(e=>{e.dataset.uZone===t?.id?(e.setAttribute(`aria-current`,`true`),e.scrollIntoView({block:`nearest`,inline:`nearest`})):e.removeAttribute(`aria-current`)})}function ee(e,t,n){e.zones.forEach(e=>e.elements.forEach(n=>n.classList.toggle(`zone-active`,e===t))),t?.elements.forEach(e=>e instanceof HTMLDetailsElement&&(e.open=!0)),g=t,t?M.dataset.zone=t.id:delete M.dataset.zone,C(e,t),s.zone(t?e.zones.indexOf(t):0,e.zones.length),window.scrollTo({top:0,behavior:`instant`}),n instanceof HTMLDialogElement?n.open||n.showModal():n&&n!==e.section&&!t?.elements.includes(n)&&n.scrollIntoView({block:`start`})}function te(e,t){c.forEach(e=>e.section.classList.remove(`monde-actif`,`monde-part`)),e.section.classList.add(`monde-actif`),M.classList.add(`dans-monde`),M.dataset.monde=e.id,h=e,ee(e,S(e,t),t)}function w(){c.forEach(e=>e.section.classList.remove(`monde-actif`,`monde-part`)),M.classList.remove(`dans-monde`),delete M.dataset.monde,delete M.dataset.zone,h=null,g=null,window.scrollTo({top:0,behavior:`instant`})}async function T(t={}){if(m!==`intro`)return;let n=++_;v(`ouverture`),await s.ouvrir({immediat:t.immediat,rapide:t.rapide,aMi:()=>n===_&&y(!0)}),n===_&&(v(`choix`),y(!0),t.muet||b(`#mondes`),e.contains(document.activeElement)&&a[0]?.focus({preventScroll:!0}))}async function ne(e,t={}){let n=c.find(t=>t.id===e);if(!n)return;let r=S(n,t.cible);if(m===`monde`&&h===n){(r!==g||t.cible instanceof HTMLDialogElement)&&ee(n,r,t.cible),t.muet||b(r&&r!==n.zones[0]?`#${r.ancre}`:`#${n.id}`,!0);return}let i=++_,a=h;if(m===`intro`&&(v(`ouverture`),await s.ouvrir({immediat:t.immediat,rapide:!0})),i!==_)return;y(!1),v(`voyage`),a?.section.classList.add(`monde-part`),a||s.zone(r?n.zones.indexOf(r):0,n.zones.length);let o=()=>i===_&&te(n,t.cible);if(a?await s.traverser(n.piece,{immediat:t.immediat,rapide:t.rapide,aMi:o}):await s.entrer(n.piece,{immediat:t.immediat,rapide:t.rapide,aMi:o}),i!==_)return;v(`monde`),t.muet||b(g&&g!==n.zones[0]?`#${g.ancre}`:`#${e}`);let l=n.section.querySelector(`h2`);l&&!(t.cible instanceof HTMLDialogElement)&&(l.tabIndex=-1,l.focus({preventScroll:!0}))}async function E(e={}){if(m!==`monde`&&m!==`voyage`)return;let t=++_,n=h;v(`voyage`),w(),await s.sortir({immediat:e.immediat,rapide:e.rapide,aMi:()=>t===_&&y(!0)}),t===_&&(v(`choix`),y(!0),e.muet||b(`#mondes`),n?.lien.focus({preventScroll:!0}))}async function D(e={}){let t=++_;w(),y(!1),v(`voyage`),await s.fermer({immediat:e.immediat}),t===_&&(v(`intro`),e.muet||b(``))}function O(e){let t=x(location.hash);if(t)return void ne(t.m.id,{immediat:e,cible:t.el,muet:!0});location.hash===`#mondes`?m===`intro`?T({immediat:e,muet:!0}):m!==`choix`&&E({immediat:e,muet:!0}):m!==`intro`&&D({immediat:e,muet:!0})}let k=(e,t,n,r={})=>{let i=document.createElement(`li`),a=document.createElement(`a`);a.href=e;let o=document.createElement(`span`);if(o.textContent=t,a.append(o),n){let e=document.createElement(`span`);e.className=`u-dest-info`,e.textContent=n,a.append(e)}return Object.entries(r).forEach(([e,t])=>a.setAttribute(e,t)),i.append(a),i};c.forEach(e=>{let t=r.querySelector(`[data-u-dest="${e.id}"]`);t&&(e.zones.forEach(e=>{t.append(k(`#${e.ancre}`,e.nom,e.info)),e.id===`stock`&&e.elements[0].querySelectorAll(`.filtres [data-filtre]`).forEach(n=>{let r=n.dataset.filtre;r&&t.append(k(`#${e.ancre}`,r,n.querySelector(`b`)?.textContent||``,{"data-u-filtre":r,class:`u-dest-sous`}))})}),e.zones.length||e.section.querySelectorAll(`.coordonnees a`).forEach(e=>{let n=e.querySelector(`.coordonnee-action`)?.textContent?.trim()||``,r=e.querySelector(`.coordonnee-valeur > span`)?.textContent?.trim()||``,i=e.target?{target:e.target,rel:`noopener`}:{};t.append(k(e.href,n,r,i))}))}),p.addEventListener(`click`,()=>{r.open||(r.querySelectorAll(`[aria-current]`).forEach(e=>e.removeAttribute(`aria-current`)),h&&r.querySelector(`.u-dest-monde[href="#${h.id}"]`)?.setAttribute(`aria-current`,`true`),r.showModal())}),r.querySelector(`[data-u-fermer]`)?.addEventListener(`click`,()=>r.close()),r.addEventListener(`click`,e=>{e.target===r&&r.close()}),r.addEventListener(`close`,()=>p.focus({preventScroll:!0})),e.querySelectorAll(`[data-u-ouvrir]`).forEach(e=>{e.addEventListener(`click`,()=>void T()),e.addEventListener(`pointerdown`,()=>s.approcher(!0)),e.addEventListener(`focus`,()=>s.approcher(!0)),e.addEventListener(`blur`,()=>s.approcher(!1))}),n.querySelector(`[data-u-passer]`)?.addEventListener(`click`,()=>s.finir()),[...a,...e.querySelectorAll(`.u-cible`)].forEach(e=>{let t=Number(e.dataset.piece);e.addEventListener(`pointerenter`,()=>s.designer(t)),e.addEventListener(`pointerleave`,()=>s.designer(null)),e.addEventListener(`focus`,()=>s.designer(t)),e.addEventListener(`blur`,()=>s.designer(null))});let A=e.querySelector(`[data-u-pause]`);A&&(i&&(A.hidden=!0),A.addEventListener(`click`,()=>{let e=!s.enPause();s.pause(e),A.setAttribute(`aria-pressed`,String(e));let t=A.querySelector(`[data-texte]`);t&&(t.textContent=e?`Lecture`:`Pause`)})),document.addEventListener(`click`,e=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;let t=e.target?.closest?.(`a[href^="#"]`);if(!t)return;let n=t.getAttribute(`href`)||``,i=!!t.closest(`[data-u-destinations]`);if(i&&r.close(),n===`#accueil`||n===`#mondes`){e.preventDefault(),m===`monde`?E({rapide:i}):m===`intro`&&T({rapide:i});return}let a=x(n);if(!a)return;e.preventDefault();let o=t.dataset.uFiltre;ne(a.m.id,{cible:a.el,rapide:i}).then(()=>{o&&a.m.section.querySelector(`.filtres [data-filtre="${CSS.escape(o)}"]`)?.click()})}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||document.querySelector(`dialog[open]`)||(m===`ouverture`||m===`voyage`?s.finir():m===`monde`?E():m===`choix`&&D())}),window.addEventListener(`popstate`,()=>O(!1)),v(`intro`),O(!0);let re=()=>{if(m!==`monde`||!h)return;window.scrollTo({top:0,behavior:`instant`});let e=document.activeElement,t=h.section.querySelector(`h2`);e&&e!==t&&h.section.contains(e)&&!e.closest(`dialog`)&&t&&(t.tabIndex=-1,t.focus({preventScroll:!0}))};location.hash&&document.readyState!==`complete`&&addEventListener(`load`,()=>requestAnimationFrame(()=>requestAnimationFrame(re)),{once:!0})})();