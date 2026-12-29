precision highp float;
uniform sampler2D tC, tA, tN, tD; uniform vec2 res; uniform float near, far, uH; uniform int mode; varying vec2 vUv;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a*vn(p); p = p*2.03 + vec2(17., 9.); a *= .5; } return s; }
float lin(float d){ float z = d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
float Dp(vec2 u){ return lin(texture2D(tD, u).x); }
vec3 Nn(vec2 u){ return normalize(texture2D(tN, u).xyz*2.-1.); }
vec3 tm(vec3 c){ c = c/(c+vec3(.55))*1.38; return pow(clamp(c, 0., 1.), vec3(1./2.2)); }
vec3 Cc(vec2 u){ return tm(texture2D(tC, u).rgb); }
vec3 Aa(vec2 u){ return pow(clamp(texture2D(tA, u).rgb, 0., 1.), vec3(1./2.2)); }
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
float edge(vec2 u, float r){ vec2 p = r/res; float d0 = Dp(u); vec3 n = Nn(u);
  float dd = (abs(Dp(u+vec2(p.x,0.))-Dp(u-vec2(p.x,0.))) + abs(Dp(u+vec2(0.,p.y))-Dp(u-vec2(0.,p.y))))/d0 * clamp(n.z, .12, 1.);
  float dn = 4. - dot(n,Nn(u+vec2(p.x,0.))) - dot(n,Nn(u-vec2(p.x,0.))) - dot(n,Nn(u+vec2(0.,p.y))) - dot(n,Nn(u-vec2(0.,p.y)));
  return max(smoothstep(.012, .04, dd), smoothstep(.45, 1.1, dn)) * (1.-smoothstep(45., 110., d0)); }
void warmth(vec3 a, out float warm, out float red){ float sat = max(a.r, max(a.g, a.b)) - min(a.r, min(a.g, a.b)); warm = smoothstep(.22, .45, sat)*smoothstep(.05, .2, a.r-a.b)*smoothstep(-.05,.08,a.r-a.g*.92); red = warm*smoothstep(.64, .50, a.g/max(a.r, .01)); }

// ── 0. 수묵: 한지 위에 먹의 농담, 마른 붓 선, 먼 산과 안개, 붉은 해
vec3 ink(vec2 uv){ vec2 px = uv*res; vec2 w = uv + (vec2(fbm(uv*36.), fbm(uv*36.+7.))-.5)*.0045;
  float d = Dp(w); vec3 c = Cc(w), a = Aa(w); float l = lum(c);
  vec3 paper = vec3(.905, .86, .755)*(1.-.08*fbm(px/vec2(230., 46.)))*(1.-.05*fbm(px/7.)); paper *= 1.-.3*pow(length(uv-.5)*1.22, 3.);
  vec3 bg = paper; float asp = res.x/res.y;
  float sd = length((uv-vec2(.17, .83))*vec2(asp, 1.)) + (fbm(uv*11.)-.5)*.035; bg = mix(bg, vec3(.79, .33, .25), smoothstep(.125, .085, sd)*.72);
  for (int i = 0; i < 4; i++){ float fi = float(i); float hgt = uH + .245 - fi*.062 + (fbm(vec2(uv.x*(1.9+fi*1.25)+fi*13.7, fi*3.))-.5)*(.40-fi*.065) + (fbm(vec2(uv.x*14.+fi*5., 2.))-.5)*.025;
    float below = smoothstep(hgt+.003, hgt-.003, uv.y), fade = smoothstep(hgt-.15+fi*.012, hgt+.01, uv.y);
    float tone = (.13+fi*.135)*fade*(.7+.6*fbm(uv*vec2(46., 20.)+fi*9.)); bg = mix(bg, mix(bg, vec3(.19, .235, .27), clamp(tone, 0., 1.)), below); }
  bg = mix(bg, paper, smoothstep(.085, 0., abs(uv.y-uH-.012))*.7);
  float warm, red; warmth(a, warm, red);
  float dens = pow(clamp(1.-l, 0., 1.), 1.3); dens = mix(dens, floor(dens*4. + fbm(px/34.)*.95)/4., mix(.12, .6, smoothstep(.18, .5, dens))); dens *= .9 + .36*(fbm(px/5.)-.5);
  float green = smoothstep(.06, .2, a.g-max(a.r, a.b)); dens = mix(dens, dens*1.35+.16, green);
  vec3 o = mix(paper, vec3(.125, .15, .185), clamp(dens, 0., 1.)*.86);
  o = mix(o, mix(paper, vec3(.71, .52, .22), .8)*(1.-dens*.5), warm*(1.-red)*.92); o = mix(o, mix(paper, vec3(.75, .23, .15), .88)*(1.-dens*.45), red*.92);
  float wv = .8 + 1.5*vn(px/85.); float e = max(edge(w, wv), edge(w, wv*2.4)*smoothstep(.45, .7, vn(px/150.+3.)))*(.5+.75*vn(px/4.5)); o = mix(o, vec3(.065, .075, .095), clamp(e, 0., 1.)*.93);
  return mix(o, bg, smoothstep(11., 38., d)); }

// ── 1. 굵은 유화 붓질: 소용돌이 하늘, 물감 결, 보색 대비
vec3 kuw(vec2 u){ vec2 p = 1.7/res; vec3 best = vec3(0.); float bv = 1e9;
  for (int q = 0; q < 4; q++){ vec2 sg = vec2((q == 0 || q == 2) ? -1. : 1., q < 2 ? -1. : 1.); vec3 m = vec3(0.), m2 = vec3(0.);
    for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++){ vec3 c = Cc(u + vec2(float(i), float(j))*sg*p); m += c; m2 += c*c; }
    m /= 25.; m2 = m2/25. - m*m; float v = m2.r+m2.g+m2.b; if (v < bv){ bv = v; best = m; } } return best; }
