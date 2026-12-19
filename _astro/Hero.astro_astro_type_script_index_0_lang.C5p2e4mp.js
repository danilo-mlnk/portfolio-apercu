var e=4.6,t=.4,n=[[-.3,.5,.06],[.5,.3,-.04],[.3,-.5,.09],[-.5,-.3,0]],r=[[-.3,1,.24],[1,.3,-.2],[.3,-1,.28],[-1,-.3,-.16]].map(e=>{let t=Math.hypot(e[0],e[1],e[2]);return[e[0]/t,e[1]/t,e[2]/t]}),i=[[-.52,.7,.42],[.7,.52,.42],[.52,-.7,.39],[-.7,-.52,.4]],a=e=>e*e*(3-2*e),o=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),s=e=>1-(1-e)**4;function c(c,l){let u=c.canvas.getContext(`webgl`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:`high-performance`});if(!u)return null;let d=(e,t)=>{let n=u.createShader(e);if(u.shaderSource(n,t),u.compileShader(n),!u.getShaderParameter(n,u.COMPILE_STATUS))throw Error(u.getShaderInfoLog(n)||`shader`);return n},f;try{if(f=u.createProgram(),u.attachShader(f,d(u.VERTEX_SHADER,`
attribute vec2 a;
void main(){ gl_Position = vec4(a, 0., 1.); }
`)),u.attachShader(f,d(u.FRAGMENT_SHADER,`
precision highp float;

uniform vec2 uCentre;   // centre de la scène, en pixels du tampon (origine en bas à gauche)
uniform float uDemi;    // demi-côté de la scène, en pixels du tampon
uniform mat3 uRot;      // objet vers monde
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uRayon;   // sphère englobante
uniform float uCoeur;   // intensité du cœur
uniform float uSel;     // pièce choisie, -1 si aucune
uniform float uSelF;    // force du choix, 0 à 1
uniform float uT;

const float CAM = 4.6;
const float FOV = 0.4;
const float AR = 0.026;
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

vec2 carte(vec3 p){
  vec2 m = vec2(bo(p - uC0, B0, AR), 0.);
  float d = bo(p - uC1, B1, AR); if (d < m.x) m = vec2(d, 1.);
  d = bo(p - uC2, B2, AR); if (d < m.x) m = vec2(d, 2.);
  d = bo(p - uC3, B3, AR); if (d < m.x) m = vec2(d, 3.);
  d = bo(p, BN, 0.022); if (d < m.x) m = vec2(d, 4.);
  return m;
}

float champ(vec3 p){ return carte(p).x; }

vec3 normale(vec3 p, float e){
  const vec2 k = vec2(1., -1.);
  return normalize(
    k.xyy * champ(p + k.xyy * e) + k.yyx * champ(p + k.yyx * e) +
    k.yxy * champ(p + k.yxy * e) + k.xxx * champ(p + k.xxx * e));
}

float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float bruit(float x){
  float i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(h1(i), h1(i + 1.), f);
}

// Studio sombre : boîte à lumière en haut, grande fenêtre de face, bande froide à gauche, contre-jour violet.
// pw décale la réflexion selon la position : les sources sont proches, donc chaque face porte un dégradé.
vec3 studio(vec3 r, vec3 pw, float rug){
  r = normalize(r + pw * 0.34);
  float k = mix(40., 5., rug);
  vec3 c = vec3(0.012, 0.013, 0.019);
  c += vec3(1.00, 0.98, 0.95) * 1.9 * pow(max(dot(r, normalize(vec3(0.16, 0.93, 0.32))), 0.), k);
  c += vec3(0.46, 0.58, 1.00) * 1.35 * pow(max(dot(r, normalize(vec3(-0.90, 0.20, 0.38))), 0.), k * 0.8);
  c += vec3(0.58, 0.38, 1.00) * 0.9 * pow(max(dot(r, normalize(vec3(0.86, -0.06, -0.50))), 0.), k * 1.3);
  // fenêtre de face : dégradé du haut gauche vers le bas, c'est elle qui fait lire les faces avant
  float f = pow(max(dot(r, normalize(vec3(-0.28, 0.46, 0.84))), 0.), mix(7., 2.5, rug));
  c += vec3(0.80, 0.84, 0.96) * 0.62 * f;
  c += vec3(0.085, 0.095, 0.125) * exp(-abs(r.y) * 5.);
  c += vec3(0.028, 0.030, 0.042) * smoothstep(0.2, -1., r.y);
  return c;
}

vec3 teinte(vec3 p, vec3 rd, float id, float pxl){
  vec3 n = normale(p, max(pxl * 0.5, 0.0006));
  vec3 v = -rd;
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
  col += lueur * uCoeur * creux * 0.05;

  if (id > 3.5) {
    // le cœur : métal éteint au départ, puis source de lumière
    float c = smoothstep(0.086, 0.028, d2);
    float bat = 0.86 + 0.14 * sin(uT * 1.6);
    // lames de lumière : le cœur se lit comme un objet, pas comme un trou blanc
    float lame = 0.78 + 0.22 * smoothstep(0.30, 0.42, abs(fract(p.y * 14.) - 0.5) + pxl * 6.);
    vec3 emi = mix(VIOLET * 1.5, vec3(0.93, 0.90, 1.0) * 2.4, c) * bat * lame;
    col = col * (1. - 0.85 * min(uCoeur, 1.)) + emi * uCoeur;
  } else {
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
  vec3 row = vec3(0., 0., CAM);
  vec3 rdw = normalize(vec3(uv * FOV, -1.));
  vec3 ro = row * uRot;   // monde vers objet (transposée)
  vec3 rd = rdw * uRot;
  float pxu = FOV / uDemi;

  // halo du cœur : plus proche passage du rayon par le centre
  float b = dot(ro, rd);
  float h2 = dot(ro, ro) - b * b;
  float tc = -b;
  vec3 halo = (VIOLET * 0.55 + vec3(0.10, 0.14, 0.42)) * uCoeur * (0.55 * exp(-h2 * 9.) + 0.06 * exp(-h2 * 1.9));

  float disc = b * b - (dot(ro, ro) - uRayon * uRayon);
  vec3 col = vec3(0.);
  float cov = 0.;
  float tHit = 1e9;

  if (disc > 0.) {
    float sq = sqrt(disc);
    float t = max(-b - sq, 0.);
    float tfin = -b + sq;
    float proche = 1e9;
    float tp = t;
    float idp = 0.;
    bool touche = false;
    for (int i = 0; i < 84; i++) {
      vec2 m = carte(ro + rd * t);
      float px = t * pxu;
      float rel = m.x / px;
      if (rel < proche) { proche = rel; tp = t; idp = m.y; }
      if (m.x < px * 0.5) { touche = true; break; }
      t += m.x * 0.94;
      if (t > tfin) break;
    }
    cov = touche ? 1. : 1. - smoothstep(0., 1., proche);
    if (cov > 0.002) {
      tHit = tp;
      col = teinte(ro + rd * tp, rd, idp, tp * pxu);
    }
  }

  // le halo passe devant la surface seulement si elle est plus loin que le cœur
  float devant = smoothstep(-0.12, 0.12, tHit - tc);
  vec3 surf = ton(col + halo * devant);
  vec3 vide = ton(halo);
  float av = clamp(dot(vide, vec3(0.30, 0.45, 0.25)) * 1.6, 0., 1.);
  gl_FragColor = vec4(surf * cov + vide * (1. - cov), cov + av * (1. - cov));
}
`)),u.linkProgram(f),!u.getProgramParameter(f,u.LINK_STATUS))throw Error(u.getProgramInfoLog(f)||`liaison`)}catch(e){return console.warn(`[scene] WebGL indisponible, image de remplacement affichée.`,e),null}u.useProgram(f),u.bindBuffer(u.ARRAY_BUFFER,u.createBuffer()),u.bufferData(u.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),u.STATIC_DRAW);let p=u.getAttribLocation(f,`a`);u.enableVertexAttribArray(p),u.vertexAttribPointer(p,2,u.FLOAT,!1,0,0),u.clearColor(0,0,0,0),u.disable(u.DEPTH_TEST),u.disable(u.BLEND);let m=e=>u.getUniformLocation(f,e),h={centre:m(`uCentre`),demi:m(`uDemi`),rot:m(`uRot`),c:[m(`uC0`),m(`uC1`),m(`uC2`),m(`uC3`)],rayon:m(`uRayon`),coeur:m(`uCoeur`),sel:m(`uSel`),selF:m(`uSelF`),t:m(`uT`)},g=matchMedia(`(pointer: coarse)`).matches,_=Math.min(Math.max(window.devicePixelRatio||1,1.25),g?1.5:1.6),v=0,y=0,b=0,x=0,S=1,C=0,w=0,T=[],E=!0,D=l?99:0,O=0,k=!1,A=!0,j=!1,M=!1,N=0,P=0,F=0,I=!1,L=7,R=null,z=-1,B=0,V=0,ee=0,H=0,U=0,te=0,ne=0,re=0,ie=0,ae=!1,W=new Float32Array(9),G=[new Float32Array(3),new Float32Array(3),new Float32Array(3),new Float32Array(3)];function K(){let n=c.cadre.getBoundingClientRect(),r=c.zone.getBoundingClientRect();v=n.width,y=n.height,C=r.left-n.left,w=r.top-n.top,b=C+r.width/2,x=w+r.height/2,S=Math.min(r.width,r.height)/2*(parseFloat(getComputedStyle(c.zone).getPropertyValue(`--scene-echelle`))||1),te=r.left+r.width/2,ne=r.top+r.height/2+window.scrollY,c.zone.style.setProperty(`--bloc`,`${(S/(e*t)).toFixed(1)}px`),c.legendes.forEach((e,t)=>{let n=e.getBoundingClientRect(),i=n.left+n.width/2<r.left+r.width/2,a=n.top+n.height/2<r.top+r.height/2,o=i?n.right-r.left:n.left-r.left,s=a?n.bottom-r.top-.5:n.top-r.top+.5;T[t]=[o,s]}),E=!0}function oe(){let e=a(o((D-.1)/.8)),t=s(o((D-.7)/1.35)),i=Math.exp(-(((D-2.1)/.22)**2)),c=1.5*(1-t),l=Math.max(F,c),u=-.56+.17*Math.sin(D*.33)+H*.3+1.1*(1-t),d=.34+.05*Math.sin(D*.27+1.2)-U*.2+.25*(1-t),f=Math.cos(u),p=Math.sin(u),m=Math.cos(d),h=Math.sin(d);W[0]=f,W[1]=h*p,W[2]=-m*p,W[3]=0,W[4]=m,W[5]=h,W[6]=p,W[7]=-h*f,W[8]=m*f;for(let e=0;e<4;e++){let t=.44*l+(e===z?B*.13:0),i=e===z?B*.1:0;G[e][0]=n[e][0]+r[e][0]*t,G[e][1]=n[e][1]+r[e][1]*t,G[e][2]=n[e][2]+r[e][2]*t+i}return{rayon:1.3+.44*l+.2*B,coeur:e*(1+.55*i)*(1+.25*l)}}function se(n,r,i){let a=n[0]+r[0]-i[0],o=n[1]+r[1]-i[1],s=n[2]+r[2]-i[2],c=W[0]*a+W[3]*o+W[6]*s,l=W[1]*a+W[4]*o+W[7]*s,u=W[2]*a+W[5]*o+W[8]*s,d=S/((e-u)*t);return[b+c*d,x-l*d]}function q(){if(M)return;if(E){let e=Math.max(1,Math.round(v*_)),t=Math.max(1,Math.round(y*_));(c.canvas.width!==e||c.canvas.height!==t)&&(c.canvas.width=e,c.canvas.height=t),E=!1}let{rayon:e,coeur:t}=oe(),r=c.canvas.width,a=c.canvas.height;u.disable(u.SCISSOR_TEST),u.viewport(0,0,r,a),u.clear(u.COLOR_BUFFER_BIT);let o=S*1.3*_,s=b*_,l=(y-x)*_,d=Math.max(0,Math.floor(s-o)),f=Math.max(0,Math.floor(l-o)),p=Math.min(r,Math.ceil(s+o)),m=Math.min(a,Math.ceil(l+o));if(!(p<=d||m<=f)){u.enable(u.SCISSOR_TEST),u.scissor(d,f,p-d,m-f),u.uniform2f(h.centre,s,l),u.uniform1f(h.demi,S*_),u.uniformMatrix3fv(h.rot,!1,W);for(let e=0;e<4;e++)u.uniform3fv(h.c[e],G[e]);u.uniform1f(h.rayon,e),u.uniform1f(h.coeur,t),u.uniform1f(h.sel,z),u.uniform1f(h.selF,B),u.uniform1f(h.t,D),u.drawArrays(u.TRIANGLES,0,3);for(let e=0;e<c.legendes.length;e++){let t=Number(c.legendes[e].dataset.piece),[r,a]=se(i[t],G[t],n[t]),o=r-C,s=a-w,l=T[e];if(!l)continue;let u=o-l[0],d=s-l[1];c.traits[e].style.transform=`translate(${l[0].toFixed(1)}px,${l[1].toFixed(1)}px) rotate(${Math.atan2(d,u).toFixed(4)}rad) scaleX(${Math.hypot(u,d).toFixed(1)})`,c.points[e].style.transform=`translate(${o.toFixed(1)}px,${s.toFixed(1)}px)`}if(c.cibles)for(let e of c.cibles){let t=Number(e.dataset.piece),[r,i]=se(n[t],G[t],n[t]);e.style.transform=`translate(${(r-C).toFixed(1)}px,${(i-w).toFixed(1)}px)`}}}function ce(e){if(N=0,!k)return;let t=Math.min(e-O,50)/1e3;O=e,D+=t;let n=1-Math.exp(-t*L);F+=(P-F)*n,B+=((R===null?0:1)-B)*(1-Math.exp(-t*9)),H+=(V-H)*(1-Math.exp(-t*4)),U+=(ee-U)*(1-Math.exp(-t*4)),q(),!ae&&D>3.2&&(re++,ie+=t,re===60&&(ie/60>.027&&_>1.05&&(_=Math.max(1,_*.72),E=!0),ae=!0)),N=requestAnimationFrame(ce)}function J(){let e=A&&!j&&!document.hidden&&!M&&!l;e&&!k?(k=!0,O=performance.now(),N=requestAnimationFrame(ce)):!e&&k&&(k=!1,N&&cancelAnimationFrame(N),N=0)}function Y(){k||((l||j)&&(F=P,B=R===null?0:1),q())}let X=new ResizeObserver(()=>{K(),Y()});X.observe(c.cadre),X.observe(c.zone);let Z=new IntersectionObserver(e=>{let t=e.filter(e=>e.target===c.zone).pop();t&&(A=t.isIntersecting,J())},{rootMargin:`120px 0px`});Z.observe(c.zone),document.addEventListener(`visibilitychange`,()=>{J(),document.hidden||Y()}),window.addEventListener(`pageshow`,()=>Y()),c.canvas.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),M=!0,J(),document.documentElement.classList.remove(`gl`),document.documentElement.classList.add(`sans-gl`)}),!g&&!l&&window.addEventListener(`pointermove`,e=>{let t=ne-window.scrollY;V=o((e.clientX-te)/(window.innerWidth*.5),-1,1),ee=o((e.clientY-t)/(window.innerHeight*.5),-1,1)},{passive:!0});let le=new WeakSet;function Q(e){e?.forEach(e=>{if(le.has(e))return;le.add(e);let t=Number(e.dataset.piece),n=()=>$.choisir(t),r=()=>$.choisir(null);e.addEventListener(`pointerenter`,n),e.addEventListener(`pointerleave`,r),e.addEventListener(`focus`,n),e.addEventListener(`blur`,r)})}Q(c.legendes),Q(c.cibles),c.ouvrir&&c.ouvrir.addEventListener(`click`,()=>$.basculer()),c.pause&&(l&&(c.pause.hidden=!0),c.pause.addEventListener(`click`,()=>{$.pause(!j)}));let $={choisir(e){R=e,e!==null&&(z=e),c.legendes.forEach(t=>t.classList.toggle(`est-choisie`,e!==null&&Number(t.dataset.piece)===e)),Y()},ouvrir(e){P=o(e),Y()},basculer(e){if(I=e??!I,P=I?v<440?.7:1:0,L=5,document.documentElement.classList.toggle(`bloc-ouvert`,I),c.ouvrir){c.ouvrir.setAttribute(`aria-expanded`,String(I));let e=c.ouvrir.querySelector(`[data-texte]`);e&&(e.textContent=I?`Refermer le bloc`:`Ouvrir le bloc`)}return I||$.choisir(null),Y(),I},estOuvert(){return I},installer(e){e.zone!==c.zone&&(X.unobserve(c.cadre),X.unobserve(c.zone),Z.unobserve(c.zone),c.cadre=e.cadre,c.zone=e.zone,c.legendes=e.legendes??[],c.traits=e.traits??[],c.points=e.points??[],c.cibles=e.cibles??[],e.cadre.appendChild(c.canvas),Q(c.legendes),Q(c.cibles),R=null,B=0,e.ouverture!==void 0&&(P=o(e.ouverture),e.depuis!==void 0&&(F=o(e.depuis)),l&&(F=P)),L=e.lent?1.5:5,A=!0,X.observe(c.cadre),X.observe(c.zone),Z.observe(c.zone),K(),J(),Y())},pause(e){if(j=e,c.pause){c.pause.setAttribute(`aria-pressed`,String(e));let t=c.pause.querySelector(`[data-texte]`);t&&(t.textContent=e?`Lecture`:`Pause`)}J()},image(){q()},etat(){return{h:+D.toFixed(2),enMarche:k,enPause:j,visible:A,reduit:l,echelle:+_.toFixed(2),tampon:[c.canvas.width,c.canvas.height],scene:[Math.round(b),Math.round(x),Math.round(S)],ouv:+F.toFixed(2),ouvert:I,choix:R,perdu:M,rendu:u.getParameter(u.RENDERER)}}};return K(),q(),J(),$}var l=document.documentElement,u=matchMedia(`(prefers-reduced-motion: reduce)`).matches;function d(e){let t=e.querySelector(`[data-scene-cadre]`),n=e.querySelector(`[data-scene-zone]`);return!t||!n?null:{cadre:t,zone:n,legendes:[...n.querySelectorAll(`.legende`)],traits:[...n.querySelectorAll(`[data-scene-trait]`)],points:[...n.querySelectorAll(`[data-scene-point]`)],cibles:[...n.querySelectorAll(`.cible`)]}}function f(){if(l.classList.contains(`pret`)||l.classList.contains(`univers`))return;document.body.offsetHeight;let e=document.querySelector(`[data-scene-lieu="accueil"]`),t=document.querySelector(`[data-scene-canvas]`),n=e&&d(e),r=null;if(n&&t&&(r=c({cadre:n.cadre,canvas:t,zone:n.zone,legendes:n.legendes??[],traits:n.traits??[],points:n.points??[],cibles:n.cibles,pause:n.zone.querySelector(`[data-scene-pause]`),ouvrir:n.zone.querySelector(`[data-scene-ouvrir]`)},u)),l.classList.add(r?`gl`:`sans-gl`),l.classList.add(`pret`),!r)return;window.__scene=r;let i=r;document.querySelector(`[data-ouvre-bloc]`)?.addEventListener(`click`,e=>{i.estOuvert()||(e.preventDefault(),i.basculer(!0),n.zone.querySelector(`.legende`)?.focus({preventScroll:!0}))}),n.zone.addEventListener(`keydown`,e=>{e.key===`Escape`&&i.estOuvert()&&(i.basculer(!1),n.zone.querySelector(`[data-scene-ouvrir]`)?.focus())});let a=new Map;if(document.querySelectorAll(`[data-scene-lieu]`).forEach(e=>{let t=d(e);t&&a.set(t.zone,{nom:e.dataset.sceneLieu,lieu:t})}),a.size>1){let e=new Map,t=`accueil`,n=new IntersectionObserver(n=>{n.forEach(t=>e.set(t.target,t.isIntersecting?t.intersectionRatio:0));let r=null,o=0;if(e.forEach((e,t)=>{e>o&&(o=e,r=t)}),!r)return;let s=a.get(r);s.nom!==t&&(t=s.nom,s.nom===`accueil`?i.installer({...s.lieu,ouverture:+!!i.estOuvert()}):i.installer({...s.lieu,ouverture:0,depuis:1,lent:!0}))},{threshold:[0,.15,.4,.7]});a.forEach((e,t)=>n.observe(t))}}document.addEventListener(`univers:abandon`,f);var p=setTimeout(f,1400);document.fonts.ready.then(()=>{clearTimeout(p),f()});