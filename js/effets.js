/* effets.js : effets d'image. Reflet du sol mouillé, rayons du soleil, halos, particules calculées par la carte graphique, lumière du ciel. */
(function () {
  'use strict';
  var DT = window.DT, T = window.THREE, C = DT.Config; if (!T) return;
  var E = DT.Effets = { reflets: true, post: true }, rendu, scene, cam, lune;
  var uT = { value: 0 }, vis = [], hd;

  /* ================= Plein écran ================= */
  var ecranS, ecranC, quad;
  var VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  function passe(fs, un, o) { return new T.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }, o)); }
  function tracer(m, cible) { quad.material = m; rendu.setRenderTarget(cible || null); rendu.render(ecranS, ecranC); }
  function cible(w, h) { return new T.WebGLRenderTarget(w, h, { type: hd ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); }

  E.init = function (r, s, c) {
    rendu = r; scene = s; cam = c; hd = rendu.capabilities.isWebGL2 && !!rendu.extensions.get('EXT_color_buffer_float'); E.possible = rendu.capabilities.isWebGL2;
    ecranS = new T.Scene(); ecranC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; ecranS.add(quad);
    preparerPost(); preparerEau();
  };

  /* ================= Halos (matériaux émissifs) et rayons volumétriques ================= */
  var copie, A, B, R1, R2, mClair, mFlou, mRayon, mFinal, soleilE = new T.Vector2(), v = new T.Vector3(), d = new T.Vector3(), dim = new T.Vector2(), zero = new T.Vector2();
  function preparerPost() {
    mClair = passe('uniform sampler2D t;uniform vec2 px,s;uniform float a;void main(){vec3 c=texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px).rgb;c*=.25;float m=max(c.r,max(c.g,c.b));vec2 q=(u-s)*vec2(a,1.);float r=smoothstep(.6,.95,m)*exp(-dot(q,q)*5.);gl_FragColor=vec4(c*c*smoothstep(.86,1.,m),r);}', { t: { value: null }, px: { value: new T.Vector2() }, s: { value: soleilE }, a: { value: 1 } }, { blending: T.NoBlending });
    mFlou = passe('uniform sampler2D t;uniform vec2 p;void main(){vec4 c=texture2D(t,u)*.227;c+=(texture2D(t,u+p*1.385)+texture2D(t,u-p*1.385))*.316;c+=(texture2D(t,u+p*3.231)+texture2D(t,u-p*3.231))*.0703;gl_FragColor=c;}', { t: { value: null }, p: { value: new T.Vector2() } }, { blending: T.NoBlending });
    mRayon = passe('uniform sampler2D t;uniform vec2 s;uniform float l;void main(){vec2 q=(s-u)*l;float a=0.,w=1.,n=0.;for(int i=0;i<10;i++){a+=texture2D(t,u+q*(float(i)/10.)).a*w;n+=w;w*=.93;}gl_FragColor=vec4(0.,0.,0.,a/n);}', { t: { value: null }, s: { value: soleilE }, l: { value: 0.5 } }, { blending: T.NoBlending });
    mFinal = passe('uniform sampler2D b,r;uniform vec3 c;uniform float h,f;float al(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float y=texture2D(r,u).a;gl_FragColor=vec4(texture2D(b,u).rgb*h+c*y*f+(al(gl_FragCoord.xy)-.5)/255.,1.);}', { b: { value: null }, r: { value: null }, c: { value: new T.Color() }, h: { value: 0.55 }, f: { value: 0 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true });
  }
  function dimensionner() {
    rendu.getDrawingBufferSize(dim); if (copie && copie.image.width === dim.x && copie.image.height === dim.y) return;
    if (copie) [copie, A, B, R1, R2].forEach(function (x) { x.dispose(); });
    copie = new T.FramebufferTexture(dim.x, dim.y, T.RGBAFormat); copie.minFilter = copie.magFilter = T.LinearFilter;
    var w = Math.max(2, dim.x >> 2), h = Math.max(2, dim.y >> 2); A = cible(w, h); B = cible(w, h); R1 = cible(w >> 1 || 1, h >> 1 || 1); R2 = cible(w >> 1 || 1, h >> 1 || 1);
  }
  /* Lit l'image déjà dessinée et ajoute par-dessus les halos et les rayons. */
  E.apres = function (M) {
    if (!E.post || !E.possible) return; dimensionner(); rendu.copyFramebufferToTexture(zero, copie);
    var L = M.soleilPos; v.set(L[0], L[1], L[2]).normalize(); cam.getWorldDirection(d); var face = d.dot(v), f = Math.max(0, Math.min(1, (face - 0.05) * 1.9)) * M.eclat;
    v.multiplyScalar(300).add(cam.position).project(cam); soleilE.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); if (face <= 0.05) soleilE.set(-9, -9);
    mClair.uniforms.t.value = copie; mClair.uniforms.px.value.set(1 / dim.x, 1 / dim.y); mClair.uniforms.a.value = dim.x / dim.y; tracer(mClair, A);
    if (f > 0) { mRayon.uniforms.t.value = A.texture; mRayon.uniforms.l.value = 0.85; tracer(mRayon, R1); mRayon.uniforms.t.value = R1.texture; mRayon.uniforms.l.value = 0.09; tracer(mRayon, R2); }
    for (var i = 0; i < 2; i++) { var k = 1 + i * 1.6; mFlou.uniforms.t.value = A.texture; mFlou.uniforms.p.value.set(k / A.width, 0); tracer(mFlou, B); mFlou.uniforms.t.value = B.texture; mFlou.uniforms.p.value.set(0, k / A.height); tracer(mFlou, A); }
    mFinal.uniforms.b.value = A.texture; mFinal.uniforms.r.value = R2.texture; mFinal.uniforms.c.value.set(M.soleil).convertLinearToSRGB(); mFinal.uniforms.f.value = f * 0.55; tracer(mFinal, null);
  };

  /* ================= Réflexion planaire du sol mouillé ================= */
  var eau, refl, camR = new T.PerspectiveCamera(), mat = new T.Matrix4();
  function preparerEau() {
    var u = { r: { value: null }, m: { value: mat }, n: { value: null }, t: uT, q: { value: 1 }, brume: { value: new T.Color() }, bl: { value: 100 }, pl: { value: 1 } };
    eau = new T.Mesh(new T.PlaneGeometry(84, 84), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3,
      vertexShader: 'varying vec3 w;varying vec4 p;uniform mat4 m;void main(){vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;p=m*a;gl_Position=projectionMatrix*viewMatrix*a;}',
      fragmentShader: 'varying vec3 w;varying vec4 p;uniform sampler2D r,n;uniform float t,q,bl,pl;uniform vec3 brume;float al(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}'
        + 'vec2 goutte(vec2 x){vec2 c=floor(x),f=fract(x)-.5;float h=al(c),k=fract(t*1.3+h);vec2 o=(vec2(al(c+3.),al(c+7.))-.5)*.5;f-=o;float l=length(f);float e=sin((l-k*.42)*62.)*smoothstep(.06,.0,abs(l-k*.42))*(1.-k);return f/(l+.001)*e;}'
        + 'void main(){vec3 e=cameraPosition-w;float D=length(e);e/=D;vec4 b=texture2D(n,w.xz/21.);vec4 g=texture2D(n,w.xz/2.7);float fl=smoothstep(.47,.56,b.r+(g.r-.5)*.12)*q;'
        + 'vec2 o=(g.gb-.5)*mix(.10,.006,fl);if(pl>.5&&D<16.)o+=(goutte(w.xz*2.2)+goutte(w.xz*3.1+5.))*.018*fl*(1.-D/16.);vec2 s=p.xy/p.w+o*min(1.,6./D);'
        + 'vec3 c=texture2D(r,s).rgb;if(fl<.98){float j=.012+.02*g.r;c=mix((c+texture2D(r,s+vec2(0.,j)).rgb+texture2D(r,s+vec2(.004,j*2.2)).rgb+texture2D(r,s-vec2(.003,j)).rgb)*.25,c,fl);}'
        + 'float F=pow(1.-max(0.,e.y),4.);float a=mix(.08+.6*F,.55+.45*F,fl)*mix(.75,1.,g.r);a*=q*(1.-smoothstep(bl*.18,bl*.75,D));'
        + 'c=mix(1.055*pow(max(c,0.),vec3(.41667))-.055,c*12.92,step(c,vec3(.0031308)));gl_FragColor=vec4(c*.94,a);}' }));
    eau.rotation.x = -Math.PI / 2; eau.position.y = 0.02; eau.renderOrder = 1; eau.visible = false; scene.add(eau); lune = eau;
  }
  function masque() { // flaques : bruit doux répétable (r = hauteur, g et b = ondulation)
    var n = 256, c = document.createElement('canvas'), x, dn, i, j, k, P = [], o, h = new Float32Array(n * n); c.width = c.height = n; x = c.getContext('2d'); dn = x.createImageData(n, n);
    var s = 7; function al() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (o = 0; o < 26; o++) { var m = Math.floor(1 + al() * 7) * (al() < 0.5 ? -1 : 1), l = Math.floor(al() * 8); P.push([m, l, al() * 6.3, 1 / (1 + Math.hypot(m, l) * 0.55)]); }
    for (j = 0, k = 0; j < n; j++) for (i = 0; i < n; i++, k++) { var a = 0; for (o = 0; o < 26; o++) a += Math.sin((P[o][0] * i + P[o][1] * j) / n * 6.28318 + P[o][2]) * P[o][3]; h[k] = a; }
    for (k = 0; k < n * n; k++) { var dx = h[(k + 1) % (n * n)] - h[k], dy = h[(k + n) % (n * n)] - h[k]; dn.data[k * 4] = Math.max(0, Math.min(255, 128 + h[k] * 42)); dn.data[k * 4 + 1] = Math.max(0, Math.min(255, 128 + dx * 420)); dn.data[k * 4 + 2] = Math.max(0, Math.min(255, 128 + dy * 420)); dn.data[k * 4 + 3] = 255; }
    x.putImageData(dn, 0, 0); var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  /* Dessine la scène vue depuis sous le sol, avant l'image principale. */
  E.avant = function (caches) {
    var u = eau.material.uniforms, q = monde ? monde.mouille || 0 : 0; eau.visible = !!q && E.reflets; if (!eau.visible) return;
    rendu.getDrawingBufferSize(dim); var k = Math.min(0.5, 640 / dim.x), w = Math.max(2, Math.round(dim.x * k)), h = Math.max(2, Math.round(dim.y * k));
    if (!refl || refl.width !== w || refl.height !== h) { if (refl) refl.dispose(); refl = new T.WebGLRenderTarget(w, h, { type: hd ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); u.r.value = refl.texture; }
    if (!u.n.value) u.n.value = masque();
    cam.getWorldDirection(d); camR.position.set(cam.position.x, -cam.position.y, cam.position.z); v.set(d.x, -d.y, d.z).add(camR.position); camR.up.set(0, 1, 0); camR.lookAt(v); camR.projectionMatrix.copy(cam.projectionMatrix); camR.projectionMatrixInverse.copy(cam.projectionMatrixInverse); camR.near = cam.near; camR.far = cam.far; camR.updateMatrixWorld(true);
    mat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camR.projectionMatrix).multiply(camR.matrixWorldInverse);
    vis.length = 0; caches.concat(eau, nuage).forEach(function (o) { if (o && o.visible) { o.visible = false; vis.push(o); } });
    rendu.setRenderTarget(refl); rendu.clear(); rendu.render(scene, camR); rendu.setRenderTarget(null); vis.forEach(function (o) { o.visible = true; });
    u.q.value = q; u.pl.value = monde.particules === 'pluie' ? 1 : 0; u.brume.value.set(monde.brume); u.bl.value = monde.brumeLoin;
  };

  /* ================= Particules GPU : tout le mouvement est calculé dans le shader ================= */
  var nuage = null, nuages = {}, monde = null;
  function particules(type) {
    if (nuages[type]) return nuages[type];
    var pluie = type === 'pluie', n = pluie ? 1500 : type === 'braises' ? 420 : 700, g = new T.BufferGeometry(), k = pluie ? 2 : 1, a = new Float32Array(n * 3 * k), b = new Float32Array(n * 2 * k), i, j;
    for (i = 0; i < n; i++) { var x = Math.random(), y = Math.random(), z = Math.random(), r = Math.random(); for (j = 0; j < k; j++) { a.set([x, y, z], (i * k + j) * 3); b.set([r, j], (i * k + j) * 2); } }
    g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('q', new T.BufferAttribute(b, 2));
    var un = { t: uT, h: { value: 800 }, c: { value: new T.Color() }, B: { value: new T.Vector3(30, 14, 30) } }, m;
    // La boîte de particules suit la caméra : chaque point revient de l'autre côté quand il en sort
    var tete = 'attribute vec2 q;uniform float t,h;uniform vec3 B;varying float a;void main(){vec3 p=position*B;';
    var boite = 'p=mod(p-cameraPosition,B)-B*.5+cameraPosition;';
    if (pluie) {
      B2(un, 22, 13, 22); m = new T.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
        vertexShader: tete + 'float s=17.+q.x*5.;p+=vec3(t*1.6,-t*s,t*.7);' + boite + 'p-=vec3(1.6,-s,.7)*.024*q.y;vec4 e=viewMatrix*vec4(p,1.);a=smoothstep(.6,2.5,-e.z)*(1.-smoothstep(6.,11.,-e.z))*(p.y>0.?1.:0.);gl_Position=projectionMatrix*e;}',
        fragmentShader: 'varying float a;uniform vec3 c;void main(){gl_FragColor=vec4(c,a*.3);}' }); nuages[type] = new T.LineSegments(g, m);
    } else {
      var br = type === 'braises'; m = new T.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
        vertexShader: tete + (br ? 'p+=vec3(sin(t*.7+q.x*40.)*.8,t*(.5+q.x*.9),cos(t*.6+q.x*31.)*.8);' : 'p+=vec3(t*(.5+q.x)+sin(t*.5+q.x*40.)*.4,sin(t*.6+q.x*60.)*.35,t*.25);') + boite
          + 'vec4 e=viewMatrix*vec4(p,1.);float D=-e.z;a=smoothstep(.5,2.,D)*(1.-smoothstep(9.,14.5,D))*(p.y>0.?1.:0.)' + (br ? '*(.55+.45*sin(t*9.+q.x*90.))' : '*(.35+.65*q.x)') + ';gl_Position=projectionMatrix*e;gl_PointSize=clamp(h*' + (br ? '(.016+q.x*.02)' : '(.010+q.x*.018)') + '/D,1.,14.);}',
        fragmentShader: 'varying float a;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-d);gl_FragColor=vec4(c,a*k*' + (br ? '1.' : '.42') + ');}' }); nuages[type] = new T.Points(g, m);
    }
    nuages[type].frustumCulled = false; nuages[type].renderOrder = 6; return nuages[type];
  }
  function B2(u, x, y, z) { u.B.value.set(x, y, z); }
  E.monde = function (M) {
    monde = M; if (nuage) scene.remove(nuage); nuage = M.particules ? particules(M.particules) : null;
    if (nuage) { scene.add(nuage); nuage.material.uniforms.c.value.set(M.particules === 'pluie' ? '#9fb0cc' : M.particules === 'braises' ? '#ff8a3a' : M.soleil).convertLinearToSRGB(); }
  };
  E.temps = function (t, h) { uT.value = t % 3600; if (nuage) nuage.material.uniforms.h.value = h; };

  /* ================= Éclairage par image : le ciel du monde éclaire et se reflète dans les objets ================= */
  E.lumiereDuCiel = function (tex, M) {
    var s = new T.Scene(), L = M.soleilPos, b = function (c, k) { return new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide, toneMapped: false, fog: false }); };
    s.add(new T.Mesh(new T.SphereGeometry(50, 32, 20), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, toneMapped: false })));
    var so = new T.Mesh(new T.SphereGeometry(2.6, 12, 8), b(M.soleil, 22)); so.position.set(L[0], L[1], L[2]).normalize().multiplyScalar(40); s.add(so);
    var sl = new T.Mesh(new T.CircleGeometry(49, 24), b(M.sol[0], 0.75)); sl.rotation.x = -Math.PI / 2; sl.position.y = -1.5; s.add(sl);
    var p = new T.PMREMGenerator(rendu), r = p.fromScene(s, 0.01).texture; p.dispose(); return r;
  };
})();