float fb3(vec2 p){ return .5*vn(p)+.3*vn(p*2.03+17.)+.2*vn(p*4.1+5.); }
vec2 star(int i){ return vec2(.10+.205*float(i)+.04*sin(float(i)*7.), .70+.22*h1(vec2(float(i), 3.))); }
vec2 fld(vec2 q, float asp, float sky){ float e = .012; float gx = fb3((q+vec2(e,0.))*1.6)-fb3((q-vec2(e,0.))*1.6), gy = fb3((q+vec2(0.,e))*1.6)-fb3((q-vec2(0.,e))*1.6); vec2 v = vec2(-gy, gx)/(length(vec2(gx, gy))+1e-4);
  for (int i = 0; i < 5; i++){ vec2 rr = q - star(i)*vec2(asp, 1.); v = mix(v, normalize(vec2(-rr.y, rr.x)+1e-5), exp(-dot(rr, rr)*55.)*sky); } return normalize(v+1e-5); }
float lic(vec2 q, float fr, float asp, float sky){ float acc = 0.; vec2 p = q; for (int i = 0; i < 7; i++){ p += fld(p, asp, sky)*.007; acc += vn(p*fr); } p = q; for (int i = 0; i < 7; i++){ p -= fld(p, asp, sky)*.007; acc += vn(p*fr); } return clamp((acc/14.-.5)*3.2+.5, 0., 1.); }
vec3 oil(vec2 uv){ float asp = res.x/res.y; vec2 q = uv*vec2(asp, 1.); float d = Dp(uv); float sky = step(150., d); float sk = lic(q, 95., asp, sky), s2 = vn(q*300.);
  vec2 fv = fld(q, asp, sky); vec3 c = kuw(uv + fv*.004*(sk-.5));
  if (sky > .5){ float f = fb3(q*1.6); c = mix(vec3(.07, .16, .52), vec3(.20, .50, .82), smoothstep(.3, .7, f)); c += (sk-.5)*vec3(.20, .34, .40); c = mix(c, vec3(.80, .90, .84), smoothstep(.70, .92, sk)*.5); c = mix(c, vec3(.04, .07, .30), smoothstep(.30, .08, sk)*.5);
    for (int i = 0; i < 5; i++){ float rr = length(q - star(i)*vec2(asp, 1.)); c = mix(c, mix(vec3(.98, .72, .16), vec3(1., .95, .55), sk), smoothstep(.075+.03*h1(vec2(float(i), 8.)), .01, rr)*(.55+.6*sk)); } }
  else { float l0 = lum(c); c = mix(vec3(l0), c, 1.6); c = mix(c*vec3(.72, .80, 1.28), c*vec3(1.13, 1.05, .84), smoothstep(.25, .75, l0)); c *= .80 + .40*sk; }
  c += (s2-.5)*.07; c = mix(c, vec3(.06, .08, .26), edge(uv, 1.7)*.55); return c; }

// ── 2. 청사진 도면: 모눈 위 흰 선, 빗금 음영, 안전색만 주황·노랑
vec3 blueprint(vec2 uv){ vec2 px = uv*res; float d = Dp(uv); vec3 c = Cc(uv), a = Aa(uv); float l = lum(c);
  vec3 o = vec3(.055, .195, .42)*(1.-.12*fbm(px/150.))*(1.-.07*fbm(px/3.));
  float g1 = 1.-smoothstep(0., 1.1, min(mod(px.x, 32.), mod(px.y, 32.))), g2 = 1.-smoothstep(0., 1.5, min(mod(px.x, 160.), mod(px.y, 160.))); o += vec3(.10, .17, .24)*(g1*.3+g2*.55);
  float warm, red; warmth(a, warm, red);
  if (d < 70.){ float sh = 1.-l, k = 1.-smoothstep(30., 70., d); float h1_ = step(.55, fract((px.x+px.y)/7.)), h2_ = step(.55, fract((px.x-px.y)/7.));
    o += vec3(.05, .09, .12)*smoothstep(.5, .85, l)*k; o = mix(o, vec3(.74, .86, .96), h1_*smoothstep(.40, .56, sh)*.34*k); o = mix(o, vec3(.74, .86, .96), h2_*smoothstep(.58, .76, sh)*.34*k);
    o = mix(o, mix(vec3(1., .80, .18), vec3(.99, .50, .15), red)*(.7+.35*l), warm*.9); }
  o = mix(o, vec3(.93, .97, 1.), edge(uv, 1.05)*.95); return o; }

// ── 3. 색연필: 종이결 위 겹친 빗줄, 어두울수록 줄이 겹친다
float hat(vec2 px, float ang, float sp){ vec2 dv = vec2(cos(ang), sin(ang)); float t = dot(px, dv)/sp + vn(px/60.)*1.7; float v = abs(fract(t)-.5)*2.; return smoothstep(.8, .2, v + (vn(vec2(dot(px, vec2(-dv.y, dv.x))/34., floor(t)))-.5)*1.0); }
vec3 pencil(vec2 uv){ vec2 px = uv*res; vec2 w = uv + (vec2(fbm(uv*30.), fbm(uv*30.+4.))-.5)*.0035; float d = Dp(w); vec3 c = Cc(w), a = Aa(w); float l = lum(c);
  vec3 paper = vec3(.972, .958, .925)*(1.-.05*fbm(px/3.5));
  if (d > 150.){ a = mix(vec3(.80, .90, .97), vec3(.50, .72, .93), smoothstep(uH, 1., uv.y)); l = .78; }
  vec3 pc = clamp(mix(vec3(lum(a)), a, 1.45), 0., 1.); float dark = clamp(1.-l, 0., 1.), grain = fbm(px/2.4);
  vec3 o = mix(paper, pc, .24*(.5+grain));
  float m = hat(px, .9, 5.)*smoothstep(.02, .32, dark); m = max(m, hat(px, -.55, 5.)*smoothstep(.34, .62, dark)); m = max(m, hat(px, 1.95, 4.)*smoothstep(.56, .85, dark)); m *= .5+.75*grain;
  o = mix(o, pc*(1.-dark*.42), clamp(m, 0., 1.)*(.62+.38*dark));
  float e = edge(w, 1.15)*(.45+.8*vn(px/3.)); o = mix(o, vec3(.27, .23, .25), clamp(e, 0., 1.)*.8); return o; }

// ── 4. 목판화: 검은 판의 굵은 선과 칼자국, 납작한 색판, 살짝 어긋난 인쇄
vec3 woodcut(vec2 uv){ vec2 px = uv*res; vec2 w = uv + (vec2(fbm(uv*26.), fbm(uv*26.+3.))-.5)*.003; float d = Dp(w); vec3 c = Cc(w); vec3 a = Aa(w + vec2(2.5, -2.)/res); float l = lum(c), la = lum(Aa(w));
  vec3 paper = vec3(.945, .905, .80)*(1.-.07*fbm(px/vec2(320., 13.)))*(1.-.04*fbm(px/2.));
  if (d > 150.){ float band = fbm(vec2(uv.x*3., uv.y*26.)); a = mix(vec3(.50, .74, .76), vec3(.96, .93, .84), step(.56, band)); a = mix(a, vec3(.93, .45, .30), smoothstep(.115, .11, length((uv-vec2(.2, .8))*vec2(res.x/res.y, 1.)))); l = .95; la = .95; }
  vec3 col = floor(a*5.+.5)/5.; col = clamp(mix(vec3(lum(col)), col, 1.3), 0., 1.);
  vec3 o = paper*mix(vec3(1.), col, .92*(.8+.2*step(.22, vn(px/1.6))));
  float sh = 1.-smoothstep(.58, .64, l/(la+.22)); o *= mix(vec3(1.), vec3(.60, .60, .72), sh*step(d, 150.));
  float dark = clamp(1.-l, 0., 1.); float t = px.y/5.5 + vn(px/48.)*1.3 + Nn(w).x*2.2; float v = abs(fract(t)-.5)*2.;
  float k = step(v, smoothstep(.42, .88, dark)*1.2)*step(d, 150.); k = max(k, smoothstep(.80, .86, dark)); k = max(k, edge(w, 2.3));
  k *= .78 + .22*step(.2, vn(px/1.4)); return mix(o, vec3(.085, .075, .095), clamp(k, 0., 1.)*.95); }

// ── 5. 금박 청록산수: 금박 바탕, 군청·녹청 봉우리, 금선, 구름 띠 — 수묵의 화려한 쪽
vec3 grand(vec2 uv){ vec2 px = uv*res; vec2 w = uv + (vec2(fbm(uv*36.), fbm(uv*36.+7.))-.5)*.004; float d = Dp(w); vec3 c = Cc(w), a = Aa(w); float l = lum(c); float asp = res.x/res.y;
  vec2 lf = px/170.; vec2 cell = floor(lf), fr = fract(lf);
  vec3 gold = vec3(.80, .61, .24)*(.86+.22*h1(cell))*(1.-.10*fbm(px/5.)); gold += vec3(.30, .24, .10)*pow(fbm(px/70.+cell*3.), 3.)*1.6; gold *= mix(.80, 1., smoothstep(0., .025, min(fr.x, fr.y)));
  vec3 bg = gold;
  float sd = length((uv-vec2(.80, .80))*vec2(asp, 1.)); bg = mix(bg, vec3(.80, .20, .12), smoothstep(.118, .112, sd)); bg = mix(bg, vec3(1., .88, .5), smoothstep(.006, 0., abs(sd-.115)));
  for (int i = 0; i < 5; i++){ float fi = float(i); float n = fbm(vec2(uv.x*(1.5+fi*.85)+fi*7.3, fi*2.)); float ridge = 1.-abs(2.*n-1.);
    float hgt = uH + (.10 + .66*pow(ridge, 1.6))*(1.-fi*.165) + (fbm(vec2(uv.x*22.+fi*3., 1.))-.5)*.03;
    float below = smoothstep(hgt+.002, hgt-.002, uv.y), t = (hgt-uv.y)/.30;
    vec3 col = mix(vec3(.07, .22, .50), vec3(.10, .47, .40), smoothstep(.05, .55, t + (fbm(uv*vec2(26., 10.)+fi*5.)-.5)*.5));
    col *= .78 + .40*fbm(uv*vec2(110., 26.)+fi*9.); col = mix(col, vec3(.05, .10, .22), smoothstep(.5, .9, fbm(vec2(uv.x*60.+fi*11., uv.y*9.)))*.35);
    col = mix(col, vec3(.95, .90, .76), smoothstep(.55, 1.05, t)); col = mix(col, vec3(1., .84, .42), smoothstep(.007, .001, abs(uv.y-hgt)));
    bg = mix(bg, col, below); }
  for (int k = 0; k < 3; k++){ float fk = float(k); float yc = uH + .10 + fk*.17; float cb = fbm(vec2(uv.x*2.6+fk*9., uv.y*13.+fk*4.)); float m = smoothstep(.50, .54, cb)*smoothstep(.085, .02, abs(uv.y-yc)); float rim = smoothstep(.50, .54, cb)*(1.-smoothstep(.54, .57, cb))*smoothstep(.085, .02, abs(uv.y-yc));
    bg = mix(bg, vec3(.96, .93, .83), m*.92); bg = mix(bg, vec3(.98, .80, .36), rim*.9); }
  vec3 pig = clamp(mix(vec3(lum(a)), a, 1.55), 0., 1.); float gr = smoothstep(.06, .2, a.g-max(a.r, a.b)); pig = mix(pig, vec3(.10, .50, .40), gr*.8);
  float neutral = 1.-smoothstep(.05, .2, max(a.r, max(a.g, a.b))-min(a.r, min(a.g, a.b))); pig = mix(pig, mix(vec3(.93, .90, .80), vec3(.20, .30, .46), 1.-lum(a)), neutral*.75);
  float tone = floor(smoothstep(.15, .85, l)*4.+.5)/4.; vec3 o = pig*mix(.50, 1.08, tone); o *= 1.-.07*fbm(px/4.);
  o = mix(o, vec3(1., .86, .45), smoothstep(.86, .97, l)*.35*(1.-neutral));
  float e = edge(w, 1.3)*(.55+.6*vn(px/4.5)); o = mix(o, vec3(.06, .06, .09), clamp(e, 0., 1.)*.92);
  return mix(o, bg, smoothstep(16., 46., d)); }

void main(){ vec3 col = mode == 0 ? ink(vUv) : mode == 1 ? oil(vUv) : mode == 2 ? blueprint(vUv) : mode == 3 ? pencil(vUv) : mode == 4 ? woodcut(vUv) : grand(vUv); gl_FragColor = vec4(col, 1.); }
