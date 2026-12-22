const onlineVehicles = [0, 1, 0, 1, 0, 2, 2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 10, 0, 0, 0, 11, 12, 0, 8, 1, 1],
  onlineKits = [0, 0, 1, 1, 2, 1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 4, 5, 0, 0, 6, 1, 3, 4],
  venueCode = (value) => (value === 5 ? 5 : value === 4 ? 4 : value === 3 ? 3 : value === 2 ? 2 : value === 1 ? 1 : 0),
  platformLoader = null,
  phoneApp = null,
  { T, mergeGeometries, EffectComposer, RenderPass, ShaderPass, UnrealBloomPass, OutputPass, Reflector } = Engine,
  $ = (id) => document.getElementById(id),
  TAU = Math.PI * 2,
  PI = Math.PI,
  { sin, cos, abs, sqrt, max, min, pow, atan2, floor, hypot } = Math,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  smooth = (a, b, x) => ease((x - a) / (b - a)),
  angle = (a) => atan2(sin(a), cos(a)),
  front = (a) => V(sin(a), 0, cos(a)),
  side = (a) => V(cos(a), 0, -sin(a)),
  up = V(0, 1, 0);
let seed = 7232;
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  ran = (a, b) => mix(a, b, rnd()),
  canvas = $("view"),
  renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: "high-performance",
    alpha: !1,
    antialias: !1,
    preserveDrawingBuffer: !1,
  });
((renderer.toneMapping = T.ACESFilmicToneMapping),
  (renderer.toneMappingExposure = 0.91),
  (renderer.shadowMap.enabled = !0),
  (renderer.shadowMap.type = T.PCFSoftShadowMap),
  (renderer.shadowMap.autoUpdate = !1),
  (renderer.info.autoReset = !1));
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(44, 1, 0.09, 470);
((scene.background = new T.Color(16768953)), (scene.fog = new T.FogExp2(12761004, 46e-4)));
const hdrAvailable =
    !phoneApp ||
    !!(
      renderer.getContext().getExtension("EXT_color_buffer_float") ||
      renderer.getContext().getExtension("EXT_color_buffer_half_float")
    ),
  composer = new EffectComposer(
    renderer,
    hdrAvailable ? void 0 : new T.WebGLRenderTarget(1, 1, { type: T.UnsignedByteType }),
  ),
  bloom = new UnrealBloomPass(new T.Vector2(640, 360), 0.286, 0.41, 1.42);
(composer.addPass(new RenderPass(scene, camera)), composer.addPass(bloom));
const shock = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    hit: { value: 0 },
    dark: { value: 0 },
    pressure: { value: 0 },
    eclipse: { value: 0 },
    flash: { value: 0 },
    focus: { value: new T.Vector2(0.5, 0.5) },
    intro: { value: 0 },
    aspect: { value: 1 },
  },
  vertexShader: `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
varying vec2 vUv;uniform float hit,dark,eclipse,flash,intro,aspect,pressure;uniform vec2 focus;
void main(){vec2 u=vUv,d=u-focus;vec3 c=texture2D(tDiffuse,u).rgb;
 if(hit>.012){vec2 q=hit*d*.00345;
 vec3 ab=vec3(texture2D(tDiffuse,u+q).r,c.g,texture2D(tDiffuse,u-q).b);
 for(int i=1;i<=6;i++)ab+=texture2D(tDiffuse,u-q*float(i)).rgb;
 c=mix(c,ab/7.,min(.64,hit*length(d)*2.1));c.r=mix(c.r,texture2D(tDiffuse,u+q).r,.17); c.b=mix(c.b,texture2D(tDiffuse,u-q).b,.17);}
 float l=dot(c,vec3(.2126,.7152,.0722));float hot=smoothstep(.64,2.1,max(max(c.r,c.g),c.b));
 float dim=dark*(1.-hot);
 if(pressure>.001){
   // 让焰纹和虹膜穿过冷色暗部，保留场地轮廓。
   float fire=smoothstep(.04,.46,c.r-max(c.g,c.b));
   float edge=smoothstep(.07,.63,length((u-.5)*vec2(1.11,1.)));
   c*=1.-pressure*(1.-max(hot,fire))*(.13+.55*edge);
   dim*=1.-pressure*fire;
 }
 c=mix(c,vec3(.37,.48,.66)*l,dim*.9);c*=1.-dim*.52;
 if(eclipse>.001){
   float red=smoothstep(.015,.38,c.r-max(c.g,c.b));
   float mask=eclipse*(1.-max(red,.81*hot));
   float fall=smoothstep(.06,.68,length(u-.5));
   c=mix(c,c*vec3(.60,.56,.76)+l*vec3(.08,.10,.17),mask);
   c*=1.-mask*(.14+.50*fall);
 }
 if(dark>.01){
   vec2 ray=u-.5;float a=atan(ray.y,ray.x);float r=length(ray);
   float cuts=pow(max(0.,sin(91.*a+sin(26.*a)*4.)),17.)+pow(max(0.,cos(143.*a)),32.);
   c+=vec3(.31,.27,.46)*dark*cuts*smoothstep(.25,.67,r)*.8*(1.-pressure);
 }
 vec2 contact=d*vec2(aspect,1.);
 c+=vec3(1.26,.86,.56)*flash*exp(-14.*dot(contact,contact));
 float shade=1.-smoothstep(.016,.29,l);
 c*=mix(vec3(1.038,1.003,.954),vec3(.857,.949,1.116),shade);
 c*=.945+.082*smoothstep(.012,.24,l);
 vec2 p=u-.5;c*=1.-.56*dot(p,p)-.25*intro*(1.-smoothstep(.0,.52,u.x));
 gl_FragColor=vec4(c,1.);}`,
});
(composer.addPass(shock), composer.addPass(new OutputPass()));
const aa = new ShaderPass(Engine.FXAAShader);
composer.addPass(aa);
const U = shock.uniforms,
  mobileRender =
    !!phoneApp ||
    matchMedia("(pointer:coarse)").matches ||
    (navigator.maxTouchPoints > 0 && matchMedia("(hover:none)").matches),
  graphicsKey = "blade.graphics.extreme";
function loadGraphics() {
  if (phoneApp) return phoneApp.selected();
  try {
    const saved = localStorage.getItem(graphicsKey);
    if (["0", "1", "2"].includes(saved)) return Number(saved);
  } catch {}
  return mobileRender ? 1 : 2;
}
const finishQuality = { value: loadGraphics() };
let quality = finishQuality.value,
  W = 0,
  H = 0,
  DPR = 1,
  mirror,
  shadowAge = 1 / 0;
const shadowReceivers = [];
function setShadowQuality() {
  if (!quality)
    scene.traverse((o) => {
      o.receiveShadow && (shadowReceivers.push(o), (o.receiveShadow = !1));
    });
  else if (quality && shadowReceivers.length) {
    for (const o of shadowReceivers) o.receiveShadow = !0;
    shadowReceivers.length = 0;
  }
  shadowAge = 1 / 0;
}
function resize() {
  ((finishQuality.value = quality),
    (W = max(1, innerWidth)),
    (H = max(1, innerHeight)),
    (U.aspect.value = W / H),
    (camera.aspect = W / H),
    camera.updateProjectionMatrix(),
    (DPR =
      min(
        window.devicePixelRatio || 1,
        (phoneApp ? [0.85, 1.35, 1.75] : mobileRender ? [0.75, 1.2, 1.5] : [0.75, 1.2, 2])[quality],
        sqrt(
          (phoneApp ? [4e5, 76e4, 132e4] : mobileRender ? [54e4, 96e4, 192e4] : [8e5, 165e4, 52e5])[quality] / W / H,
        ),
      ) * (phoneApp ? phoneApp.scale(quality) : 1)),
    renderer.setPixelRatio(DPR),
    renderer.setSize(W, H, !1),
    composer.setPixelRatio(DPR),
    composer.setSize(W, H));
  const bloomRatio = (phoneApp ? [0.125, 0.35, 0.5] : [0.25, 0.5, 1])[quality];
  (bloom.setSize(max(1, floor(W * DPR * bloomRatio)), max(1, floor(H * DPR * bloomRatio))),
    setShadowQuality(),
    (bloom.enabled = quality > 0 && hdrAvailable),
    (aa.enabled = quality > 0),
    aa.uniforms.resolution.value.set(1 / (W * DPR), 1 / (H * DPR)),
    mirror &&
      ((mirror.visible = quality == 2 && !isBanked() && !isFalls()),
      mirror.visible && mirror.getRenderTarget().setSize(max(1, floor(W * DPR * 0.4)), max(1, floor(H * DPR * 0.4)))));
}
(resize(), window.addEventListener("resize", resize));
const group = (parent, x = 0, y = 0, z = 0) => {
  let o = new T.Group();
  return (parent.add(o), o.position.set(x, y, z), o);
};
function mesh(p, g, m, x = 0, y = 0, z = 0) {
  let a = new T.Mesh(g, m);
  return (
    p.add(a),
    a.position.set(x, y, z),
    (a.castShadow = a.receiveShadow = !m.transparent && !m.isMeshBasicMaterial),
    a
  );
}
const pitMask = { value: 0 },
  pitAxis = { value: 16 };
function cutForLifts(m, profile = -1) {
  return (
    (m.onBeforeCompile = (shader) => {
      ((shader.uniforms.pitMask = pitMask),
        (shader.uniforms.pitAxis = pitAxis),
        (shader.vertexShader =
          `varying vec2 deckPoint;
` +
          shader.vertexShader.replace(
            "#include <project_vertex>",
            `deckPoint=(modelMatrix*vec4(transformed,1.)).xz;
#include <project_vertex>`,
          )),
        (shader.fragmentShader =
          `varying vec2 deckPoint; uniform float pitMask,pitAxis;
` +
          shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
if(pitMask>0. && length(vec2(deckPoint.x,abs(deckPoint.y)-pitAxis)) < pitMask)discard;`,
          )),
        profile >= 0 && raceFinish.install(shader, profile));
    }),
    (m.customProgramCacheKey = () => "dual-port-v2-" + profile),
    m
  );
}
const basic = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o }),
  std = (color, metalness = 0.5, roughness = 0.42, o = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...o }),
  glow = (c, k = 3) => basic(new T.Color(c).multiplyScalar(k)),
  blend = { transparent: !0, blending: T.AdditiveBlending, depthWrite: !1, side: T.DoubleSide, forceSinglePass: !0 },
  box = (p, m, w, h, d, x, y, z) => mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z),
  cyl = (p, m, r, h, x, y, z, n = 32, r2 = r) => mesh(p, new T.CylinderGeometry(r, r2, h, n), m, x, y, z);
function orb(p, m, w, h, l, x, y, z, n = 24) {
  let o = mesh(p, new T.SphereGeometry(1, n, max(5, n / 2)), m, x, y, z);
  return (o.scale.set(w, h, l), o);
}
function ring(p, m, r, d, x, y, z, n = 64) {
  let o = mesh(p, new T.TorusGeometry(r, d, 7, n), m, x, y, z);
  return ((o.rotation.x = PI / 2), o);
}
function tube(p, m, points, r, segments = 18, n = 7) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => V(...a))), segments, r, n, !1), m);
}
function geo(a, u, i) {
  let g = new T.BufferGeometry();
  return (
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3)),
    g.setAttribute("uv", new T.Float32BufferAttribute(u, 2)),
    i && g.setIndex(i),
    g.computeVertexNormals(),
    g
  );
}
function plaque(p, m, points, depth, y, b = 0.02) {
  let shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
    g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: !!b,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 2,
    });
  return (g.rotateX(-PI / 2), mesh(p, g, m, 0, y, 0));
}
function merge(p) {
  p.updateWorldMatrix(!0, !0);
  let inv = p.matrixWorld.clone().invert(),
    batches = /* @__PURE__ */ new Map();
  (p.traverse((a) => {
    if (!a.isMesh || a.isInstancedMesh) return;
    let g = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry.clone();
    (g.applyMatrix4(inv.clone().multiply(a.matrixWorld)),
      batches.has(a.material) || batches.set(a.material, []),
      batches.get(a.material).push(g));
  }),
    p.clear());
  for (let [m, gs] of batches) {
    let a = mesh(p, mergeGeometries(gs), m);
    for (let g of gs) g.dispose();
  }
  return p;
}
function cv(w, h = w) {
  let c = document.createElement("canvas");
  return ((c.width = w), (c.height = h), c.getContext("2d"));
}
function tex(ctx, color = !0, repeat = 1) {
  let t = new T.CanvasTexture(ctx.canvas);
  return (
    (t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace),
    (t.wrapS = t.wrapT = T.RepeatWrapping),
    t.repeat.set(repeat, repeat),
    (t.anisotropy = phoneApp ? 2 : 4),
    t
  );
}
const solar = V(-0.86, 0.425, -0.5).normalize(),
  key = new T.DirectionalLight(16766622, 3.97);
(scene.add(key, key.target), key.position.copy(solar).multiplyScalar(78), (key.castShadow = !0));
const shadowSize = phoneApp || mobileRender ? 1024 : 4096;
(key.shadow.mapSize.set(shadowSize, shadowSize),
  Object.assign(key.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 0.3, far: 149 }),
  (key.shadow.normalBias = 0.021),
  (key.shadow.bias = -19e-5));
const rim = new T.DirectionalLight(16772825, 1.07),
  fill = new T.HemisphereLight(12836351, 9599092, 0.79);
(scene.add(rim, fill), rim.position.set(3, 2, 6));
function maps(n, style, source, repeat = 1) {
  let a = source || cv(n),
    b = cv(n),
    c = cv(n),
    f = cv(n),
    brush = style === "brush",
    weave = style === "weave";
  (source || ((a.fillStyle = "#fafafa"), a.fillRect(0, 0, n, n)), (f.fillStyle = "#777"), f.fillRect(0, 0, n, n));
  for (let i = 0; i < (brush ? 9200 : 1500); i++) {
    let x = rnd() * n,
      y = rnd() * n,
      len = rnd() * n * 0.12;
    ((f.strokeStyle = "rgba(10,10,10," + rnd() * (brush ? 0.26 : 0.3) + ")"),
      (f.lineWidth = ran(0.25, 1.4)),
      f.beginPath(),
      f.moveTo(x, y),
      f.lineTo(x + len * (brush ? 5 : 1), y + (brush ? 0 : len * ran(-0.58, 0.58))),
      f.stroke());
  }
  let h = f.getImageData(0, 0, n, n).data,
    al = a.getImageData(0, 0, n, n),
    no = b.createImageData(n, n),
    mr = c.createImageData(n, n),
    d = al.data,
    t = no.data,
    s = mr.data;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let i = 4 * (y * n + x),
        noise = rnd() - 0.5,
        k = weave ? ((((x + y) >> 3) ^ ((x - y + n) >> 3)) & 1 ? cos((x + y) * 0.39) : sin((x - y) * 0.39)) : 0,
        scratch = 119 - h[i],
        grain = noise * (source ? 16 : 5) - scratch * 0.42 + k * 41;
      for (let j = 0; j < 3; j++) d[i + j] += grain;
      let dx = h[(i + 4) % h.length] - h[i],
        dy = h[(i + 4 * n) % h.length] - h[i];
      ((t[i] = 128 - dx * 0.65 + noise * 5 + k * 14),
        (t[i + 1] = 128 + dy * 0.8 + noise * 6),
        (t[i + 2] = 254),
        (t[i + 3] = 255),
        (s[i] = 255),
        (s[i + 1] = 178 + noise * 37 + scratch * 1.4 + 17 * sin(x * 0.015) * sin(y * 0.021) + k * 24),
        (s[i + 2] = 231 + noise * 24 - scratch * 0.4),
        (s[i + 3] = 255));
    }
  (a.putImageData(al, 0, 0), b.putImageData(no, 0, 0), c.putImageData(mr, 0, 0));
  let orm = tex(c, !1, repeat);
  return {
    map: tex(a, !0, repeat),
    roughnessMap: orm,
    metalnessMap: orm,
    normalMap: tex(b, !1, repeat),
    normalScale: new T.Vector2(0.64, 0.64),
  };
}
const paintMap = maps(1024, "paint"),
  steelMap = maps(1024, "brush"),
  carbonMap = maps(512, "weave", null, 2),
  paint = (color, rough = 0.32, metal = 0.6) =>
    new T.MeshPhysicalMaterial({
      color,
      metalness: metal,
      roughness: rough,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
      ...paintMap,
    }),
  crimson = paint(12650761),
  ruby = paint(6555409),
  onyx = paint(1841460, 0.56, 0.73),
  violet = paint(5256587, 0.46),
  gold = std(16755509, 0.98, 0.32, steelMap),
  steel = std(13555941, 0.96, 0.39, steelMap),
  gun = std(3489868, 0.86, 0.48, steelMap),
  carbon = std(2435634, 0.48, 0.57, carbonMap),
  rubber = std(1315864, 0.03, 0.96, paintMap),
  ink = std(592916, 0.31, 0.54),
  amber = glow(16733456, 3),
  aqua = glow(4848383, 3.5),
  lens = new T.MeshPhysicalMaterial({
    color: 1196117,
    roughness: 0.11,
    metalness: 0.68,
    clearcoat: 1,
    transparent: !0,
    opacity: 0.89,
    envMapIntensity: 1.6,
  });
function blob() {
  let c = cv(128),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  return (
    g.addColorStop(0, "#fff"),
    g.addColorStop(0.24, "#ffffffab"),
    g.addColorStop(0.67, "#ffffff3d"),
    g.addColorStop(1, "#ffffff00"),
    (c.fillStyle = g),
    c.fillRect(0, 0, 128, 128),
    tex(c)
  );
}
const soft = blob(),
  raceFinish = /* @__PURE__ */ (() => {
    const pads = [];
    function stamp(pressed) {
      if (pads[+pressed]) return pads[+pressed];
      const n = 384,
        count = n * n,
        heights = new Float32Array(count),
        bytes = new Uint8Array(count * 4);
      let seed2 = 132739;
      const noise = () => (seed2 = (Math.imul(seed2, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const k = y * n + x,
            u = (TAU * x) / n,
            v = (TAU * y) / n,
            mottling =
              sin(5 * u + 1.5 * cos(v * 4)) * sin(3 * v + sin(u * 4)) * 0.33 +
              sin(12 * v + sin(8 * u) * 1.6) * sin(12 * u + cos(v * 5)) * 0.16 +
              sin(17 * u + 32 * v + sin(v * 5)) * 0.058,
            grit = noise(),
            grain = 0.42 * grit + 0.25 * noise() + 0.18 * sin(y * TAU * 0.125 + 1.6 * sin(u * 4));
          let h = 0.5 + grain * 0.66 + mottling * 0.19;
          if (pressed) {
            const col = x >> 4,
              row = y >> 4,
              dx = (x % 16) - 7.5,
              dy = (y % 16) - 7.5,
              along = (dx + dy * ((col + row) & 1 ? 1 : -1)) * 0.7071,
              across = abs(dx - dy * ((col + row) & 1 ? 1 : -1)) * 0.7071,
              radius = Math.hypot(max(0, abs(along) - 3.87), across);
            h = 0.4 + 0.32 * (1 - smooth(0.79, 2.8, radius)) + 0.116 * grain + 0.068 * mottling;
          }
          ((heights[k] = h),
            (bytes[k * 4 + 2] = clamp(Math.round(255 * (pressed ? h : 0.5 + grain * 0.85 + mottling * 0.19)), 0, 255)),
            (bytes[k * 4 + 3] = clamp(Math.round(127 + 142 * mottling + 64 * grit), 0, 255)));
        }
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const k = y * n + x,
            dx = heights[y * n + ((x + n - 1) % n)] - heights[y * n + ((x + 1) % n)],
            dz = heights[((y + n - 1) % n) * n + x] - heights[((y + 1) % n) * n + x];
          ((bytes[k * 4] = clamp(Math.round(128 + dx * 159), 0, 255)),
            (bytes[k * 4 + 1] = clamp(Math.round(128 + dz * 159), 0, 255)));
        }
      const t = new T.DataTexture(bytes, n, n, T.RGBAFormat);
      return (
        (t.wrapS = t.wrapT = T.RepeatWrapping),
        (t.generateMipmaps = !0),
        (t.minFilter = T.LinearMipmapLinearFilter),
        (t.magFilter = T.LinearFilter),
        (t.anisotropy = min(renderer.capabilities.getMaxAnisotropy(), mobileRender ? 3 : 8)),
        (t.needsUpdate = !0),
        (pads[+pressed] = t)
      );
    }
    const profiles = [
        [4.8, 0.118, 0.66, 0.24],
        [5.4, 0.094, 0.43, 0.57],
        [4.9, 0.195, 0.88, 0.015],
        [5.1, 0.078, 0.39, 0.43],
        [6.3, 0.194, 0.86, 0.025],
        [3.17, 0.204, 0.555, 0.43],
      ],
      detail = `
    vec2 rfP=deckPoint;
    float rfRadius=length(rfP);
    float rfPixel=max(length(dFdx(rfP)),length(dFdy(rfP)));
    float rfHQ=step(1.5,raceQuality);
    float rfQ=raceQuality<.5?.35:mix(.70,1.,rfHQ);
    #if TRACK_STYLE == 5
      vec4 rfGrit=texture2D(raceGrain,rfP*vec2(1.,1.26)/raceSpec.x);
    #else
      vec4 rfGrit=texture2D(raceGrain,rfP/raceSpec.x);
    #endif
    vec4 rfCloud=texture2D(raceWear,mat2(.64,-.768,.768,.64)*rfP*.038);
    float rfVar=rfCloud.a-.5;
    float rfNear=1.-smoothstep(.04,.19,rfPixel);
    float rfAbrade=rfGrit.b-.5;
    float rfWear=rfVar*.67+rfGrit.a-.5;
    vec2 rfSlopes=rfGrit.rg*2.-1.;
    float rfGloss=0.;
    float rfTint=1.;
    #if TRACK_STYLE == 5
      rfAbrade=rfGrit.b-.56;
      float rfEdge=smoothstep(60.,82.,rfRadius);
      float rfRing=length(rfP*vec2(1.,.94));
      float rfRace=smoothstep(3.,15.,rfRing)*(1.-smoothstep(29.,41.,rfRing));
      // 灯阵朝向跑道，边线靠墙的一带落在檐影里。
      vec2 rfLamp=rfP/68.;
      float rfThrow=exp(-dot(rfLamp,rfLamp)*1.95);
      float rfSlant=rfP.x+.23*rfP.y;
      float rfPool=pow(.5+.5*cos(.098*rfSlant+.6*sin(.05*rfP.y)),4.);
      // 天窗光在外围弯道分成八个照明区。金翼中央保持明亮，缩小时柔化切边。
      vec2 rfUnit=rfP/max(1.,rfRadius);
      vec2 rfTwice=vec2(rfUnit.x*rfUnit.x-rfUnit.y*rfUnit.y,2.*rfUnit.x*rfUnit.y);
      float rfFour=rfTwice.x*rfTwice.x-rfTwice.y*rfTwice.y;
      float rfPetals=rfFour*rfFour;
      float rfShade=smoothstep(46.+9.*rfPetals,69.+7.*rfPetals,rfRadius);
      float rfSide=abs(rfP.y);
      float rfWell=abs(length(vec2(rfP.x,rfSide-9.4))-4.68);
      float rfPad=1.-smoothstep(.03,1.12,rfWell);
      rfTint=(.86+rfThrow*.125+rfPool*.063-rfEdge*.195)*(1.-.32*rfShade-.32*rfPad);
      rfGloss=.052*rfRace+.075*rfPad+.034*rfPool;
      if(raceQuality>1.5){
        vec4 rfBrush=texture2D(raceWear,rfP*vec2(.046,.78));
        float rfHone=rfBrush.b-.5;
        rfGloss+=.084*rfHone*rfNear;
        rfTint+=.109*rfHone*rfNear;
        rfSlopes+=.17*(rfBrush.rg-.5);
      }
      diffuseColor.rgb*=mix(vec3(.63,.78,.99),vec3(1.09,.915,.84),clamp(.61+rfSlant*.008,0.,1.));
      diffuseColor.rgb*=1.+rfQ*(rfAbrade*.133*rfNear+rfVar*.18);
    #elif TRACK_STYLE == 3
      float rfWet=smoothstep(-.16,.21,rfVar+rfGrit.a*.23-.12);
      rfTint=(1.-.24*rfWet)*(1.-.22*smoothstep(33.,50.,rfRadius));
      rfGloss=.185*rfWet;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.96,1.1),rfWet);
    #elif TRACK_STYLE == 1
      float rfBrush=texture2D(raceWear,rfP*vec2(.034,.48)).b-.5;
      float rfRoll=rfBrush*.62+rfAbrade*.23;
      float rfRaceBand=smoothstep(5.,11.,rfRadius)*(1.-smoothstep(21.,27.,rfRadius));
      rfTint=(.94+rfRoll*.46*rfQ+rfRaceBand*.08)*(1.-.23*smoothstep(36.,46.,rfRadius));
      rfGloss=.08*rfRoll+.058*rfRaceBand;
      diffuseColor.rgb*=vec3(.93,.99,1.035);
    #elif TRACK_STYLE == 2 || TRACK_STYLE == 4
      // 土场的展宽砂带压实后较暗，外圈扬尘偏亮，近墙的坡脚则受看台遮蔽。
      #if TRACK_STYLE == 2
        float rfLap=rfRadius/42.;
      #else
        float rfLap=rfRadius/80.;
      #endif
      float rfPath=rfLap+.026*rfVar+.016*sin(rfP.x*.33+rfP.y*.17);
      float rfPacked=smoothstep(.28,.34,rfPath)*(1.-smoothstep(.52,.61,rfPath));
      float rfGranule=rfAbrade*.31+rfVar*.32;
      rfTint=(1.+rfQ*rfGranule-.11*rfPacked+.078*smoothstep(.6,.77,rfPath))*(1.-.32*smoothstep(.78,1.03,rfLap));
      rfGloss=.062*rfVar+.062*rfPacked;
      diffuseColor.rgb*=mix(vec3(1.,.94,.91),vec3(.83,.91,1.),smoothstep(.67,.99,rfLap));
    #else
      float rfCanopy=smoothstep(24.,40.,rfRadius);
      rfTint=(1.+rfVar*.30-.23*rfCanopy)*(.98+.065*sin(.19*rfP.y-.085*rfP.x));
      diffuseColor.rgb*=mix(vec3(1.04,.99,.92),vec3(.80,.9,1.05),rfCanopy);
      rfGloss=.049*rfVar;
    #endif
    if(raceQuality>1.5){
      vec4 rfFine=texture2D(raceWear,rfP*.665);
      rfSlopes+=(rfFine.rg*2.-1.)*.29;
      rfTint+=.16*(rfFine.b-.5);
    }
    diffuseColor.rgb*=max(.22,rfTint*(1.+rfQ*(.24*rfAbrade*rfNear+.144*rfWear)));
  `;
    function install(shader, id) {
      ((shader.uniforms.raceQuality = finishQuality),
        (shader.uniforms.raceSpec = { value: new T.Vector4(...profiles[id]) }),
        (shader.uniforms.raceWear = { value: stamp(!1) }),
        (shader.uniforms.raceGrain = { value: stamp(id === 5) }),
        (shader.fragmentShader =
          "#define TRACK_STYLE " +
          id +
          `
uniform sampler2D raceWear,raceGrain; uniform vec4 raceSpec; uniform float raceQuality;
` +
          shader.fragmentShader
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
` + detail,
            )
            .replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
      roughnessFactor=clamp(mix(roughnessFactor,raceSpec.z,.75)+rfQ*(rfWear*.29-.095*rfAbrade)-rfGloss,.22,.985);`,
            )
            .replace(
              "#include <metalnessmap_fragment>",
              `#include <metalnessmap_fragment>
      metalnessFactor=clamp(mix(metalnessFactor,raceSpec.w,.83)+rfAbrade*.033,0.,.91);`,
            )
            .replace(
              "#include <normal_fragment_maps>",
              `#include <normal_fragment_maps>
      vec3 rfTilt=mat3(viewMatrix)*vec3(rfSlopes.x,0.,rfSlopes.y);
      normal=normalize(normal+rfTilt*(raceSpec.y*rfQ*rfNear));`,
            )),
        (id === 1 || id === 3) &&
          (shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
      // 灯桥与瀑布天光的展宽高光。世界反射方向决定光带位置，磨耗和水迹决定宽窄。
      if(raceQuality>.5){
        vec3 rfView=normalize(vViewPosition);
        vec3 rfRef=inverseTransformDirection(reflect(-rfView,normal),viewMatrix);
        float rfFres=pow(clamp(1.-dot(normal,rfView),0.,1.),2.);
        vec2 rfProj=rfP+rfRef.xz*17./max(.14,rfRef.y);
        #if TRACK_STYLE == 1
          float rfLight=exp(-abs(length(rfProj)-61.)*.105);
          float rfBeam=rfLight*(.69+.31*cos(rfProj.x*.46+rfProj.y*.21));
          outgoingLight+=rfQ*vec3(.42,.79,1.)*rfBeam*(.03+.156*rfFres);
        #else
          float rfHaze=exp(-abs(length(rfProj)-68.)*.084);
          outgoingLight+=rfQ*vec3(.44,.91,1.)*rfHaze*rfWet*(.058+.26*rfFres);
        #endif
      }
      #include <opaque_fragment>`,
          )),
        id === 5 &&
          (shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
      // 低角度掠过时看到条形顶灯的散射，不另外渲染一次整场倒影。
      vec3 rfR=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec2 rfTop=rfP+rfR.xz*34./max(.23,rfR.y);
      float rfSpot=exp(-abs(length(rfTop)-89.)*.068)*smoothstep(.13,.46,rfR.y);
      float rfRimLight=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      // 用反射向量找到虚拟灯带的方位；仅高画质分辨具体灯组。
      float rfStrip=1.;
      if(raceQuality>1.5){
        vec2 dir=rfTop/max(1.,length(rfTop));
        vec2 two=vec2(dir.x*dir.x-dir.y*dir.y,2.*dir.x*dir.y);
        float four=two.x*two.x-two.y*two.y;
        float eight=2.*four*four-1.;
        float lamps=1.-smoothstep(.08,.39,abs(eight-.24));
        rfStrip=.5+.95*lamps;
      }
      outgoingLight+=vec3(.76,.85,1.)*rfSpot*rfStrip*rfQ*(.047+rfRimLight*.127);
      outgoingLight+=vec3(1.,.54,.23)*rfQ*rfPad*(.023+.06*rfRimLight);
      #include <opaque_fragment>`,
          )));
    }
    return { install, grain: () => stamp(!1) };
  })(),
  vehicleId = (c) => c.s.vehicle ?? c.id,
  duelTitle = () =>
    spec.some((s) => s.vehicle >= 3)
      ? "绝招对决"
      : spec.every((s) => s.vehicle === 2)
        ? "双翼争锋"
        : spec.some((s) => s.vehicle === 2)
          ? "风焰交锋"
          : "双焰交锋",
  localSeat = () => 0,
  COURSES = [
    { radius: 40, grid: 16 },
    // 雾岭平场
    { radius: 46, grid: 18.5 },
    // 钢城两圈升板的中线
    { radius: 42, grid: 17.5 },
    // 赤砂平地，整座井位于起坡线内
    { radius: 50, grid: 16 },
    // 保留飞瀑场原有发车圈
    { radius: 80, grid: 20, pit: 9.4, teams: !0 },
    // 职业赛，井心与发车圈分开
    { radius: 80, grid: 9.4, teams: !0, lanes: [10.4, -10.4], teamLine: 19.8 },
    // 金翼场，单挑保留井位，团战沿中线向左右两条对称车道退让
  ],
  BASE_RADIUS = COURSES[0].radius,
  FALLS_RADIUS = COURSES[3].radius;
let R = BASE_RADIUS,
  GRID = COURSES[0].grid;
const FLOOR = -4.25,
  ULT_RANGE = 34,
  formats = {
    squad: { name: "双人团战 · 测试", goal: "搭档一名 AI，淘汰两名对手。F 换敌，E 对准。" },
    duel: { name: "正式对决", goal: "三局两胜。击翻、击破、迫使对方耗尽能源停驶或将其撞下台。" },
    ring: { name: "擂台赛", goal: "单局出界赛。把对手撞下擂台，落地即胜。" },
    hp: { name: "激斗赛", goal: "护栏升起。击翻、击破或迫使对手耗尽能源停驶。" },
    practice: { name: "练习场", goal: "P 机动训练　T 贴边反击　X 正面对顶　M 卸力" },
    dungeon: { name: "无尽试炼", goal: "无尽挑战：每层随机词条，每 5 层 BOSS。" },
  },
  levelNames = ["初遇", "标准", "劲敌"];
function blankSeries() {
  return { wins: [0, 0], rounds: [], done: !1 };
}
let series = blankSeries();
const openArena = () => mode !== "hp",
  ringOnly = () => mode === "ring" || (mode === "practice" && drill !== "rescue"),
  inSeries = () => mode === "duel" && !demo,
  energyReading = (cell) => (cell < ENERGY.enhanced + 1 ? Math.floor(cell * 10) / 10 : Math.round(cell));
function roundRecord(winner, label) {
  const record = {
    winner,
    label,
    time: Math.ceil(config.seconds - clock),
    cars: cars.map((c) => ({
      hp: Math.ceil(c.hp),
      cell: energyReading(c.cell),
      turns: c.rimWins,
      slips: c.slips,
      padHits: c.padHits,
      damage: Math.round(c.damage),
      meets: c.meets,
      attacks: c.landings,
      casts: c.casts,
      speed: Math.round(c.peak * 3.6),
    })),
  };
  return (
    inSeries() &&
      (series.rounds.push(record),
      winner >= 0 && ++series.wins[winner],
      (series.done = series.wins.some((n) => n >= 2))),
    record
  );
}
function freshCarStats() {
  return {
    ...driverState(),
    vault: 0,
    prevVault: 0,
    flightV: 0,
    touchDown: 0,
    jumps: 0,
    padHits: 0,
    padCycle: -1,
    padMask: 0,
    padLean: 0,
    padKick: 0,
    damage: 0,
    meets: 0,
    landings: 0,
    casts: 0,
    peak: 0,
    cell: 100,
    stalled: 0,
    rim: null,
    rimCD: 0,
    riposte: 0,
    rimChances: 0,
    rimWins: 0,
    brakeSaves: 0,
    slips: 0,
    driftTime: 0,
    grip: 0,
    balance: 100,
    unsettled: 0,
    overturned: !1,
    steerHold: 0,
    tapBuffer: 0,
    faceTime: 0,
    lockout: 0,
    meetTime: 0,
    meetResult: null,
    aimError: 0,
    returnTime: 0,
    pullCD: 0,
    saved: !1,
    worn: !1,
    tip: null,
    targetCharge: 0,
    recover: 0,
    commitment: 0,
  };
}
function wallRadius(c) {
  const len = c.p.length();
  if (len < R - 4) return R;
  const dir = front(c.a).dot(c.p) / len,
    s = c.s;
  return R - max(s.blade + s.hub * dir, s.bodyR + s.bodyZ * dir, s.guardR + s.guardZ * dir);
}
let venueId = 0,
  liftTick = 0;
const venueNames = ["雾岭擂台", "钢城升板场", "赤砂回旋场", "黑灼飞瀑场", "红土铁桩场", "金翼回环场"],
  isPetal = () => venueId === 5,
  largeCourse = () => !!COURSES[venueId]?.teams,
  isCrown = () => venueId === 4,
  pitGrid = () => COURSES[venueId].pit ?? GRID,
  isFalls = () => venueId === 3;
function selectCourse(id) {
  ((venueId = COURSES[id] ? id : 0), (R = COURSES[venueId].radius), (GRID = COURSES[venueId].grid));
}
const LIFT = { period: 624, warn: 180, rise: 372, high: 400, lower: 592, height: 0.31, safe: 30 / 3.6 },
  PRESS_INNER = 9.4,
  PRESS_OUTER = 2 * COURSES[1].grid - PRESS_INNER,
  padsOnDeck = [];
for (let bank = 0; bank < 2; bank++)
  for (let outer = 0; outer < 2; outer++)
    for (const sign of [-1, 1]) {
      const alongX = bank === outer,
        r = (outer ? PRESS_OUTER : PRESS_INNER) * sign;
      padsOnDeck.push({
        bank,
        x: alongX ? 0 : r,
        z: alongX ? r : 0,
        hx: alongX ? 4.6 : 1.65,
        hz: alongX ? 1.65 : 4.6,
        alongX,
      });
    }
const tireAxes = [
  [
    [-0.982, 2.027],
    [0.982, 2.027],
    [-0.888, -1.836],
    [0.888, -1.836],
  ],
  [
    [-0.87, 0.935],
    [0.87, 0.935],
    [-0.887, -1.783],
    [0.887, -1.783],
  ],
];
((tireAxes[2] = tireAxes[0]),
  (tireAxes[3] = [
    [-0.9314, 1.4941],
    [0.9242, 1.4941],
    [-0.9049, -1.2232],
    [0.9049, -1.2232],
  ]),
  (tireAxes[4] = [
    [-0.9769, 2.1317],
    [0.9769, 2.1317],
    [-0.8869, -0.4842],
    [0.8869, -0.4842],
  ]),
  (tireAxes[5] = tireAxes[0]),
  (tireAxes[6] = [
    [-1.25, 1.924],
    [1.25, 1.924],
    [-1.294, -1.658],
    [1.294, -1.658],
  ]),
  (tireAxes[7] = [
    [-1.28, 1.82],
    [1.28, 1.82],
    [-1.31, -1.27],
    [1.31, -1.27],
  ]),
  (tireAxes[8] = tireAxes[9] = tireAxes[7]),
  (tireAxes[10] = [
    [-1.3622, 1.694],
    [1.3622, 1.694],
    [-1.6871, -2.0537],
    [1.6871, -2.0537],
  ]),
  (tireAxes[11] = tireAxes[12] = tireAxes[7]));
const hasLifts = () => venueId === 1 && !demo && !drill;
function liftState(tick = liftTick) {
  const cycle = floor(tick / LIFT.period),
    t = tick % LIFT.period,
    height = LIFT.height * smooth(LIFT.rise, LIFT.high, t) * (1 - smooth(LIFT.lower, LIFT.period, t));
  return {
    cycle,
    t,
    bank: cycle % 2,
    height,
    warning: t >= LIFT.warn && t < LIFT.rise,
    raised: t >= LIFT.rise && t < LIFT.lower,
  };
}
function advanceLifts() {
  if (!hasLifts() || cin || exchange || peril) return;
  liftTick++;
  const at = liftTick % LIFT.period;
  ((at === LIFT.warn || at === LIFT.rise - 60) && sound.note(580, 880, 0.19, 0.086, "sine"),
    at === LIFT.rise && (sound.sample("slide", 0.17, 0.68), sound.note(112, 47, 0.31, 0.19, "triangle")));
}
function padContact(surface, x, z) {
  const gap = min(surface.hx - abs(x - surface.x), surface.hz - abs(z - surface.z));
  return smooth(-0.17, 0.18, gap);
}
function crossLift(c) {
  if (!hasLifts() || cin || c.falling || c.rim || c.air || c.tip || c.dead) return;
  const phase = liftState();
  if (!phase.raised || phase.height < 0.095) return;
  const sx = sin(c.a),
    cz = cos(c.a);
  for (let i = phase.bank * 4; i < phase.bank * 4 + 4; i++) {
    const plate = padsOnDeck[i];
    if (abs(c.p.x - plate.x) > plate.hx + 2.6 || abs(c.p.z - plate.z) > plate.hz + 2.6) continue;
    let left = 0,
      right = 0;
    for (const [x, z] of tireAxes[vehicleId(c)]) {
      const w = padContact(plate, c.p.x + x * cz + z * sx, c.p.z - x * sx + z * cz);
      x < 0 ? (left = max(left, w)) : (right = max(right, w));
    }
    if (max(left, right) < 0.5) continue;
    const mask = 1 << (i % 4);
    if (
      (c.padCycle !== phase.cycle && ((c.padCycle = phase.cycle), (c.padMask = 0)),
      c.padMask & mask || c.speed <= LIFT.safe)
    )
      continue;
    c.padMask |= mask;
    const sideLoad = right - left,
      force = 0.34 + 0.66 * smooth(LIFT.safe, 26, c.speed),
      loss = force * (15 + 18 * abs(sideLoad));
    ((c.balance = max(0, c.balance - loss)),
      (c.unsettled = max(c.unsettled, 0.58)),
      c.v.multiplyScalar(1 - force * 0.115),
      (c.speed = c.v.length()),
      (c.omega += sideLoad * force * 1.48 * (c.v.dot(front(c.a)) < 0 ? -1 : 1)),
      (c.padKick = force),
      (c.padLean = sideLoad),
      c.padHits++);
    const point = c.p.clone().setY(0.33);
    ((point.x = clamp(point.x, plate.x - plate.hx, plate.x + plate.hx)),
      (point.z = clamp(point.z, plate.z - plate.hz, plate.z + plate.hz)),
      burst(point, 15, 16757823, 0.61),
      sound.sample("clink", 0.27, 0.8),
      driverHint(c, "压板晃动　平衡 −" + Math.round(loss), 0.72));
    return;
  }
}
function detour(c, range) {
  if (!hasLifts() || config.level === 0 || range < 11 || c.p.length() > 27 || c.hold || c.commitment > 0) return !1;
  const phase = liftState();
  if (!phase.warning && !phase.raised) return !1;
  const path = c.target.clone().sub(c.p).normalize(),
    reach = min(range, 12),
    eta = reach / max(9, c.speed);
  if (phase.t + eta * 120 < LIFT.rise) return !1;
  for (const plate of padsOnDeck) {
    if (plate.bank !== phase.bank) continue;
    const dx = plate.x - c.p.x,
      dz = plate.z - c.p.z,
      along = dx * path.x + dz * path.z;
    if (along < 2 || along > reach) continue;
    const off = dx * path.z - dz * path.x,
      half = abs(path.z) * plate.hx + abs(path.x) * plate.hz;
    if (abs(off) > half + 1) continue;
    const sideStep = (off >= 0 ? -1 : 1) * (half + 2.1);
    return (c.target.set(plate.x + path.z * sideStep, 0, plate.z - path.x * sideStep), (c.strategy = "detour"), !0);
  }
  return !1;
}
const PYLON = { period: 1080, step: 360, rise: 180, up: 235, down: 590, end: 654, r: 1.92, h: 6.45 },
  pylons = [];
for (const [bank, x, z] of [
  [0, 13.8, 13.8],
  [1, 31, 21],
  [2, 21, 31],
])
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pylons.push({ bank, x: x * sx, z: z * sz });
const hasPylons = () => isCrown() && !demo && !drill;
function postPhase(bank, tick = liftTick) {
  const k = PYLON,
    age = tick - 240 - bank * k.step;
  if (age < 0) return { t: -1, height: 0, warning: !1 };
  const t = age % k.period;
  return { t, warning: t < k.rise, height: k.h * smooth(k.rise, k.up, t) * (1 - smooth(k.down, k.end, t)) };
}
function advancePylons() {
  if (!(!hasPylons() || cin || (mode !== "squad" && (exchange || peril || clinch > 0)))) {
    ++liftTick;
    for (let i = 0; i < 3; i++) {
      const { t } = postPhase(i);
      ((t === 0 || t === PYLON.rise - 54) && sound.note(480, 790, 0.22, 0.065, "sine"),
        t === PYLON.rise && (sound.sample("slide", 0.18, 0.58), sound.note(97, 36, 0.47, 0.17, "triangle")));
    }
  }
}
function resolvePylons(c) {
  if (!hasPylons() || c.falling || c.rim || c.dead || cin) return;
  let bank = -1,
    top = 0;
  for (const p of pylons) {
    const dx = c.p.x - p.x,
      dz = c.p.z - p.z;
    if (
      abs(dx) > 5.5 ||
      abs(dz) > 5.5 ||
      (bank !== p.bank && ((bank = p.bank), (top = postPhase(bank).height)), top < 0.2 || top < bankAbove(c) + 0.18)
    )
      continue;
    const d = hypot(dx, dz),
      nx = d > 1e-5 ? dx / d : 0,
      nz = d > 1e-5 ? dz / d : c.id ? 1 : -1,
      limit = PYLON.r + 1.53 + 1.07 * abs(sin(c.a) * nx + cos(c.a) * nz);
    if (d >= limit) continue;
    const impact = max(0, -(c.v.x * nx + c.v.z * nz)),
      rising = limit - d > 0.45 && top < 1.1;
    ((c.p.x = p.x + nx * (limit + 5e-3)), (c.p.z = p.z + nz * (limit + 5e-3)));
    const speed = impact * (impact < 3 ? 1 : 1.34) + (rising ? 4.1 : 0);
    if (((c.v.x += nx * speed), (c.v.z += nz * speed), (c.speed = c.v.length()), impact < 3 && !rising && !c.ult))
      continue;
    const wasUlt = c.ult > 0;
    if (((c.drive = c.boost = c.ult = c.hold = 0), (c.enhanced = !1), c.postUntil > liftTick)) continue;
    c.postUntil = liftTick + 42;
    const force = clamp(impact / 23, 0.19, 1);
    ((c.balance = max(0, c.balance - (rising ? 13 : 22 * force))),
      (c.unsettled = max(c.unsettled, 0.38)),
      (c.stun = max(c.stun, 0.06 + 0.16 * force)));
    const hit = c.p.clone().set(p.x + PYLON.r * nx, min(top, 0.86), p.z + PYLON.r * nz);
    (burst(hit, 9 + floor(force * 20), 16756297, 0.86),
      sound.sample("clink", 0.16 + 0.23 * force, 0.78),
      driverHint(c, wasUlt ? "撞桩　·　绝招中断" : rising ? "铁桩升起　·　避开黄灯" : "撞桩　·　失衡", 0.67));
  }
}
function routePylons(c, range) {
  if (!hasPylons() || c.ult || c.rim || range < 8 || c.vault) return !1;
  const path = c.target.clone().sub(c.p).normalize();
  let near = min(24, range),
    best = null;
  for (const p of pylons) {
    const dx = p.x - c.p.x,
      dz = p.z - c.p.z,
      along = dx * path.x + dz * path.z,
      off = dx * path.z - dz * path.x;
    if (along < 0.05 || along > near || abs(off) > 5.25) continue;
    const phase = postPhase(p.bank);
    if (
      (!phase.height && !phase.warning) ||
      (phase.warning && phase.t + (120 * along) / max(c.speed, 8) < PYLON.rise - 14)
    )
      continue;
    const s = off >= 0 ? -7.7 : 7.7;
    ((best = { x: p.x + path.z * s, z: p.z - path.x * s }), (near = along));
  }
  return best ? (c.target.set(best.x, 0, best.z), (c.strategy = "detour"), !0) : !1;
}
const BOWL = {
    base: 24,
    wall: 4.8,
    shoulder: 15.8,
    half: 6.5,
    length: 8.4,
    rise: 1.94,
    lip: 3.4,
    takeoff: 50 / 3.6,
    gravity: 30,
    clearance: 1.45,
  },
  isBowl = () => venueId === 2,
  isBanked = () => isBowl() || largeCourse(),
  CROWN = { radius: COURSES[4].radius, base: 57, wall: 8, shoulder: 42, half: 7, length: 9.6, rise: 2.4 };
function petalHeight(x, z) {
  const u = abs(x),
    v = abs(z),
    r = hypot(u, v),
    edge = 4.25 * smooth(58, 80, r),
    shoulder = 6.6 * smooth(16, 54, u) * smooth(78, 55, r) * smooth(39, 9, v),
    wing = 2.7 * smooth(24, 42, v) * smooth(75, 50, r) * smooth(36, 7, u);
  return edge + shoulder + wing;
}
function trackHeight(x, z) {
  if (isPetal()) return petalHeight(x, z);
  if (isCrown()) {
    const k2 = CROWN,
      r2 = hypot(x, z);
    if (r2 > k2.base) return k2.wall * clamp((r2 - k2.base) / (k2.radius - k2.base)) ** 2;
    const radial = max(abs(x), abs(z)),
      side2 = min(abs(x), abs(z));
    return k2.rise * smooth(k2.length, BOWL.lip, abs(radial - k2.shoulder)) * smooth(k2.half, 3, side2);
  }
  const k = BOWL,
    r = hypot(x, z);
  if (r > k.base) return k.wall * clamp((r - k.base) / (COURSES[2].radius - k.base)) ** 2;
  const dx = abs(abs(x) - k.shoulder);
  return dx >= k.half || abs(z) >= k.length ? 0 : k.rise * smooth(k.half, 2.4, dx) * smooth(k.length, 0.65, abs(z));
}
function bankGradient(x, z) {
  const r = hypot(x, z),
    k = BOWL;
  if (!largeCourse() && r > k.base) {
    const f = (2 * k.wall * clamp((r - k.base) / (COURSES[2].radius - k.base))) / (COURSES[2].radius - k.base) / r;
    return [x * f, z * f];
  }
  return [
    (trackHeight(x + 0.1, z) - trackHeight(x - 0.1, z)) * 5,
    (trackHeight(x, z + 0.1) - trackHeight(x, z - 0.1)) * 5,
  ];
}
function groundY(p) {
  return isBanked() ? trackHeight(p.x, p.z) : 0;
}
function vaultClear(c) {
  return c.vault > 0 ? max(0, c.vault - groundY(c.p)) : 0;
}
function bankAbove(c) {
  return c.falling ? 0 : max(groundY(c.p), c.vault || 0);
}
function differentLevels() {
  return (
    isBanked() &&
    (A.vault || B.vault) &&
    abs(bankAbove(A) - bankAbove(B)) >= BOWL.clearance &&
    max(vaultClear(A), vaultClear(B)) > 0.7
  );
}
function descend(c, dt) {
  if (c.falling || c.rim || c.vault || c.ult || c.air || !c.cell || (drill && drill !== "jump") || demo) return;
  const { x, z } = c.p,
    d = hypot(x, z);
  if (!largeCourse() && d <= BOWL.base && (abs(z) > BOWL.length || abs(abs(x) - BOWL.shoulder) >= BOWL.half)) return;
  const [gx, gz] = bankGradient(x, z),
    f = (dt * 22) / (1 + gx * gx + gz * gz);
  ((c.v.x -= gx * f), (c.v.z -= gz * f));
}
function jumpStep(c, dt) {
  if (isPetal()) return;
  const k = BOWL;
  if (((c.touchDown = max(0, c.touchDown - dt)), c.vault > 0)) {
    ((c.vault += dt * (c.flightV - 0.5 * k.gravity * dt)), (c.flightV -= k.gravity * dt));
    const y = groundY(c.p);
    if (c.vault <= y) {
      ((c.vault = 0), (c.flightV = 0), (c.touchDown = 0.26));
      const hit = c.p.clone().setY(y + 0.08);
      (burst(hit, 13, 16758885, 0.48), sound.sample("land", 0.29, 1.19), c.v.multiplyScalar(0.97));
    }
    return;
  }
  if (c.pivotLeft || c.touchDown || c.air || c.ult || c.stun || demo || (drill && drill !== "jump") || !c.cell) return;
  const crown = isCrown(),
    axis = crown && abs(c.p.x) > abs(c.p.z) ? "x" : "z",
    side2 = axis === "x" ? "z" : "x",
    origin = crown ? Math.sign(c.p[axis]) * CROWN.shoulder : 0,
    before = c.prev[axis] - origin,
    now = c.p[axis] - origin,
    across = abs(crown ? c.p[side2] : abs(c.p[side2]) - k.shoulder);
  if (
    abs(before) <= k.lip ||
    abs(now) > k.lip ||
    before * c.v[axis] >= 0 ||
    across > 3.7 ||
    abs(c.v[axis]) < k.takeoff ||
    abs(c.v[side2]) > abs(c.v[axis]) * 0.58
  )
    return;
  c.vault = groundY(c.p);
  const speed = abs(c.v[axis]);
  ((c.flightV = 15.6 + 1.2 * smooth(17, 32, speed)),
    (c.v[axis] = Math.sign(c.v[axis]) * clamp(0.94 * speed, 19.7, 27)),
    stopMotor(c),
    c.jumps++,
    (c.skid = !1),
    (c.hold = c.tapBuffer = 0),
    sound.sample("rushAir", 0.28, 1.14),
    driverHint(c, "腾空　·　落地再转向", 0.53));
}
function bankPilot(c, o, range) {
  if (config.level === 0 || range < 10 || c.ult || c.rim) return !1;
  if (o.vault) {
    const t = clamp((o.flightV + sqrt(o.flightV ** 2 + 2 * BOWL.gravity * o.vault)) / BOWL.gravity, 0, 0.56);
    return (
      c.target
        .copy(o.p)
        .addScaledVector(o.v, t)
        .clampLength(0, R - 6),
      (c.strategy = "intercept"),
      !0
    );
  }
  return !largeCourse() &&
    abs(c.p.z) > 6 &&
    abs(c.p.z) < 23 &&
    abs(abs(c.p.x) - BOWL.shoulder) < 5.2 &&
    o.p.z * c.p.z <= 0 &&
    abs(o.p.x - c.p.x) < 8.4 &&
    range > 16 &&
    !c.reload
    ? (c.target.set(Math.sign(c.p.x) * BOWL.shoulder, 0, -Math.sign(c.p.z) * 3), (c.strategy = "ramp"), !0)
    : !1;
}
const DRIVE = Object.freeze({
    doubleTap: 0.3,
    chord: 0.1,
    surgeCost: 3,
    surgeRatio: 1.35,
    waveCost: 1.5,
    primeTime: 0.5,
    waveImpulse: 1.1,
    yawCost: 1.5,
    quarter: 0.25,
    reverse: 0.475,
    cooldown: 0.72,
    reverseSpeed: 40 / 3.6,
    reverseAngle: (110 * Math.PI) / 180,
  }),
  forwardHeld = (keys2) => keys2.has("KeyW") || keys2.has("Boost"),
  allowedDuringCount = (code) =>
    ["KeyW", "KeyS", "KeyA", "KeyD", "KeyU", "AirHold", "Boost", "ShiftLeft"].includes(code);
function cancelRush(c) {
  const k = pad(c.id);
  (k.keys.delete("KeyJ"), k.edges.delete("KeyJ"), k.physical?.delete("KeyJ"), (c.hold = c.tapBuffer = 0));
}
function cancelDrift(c) {
  const k = pad(c.id);
  (k.keys.delete("ShiftLeft"),
    k.edges.delete("ShiftLeft"),
    k.physical?.delete("ShiftLeft"),
    (c.skid = !1),
    (c.driftTime = 0));
}
function driverState() {
  return {
    lessons: 0,
    wTap: 0,
    surgeArmed: !1,
    surge: !1,
    waveOn: !1,
    waveLevel: 0,
    waveLatch: !1,
    waveTime: 0,
    enhanced: !1,
    eGrace: 0,
    eReverse: !1,
    pivotDir: 0,
    pivotLeft: 0,
    pivotCD: 0,
    pivotKind: 0,
    pivotStart: 0,
    pivotArc: 0,
  };
}
const waveReady = (c) => !!(c.waveOn && c.waveTime + 1e-8 >= DRIVE.primeTime),
  canEnhance = (c) => (cin?.primed?.[c.id] ?? waveReady(c)) && c.cell >= ENERGY.enhanced;
function cutWave(c) {
  ((c.waveOn = !1), (c.waveTime = 0), cin?.primed && !cin.list.includes(c) && (cin.primed[c.id] = !1));
}
function stopMotor(c, clearSwitch = !1) {
  (clearSwitch && ((c.waveLatch = !1), cutWave(c)),
    (c.waveTime = 0),
    (c.surgeArmed = c.surge = c.waveOn = !1),
    (c.wTap = c.eGrace = c.waveLevel = 0),
    (c.eReverse = !1));
}
function breakPivot(c) {
  (stopMotor(c), (c.pivotLeft = c.pivotKind = c.pivotDir = 0));
}
function driverPress(c, code) {
  if (code === "KeyU") {
    ((c.waveLatch = !!c.cell && !c.waveLatch), !c.waveLatch && !pad(c.id).keys.has("AirHold") && cutWave(c));
    return;
  }
  if (
    !(
      c.rim ||
      c.air ||
      c.vault ||
      c.ult ||
      c.falling ||
      c.stun ||
      cin ||
      exchange ||
      peril ||
      c.pivotLeft ||
      !c.cell
    ) &&
    (code === "KeyW" && ((c.surgeArmed = c.wTap > 0), (c.wTap = c.surgeArmed ? 0 : DRIVE.doubleTap)), code === "KeyE")
  ) {
    c.eGrace = DRIVE.chord;
    const o = opponentOf(c),
      k = pad(c.id).keys,
      delta = angle(atan2(o.p.x - c.p.x, o.p.z - c.p.z) - c.a);
    c.eReverse =
      !o.falling &&
      !k.has("KeyW") &&
      !k.has("Boost") &&
      !k.has("KeyS") &&
      c.v.dot(front(c.a)) >= DRIVE.reverseSpeed &&
      abs(delta) >= DRIVE.reverseAngle;
  }
}
function motorStep(c, act, dt) {
  pad(c.id).keys.has("KeyW") || (c.surgeArmed = !1);
  const open = !!(
      c.cell &&
      !demo &&
      !cin &&
      !c.stun &&
      !c.ult &&
      !c.drive &&
      !c.air &&
      !c.vault &&
      !c.returnTime &&
      !c.rim &&
      !c.skid &&
      !c.pivotLeft
    ),
    burn = !!(open && act.acc > 0 && !act.wind && (act.boostKey || c.surgeArmed)),
    wind = !!(open && act.airKey);
  (burn && !c.surge && sound.sample("rev", 0.17, 1.2),
    wind && !c.waveOn && sound.sample("rushAir", 0.22, 1.12),
    (c.surge = burn),
    (c.waveOn = wind),
    (c.waveTime = wind ? min(DRIVE.primeTime, c.waveTime + dt) : 0),
    drill === "handling" && (burn && c.speed >= 8 && (c.lessons |= 1), wind && c.waveLevel >= 0.93 && (c.lessons |= 4)),
    !(cin && act.airKey && c.cell && !c.drive && !c.stun) &&
      (c.waveLevel = wind ? min(1, c.waveLevel + dt / 0.16) : max(0, c.waveLevel - dt / 0.105)));
}
function pivotInput(c, o, dt) {
  const { keys: keys2, edges: edges2 } = pad(c.id);
  if (
    c.id ||
    demo ||
    cin ||
    c.hold ||
    c.stun ||
    c.ult ||
    c.drive ||
    c.returnTime ||
    c.falling ||
    c.air ||
    c.tip ||
    !c.cell ||
    keys2.has("KeyL")
  ) {
    ((c.eGrace = 0), (c.eReverse = !1));
    return;
  }
  if (!c.eGrace && !edges2.has("KeyE")) return;
  const dir = +(keys2.has("KeyA") || edges2.has("KeyA")) - (keys2.has("KeyD") || edges2.has("KeyD")),
    delta = angle(atan2(o.p.x - c.p.x, o.p.z - c.p.z) - c.a),
    release = !keys2.has("KeyW") && !keys2.has("Boost") && !keys2.has("KeyS"),
    reverse = !dir && release && !o.falling && c.eReverse;
  if (!dir && (!reverse || c.eGrace > DRIVE.chord - 0.058)) {
    ((c.eGrace = max(0, c.eGrace - dt)), c.eGrace || (c.eReverse = !1));
    return;
  }
  if (((c.eGrace = 0), (c.eReverse = !1), c.pivotCD > 0)) {
    dir && driverHint(c, "摆头恢复中", 0.3);
    return;
  }
  if (dir && !spend(c, DRIVE.yawCost, !0)) {
    driverHint(c, "摆头需 1.5% 能源", 0.48);
    return;
  }
  ((c.pivotKind = dir ? 1 : 2),
    (c.pivotStart = c.a),
    (c.pivotArc = dir ? dir * PI * 0.5 : delta),
    (c.pivotLeft = dir ? DRIVE.quarter : DRIVE.reverse),
    (c.pivotDir = Math.sign(c.pivotArc)),
    (c.pivotCD = DRIVE.cooldown),
    (c.faceTime = c.driftTime = c.boost = c.omega = c.turn = 0),
    (c.skid = !1),
    (c.steerHold = 0.27),
    stopMotor(c),
    sound.sample("skid", 0.29, dir ? 1.25 : 1.02));
}
function advancePivot(c, o, dt) {
  const half = c.pivotKind === 2,
    span = half ? DRIVE.reverse : DRIVE.quarter;
  ((c.pivotLeft = max(0, c.pivotLeft - dt)), c.pivotLeft < 1e-7 && (c.pivotLeft = 0));
  const t = clamp(1 - c.pivotLeft / span),
    arc = t * t * (3 - 2 * t);
  ((c.a = c.pivotStart + c.pivotArc * arc),
    (c.turn = sin(PI * t) * c.pivotDir),
    (c.brake = half ? 0.16 * sin(PI * t) : 0.04),
    c.v.multiplyScalar(Math.exp(-(half ? 5.5 : 1.03) * dt)),
    (c.rpm = mix(c.rpm, 0.15 + clamp(c.speed / 30) * 0.5, 1 - Math.exp(-dt * 4))),
    c.pivotLeft ||
      (!half && drill === "handling" && (c.lessons |= 2),
      (c.turn = c.brake = 0),
      (c.steerHold = 0.24),
      (c.pivotKind = c.pivotDir = 0),
      half && (c.faceTime = 0.16)),
    runningCost(c, {}, dt),
    moveCar(c, o, dt));
}
const standAtlas = (() => {
  const img = new Image(),
    ready = new Promise((ok, bad) => {
      ((img.onload = ok), (img.onerror = () => bad(new Error("助威图集加载失败"))));
    });
  img.src =
    "data:image/webp;base64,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";
  function rows(cols, lines, background, aisle = 0) {
    const w = cols * 24,
      h = lines * 32,
      c = cv(w, h),
      t = tex(c);
    return (
      (c.fillStyle = background),
      c.fillRect(0, 0, w, h),
      ready.then(() => {
        let seed2 = 4019;
        const random = () => (seed2 = (Math.imul(seed2, 1664525) + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < lines; i++) {
          const y = i * 32;
          ((c.fillStyle = "#0c0f1a"),
            c.fillRect(0, y + 25, w, 7),
            (c.fillStyle = "#8e96aa54"),
            c.fillRect(0, y + 28, w, 2));
          for (let j = 0; j < cols; j++) {
            const x = j * 24 + (i % 2) * 3;
            if (aisle && j % aisle === 0) {
              ((c.fillStyle = "#55576d"), c.fillRect(x, y, 20, 3), c.fillRect(x, y + 16, 20, 3));
              continue;
            }
            const id = floor(random() * 6),
              pose = floor(random() * 3);
            c.globalAlpha = 0.56 + random() * 0.44;
            const xx = x + random() * 4 - 4,
              yy = y + random() * 4 - 5;
            (c.drawImage(img, id * 96, pose * 128, 96, 128, xx, yy, 29, 39),
              random() < 0.072 &&
                ((c.fillStyle = random() < 0.5 ? "#92edff" : "#fad482"), c.fillRect(x + 21, yy + 9, 2, 12)),
              (c.globalAlpha = 1));
          }
        }
        t.needsUpdate = !0;
      }),
      t
    );
  }
  function spectators(beat) {
    const map = new T.Texture(img);
    ((map.colorSpace = T.SRGBColorSpace),
      ready.then(() => {
        map.needsUpdate = !0;
      }));
    const g = new T.PlaneGeometry(1.12, 1.52);
    (g.rotateY(Math.PI), g.translate(0, 0.68, 0));
    const shader = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { atlas: { value: map }, beat, clock: breeze },
      vertexShader: `
        uniform float beat,clock;
        varying vec2 st;varying vec2 cell;varying float exposure;
        void main(){
          float p=fract(sin(dot(instanceMatrix[3].xz,vec2(11.1,23.3)))*211.31);
          float a=clock*(3.8+p*2.)+33.*p;
          cell=vec2(floor(p*6.),floor(mod(.78*clock+16.*p+beat,3.)));
          st=uv;exposure=.65+.35*abs(cos(p*13.));
          vec3 q=position;
          q.y+=beat*(.064+.055*sin(a))*uv.y;
          q.x+=sin(a*.733)*(.012+.052*beat)*uv.y;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.);
        }`,
      fragmentShader: `
        uniform sampler2D atlas;
        varying vec2 st;varying vec2 cell;varying float exposure;
        void main(){
          vec4 col=texture2D(atlas,(cell+mix(vec2(.016),vec2(.984),st))/vec2(6.,3.));
          if(col.a<.36)discard;
          gl_FragColor=vec4(col.rgb*exposure,1.);
        }`,
    });
    return { figure: g, shirt: shader };
  }
  return { rows, spectators, ready };
})();
function buildStands() {
  const beat = { value: 0 },
    { figure, shirt } = standAtlas.spectators(beat),
    dyes = [
      10105893, 7939370, 12540199, 2974067, 2573911, 4749186, 2700612, 10847828, 12297865, 4604754, 7294787, 12880696,
      5924183, 7024435,
    ],
    rib = cv(128, 128),
    grain = cv(512, 128),
    tile = cv(128, 128);
  for (let i = 0; i < 128; i++) {
    const v = 0.42 + 0.53 * sin((i * PI) / 128);
    ((rib.fillStyle = "rgb(255," + floor(83 * v * v) + "," + floor(11 * v) + ")"),
      rib.fillRect(0, i, 128, 1),
      i % 10 === 0 && ((rib.fillStyle = "#540e0596"), rib.fillRect(0, i, 128, 1.5)));
  }
  for (let i = 0; i < 128; i += 8) ((rib.fillStyle = "#740f084f"), rib.fillRect(i, 0, 1, 128));
  ((grain.fillStyle = "#e2d0b6"), grain.fillRect(0, 0, 512, 128));
  for (let i = 0; i < 1400; i++)
    ((grain.fillStyle = rnd() > 0.5 ? "#2c0c091e" : "#f8cda324"),
      grain.fillRect(ran(-90, 510), ran(0, 128), ran(15, 178), ran(0.2, 2)));
  wood.map = redwood.map = tex(grain);
  for (let i = 0; i < 128; i++) {
    const v = floor(148 + 75 * cos((TAU * i) / 16) + 18 * sin((TAU * i) / 8));
    ((tile.fillStyle = "rgb(" + v + "," + v + "," + v + ")"), tile.fillRect(i, 0, 1, 128));
  }
  for (let i = 0; i < 128; i += 16)
    ((tile.fillStyle = "#0504097e"),
      tile.fillRect(0, i, 128, 2),
      (tile.fillStyle = "#fff4ce60"),
      tile.fillRect(0, i + 2, 128, 1));
  roof.map = tex(tile, !0, 2);
  const silk = basic(new T.Color(2.89, 2.32, 1.1), { map: tex(rib) }),
    cord = std(7673619, 0.03, 0.94),
    pose = new T.Object3D();
  gateway(silk, cord);
  let chairs = [];
  for (let i = 0; i < 32; i++) {
    if (i % 8 === 7 || i % 8 === 0) continue;
    const az = ((i + 0.5) * TAU) / 32,
      r = R + 10.8,
      bay = group(structures, sin(az) * r, 0, cos(az) * r);
    ((bay.rotation.y = az), box(bay, rock, 9.13, 3, 6.18, 0, -2.86, 0));
    for (let j = 0; j < 4; j++) {
      const z = -2 + j * 1.34,
        y = -1.01 + j * 1.02;
      (box(bay, wood, 8.99, 1.05, 1.43, 0, y - 0.525, z),
        box(bay, redwood, 8.94, 0.14, 0.54, 0, y + 0.36, z + 0.06),
        box(bay, copper, 8.92, 0.06, 0.085, 0, y - 0.02, z - 0.727),
        box(bay, wood, 8.83, 0.32, 0.37, 0, y + 0.16, z + 0.132));
      for (let k = -5; k <= 5; k++) {
        if (rnd() < 0.049 || (j > 0 && abs(k) === 5)) continue;
        const x = k * 0.753 + ran(-0.065, 0.065) + 0.074 * (j % 2),
          dz = z + ran(-0.081, 0.081),
          height = ran(0.934, 1.167);
        (pose.position.set(sin(az) * (r + dz) + cos(az) * x, y, cos(az) * (r + dz) - sin(az) * x),
          (pose.rotation.y = az + ran(-0.392, 0.392)),
          pose.scale.set(ran(0.864, 1.058), height, height),
          pose.updateMatrix(),
          chairs.push([
            pose.matrix.clone(),
            new T.Color(dyes[floor(rnd() * dyes.length)]).multiplyScalar(ran(0.72, 1.19)),
          ]));
      }
    }
    if (i % 2 === 0) {
      const batch = new T.InstancedMesh(figure, shirt, chairs.length);
      (chairs.forEach(([mat, c], j) => {
        (batch.setMatrixAt(j, mat), batch.setColorAt(j, c));
      }),
        (batch.name = "Fans"),
        batch.computeBoundingSphere(),
        (batch.boundingSphere.radius += 0.9),
        terrain.add(batch),
        (chairs = []));
    }
    for (let s of [-1, 1]) {
      for (let z2 of [-0.73, 2.73]) {
        cyl(bay, redwood, 0.13, 7.37, s * 4.067, 1.64, z2, 8, 0.17);
        for (let y of [2.27, 4.38, 4.78]) cyl(bay, copper, 0.183, 0.097, s * 4.067, y, z2, 8);
        ((box(bay, wood, 1.32, 0.19, 0.24, s * 3.63, 4.63, z2).rotation.z = s * 0.67),
          box(bay, redwood, 0.73, 0.19, 0.61, s * 4.067, 4.95, z2));
      }
      (box(bay, wood, 0.189, 0.226, 5.99, s * 4.067, 5.11, 0.88),
        box(bay, redwood, 9.35, 0.281, 0.22, 0, 5.12, 1 + s * 2.62),
        box(bay, copper, 9.34, 0.057, 0.245, 0, 5.03, 1 + s * 2.62));
      const v = [],
        uv = [],
        idx = [];
      for (let row = 0; row <= 5; row++)
        for (let k = 0; k <= 14; k++) {
          const u = k / 14,
            x2 = u * 2 - 1,
            t = row / 5;
          (v.push(
            x2 * (4.72 - 0.29 * t),
            5.18 + 1.15 * t * t + (0.49 - 0.31 * t) * pow(x2, 6),
            0.99 + s * (3.11 - 3.11 * t),
          ),
            uv.push(u * 2.6, t * 0.84));
          const n = row * 15 + k;
          row < 5 && k < 14 && idx.push(n, n + 1, n + 15, n + 1, n + 16, n + 15);
        }
      mesh(bay, geo(v, uv, idx), roof);
      const pts = Array.from({ length: 15 }, (_, k) => v.slice(k * 3, k * 3 + 3));
      (tube(bay, wood, pts, 0.124, 14, 5),
        tube(
          bay,
          copper,
          pts.map(([x2, y, z2]) => [x2, y + 0.082, z2]),
          0.046,
          14,
          4,
        ));
      const x = s * 3.346,
        z = -1.969;
      (cyl(bay, wood, 0.025, 0.51, x, 4.991, z, 5), orb(bay, silk, 0.3, 0.408, 0.3, x, 4.41, z, 12));
      for (let h of [4.029, 4.788]) cyl(bay, copper, 0.146, 0.089, x, h, z, 10);
      (cyl(bay, cord, 0.029, 0.354, x, 3.824, z, 7, 0.076), cyl(bay, copper, 0.053, 0.074, x, 3.93, z, 7));
    }
    (box(bay, roof, 9.17, 0.182, 0.214, 0, 6.371, 0.99),
      box(bay, wood, 9.42, 0.22, 0.13, 0, 3.074, 3.028),
      box(bay, wood, 9.42, 0.14, 0.13, 0, 4.67, 3.028));
    for (let k = -11; k <= 11; k++) box(bay, wood, 0.068, 1.51, 0.09, k * 0.395, 3.84, 3.04);
    for (let k = -6; k <= 6; k++) box(bay, wood, 0.111, 0.103, 1.57, k * 0.673, 5.109, -1.352);
    for (let k = -4; k <= 4; k++) box(bay, redwood, 0.104, 0.72, 0.101, k * 1.055, -0.686, -2.69);
    (box(bay, wood, 8.96, 0.128, 0.155, 0, -0.291, -2.69), box(bay, copper, 8.96, 0.035, 0.167, 0, -0.221, -2.69));
  }
  return {
    animate(dt) {
      const energy =
        state === "score" && victory.active
          ? 0.44 + 0.56 * (1 - smooth(1.2, 4, finish.t - finish.duration))
          : finish?.rolls?.length || exchange || cin
            ? 0.9
            : state === "count"
              ? 0.77
              : max(0.065, hitGlow);
      beat.value = mix(beat.value, energy, 1 - Math.exp(-dt * (energy > beat.value ? 6 : 1.2)));
    },
  };
}
function gateway(silk, cord) {
  const panel2 = cv(768, 192);
  ((panel2.fillStyle = "#261f22"),
    panel2.fillRect(0, 0, 768, 192),
    (panel2.lineWidth = 7),
    (panel2.strokeStyle = "#c08845"),
    panel2.strokeRect(9, 9, 750, 174),
    (panel2.lineWidth = 2),
    panel2.strokeRect(21, 21, 726, 150),
    (panel2.font = "bold 112px SimSun,serif"),
    (panel2.textAlign = "center"),
    (panel2.fillStyle = "#f4d694"),
    panel2.fillText("雾 岭 擂 台", 384, 133));
  const plaque2 = basic(16768937, { map: tex(panel2) }),
    bricks = cv(512, 256);
  ((bricks.fillStyle = "#292429"), bricks.fillRect(0, 0, 512, 256));
  for (let j = 0; j < 8; j++)
    for (let k = -1; k < 6; k++) {
      const x = k * 102 + (j % 2) * 51,
        l = floor(ran(56, 89));
      ((bricks.fillStyle = "rgb(" + l + "," + (l + 1) + "," + (l + 5) + ")"),
        bricks.fillRect(x, j * 32, 99, 30),
        (bricks.fillStyle = "#f1d6b729"),
        bricks.fillRect(x, j * 32, 98, 2));
    }
  const masonry = std(15723237, 0.06, 0.96, { map: tex(bricks) });
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      p = group(structures, 47.89 * sin(a), 0, 47.89 * cos(a));
    p.rotation.y = a + PI;
    const eave = group(p);
    ((eave.scale.x = 2.31),
      tileRoof(eave, 5.9, 3.17, 1.37),
      tileRoof(eave, 7.14, 2.47, 1.26),
      box(p, wood, 10.86, 1.15, 4.38, 0, 6.64, 0),
      box(p, redwood, 12.84, 0.66, 4.46, 0, 5.64, 0),
      box(p, copper, 13.04, 0.102, 4.62, 0, 5.32, 0),
      box(p, wood, 10.24, 0.69, 3.41, 0, 4.91, 0),
      box(p, redwood, 8.06, 0.19, 3.45, 0, 4.54, 0),
      mesh(p, new T.PlaneGeometry(5.18, 1.295), plaque2, 0, 5.312, 2.26));
    for (let side2 of [-1, 1]) {
      const x = side2 * 3.66;
      (box(p, masonry, 6.46, 6.54, 3.86, side2 * 6.48, -0.99, -0.84),
        box(p, roof, 6.64, 0.32, 4.46, side2 * 6.48, 2.34, -0.84),
        box(p, wood, 5.78, 0.33, 2.77, side2 * 6.96, 3.91, -0.86));
      for (let k = 0; k < 9; k++) box(p, redwood, 0.15, 1.69, 0.22, side2 * (4.38 + k * 0.6), 3.25, 0.18);
      for (let z of [-1.546, 1.742]) {
        cyl(p, redwood, 0.342, 7.42, x, 1.69, z, 12, 0.415);
        for (let y of [-0.18, 0.28, 3.97, 4.31]) cyl(p, copper, 0.407, 0.119, x, y, z, 12);
        box(p, wood, 2.36, 0.24, 0.312, 0.813 * x, 4.182, z).rotation.z = side2 * 0.675;
      }
      for (let n = 0; n < 3; n++) {
        const lx = x + side2 * (0.468 + n * 1.081),
          y = 4.51 - 0.42 * n;
        (cyl(p, wood, 0.033, 5.59 - y, lx, (y + 5.59) / 2, 2.21, 5),
          orb(p, silk, 0.362, 0.477, 0.362, lx, y, 2.21, 12),
          cyl(p, cord, 0.036, 0.42, lx, y - 0.64, 2.21, 7, 0.076),
          cyl(p, copper, 0.124, 0.1, lx, y - 0.428, 2.21, 8));
      }
      for (let k = 0; k < 7; k++) {
        const lx = side2 * (k * 0.82 + 0.42);
        (box(p, redwood, 0.177, 0.28, 1.04, lx, 5.89, 2.5), box(p, copper, 0.223, 0.073, 0.228, lx, 5.832, 2.997));
      }
    }
    for (let k = 0; k < 17; k++) box(p, rock, 6.54, 0.224, 0.6, 0, -1.85 + k * 0.196, 1.91 - 0.552 * k);
    box(p, wood, 6.66, 4.78, 0.188, 0, 1.946, -7.166);
    for (let k = -6; k <= 6; k++) box(p, redwood, 0.14, 4.612, 0.17, k * 0.5, 1.81, -7.011);
  }
}
const terrain = group(scene),
  structures = group(terrain),
  moss = std(2112806, 0.04, 0.9),
  rock = std(7430996, 0.12, 0.89),
  wood = std(4728356, 0.044, 0.92),
  redwood = std(8795938, 0.04, 0.91),
  roof = std(2109755, 0.18, 0.68),
  wall = std(16303761, 0.08, 0.76),
  light = glow(16749618, 2.15),
  copper = std(12148776, 0.65, 0.44),
  grass = std(4086062, 0.08, 0.76),
  sky = mesh(
    scene,
    new T.SphereGeometry(365, 50, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: !1,
      uniforms: { valley: { value: null }, sun: { value: solar }, reflections: { value: 0 }, hazeTime: { value: 0 } },
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D valley; uniform vec3 sun; uniform float reflections,hazeTime;
    varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      float az=atan(d.x,d.z);
      float u=fract(az/3.14159265+.673);
      float h=asin(d.y), v=clamp((h+.347)/.921,.002,.998);
      // 两端留出叠化区，消除环绕接缝。天顶和谷底向同色收拢。
      vec3 c=texture2D(valley,vec2(.875*u+.125,v)).rgb;
      if(u>.86) c=mix(c,texture2D(valley,vec2(.875*(u-1.)+.125,v)).rgb,smoothstep(.86,1.,u));
      c=mix(c*vec3(.87,.94,1.09),pow(c,vec3(1.32))*2.15,smoothstep(.22,.53,h));
      c=mix(c,vec3(.165,.365,.74),smoothstep(.48,.67,h));
      c=mix(c,vec3(.13,.159,.198),1.-smoothstep(-.39,-.16,h));
      float r=length(sun-d);
      float skyMask=smoothstep(.235,.385,h);
      c+=vec3(1.,.51,.163)*(.098/(.066+r*r*3.)+.0014/(.00059+r*r)+13.*(1.-smoothstep(.026,.028,r)))*skyMask;
      c+=vec3(1.,.57,.3)*.092*exp(-5.*r)*exp(-8.*abs(d.y-.2));
      // 云雾只掠过远山中腰。垭口处的逆光保持暖色，谷底反光偏青。
      float bank=.17+.042*sin(az*4.+hazeTime*.07)+.022*cos(az*11.-hazeTime*.13);
      float wisp=sin(az*13.-hazeTime*.22+h*29.)*.009+.005*cos(az*25.+hazeTime*.19);
      float veil=exp(-24.*abs(h-bank+wisp))+.48*exp(-54.*abs(h-bank+.039-wisp));
      float gap=.6+.4*cos(az*5.+h*19.-hazeTime*.11);
      c=mix(c,mix(vec3(.51,.59,.68),vec3(1.03,.69,.39),exp(-r*2.7)),veil*gap*.285);
      if(reflections>.5){
        float roof=.12+.02*sin(az*33.);
        // 天光落在车顶，来自场地另一侧的浅色岩壁和云层形成宽而柔和的反射。
        c+=vec3(.88,.79,.65)*smoothstep(-.3,.7,d.z)*smoothstep(.02,.15,d.y)*(1.-smoothstep(.22,.46,d.y));
        c=mix(vec3(.113,.094,.079),c,smoothstep(-.05,.005,d.y));
        if(d.y>0. && d.y<roof) c=vec3(.072,.051,.047)+vec3(1.95,.54,.1)*pow(max(0.,cos(az*64.)),16.)*smoothstep(.06,.11,d.y);
      }
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
((sky.frustumCulled = !1), (sky.castShadow = sky.receiveShadow = !1));
async function lightValley() {
  const url =
      mediaBytes.ridge instanceof Uint8Array
        ? URL.createObjectURL(new Blob([mediaBytes.ridge], { type: "image/webp" }))
        : null,
    tex2 = await new T.TextureLoader().loadAsync(
      url || (phoneApp ? mediaBytes.ridge : "data:image/webp;base64," + mediaBytes.ridge),
    );
  (url && URL.revokeObjectURL(url), delete mediaBytes.ridge, (tex2.colorSpace = T.SRGBColorSpace));
  const mat = sky.material,
    room = new T.Scene(),
    pm = new T.PMREMGenerator(renderer);
  ((mat.uniforms.valley.value = tex2),
    (mat.uniforms.reflections.value = 1),
    mesh(room, sky.geometry, mat),
    (scene.environment = pm.fromScene(room, 5e-3, 0.1, 450).texture),
    (scene.environmentIntensity = 0.86),
    (mat.uniforms.reflections.value = 0),
    pm.dispose());
}
cyl(structures, cutForLifts(moss.clone()), 112, 0.9, 0, FLOOR - 0.49, 0, 96);
function tileRoof(p, y, w, h) {
  let v = [],
    u = [],
    idx = [],
    n = 10;
  for (let j = 0; j <= 4; j++)
    for (let i = 0; i <= n; i++) {
      let t = j / 4,
        x = (i / n - 0.5) * 2,
        r = w * (1 - 0.82 * t);
      (v.push(x * r, y + h * t * t + 0.185 * w * pow(x, 4) * (1 - t), r), u.push(i / n, t));
      let k = i + j * (n + 1);
      i < n && j < 4 && idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
  let g = geo(v, u, idx);
  roof.side = T.DoubleSide;
  for (let k = 0; k < 4; k++) {
    let f = group(p);
    ((f.rotation.y = (k * PI) / 2), mesh(f, g, roof));
    let pts = [];
    for (let i = 0; i <= 10; i++) {
      let x = i / 5 - 1;
      pts.push([x * w, y + 0.185 * w * pow(x, 4) - 0.04, w]);
    }
    (tube(f, wood, pts, 0.103, 10, 4),
      tube(
        f,
        copper,
        pts.map(([x, h2, z]) => [x, h2 + 0.08, z]),
        0.052,
        10,
        4,
      ),
      tube(
        f,
        roof,
        [
          [w, y + 0.185 * w, w],
          [0.61 * w, y + h * 0.31, 0.61 * w],
          [0.18 * w, y + h, 0.18 * w],
        ],
        0.085,
        5,
        4,
      ));
  }
}
function house(a, d, floors, w, elev) {
  let p = group(structures, sin(a) * d, elev, cos(a) * d);
  ((p.rotation.y = a + PI + ran(-0.32, 0.32)), cyl(p, rock, w * 1.26, 5, 0, -2.46, 0, 8, w * 1.68));
  for (let j = 0; j < floors; j++) {
    let b = group(p, 0, j * 2.4, 0),
      r = w * (1 - j * 0.085);
    box(b, wall, r * 1.42, 2.2, r * 1.42, 0, 1.1, 0);
    for (let k = 0; k < 4; k++) {
      let f = group(b);
      ((f.rotation.y = (k * PI) / 2),
        box(f, redwood, r * 1.58, 0.23, 0.16, 0, 1.91, 0.74 * r),
        box(f, wood, r * 0.94, 1.33, 0.12, 0, 1.09, 0.716 * r));
      for (let i = -2; i <= 2; i++) box(f, i % 2 ? light : roof, r * 0.145, 1.04, 0.12, i * 0.18 * r, 1.1, 0.74 * r);
      for (let s of [-1, 1]) box(f, redwood, 0.16, 2.2, 0.17, s * 0.69 * r, 1.11, 0.724 * r);
      (j === 0 || j === floors - 1) && orb(f, light, 0.19, 0.34, 0.19, 0.91 * r, 1.75, 0.88 * r, 8);
    }
    tileRoof(b, 2.05, r, j === floors - 1 ? 1.86 : 1.18);
  }
  floors > 1 && cyl(p, copper, 0.03, 2.2, 0, floors * 2.4 + 2.05, 0, 6, 0.22);
}
for (let i = 0; i < 31; i++) {
  let a = (i / 31) * TAU;
  house(a, ran(R + 20, R + 29), [3, 8, 14, 19].includes(i) ? (i === 14 ? 5 : 3) : 1, ran(2.55, 3.6), ran(-0.4, 3.2));
}
function cluster(g, m, items) {
  if (!items.length) return;
  let set = new T.InstancedMesh(g, m, items.length),
    o = new T.Object3D();
  (items.forEach(([x, y, z, s, h, r, c], i) => {
    (o.position.set(x, y, z),
      o.scale.set(s, h, r),
      o.rotation.set(rnd() * 0.47, rnd() * TAU, 0),
      o.updateMatrix(),
      set.setMatrixAt(i, o.matrix),
      c && set.setColorAt(i, c));
  }),
    terrain.add(set));
}
let leaves = [],
  stones = [];
for (let j = 0; j < 148; j++) {
  let a = rnd() * TAU,
    d = ran(R + 14.8, R + 35),
    x = sin(a) * d,
    z = cos(a) * d,
    h = ran(5.1, 11.2),
    aut = rnd() < 0.44;
  (stones.push([x, -3.2, z, ran(2, 4), ran(1, 2.6), ran(2, 4)]),
    cyl(structures, wood, 0.107, h, x, h / 2 - 3, z, 6, 0.36));
  for (let i = 0; i < 23; i++) {
    let u = rnd() * TAU,
      v = rnd() * 2.55,
      lightness = ran(0.09, 0.28);
    leaves.push([
      x + cos(u) * v,
      h - 3 + ran(-1.1, 1) - v * 0.25,
      z + sin(u) * v,
      ran(0.52, 1.27),
      ran(0.35, 0.98),
      ran(0.74, 1.33),
      new T.Color().setHSL(aut ? ran(0.015, 0.086) : ran(0.18, 0.31), aut ? 0.82 : 0.41, lightness),
    ]);
  }
}
function foliage() {
  const c = cv(256);
  for (let j = 0; j < 460; j++) {
    const a = ran(0, TAU),
      r = sqrt(rnd()) * 112,
      v = floor(ran(140, 255));
    ((c.fillStyle = "rgb(" + v + "," + v + "," + v + ")"),
      c.beginPath(),
      c.ellipse(128 + cos(a) * r, 128 + sin(a) * r, ran(7, 17), ran(3, 8), a + ran(-0.57, 0.57), 0, TAU),
      c.fill());
  }
  const leaf = new T.PlaneGeometry(2.86, 2.54);
  cluster(
    mergeGeometries([leaf, leaf.clone().rotateY(PI / 2)]),
    std(16777215, 0, 0.95, { map: tex(c), alphaTest: 0.5, side: T.DoubleSide }),
    leaves,
  );
}
(foliage(), cluster(new T.DodecahedronGeometry(1, 0), rock, stones));
const crest = (ctx, x, y, r, col) => {
  (ctx.save(), ctx.translate(x, y), ctx.scale(r, r), (ctx.fillStyle = col));
  for (let sign of [-1, 1])
    (ctx.save(),
      ctx.scale(sign, 1),
      ctx.beginPath(),
      ctx.moveTo(0, -0.9),
      ctx.lineTo(0.91, -0.13),
      ctx.lineTo(0.28, -0.36),
      ctx.lineTo(0.66, 0.27),
      ctx.lineTo(0.33, 0.12),
      ctx.lineTo(0, 0.88),
      ctx.lineTo(0.075, 5e-3),
      ctx.lineTo(0, -0.206),
      ctx.fill(),
      ctx.restore());
  ctx.restore();
};
let ban = cv(192, 512);
((ban.fillStyle = "#a51d0b"),
  ban.fillRect(0, 0, 192, 512),
  (ban.strokeStyle = "#fdac50"),
  (ban.lineWidth = 5),
  ban.strokeRect(12, 10, 168, 486),
  crest(ban, 96, 140, 83, "#ffdc88"),
  (ban.font = "bold 72px serif"),
  (ban.fillStyle = "#ffe69f"),
  (ban.textAlign = "center"),
  ban.fillText("雾", 96, 310),
  ban.fillText("岭", 96, 400));
const flagMat = std(16771539, 0, 0.88, { map: tex(ban), side: T.DoubleSide }),
  breeze = { value: 0 };
flagMat.onBeforeCompile = (shader) => {
  ((shader.uniforms.breeze = breeze),
    (shader.vertexShader =
      `uniform float breeze;
` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    float slack=1.-uv.y;
    float wave=breeze*2.5+position.x*.82+position.z*.66+slack*5.;
    transformed+=slack*vec3(.49+.2*sin(wave),.1*sin(wave+uv.x),.17*cos(wave));
  `,
      )));
};
for (let i = 0; i < 32; i++) {
  let a = (TAU * i) / 32 + 0.098,
    f = group(structures, sin(a) * (R + 13), -4, cos(a) * (R + 13));
  f.rotation.y = a + PI;
  let h = i % 2 ? 12.8 : 14.2;
  (cyl(f, wood, 0.085, h, 0, h * 0.5, 0, 7, 0.15),
    box(f, copper, 1.85, 0.08, 0.09, 0, h - 0.15, 0),
    mesh(f, new T.PlaneGeometry(1.45, 3.76, 5, 14), flagMat, 0, h - 2.1, 0.11),
    orb(f, light, 0.13, 0.17, 0.13, 0, h, 0, 8));
  for (let j = 0; j < 5; j++) {
    let t = a + (j * TAU) / 160,
      rr = R + 7.62,
      p = group(structures, rr * sin(t), -3.4, rr * cos(t));
    ((p.rotation.y = t),
      box(p, wood, 0.21, 1.9, 0.2, 0, 0.8, 0),
      box(p, redwood, 1.76, 0.19, 0.19, 0, 1.4, 0),
      orb(p, light, 0.14, 0.17, 0.14, 0, 1.91, 0, 6));
  }
}
const paper = glow(16731164, 1.51);
for (let i = 0; i < 32; i++) {
  const cord = [];
  for (let j = 0; j <= 12; j++) {
    const u = j / 12,
      a = ((i + u) * TAU) / 32 + 0.098,
      h = mix(i % 2 ? 8.61 : 10.01, i % 2 ? 10.01 : 8.61, u) - sin(PI * u) * 1.1,
      x = sin(a) * (R + 13),
      z = cos(a) * (R + 13);
    if ((cord.push([x, h, z]), j === 3 || j === 6 || j === 9)) {
      const lamp = group(structures, x, h - 0.34, z);
      orb(lamp, paper, 0.204, 0.257, 0.204, 0, 0, 0, 7);
      for (const d of [-1, 1]) cyl(lamp, copper, 0.107, 0.098, 0, d * 0.233, 0, 6);
      cyl(lamp, light, 0.024, 0.201, 0, -0.363, 0, 5, 0.05);
    }
  }
  tube(structures, wood, cord, 0.024, 12, 4);
}
const terraces = buildStands();
(merge(structures),
  structures.children.forEach((o) => {
    o.castShadow = [roof, redwood, wood].includes(o.material);
  }));
function floorMap() {
  const c = cv(2048),
    n = 1024;
  (c.translate(n, n), c.save(), (c.fillStyle = "#555456"), c.fillRect(-n, -n, 2048, 2048));
  function arc(r, w, color, from = 0, to = TAU) {
    ((c.strokeStyle = color), (c.lineWidth = w), c.beginPath(), c.arc(0, 0, r, from, to), c.stroke());
  }
  function line(r1, r2, w, color) {
    ((c.fillStyle = color), c.fillRect(r1, -w / 2, r2 - r1, w));
  }
  for (let j = 0; j < 6; j++) {
    let r = [0, 234, 415, 568, 741, 891, 1024][j],
      r2 = [234, 415, 568, 741, 891, 1024][j],
      n2 = [1, 12, 18, 24, 32, 40][j];
    c.rotate(j * 0.238);
    for (let k = 0; k < n2; k++) {
      c.rotate(TAU / n2);
      let g = floor(ran(82, 103));
      if ((arc((r + r2) / 2, r2 - r, "rgb(" + g + "," + (g + 4) + "," + (g + 7) + ")", 0, TAU / n2 + 1e-3), j)) {
        (line(r, r2, 3, "#29272a"), c.translate(0, 2.5), line(r, r2, 1.4, "#9d988a"), c.translate(0, -2.5));
        for (let m of [r + 14, r2 - 14])
          (arc(m, 5, "#292931", 0.014, 0.014 + 5 / m), arc(m - 2, 1.4, "#bda480", 0.014, 0.014 + 5 / m));
      }
    }
    (arc(r2 - 2, 5, "#262329"), arc(r2 - 6, 2, "#aea487"));
  }
  for (let i = 0; i < 4600; i++)
    (c.rotate(rnd() * TAU),
      arc(ran(5, 1023), ran(0.4, 2.6), rnd() < 0.6 ? "#08000019" : "#ffedcc12", 0, ran(0.022, 0.37)));
  for (let i = 0; i < 55; i++) {
    c.rotate(rnd() * TAU);
    let x = ran(190, 960),
      g = c.createRadialGradient(x, 0, 3, x, 0, 95);
    (g.addColorStop(0, "#16132147"),
      g.addColorStop(1, "#00000000"),
      (c.fillStyle = g),
      c.fillRect(x - 95, -95, 190, 190));
  }
  for (let i = 0; i < 650; i++) {
    c.rotate(rnd() * TAU);
    let r = rnd() * 950;
    line(r, r + ran(3, 114), ran(0.5, 1.8), "#fde8c744");
  }
  for (let i = 0; i < 120; i++)
    (c.rotate(TAU / 120),
      line(i % 5 ? 922 : 902, 940, i % 5 ? 3 : 7, "#fbd89cbb"),
      i % 2 == 0 && line(219, 229, 4, "#ffd693ab"));
  (arc(955, 9, "#f1c08b"),
    arc(990, 44, "#973e1c"),
    arc(881, 4, "#f5bc6c"),
    arc(203, 6, "#d9b574"),
    arc(194, 2, "#e7c599"));
  for (let i = 0; i < 6; i++)
    (c.rotate(PI / 3),
      arc(424, 6, "#dfbb78aa", -0.2, 0.2),
      arc(863, 13, "#c46f35cc", 0.05, 0.98),
      line(760, 848, 6, "#f2bf81"),
      arc(670, 5, "#dfd7b899", -0.128, 0.128));
  (c.restore(), crest(c, 0, 0, 139, "#e8b26abf"));
  for (let i = 0; i < 48; i++)
    (c.rotate(TAU / 48),
      arc(561, i % 6 ? 4 : 9, "#e3d09995", -0.043, 0.043),
      line(806, 830, 4, "#f9daa3a6"),
      !(i % 2) &&
        (c.beginPath(),
        c.moveTo(982, -48),
        c.lineTo(963, 0),
        c.lineTo(982, 48),
        (c.strokeStyle = "#ffd982bd"),
        (c.lineWidth = 8),
        c.stroke()));
  for (let i = 0; i < 2; i++) {
    (c.save(), c.rotate((i + 1) * PI));
    const y = (GRID / R) * n,
      colour = i ? "#c5a4ff" : "#ffb040";
    for (const sign of [-1, 1]) {
      (c.save(),
        c.scale(sign, 1),
        (c.fillStyle = colour + "28"),
        c.fillRect(69, y - 119, 26, 236),
        (c.fillStyle = colour),
        c.fillRect(75, y - 118, 4, 234),
        c.fillRect(56, y - 118, 32, 5),
        c.fillRect(56, y + 112, 32, 5));
      for (let j = 0; j < 6; j++) c.fillRect(76, y - 148 - j * 16, 3, 8);
      c.restore();
    }
    ((c.fillStyle = colour + "a6"),
      (c.textAlign = "center"),
      (c.font = "italic 900 40px Arial"),
      c.fillText(i ? "02" : "01", 0, y + 162),
      c.restore());
  }
  for (let i = 0; i < 58; i++) {
    (c.save(), c.rotate(rnd() * TAU), c.translate(ran(-555, 555), ran(-520, 520)));
    const r = ran(176, 554),
      span = ran(0.16, 1.3);
    for (let side2 of [-1, 1]) {
      const rad = r + 32 * side2;
      arc(rad, 11, "#0c10201d", 0, span);
      for (let k = -5; k <= 5; k += 2) arc(rad + k, 1.1, "#0c0e1635", ran(0, 0.06), span + ran(0, 0.09));
    }
    c.restore();
  }
  for (let i = 0; i < 400; i++) {
    (c.save(), c.rotate(rnd() * TAU), c.translate(ran(-990, 990), ran(-990, 990)));
    const dirt = c.createRadialGradient(0, 0, 1, 0, 0, 88);
    (dirt.addColorStop(0, i % 2 ? "#23253136" : "#b3a08c20"),
      dirt.addColorStop(1, "#00000000"),
      (c.fillStyle = dirt),
      c.fillRect(-88, -88, 176, 176),
      c.restore());
  }
  return maps(2048, "arena", c);
}
const groundMap = floorMap(),
  deck = mesh(scene, new T.CircleGeometry(R, 160), std(14539220, 0.23, 0.88, groundMap));
((deck.rotation.x = -PI / 2),
  (deck.castShadow = !1),
  cutForLifts(deck.material, 0),
  (mirror = new Reflector(new T.CircleGeometry(R - 0.12, 128), {
    textureWidth: 640,
    textureHeight: 360,
    color: 8880508,
    clipBias: 3e-3,
  })),
  (mirror.rotation.x = -PI / 2),
  (mirror.position.y = 9e-3),
  (mirror.material.transparent = !0),
  (mirror.material.depthWrite = !1),
  (mirror.material.uniforms.wear = { value: groundMap.roughnessMap }),
  (mirror.material.uniforms.deckExtent = { value: BASE_RADIUS * 2 }),
  (mirror.material.vertexShader =
    `varying vec2 coatUV; varying vec3 coatEye; uniform float deckExtent;
` +
    mirror.material.vertexShader.replace(
      "#include <logdepthbuf_vertex>",
      `
    coatUV=position.xy/deckExtent+.5;
    coatEye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    #include <logdepthbuf_vertex>`,
    )),
  (mirror.material.fragmentShader =
    `uniform sampler2D wear; varying vec2 coatUV; varying vec3 coatEye;
` +
    mirror.material.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      `
    if(any(isnan(gl_FragColor.rgb))||any(isinf(gl_FragColor.rgb)))discard;
    float coatAngle=abs(normalize(coatEye).y);
    float coatMatte=texture2D(wear,coatUV).g;
    gl_FragColor.a=(.12+.26*pow(1.-clamp(coatAngle,0.,1.),2.))*(1.-smoothstep(.19,1.,coatMatte));
    #include <tonemapping_fragment>`,
    )),
  scene.add(mirror),
  (mirror.visible = !1));
let frame = group(scene);
cyl(frame, cutForLifts(gun.clone()), R + 0.05, 3.9, 0, -1.97, 0, 128, R - 0.75);
for (let i = 0; i < 204; i++) {
  let a = (i * TAU) / 204,
    f = group(frame, sin(a) * R, -0.28, cos(a) * R);
  ((f.rotation.y = a),
    box(f, carbon, 1.02, 0.45, 0.34, 0, 0, 0),
    box(f, copper, 0.92, 0.093, 0.33, 0, 0.188, 0),
    box(f, light, 0.67, 0.07, 0.24, 0, 0.021, 0.097),
    i % 3 === 0 && box(f, gun, 0.48, 2, 0.46, 0, -1.3, -0.12));
}
merge(frame);
let boundary = basic(16745250, { ...blend, opacity: 0.19 }),
  fence = group(scene);
(mesh(fence, new T.CylinderGeometry(R, R, 1.6, 120, 1, !0), boundary, 0, 0.8, 0),
  ring(fence, light, R, 0.043, 0, 1.57, 0, 128),
  (fence.visible = !1));
const warning = basic(16724228, { ...blend, opacity: 0 });
let band = mesh(scene, new T.RingGeometry(R - 2.84, R - 0.11, 112), warning, 0, 0.019, 0);
band.rotation.x = -PI / 2;
let petals = [],
  petalMesh = new T.InstancedMesh(new T.CircleGeometry(0.043, 5), basic(16758881, { side: T.DoubleSide }), 138);
scene.add(petalMesh);
for (let i = 0; i < 138; i++) petals.push([ran(-R, R), ran(0, 13), ran(-R, R)]);
petalMesh.frustumCulled = !1;
const petalTint = new T.Color();
for (let i = 0; i < petals.length; i++)
  (petalMesh.setColorAt(i, petalTint.set([16772822, 16762771, 16737341, 16703920, 16757914][i % 5])),
    petals[i].push(0, 0, 0));
let temp = new T.Object3D();
function drift(dt, time) {
  ((breeze.value = time),
    sky.material.uniforms.hazeTime && (sky.material.uniforms.hazeTime.value = time),
    terraces.animate(dt),
    petals.forEach((a, i) => {
      if (a[1] < 3.7 && state === "fight")
        for (const c of cars) {
          if (c.dead || c.falling || c.speed < 5) continue;
          const x = a[0] - c.p.x,
            z = a[2] - c.p.z,
            d2 = x * x + z * z;
          if (d2 > 30) continue;
          const flow = dt * min(52, c.speed) * (1 - d2 / 30) * (1 - a[1] / 4);
          ((a[3] += flow * (x - 0.35 * z)), (a[4] += flow * 2.96), (a[5] += flow * (z + 0.35 * x)));
        }
      const drag = Math.exp(-1.85 * dt);
      ((a[3] *= drag),
        (a[4] *= drag),
        (a[5] *= drag),
        (a[0] += dt * (1.3 + sin(i) + a[3])),
        (a[2] += dt * a[5]),
        (a[1] -= dt * (0.68 + cos(i) * 0.37 + 0.18 * sin(i * 4 + time * 3) - a[4])),
        a[0] > R ? (a[0] -= 2 * R) : a[0] < -R && (a[0] += 2 * R),
        abs(a[2]) > R && (a[2] *= -0.98),
        a[1] < -0.2 && ((a[1] = 10), (a[3] = a[4] = a[5] = 0)),
        temp.position.set(a[0], a[1], a[2] + sin(time + i)),
        temp.rotation.set(i + time * 2 + a[4] * 0.41, i * 4 + time, i + a[5] * 0.18),
        temp.scale.set(0.62 + 0.073 * (i % 4), 1.44 + 0.15 * (i % 5), 1),
        temp.updateMatrix(),
        petalMesh.setMatrixAt(i, temp.matrix));
    }),
    (petalMesh.instanceMatrix.needsUpdate = !0));
}
function foundryFinishes() {
  const matList = [];
  function alloy(color, rough, metal = 0.93, scale = 0.34, env = 1) {
    const m = std(color, metal, rough, { ...steelMap, normalScale: new T.Vector2(scale, scale) });
    return (
      (m.envMapIntensity = env),
      (m.customProgramCacheKey = () => "stadium-brushed"),
      (m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec3 incident=normalize(vViewPosition);
        vec3 rr=inverseTransformDirection(reflect(-incident,normal),viewMatrix);
        float aa=max(.002,fwidth(rr.y)*.65);
        float lit=.2+.8*smoothstep(-.3,.74,cos(16.*atan(rr.z,rr.x)));
        float shelf=1.-smoothstep(.005,.022+roughnessFactor*.052+aa,abs(rr.y-.29));
        float lip=1.-smoothstep(.01,.035+aa,abs(rr.y+.113));
        float ray=1.-smoothstep(.012,.047+aa,abs(rr.x+rr.z*.31-.31));
        vec3 bar=vec3(.87,1.08,1.4)*shelf*lit+vec3(1.06,.62,.34)*lip*.6;
        bar+=vec3(.73,.93,1.22)*ray*smoothstep(.17,.45,rr.y);
        float polish=metalnessFactor*(1.23-roughnessFactor);
        vec3 source=outgoingLight+bar*(.2+diffuseColor.rgb)*polish;
        float peak=max(source.r,max(source.g,source.b));
        outgoingLight=source/(1.+.57*peak);
        #include <opaque_fragment>`,
        );
      }),
      matList.push(m),
      m
    );
  }
  const iron = alloy(4807016, 0.54, 0.91, 0.38, 0.81),
    azul = alloy(8951976, 0.46, 0.94, 0.28, 0.86),
    black = alloy(2239801, 0.63, 0.85, 0.28, 0.54),
    bright = alloy(14278111, 0.33, 0.961, 0.19, 0.9),
    bronze = alloy(13799240, 0.41, 0.9, 0.26, 0.98),
    shadow2 = std(856857, 0.22, 0.92),
    whiteSteel = alloy(14080473, 0.58, 0.88, 0.42, 1.05),
    cap = alloy(7636634, 0.55, 0.918, 0.39, 0.8),
    deckMat = alloy(13950182, 0.84, 0.54, 0.33, 0.39);
  function brushedFace() {
    const c = cv(512, 1024),
      g = cv(512, 1024);
    let state2 = 510319;
    const random = () => ((state2 = (Math.imul(state2, 1664525) + 1013904223) >>> 0), state2 / 4294967296),
      a = c.createImageData(512, 1024),
      r = g.createImageData(512, 1024);
    for (let y = 0; y < 1024; y++) {
      const cut = 9 * random() + 6 * Math.sin(0.55 * y) + 6 * Math.sin(0.105 * y);
      for (let x = 0; x < 512; x++) {
        const i = (x + 512 * y) * 4,
          edge = min(x, 511 - x, (y + 0.5) * 0.91, (1024 - 0.5 - y) * 0.91),
          scar = clamp(1 - edge / 35),
          wear = clamp(1 - edge / 6),
          oil = clamp(1 - Math.hypot((abs(x - 256) - 176) * 0.93, abs(y - 512) - 416) / 63),
          value = 198 + cut + 12 * sin(x * 0.031 + y * 9e-3) + 24 * (random() - 0.5) - 55 * scar + 90 * wear - 85 * oil;
        ((a.data[i] = value),
          (a.data[i + 1] = value + 2),
          (a.data[i + 2] = value + 3),
          (a.data[i + 3] = 255),
          (r.data[i] = 255),
          (r.data[i + 1] = 160 + random() * 50 + cut * 1.7 + scar * 31 - wear * 90 + oil * 34),
          (r.data[i + 2] = 237),
          (r.data[i + 3] = 255));
      }
    }
    (c.putImageData(a, 0, 0), g.putImageData(r, 0, 0));
    for (let i = 0; i < 510; i++) {
      const x = random() * 512,
        y = random() * 1024,
        len = 4 + random() * 112;
      (c.save(),
        c.translate(x, y),
        c.rotate(i % 9 ? random() * 0.026 : random() * 2.4),
        (c.fillStyle = i % 4 ? "#21252c30" : "#ffffffad"),
        c.fillRect(0, 0, len, 0.45 + random() * 1.9),
        (c.fillStyle = "#f7faf94f"),
        c.fillRect(0, 2, len * 0.89, 0.92),
        c.restore(),
        (g.fillStyle = "#ff74f6b0"),
        g.fillRect(x, y, len, 1.8));
    }
    for (let s of [-1, 1]) {
      const x0 = 256 + s * 181;
      for (let y of [99, 925]) {
        const ring2 = c.createRadialGradient(x0, y, 9, x0, y, 48);
        (ring2.addColorStop(0, "#0c1421"),
          ring2.addColorStop(0.54, "#242632b8"),
          ring2.addColorStop(1, "#21273200"),
          (c.fillStyle = ring2),
          c.fillRect(x0 - 48, y - 48, 96, 96));
      }
    }
    for (const x of [75, 437])
      for (const y of [99, 925])
        for (const [rad, clr] of [
          [36, "#242f3e"],
          [31, "#596271"],
          [23, "#b8bdc0"],
          [15, "#e3e5eb"],
          [12, "#1b222f"],
        ]) {
          c.beginPath();
          for (let k = 0; k < 6; k++) c.lineTo(x + sin((k * TAU) / 6) * rad, y + cos((k * TAU) / 6) * rad);
          (c.closePath(), (c.fillStyle = clr), c.fill());
        }
    for (const y of [45, 978, 78, 105, 134, 889, 918, 945]) {
      const w2 = y === 45 || y === 978 ? 441 : 195;
      ((c.fillStyle = "#2b3541"),
        c.fillRect(256 - w2 * 0.5, y - 6, w2, 12),
        (c.fillStyle = "#e4eaf3"),
        c.fillRect(256 - w2 * 0.5, y + 2, w2, 4));
    }
    ((cap.map = tex(c)), (cap.roughnessMap = cap.metalnessMap = tex(g, !1)));
  }
  brushedFace();
  function litShoe(lamp) {
    const face = cap.clone();
    return (
      (face.onBeforeCompile = (shader) => {
        (cap.onBeforeCompile(shader),
          (shader.uniforms.pressTint = { value: lamp.emissive }),
          (shader.fragmentShader =
            `uniform vec3 pressTint;
` +
            shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              `
        vec2 q=(vMapUv-.5)*vec2(.996,2.527);
        float offset=abs(.938*q.x+.347*q.y);
        float head=abs(.938*q.y-.347*q.x);
        float lensEdge=exp(-10.*abs(offset-.17))*(1.-smoothstep(.69,.92,head));
        float foot=exp(-11.*abs(abs(q.y)-1.28));
        vec3 heat=min(pressTint,vec3(2.2,1.25,.54));
        outgoingLight*=.62+.19*min(1.,heat.r);
        outgoingLight+=heat*(lensEdge*.19+foot*.26+.021);
        #include <opaque_fragment>`,
            )));
      }),
      (face.customProgramCacheKey = () => "steel-shoe"),
      matList.push(face),
      face
    );
  }
  let envTarget;
  function light2() {
    if (envTarget) return;
    const room = new T.Scene(),
      pm = new T.PMREMGenerator(renderer),
      mat = new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: !1,
        vertexShader: `varying vec3 dir;void main(){dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 dir;
      float band(float x,float c,float w){return 1.-smoothstep(w,w+.013,abs(x-c));}
      void main(){
        vec3 v=normalize(dir);
        float h=v.y,a=atan(v.z,v.x);
        vec3 col=mix(vec3(.033,.045,.072),vec3(.134,.187,.292),smoothstep(-.21,.57,h));
        float bank=smoothstep(-.61,.15,cos(16.*a+.43));
        float ribs=smoothstep(.3,.62,sin(48.*a));
        float slot=smoothstep(-.9,.52,cos(a*8.-.2));
        col+=vec3(.48,.67,.84)*band(h,.225,.067)*(.14+.85*bank);
        col+=vec3(4.1,5.6,7.5)*band(h,.34,.037)*bank;
        col+=vec3(1.65,.84,.38)*band(h,.056,.025)*(.21+.79*slot);
        col+=vec3(.72,.99,1.3)*band(h,-.114,.035)*(.34+.66*ribs);
        col+=vec3(.119,.17,.24)*band(h,-.53,.17);
        col+=vec3(.27,.35,.44)*smoothstep(-.95,-.72,h)*(1.-smoothstep(-.65,.01,h));
        col+=vec3(2.54,3.02,3.81)*band(v.x+.18*v.z,.07,.134)*smoothstep(.48,.68,h);
        col+=vec3(1.57,1.76,2.04)*band(v.z-.24*v.x,-.51,.16)*smoothstep(.34,.56,h);
        col+=vec3(1.65,.86,.38)*band(v.x,.68,.05)*smoothstep(.15,.46,h);
        col+=vec3(.83,.97,1.27)*band(h,.77,.049)*slot;
        col*=1.-.55*band(h,.152,.034);
        gl_FragColor=vec4(col,1.);
      }`,
      }),
      dome = mesh(room, new T.SphereGeometry(128, 48, 24), mat);
    envTarget = pm.fromScene(room, 4e-3, 0.1, 300);
    for (const mat2 of matList) mat2.envMap = envTarget.texture;
    (dome.geometry.dispose(), mat.dispose(), pm.dispose());
  }
  return { iron, azul, black, bright, bronze, shadow: shadow2, whiteSteel, deckMat, light: light2, alloy, litShoe };
}
function fabricatedParts() {
  const stock = /* @__PURE__ */ new Map();
  function plate(parent, mat, w, h, d, x, y, z, b = 0.026, clip = 0.065) {
    if (mobileRender && (h < 0.093 || w < 0.4 || d < 0.23)) return box(parent, mat, w, h, d, x, y, z);
    ((b = min(b, 0.43 * h, w * 0.16, d * 0.16)), (clip = min(max(1e-3, clip), 0.36 * w, 0.36 * d)));
    const key2 = [w, h, d, b, clip].join("|");
    if (!stock.has(key2)) {
      let section2 = function (j, k) {
          const u = w * 0.5 - j,
            v = d * 0.5 - j,
            l = max(1e-3, clip - j * 0.58);
          return [
            [-u + l, k, -v],
            [u - l, k, -v],
            [u, k, -v + l],
            [u, k, v - l],
            [u - l, k, v],
            [-u + l, k, v],
            [-u, k, v - l],
            [-u, k, -v + l],
          ];
        },
        vertex2 = function (a, side2 = !1) {
          (pts.push(...a),
            side2
              ? uv.push((a[0] + a[2]) * 0.81, 0.15 + a[1] * 1.3)
              : uv.push(0.5 + a[0] / (w - 2 * b), 0.5 + a[2] / (d - 2 * b)));
        },
        join2 = function (a, b2) {
          for (let j = 0; j < 8; j++) {
            const k = (j + 1) % 8;
            for (const v of [a[j], b2[j], b2[k], a[j], b2[k], a[k]]) vertex2(v, !0);
          }
        };
      var section = section2,
        vertex = vertex2,
        join = join2;
      const pts = [],
        uv = [],
        lo = section2(b, -h * 0.5),
        mid = section2(0, -h * 0.5 + b),
        edge = section2(0, h * 0.5 - b),
        top = section2(b, h * 0.5);
      for (let j = 1; j < 7; j++) for (const v of [top[0], top[j + 1], top[j], lo[0], lo[j], lo[j + 1]]) vertex2(v);
      (join2(lo, mid), join2(mid, edge), join2(edge, top), stock.set(key2, geo(pts, uv)));
    }
    return mesh(parent, stock.get(key2), mat, x, y, z);
  }
  return plate;
}
function prismGlass(metal) {
  const c = cv(128, 512),
    grad = c.createLinearGradient(0, 0, 128, 0);
  for (const [x, v] of [
    [0, "#393e44"],
    [0.1, "#a4a8ae"],
    [0.22, "#edeeee"],
    [0.48, "#ffffff"],
    [0.82, "#ebeff4"],
    [1, "#4c4c4c"],
  ])
    grad.addColorStop(x, v);
  ((c.fillStyle = grad), c.fillRect(0, 0, 128, 512));
  for (let i = 0; i < 512; i += 16)
    ((c.fillStyle = "#15151599"),
      c.fillRect(0, i, 128, 1.5),
      (c.fillStyle = "#ffffffaa"),
      c.fillRect(0, i + 2, 128, 1));
  const lens2 = metal.alloy(2634817, 0.46, 0.38, 0.08, 0.47);
  return ((lens2.emissiveMap = tex(c)), lens2.emissive.set(4417154), lens2);
}
function buildPresses(city, banks, metal, plate) {
  const { iron, azul, black, bright, bronze, shadow: shadow2 } = metal,
    wells = group(city),
    sleeves = banks.map(() => group(city)),
    signal = [prismGlass(metal), prismGlass(metal)],
    shoes = signal.map(metal.litShoe);
  function bolt(p, x, y, z, r = 0.056) {
    (cyl(p, shadow2, r * 1.37, 0.012, x, y, z, 8),
      cyl(p, bright, r, 0.018, x, y + 7e-3, z, 6),
      mobileRender || cyl(p, black, r * 0.49, 5e-3, x, y + 0.018, z, 6));
  }
  for (const pad2 of padsOnDeck) {
    const bed = group(wells, pad2.x, 0, pad2.z),
      g = group(banks[pad2.bank], pad2.x, 0, pad2.z),
      sockets = group(sleeves[pad2.bank], pad2.x, 0, pad2.z);
    g.rotation.y = bed.rotation.y = sockets.rotation.y = pad2.alongX ? 0 : PI / 2;
    const lamp = signal[pad2.bank];
    (plate(bed, shadow2, 9.89, 0.095, 4.01, 0, -0.028, 0, 0.012, 0.235),
      plate(bed, black, 9.66, 0.061, 3.8, 0, -6e-3, 0, 0.014, 0.189),
      box(bed, shadow2, 9.27, 0.014, 3.37, 0, 0.022, 0),
      box(g, black, 7.91, 0.363, 2.59, 0, -0.225, 0),
      plate(g, iron, 9.14, 0.102, 3.24, 0, -0.042, 0, 0.018, 0.126));
    for (const s of [-1, 1]) {
      (plate(bed, azul, 9.44, 0.058, 0.192, 0, 6e-3, s * 1.84, 0.018, 0.065),
        plate(bed, iron, 0.217, 0.061, 3.59, s * 4.765, 9e-3, 0, 0.017, 0.074),
        box(bed, bright, 9.21, 0.019, 0.027, 0, 0.032, s * 1.924),
        box(bed, shadow2, 8.9, 0.015, 0.055, 0, 0.031, s * 1.795));
      for (const e of [-1, 1])
        (plate(bed, bright, 0.49, 0.064, 0.282, s * 4.535, 0.015, e * 1.798, 0.021, 0.074),
          bolt(bed, s * 4.553, 0.048, e * 1.8, 0.063));
      for (let n = -3; n <= 3; n++) {
        const x = n * 1.322,
          z = s * 1.48;
        if (
          (cyl(sockets, iron, 0.159, 0.063, x, 0.031, z, 10),
          cyl(sockets, bronze, 0.135, 0.059, x, 0.084, z, 10),
          cyl(sockets, black, 0.121, 0.023, x, 0.12, z, 10),
          cyl(g, bright, 0.087, 0.352, x, -0.232, z, mobileRender ? 6 : 12),
          cyl(g, azul, 0.133, 0.039, x, -0.103, z, 10),
          n < 3)
        ) {
          const cx = x + 0.661;
          (box(g, iron, 0.825, 0.317, 0.2, cx, -0.225, s * 1.381),
            box(g, shadow2, 0.688, 0.164, 0.06, cx, -0.211, s * 1.48));
          const teeth = mobileRender ? 1 : 2;
          for (let k = -teeth; k <= teeth; k++)
            box(
              g,
              k === 0 ? bronze : azul,
              0.058,
              0.143,
              0.045,
              cx + (0.245 * k) / teeth,
              -0.209,
              s * 1.537,
            ).rotation.z = -0.42;
        }
      }
      for (const side2 of [-1, 1])
        (plate(sockets, iron, 0.29, 0.2, 0.42, s * 4.31, 0.031, side2 * 0.92, 0.033, 0.048),
          cyl(sockets, bronze, 0.132, 0.055, s * 4.32, 0.141, side2 * 0.92, 10),
          cyl(g, bright, 0.096, 0.317, s * 4.32, -0.222, side2 * 0.92, 10));
      box(g, black, 0.32, 0.36, 2.74, s * 3.99, -0.219, 0);
      for (const n of [-1, 1])
        (box(g, iron, 0.36, 0.204, 0.228, s * 4.367, -0.191, n * 1.247),
          box(g, bright, 0.046, 0.189, 0.092, s * 4.554, -0.19, n * 1.248),
          box(g, iron, 0.364, 0.224, 0.146, s * 4.304, -0.199, n * 0.661),
          box(g, bronze, 0.067, 0.116, 0.174, s * 4.491, -0.196, n * 0.661));
      for (let n = -2; n <= 2; n++) box(g, azul, 0.412, 0.019, 1.25, s * 4.247, -0.192 + n * 0.034, 0);
      (plate(g, azul, 9.11, 0.092, 0.29, 0, 4e-3, s * 1.472, 0.019, 0.067),
        box(g, bright, 8.97, 0.016, 0.043, 0, 0.052, s * 1.587),
        box(g, black, 8.96, 0.022, 0.151, 0, 0.049, s * 1.461));
      for (let j = 0; j < 8; j++) {
        const x = (j - 3.5) * 1.12;
        (box(g, lamp, 0.914, 0.015, 0.082, x, 0.062, s * 1.46),
          box(g, bright, 0.088, 0.023, 0.162, x - 0.535, 0.06, s * 1.46));
      }
      (plate(g, azul, 0.172, 0.089, 2.727, s * 4.504, 8e-3, 0, 0.02, 0.054),
        box(g, black, 0.107, 0.02, 2.42, s * 4.503, 0.047, 0));
      for (const n of [-1, 0, 1]) box(g, lamp, 0.063, 0.018, 0.712, s * 4.505, 0.057, n * 0.806);
    }
    for (let k = 0; k < 8; k++) {
      const x = (k - 3.5) * 1.098,
        shoe = group(g, x, 0, 0);
      plate(shoe, shoes[pad2.bank], 1.062, 0.098, 2.593, 0, 0.012, 0, 0.033, 0.093);
      for (const d of [-1, 1])
        if (!mobileRender) {
          for (const s of [-1, 1]) bolt(shoe, d * 0.351, 0.061, s * 1.024, 0.047);
          (box(shoe, black, 0.94, 0.019, 0.072, 0, 0.063, d * 1.173),
            box(shoe, bright, 0.81, 0.016, 0.027, 0, 0.076, d * 1.184));
          for (let i = 0; i < 3; i++) {
            const z = d * (0.92 + i * 0.066);
            (box(shoe, iron, 0.399, 0.018, 0.037, 0, 0.064, z), box(shoe, azul, 0.395, 9e-3, 0.018, 0, 0.075, z));
          }
        }
      const recess = group(shoe);
      ((recess.rotation.y = -0.354),
        plate(recess, bright, 0.375, 0.024, 1.742, 0, 0.054, 0, 8e-3, 0.063),
        plate(recess, shadow2, 0.324, 0.021, 1.686, 0, 0.062, 0, 7e-3, 0.064),
        plate(recess, lamp, 0.219, 0.014, 1.55, 0, 0.073, 0, 5e-3, 0.05));
      for (const s of [-1, 1]) box(recess, bronze, 0.021, 0.018, 1.49, s * 0.128, 0.071, 0);
    }
  }
  (merge(wells),
    wells.traverse((o) => {
      o.castShadow = !1;
    }));
  for (const g of banks)
    (merge(g),
      g.traverse((o) => {
        o.isMesh && (o.castShadow = [iron, black, ...shoes].includes(o.material));
      }));
  for (const g of sleeves)
    (merge(g),
      (g.visible = !1),
      g.traverse((o) => {
        o.castShadow = !1;
      }));
  function seat(i, h) {
    const rack = sleeves[i];
    ((rack.visible = h > 0.081), (rack.position.y = min(0, h - 0.261)));
  }
  return { signal, seat };
}
function cladGrandstand({ fixed, polar, plate, finishes, cyan, white, honey }) {
  const { iron, black, azul, bright, bronze, shadow: shadow2, whiteSteel } = finishes;
  function hub(p, x, y, z, r) {
    ((cyl(p, black, r, 0.17, x, y, z, 10).rotation.x = PI / 2),
      (cyl(p, bronze, r * 0.79, 0.095, x, y, z - 0.104, 10).rotation.x = PI / 2),
      (cyl(p, bright, r * 0.48, 0.118, x, y, z - 0.154, 6).rotation.x = PI / 2));
  }
  for (let i = 0; i < 32; i++) {
    const az = (i * TAU) / 32,
      main = polar(fixed, az + PI / 32, 46.23, 3.46);
    ((main.rotation.x = 0.526),
      box(main, black, 1.18, 6.72, 1.36, 0, 0, 0),
      box(main, iron, 0.84, 6.39, 0.24, 0, 0, -0.715),
      box(main, shadow2, 0.56, 5.32, 0.14, 0, 0, -0.844));
    for (const s of [-1, 1])
      (plate(main, azul, 0.241, 6.46, 0.46, 0.446 * s, 0, -0.844, 0.048, 0.054),
        box(main, bright, 0.063, 5.23, 0.113, 0.39 * s, 0.03, -1.05),
        mobileRender || box(main, black, 0.087, 5.2, 0.072, 0.516 * s, 0.06, -1.057),
        box(main, azul, 1.41, 0.57, 0.55, 0, 2.75 * s, -0.822),
        box(main, bright, 1.432, 0.087, 0.58, 0, 2.51 * s, -0.822),
        box(main, bronze, 0.81, 0.102, 0.136, 0, 2.362 * s, -0.918));
    (box(main, cyan, 0.107, 3.86, 0.081, 0, 0.18, -0.935), hub(main, 0, -2.67, -1.119, 0.312));
    const lower = polar(fixed, az, 44.43, 0.51);
    (box(lower, iron, 8.89, 0.89, 1.21, 0, -0.11, 0),
      plate(lower, azul, 8.65, 0.29, 0.61, 0, 0.24, -0.59, 0.055, 0.134),
      box(lower, bright, 8.23, 0.057, 0.19, 0, 0.364, -0.85),
      box(lower, black, 8.52, 0.41, 0.272, 0, -0.07, -0.714));
    for (const s of [-1, 1])
      ((box(lower, azul, 0.61, 0.47, 0.3, s * 3.74, -0.113, -0.805).rotation.z = s * 0.29),
        box(lower, bright, 2.48, 0.052, 0.112, s * 2.05, -0.127, -0.856),
        box(lower, i % 3 ? cyan : honey, 2.48, 0.058, 0.112, s * 2.05, 0.017, -0.858));
    const ledge = polar(fixed, az, 47.13, 6.01);
    (box(ledge, black, 9.39, 0.813, 0.822, 0, 0, 0),
      box(ledge, bright, 9.325, 0.082, 0.358, 0, 0.392, -0.391),
      box(ledge, azul, 9.315, 0.147, 0.358, 0, -0.328, -0.396));
    for (const s of [-1, 1]) {
      if ((box(ledge, iron, 2.17, 0.37, 0.25, s * 3.195, 0.032, -0.416), !mobileRender))
        for (let n = -2; n <= 2; n++)
          box(ledge, bright, 0.084, 0.315, 0.087, s * (3.186 + 0.302 * n), 0.054, -0.566).rotation.z = -0.39 * s;
      box(ledge, i % 2 ? cyan : honey, 1.68, 0.052, 0.146, s * 1.12, 0.019, -0.469);
    }
    const eave = polar(fixed, az, 49.67, 11.22);
    ((box(eave, black, 9.96, 0.518, 4.93, 0, 0.04, 1.84).rotation.x = -0.096),
      plate(eave, iron, 9.67, 0.48, 1.08, 0, -0.16, -0.43, 0.082, 0.217),
      box(eave, bright, 9.42, 0.076, 0.19, 0, -0.318, -0.974),
      box(eave, azul, 9.58, 0.16, 0.63, 0, 0.15, -0.785));
    for (const s of [-1, 1]) {
      if (
        ((box(eave, iron, 0.253, 0.37, 4.26, s * 4.329, -0.93, 1.138).rotation.x = 0.655),
        (box(eave, azul, 0.174, 0.254, 3.92, s * 4.398, -1.175, 0.977).rotation.x = 0.652),
        mobileRender || (box(eave, bright, 0.15, 0.085, 3.88, s * 4.15, -1.25, 0.977).rotation.x = 0.652),
        box(eave, black, 2.37, 0.29, 0.093, s * 2.791, -0.038, -1.019),
        !mobileRender)
      )
        for (let n = -1; n <= 1; n++) box(eave, azul, 0.548, 0.15, 0.117, s * (2.812 + 0.726 * n), -0.048, -1.061);
      ((box(eave, bronze, 0.19, 0.718, 0.57, s * 4.505, -0.047, -0.807).rotation.z = s * 0.274),
        box(eave, white, 0.622, 0.092, 0.154, s * 0.477, -0.062, -1.034));
    }
    if (i % 2) {
      const light2 = polar(fixed, az, 51.35, 15.56);
      (box(light2, iron, 5.91, 0.228, 0.67, 0, 0.383, 0.142), box(light2, black, 5.132, 0.232, 0.58, 0, -3.37, 0.18));
      for (let s of [-1, 1])
        ((box(light2, azul, 0.29, 5.72, 0.746, s * 2.458, -1.573, 0.148).rotation.z = -s * 0.225),
          (box(light2, bright, 0.107, 5.62, 0.165, s * 2.48, -1.573, -0.234).rotation.z = -s * 0.225),
          (box(light2, azul, 0.177, 6.126, 0.186, -s * 0.43, -1.53, 0.26 + s * 0.105).rotation.z = s * 0.925),
          box(light2, azul, 8.07, 0.193, 1.22, 0, 1.61 + s * 1.138, 0.01),
          box(light2, bright, 0.248, 2.35, 1.138, s * 3.991, 1.609, 0.011),
          hub(light2, s * 3.85, 1.61, -0.68, 0.261));
    }
    if (i % 4 === 0) {
      const panel2 = polar(fixed, az, 46.52, 7.4);
      for (const s of [-1, 1]) {
        (box(panel2, azul, 14.48, 0.241, 0.764, 0, s * 1.776, 0),
          box(panel2, bright, 14.44, 0.069, 0.12, 0, s * 1.875, -0.408),
          box(panel2, iron, 0.653, 3.737, 1.07, s * 7.125, 0, 0.027),
          box(panel2, bright, 0.129, 2.61, 0.19, s * 6.943, 0, -0.559));
        for (let k = -1; k <= 1; k++) box(panel2, bronze, 0.247, 0.154, 0.083, s * 7.252, k * 0.353, -0.535);
      }
    }
  }
  for (let i = 0; i < 48; i++) {
    const collar = polar(fixed, (TAU * i) / 48, 36.118, -1.513);
    (box(collar, iron, 4.719, 2.17, 0.177, 0, -0.011, 0),
      box(collar, black, 4.42, 1.68, 0.146, 0, -0.047, 0.121),
      box(collar, azul, 4.682, 0.166, 0.38, 0, 0.94, 0.116),
      box(collar, bright, 4.62, 0.065, 0.377, 0, -1.03, 0.12));
    for (const s of [-1, 1])
      ((box(collar, azul, 0.28, 2.37, 0.302, s * 2.117, -0.17, 0.223).rotation.z = -s * 0.104),
        (box(collar, iron, 0.156, 2.27, 0.16, s * 1.06, -0.031, 0.224).rotation.z = s * 0.832),
        box(collar, i % 3 ? cyan : honey, 0.553, 0.14, 0.187, s * 1.74, 0.517, 0.254));
  }
}
function equipSteelStands({ fixed, polar, box: box2, face, inkMap, iron, black, azul, cyan, honey, white }) {
  const c = cv(1024, 128);
  ((c.fillStyle = "#101f34"), c.fillRect(0, 0, 1024, 128));
  for (let i = 0; i < 4; i++)
    ((c.fillStyle = "#1d344a"),
      c.fillRect(i * 256 + 3, 7, 249, 113),
      (c.fillStyle = i % 2 ? "#f9b755" : "#89e6ff"),
      c.beginPath(),
      c.moveTo(i * 256 + 12, 9),
      c.lineTo(i * 256 + 56, 9),
      c.lineTo(i * 256 + 28, 119),
      c.lineTo(i * 256 + 12, 119),
      c.fill(),
      (c.font = "italic 900 86px Arial"),
      (c.textAlign = "center"),
      c.fillText("0" + (i + 1), i * 256 + 135, 93),
      (c.fillStyle = "#badaf2"),
      c.fillRect(i * 256 + 210, 19, 24, 4),
      c.fillRect(i * 256 + 207, 30, 21, 4),
      c.fillRect(i * 256 + 204, 41, 19, 4));
  const tags = [];
  for (let i = 0; i < 4; i++) {
    const tile = cv(256, 128);
    (tile.drawImage(c.canvas, i * 256, 0, 256, 128, 0, 0, 256, 128), tags.push(inkMap(tile)));
  }
  for (let i = 0; i < 48; i++) {
    const pod = polar(fixed, (TAU * i) / 48, 43.65);
    (box2(pod, black, 5.84, 0.84, 1.68, 0, -1.01, 0.09),
      box2(pod, iron, 5.78, 0.27, 1.72, 0, -0.45, 0),
      box2(pod, azul, 4.86, 0.51, 0.24, 0, -1.01, -0.8));
    for (const s of [-1, 1])
      (box2(pod, iron, 0.3, 2.65, 0.49, s * 2.6, -2.58, -0.34),
        (box2(pod, azul, 0.21, 3.1, 0.19, s * 1.51, -2.63, -0.74).rotation.z = -s * 0.82),
        box2(pod, honey, 0.62, 0.093, 0.12, s * 2.25, -0.48, -0.91));
    (box2(pod, i % 3 ? cyan : honey, 3.18, 0.065, 0.1, 0, -0.77, -0.946),
      box2(pod, black, 2.9, 0.22, 0.12, 0, -1.12, -0.93));
    for (let n = 0; n < 4; n++) box2(pod, iron, 0.07, 0.28, 0.11, n * 0.55 - 0.8, -1.13, -1.02).rotation.z = -0.52;
    if (i % 3 === 0) {
      const v = polar(fixed, (TAU * i) / 48, 50.3);
      box2(v, iron, 0.68, 4.46, 0.91, 0, 12.76, 1.1);
      for (const side2 of [-1, 1])
        ((box2(v, azul, 0.224, 3.11, 0.46, side2 * 1.31, 12.67, 1.91).rotation.x = -0.68),
          box2(v, azul, 0.135, 2.33, 0.34, side2 * 2.108, 13.851, 0.387),
          box2(v, iron, 4.31, 0.105, 0.36, 0, 13.86 + side2 * 1.121, 0.451));
      (box2(v, black, 4.16, 2.16, 0.49, 0, 13.85, 0.5),
        face(v, tags[floor(i / 12)], 3.94, 1.97, 0, 13.85, 0.218),
        box2(v, cyan, 3.82, 0.056, 0.12, 0, 12.74, 0.2));
    }
  }
  for (let i = 0; i < 64; i++) {
    const g = polar(fixed, (TAU * (i + 0.5)) / 64, 50.85);
    for (const y of [11.68, 12.59]) box2(g, iron, 5.07, 0.17, 0.27, 0, y, 0);
    for (const s of [-1, 1]) box2(g, azul, 0.135, 2.7, 0.19, s * 1.236, 12.14, -0.01).rotation.z = s * 1.224;
    if ((box2(g, i % 4 === 2 ? honey : cyan, 4.39, 0.067, 0.1, 0, 11.67, -0.169), i % 2 === 0))
      for (const s of [-1, 1]) box2(g, white, 0.44, 0.092, 0.18, s * 0.39, 11.32, -0.33);
  }
}
function liftGuideLight(city, slots) {
  const data = [0, 1].map((bank) => {
    const uniforms = { armed: { value: 0 }, raised: { value: 0 }, progress: { value: 0 }, pulse: { value: 0 } },
      glowmat = new T.ShaderMaterial({
        ...blend,
        uniforms,
        vertexShader: `varying vec2 co;
      void main(){co=(uv-.5)*vec2(12.6,6.4);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 co;uniform float armed,raised,progress,pulse;
      void main(){
        vec2 p=abs(co),e=p-vec2(4.73,1.84);
        float d=length(max(e,0.))+min(max(e.x,e.y),0.);
        if(d<-.11)discard;
        float edge=exp(-4.2*abs(d))+.19*exp(-1.8*abs(d));
        float tick=1.-smoothstep(.29,.35,abs(fract((p.x+.055)*1.85)-.5));
        float ramp=smoothstep(.966,1.,progress+p.x*.212);
        float slot=tick*smoothstep(1.98,2.03,p.y)*(1.-smoothstep(2.13,2.17,p.y))*(1.-smoothstep(4.36,4.42,p.x));
        vec3 tint=mix(vec3(1.,.52,.025),vec3(1.,.095,.008),raised);
        float spill=edge*(.14+.62*pulse)*(.43+.57*raised);
        gl_FragColor=vec4(tint*(spill+slot*(.21+ramp*1.55))*armed,1.);
      }`,
      }),
      parent = group(city);
    for (const plate of slots)
      if (bank === plate.bank) {
        const slat = mesh(parent, new T.PlaneGeometry(12.6, 6.4), glowmat, plate.x, 0.022, plate.z);
        ((slat.rotation.order = "YXZ"), slat.rotation.set(-PI / 2, plate.alongX ? 0 : PI / 2, 0));
      }
    return (merge(parent), { parent, uniforms });
  });
  return (phase, play) => {
    for (let i = 0; i < 2; i++) {
      const { parent, uniforms: u } = data[i];
      ((parent.visible = !!play && i === phase.bank && (phase.warning || phase.raised)),
        parent.visible &&
          ((u.armed.value = smooth(LIFT.warn, LIFT.warn + 8, phase.t)),
          (u.raised.value = phase.raised ? 1 : 0),
          (u.progress.value = clamp((phase.t - LIFT.warn) / (LIFT.rise - LIFT.warn))),
          (u.pulse.value = phase.raised
            ? 0.58 + 0.15 * sin(phase.t * 0.091)
            : 0.56 + 0.44 * sin((phase.t - LIFT.warn) * 0.17))));
    }
  };
}
function brushSteel(c, rand, polygon, strip, trace) {
  for (const r of [212, 456, 647, 804, 912]) {
    (c.save(), c.rotate(rand(3)));
    for (let i = 0; i < 36; i++) {
      const span = TAU / 36;
      (trace(c, r, 1.45, "#9cbdcd38", 0, span * 0.81), trace(c, r + 1.5, 1.7, "#0d1b2c69", 0, span * 0.81));
      for (const x of [r - 5, r + 6]) (strip(c, x, 1, 3.8, 3.8, "#0e1f34"), strip(c, x, 4.6, 3.8, 1.1, "#bededb8f"));
      c.rotate(span);
    }
    c.restore();
  }
  for (let k = 0; k < 8; k++) {
    (c.save(), c.rotate((k * PI) / 4 + PI / 8));
    for (const s of [-1, 1]) {
      const y = s * 23;
      (polygon(
        c,
        [
          [820, y],
          [887, y],
          [900, y + s * 13],
          [861, y + s * 13],
          [852, y + s * 6],
          [820, y + s * 6],
        ],
        "#142939b5",
      ),
        strip(c, 825, y, 26, 2 * s, "#a1d0d982"));
      for (let i = 0; i < 6; i++) strip(c, 858 + i * 5, y + s * 2, 2, 7 * s, "#73adc580");
    }
    for (let i = 0; i < 24; i++) {
      const start = ranLocal(340, 901),
        pos = ranLocal(-94, 94);
      strip(c, start, pos, rand(62), 0.7 + rand(0.8), "#c1e3f831");
    }
    c.restore();
  }
  function ranLocal(a, b) {
    return a + rand(b - a);
  }
}
function cheeringLights(city) {
  const positions = [],
    uv = [],
    indices = [],
    motion = [];
  for (let i = 0; i < (mobileRender ? 450 : 940); i++) {
    const tier = i % 3 === 0,
      a = i * 2.399963,
      seat = (i * 0.69147) % 1,
      r = (tier ? 48.72 : 45.03) + seat * 3.39,
      h = (tier ? 6.58 : 0.98) + seat * (tier ? 3.59 : 5.4),
      k = positions.length / 3;
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ])
      (positions.push(r * sin(a), h, r * cos(a)), uv.push(x, y), motion.push(a % TAU, (i * 0.35716) % 1));
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = geo(positions, uv, indices);
  geometry.setAttribute("phase", new T.Float32BufferAttribute(motion, 2));
  const uniforms = { time: { value: 0 }, cheer: { value: 0 } },
    m = mesh(
      city,
      geometry,
      new T.ShaderMaterial({
        ...blend,
        uniforms,
        vertexShader: `uniform float time,cheer;attribute vec2 phase;
      varying vec2 st; varying vec3 colorV;
      void main(){
        st=uv;float k=phase.y,az=phase.x;
        float band=.5+.5*sin(az*4.-time*2.6);
        float pulse=sin(az*17.+k*75.+time*(3.6+2.7*k));
        float rise=.33*band+.55*cheer;
        float y=(st.y-.19)*(.27+k*.28+rise*.31);
        float side=y*(.46*pulse+.27*sin(az*17.))+(st.x-.5)*.117;
        vec3 q=position+vec3(cos(az)*side,y+.071*pulse+.21*rise,-sin(az)*side);
        vec3 hue=mod(az*6.+floor(k*10.),1.)>.55?vec3(.16,.68,1.):vec3(1.,.36,.071);
        colorV=hue*(.56+.37*pulse+.46*band+.85*cheer);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
        fragmentShader: `varying vec2 st;varying vec3 colorV;
      void main(){
        float glow=1.-smoothstep(.08,.51,abs(st.x-.5));
        gl_FragColor=vec4(colorV*glow*smoothstep(0.,.3,st.y),1.);
      }`,
      }),
    );
  return (
    (m.name = "SteelSpectators"),
    (m.frustumCulled = !1),
    (t, action) => {
      ((uniforms.time.value = t), (uniforms.cheer.value = action));
    }
  );
}
let chosenVenue = 5;
const steelCity = (() => {
  const city = group(scene),
    fixed = group(city),
    banks = [group(city), group(city)];
  city.visible = !1;
  let artSeed = 18329;
  function rand(n = 1) {
    return ((artSeed = (Math.imul(artSeed, 1664525) + 1013904223) >>> 0), (n * artSeed) / 4294967296);
  }
  function flatMap(c) {
    return tex(c, !0);
  }
  function inkMap(c, overrides = {}) {
    return basic(16777215, { map: flatMap(c), ...overrides });
  }
  function face(p, mat, w, h, x, y, z) {
    const m = mesh(p, new T.PlaneGeometry(w, h), mat, x, y, z);
    return ((m.rotation.y = PI), m);
  }
  function polar(p, az, r, h = 0) {
    const g = group(p, sin(az) * r, h, cos(az) * r);
    return ((g.rotation.y = az), g);
  }
  function roofRing(mat, r, y, w, h) {
    const c = mesh(fixed, new T.CylinderGeometry(r + w, r, h, 96, 1, !0), mat, 0, y, 0);
    c.material.side = T.DoubleSide;
  }
  function polygon(c, points, col) {
    ((c.fillStyle = col), c.beginPath());
    for (const [x, y] of points) c.lineTo(x, y);
    (c.closePath(), c.fill());
  }
  function strip(c, x, y, w, h, color) {
    ((c.fillStyle = color), c.fillRect(x, y, w, h));
  }
  function trace(c, r, w, col, from = 0, to = TAU) {
    ((c.lineWidth = w), (c.strokeStyle = col), c.beginPath(), c.arc(0, 0, r, from, to), c.stroke());
  }
  function plating() {
    const c = cv(mobileRender ? 1536 : 2048),
      n = c.canvas.width;
    (c.translate(n / 2, n / 2), c.scale(n / 2048, n / 2048), strip(c, -1024, -1024, 2048, 2048, "#354558"));
    const rings = [0, 166, 327, 474, 656, 796, 940, 1024];
    for (let j = 0; j < 7; j++) {
      const a = rings[j],
        b = rings[j + 1],
        steps2 = [4, 12, 16, 24, 36, 48, 64][j];
      (c.save(), c.rotate(j % 2 ? PI / steps2 : 0));
      for (let k = 0; k < steps2; k++) {
        const d = TAU / steps2;
        (c.beginPath(), c.arc(0, 0, b, 0, d), c.arc(0, 0, a, d, 0, !0), c.closePath());
        const l = 48 + floor(rand(12)) + j * 2;
        if (
          ((c.fillStyle = "rgb(" + l + "," + (l + 17) + "," + (l + 36) + ")"),
          c.fill(),
          (c.strokeStyle = "#142332"),
          (c.lineWidth = 2),
          c.stroke(),
          trace(c, b - 2, 1.2, "#899bac75", 0, d),
          j > 1)
        ) {
          for (const r of [a + 9, b - 9]) (strip(c, r, 7, 5, 5, "#192636"), strip(c, r, 12, 5, 1, "#acc3d6"));
          j === 6 &&
            (polygon(
              c,
              [
                [948, 7],
                [998, 32],
                [998, 53],
                [948, 28],
              ],
              k % 4 ? "#d58f3c" : "#edbe6d",
            ),
            strip(c, 1004, 2, 9, 93, "#ffe1a1"));
        }
        c.rotate(d);
      }
      c.restore();
    }
    for (const r of [174, 469, 790, 933, 1002]) trace(c, r, 3.2, "#a8ddec90");
    for (const r of [160, 814]) trace(c, r, 6, "#87cfdf");
    for (let k = 0; k < 120; k++)
      (c.rotate(TAU / 120),
        strip(c, 916, 0, k % 5 ? 9 : 18, 2, "#afcfd6"),
        k % 3 === 0 && strip(c, 144, 0, 10, 4, "#b6eaf5"));
    for (let k = 0; k < 4; k++) {
      (c.save(), c.rotate((k * PI) / 2));
      for (const x of [-150, 150]) {
        strip(c, x - 2, 172, 4, 491, "#99c5de79");
        for (let y = 189; y < 659; y += 34) strip(c, x - 5, y, 10, 9, "#9edbe59a");
      }
      for (let j = 0; j < 3; j++) {
        const y = 385 + 20 * j;
        polygon(
          c,
          [
            [-68, y + 28],
            [0, y],
            [68, y + 28],
            [68, y + 41],
            [0, y + 13],
            [-68, y + 41],
          ],
          j === 0 ? "#e8e7cb" : "#b4d1db70",
        );
      }
      ((c.fillStyle = "#a8cee198"),
        (c.font = "italic 900 58px Arial"),
        (c.textAlign = "center"),
        c.fillText("0" + (k + 1), 0, 754));
      for (const side2 of [-1, 1])
        (c.save(),
          c.scale(side2, 1),
          polygon(
            c,
            [
              [73, 750],
              [90, 716],
              [158, 716],
              [138, 726],
              [101, 726],
              [88, 750],
            ],
            "#8bb5c880",
          ),
          c.restore());
      c.restore();
    }
    for (let i = 0; i < 2; i++)
      (polygon(
        c,
        [
          [-107, 26],
          [0, -99],
          [107, 26],
          [55, 5],
          [0, -50],
          [-55, 5],
        ],
        i ? "#ffce87" : "#a7e9ff",
      ),
        c.rotate(PI));
    polygon(
      c,
      [
        [-24, 0],
        [0, -25],
        [24, 0],
        [0, 25],
      ],
      "#f1e9d4",
    );
    for (let j = 0; j < 6500; j++) {
      const x = rand(2e3) - 1e3,
        y = rand(2e3) - 1e3;
      strip(c, x, y, rand(52) + 1, rand(1.6), j % 2 ? "#dcecfe10" : "#08132216");
    }
    for (let i = 0; i < 70; i++) {
      (c.save(), c.translate(rand(1520) - 760, rand(1520) - 760));
      const r = 220 + rand(380),
        a = rand(TAU);
      (trace(c, r, 5, "#1219251a", a, a + rand(1.05)), trace(c, r + 26, 5, "#0d15251c", a, a + 0.68), c.restore());
    }
    return (brushSteel(c, rand, polygon, strip, trace), flatMap(c));
  }
  const canvasDeck = plating(),
    finishes = foundryFinishes(),
    plate = fabricatedParts(),
    { iron, azul, black, bright, bronze, whiteSteel, deckMat: metal } = finishes;
  (cutForLifts(metal, 1),
    (metal.map = canvasDeck),
    (metal.roughnessMap = groundMap.roughnessMap),
    (metal.normalMap = groundMap.normalMap),
    (metal.metalnessMap = null));
  const original = deck.material,
    cyan = glow(5430271, 2.2),
    white = glow(14022143, 3.5),
    honey = glow(16750124, 2.08),
    scarlet = glow(16730651, 1.95),
    evening = mesh(
      city,
      new T.SphereGeometry(345, 52, 26),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: !1,
        vertexShader:
          "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 d;
    void main(){
      vec3 u=normalize(d);
      float h=max(0.,u.y);
      vec3 c=mix(vec3(.33,.20,.29),vec3(.035,.098,.235),smoothstep(.01,.31,h));
      c=mix(c,vec3(.004,.009,.053),smoothstep(.23,.81,h));
      float rim=length(u-normalize(vec3(-.46,.42,1.)));
      c+=vec3(.74,.90,1.)*(.0022/(.004+rim*rim)+2.*(1.-smoothstep(.050,.052,rim)));
      c+=.07*vec3(.35,.64,1.)*pow(max(0.,sin(u.x*20.+u.z*11.)),4.)*exp(-12.*h);
      float a=atan(u.z,u.x),ridge=sin(9.*a+5.*h)*.5+.34*sin(19.*a-9.*h)+.16*sin(53.*a);
      float veil=exp(-10.*abs(h-.298-.025*ridge));
      c+=vec3(.108,.033,.047)*veil*veil;
      vec2 stars=vec2(145.*a,190.*h);
      float pin=fract(sin(dot(floor(stars),vec2(41.31,79.7)))*4561.26);
      c+=vec3(.6,.77,1.)*smoothstep(.993,1.,pin)*(1.-smoothstep(.02,.22,length(fract(stars)-.5)))*smoothstep(.24,.57,h);
      gl_FragColor=vec4(c,1.);
    }`,
      }),
    );
  ((evening.frustumCulled = !1), (evening.castShadow = evening.receiveShadow = !1));
  const towers = [];
  for (let k = 0; k < 4; k++) {
    const c = cv(128, 512);
    strip(c, 0, 0, 128, 512, ["#15243e", "#263957", "#162741", "#102039"][k]);
    for (let i = 0; i < 8; i++) {
      strip(c, i * 16, 0, 1, 512, "#39546e");
      for (let j = 0; j < 42; j++)
        rand() < 0.46 &&
          strip(
            c,
            i * 16 + 2,
            j * 12 + 2,
            11,
            rand(5) + 1,
            rand() < 0.1 ? "#e6b78b" : rand() < 0.4 ? "#5181a2" : "#355372",
          );
    }
    for (let j = 0; j < 4; j++) strip(c, 0, j * 126 + 29, 128, 4, "#121d33");
    k === 1 && strip(c, 118, 0, 3, 485, "#7ceaff");
    const shell = finishes.alloy(11715278, 0.54, 0.66, 0.13, 0.59);
    ((shell.map = flatMap(c)),
      (shell.emissiveMap = shell.map),
      shell.emissive.set(11194360),
      (shell.emissiveIntensity = 0.59),
      towers.push(shell));
  }
  for (let i = 0; i < 100; i++) {
    const r = 77 + rand(56),
      g = polar(fixed, (i * TAU) / 100 + rand(0.026), r),
      h = 13 + rand(26) + (i % 9 === 1 ? 15 : 0),
      w = 4.7 + rand(8);
    (box(g, towers[i % 4], w, h, w * 0.81, 0, h / 2 - 4, 0), box(g, black, w + 0.15, 1, w * 0.83, 0, h - 4, 0));
    for (const s of [-1, 1])
      (box(g, i % 3 ? iron : azul, 0.269, h - 0.1, 0.476, s * (w * 0.5 - 0.094), h * 0.5 - 4, -w * 0.395),
        !mobileRender && i % 3 === 1 && box(g, iron, 0.24, h * 0.64, 0.283, s * w * 0.306, h * 0.68 - 4, -w * 0.413));
    (box(g, azul, w + 0.22, 0.186, w * 0.856, 0, h - 3.469, 0),
      !mobileRender && i % 2 === 1 && box(g, iron, w + 0.12, 0.302, w * 0.847, 0, h * 0.68 - 4, 0),
      i % 3 === 0 &&
        (box(g, iron, w * 0.71, 3.6, w * 0.61, 0, h - 2, 0),
        box(g, azul, 0.18, 5, 0.18, 0, h + 1, 0),
        box(g, scarlet, 0.34, 0.4, 0.34, 0, h + 3.5, 0),
        box(g, i % 2 ? cyan : honey, w, 0.23, 0.08, 0, h - 5, -w * 0.41)));
  }
  cyl(fixed, cutForLifts(black.clone()), 98, 0.5, 0, FLOOR - 0.25, 0, 128);
  for (const r of [37.8, 39.6, 41.9, 44.4]) ring(fixed, r === 39.6 ? honey : azul, r, 0.11, 0, FLOOR + 0.05, 0, 120);
  (roofRing(iron, 45.3, -1.5, 0, 5.6), roofRing(black, 52.67, 4.2, 0, 8.7), roofRing(iron, 52.4, 9.5, 0, 5.5));
  const steps = basic(14147836, { map: standAtlas.rows(40, 7, "#0a1526", 20), side: T.DoubleSide });
  ((steps.map.repeat.x = 12), roofRing(steps, 45.4, 3.66, 3.45, 5.65), roofRing(steps, 49.1, 8.29, 3.4, 3.76));
  for (const [r, h, w, m] of [
    [45, 0.78, 0.33, cyan],
    [45, 1.04, 0.07, white],
    [48.35, 6.37, 0.17, cyan],
    [52, 10.35, 0.25, honey],
    [51, 11.3, 0.09, cyan],
  ])
    roofRing(m, r, h, 0, w);
  const poster = cv(768, 144);
  strip(poster, 0, 0, 768, 144, "#092038");
  for (let x = -44; x < 810; x += 19)
    polygon(
      poster,
      [
        [x, 0],
        [x + 7, 0],
        [x - 51, 144],
        [x - 58, 144],
      ],
      "#12334e",
    );
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      (poster.save(), poster.translate(384, 72), poster.scale(s, 1));
      const x = 235 + i * 45;
      (polygon(
        poster,
        [
          [x + 38, -51],
          [x, -2],
          [x + 38, 51],
          [x + 66, 51],
          [x + 28, -2],
          [x + 66, -51],
        ],
        i ? "#4ad4ff" : "#ffb450",
      ),
        poster.restore());
    }
  ((poster.textAlign = "center"),
    (poster.fillStyle = "#bcf4ff"),
    (poster.font = "italic 900 65px Arial"),
    poster.fillText("STEEL  CITY", 384, 75),
    (poster.fillStyle = "#ffce86"),
    (poster.font = "bold 24px Arial"),
    poster.fillText("W U L I N G    /    1   V   1", 384, 116));
  const banner = inkMap(poster),
    glare = cv(128, 128),
    halo = glare.createRadialGradient(64, 64, 0, 64, 64, 64);
  (halo.addColorStop(0, "#c6faffdc"),
    halo.addColorStop(0.24, "#75caff4b"),
    halo.addColorStop(1, "#408eff00"),
    strip(glare, 0, 0, 128, 128, halo));
  const glowFace = inkMap(glare, { ...blend, opacity: 0.55 });
  for (let i = 0; i < 32; i++) {
    const g = polar(fixed, (TAU * i) / 32, 48.4);
    (box(g, iron, 9.2, 0.65, 1.13, 0, 6.15, 0), box(g, black, 9.52, 0.85, 3.63, 0, 11.18, 3.65));
    for (const s of [-1, 1])
      ((box(g, iron, 0.51, 5.17, 1.13, s * 4.6, 8.75, 2.18).rotation.x = 0.72),
        (box(g, azul, 0.174, 4.26, 0.66, s * 4.6, 8.74, 1.742).rotation.x = 0.72));
    if (i % 4 === 0)
      (box(g, black, 13.93, 3.51, 0.68, 0, 7.4, -1.8),
        face(g, banner, 13.7, 2.85, 0, 7.39, -2.2),
        box(g, cyan, 13.71, 0.11, 0.16, 0, 8.98, -2.16));
    else if (i % 2 === 1) {
      const mast = group(g, 0, 0, 3);
      (box(mast, iron, 0.58, 6.7, 0.76, 0, 14, 0), box(mast, black, 7.72, 2.14, 1.06, 0, 17.17, 0));
      for (let n = 0; n < 8; n++)
        for (let j = 0; j < 2; j++) box(mast, white, 0.7, 0.57, 0.2, (n - 3.5) * 0.91, 16.76 + j * 0.79, -0.61);
      face(mast, glowFace, 13.6, 6.23, 0, 17.15, -0.78);
    }
  }
  (equipSteelStands({ fixed, polar, box, face, inkMap, iron, black, azul, cyan, honey, white }),
    cladGrandstand({ fixed, polar, plate, finishes, cyan, white, honey }),
    merge(fixed),
    fixed.traverse((o) => {
      ((o.castShadow = !1), (o.receiveShadow = !1));
    }));
  const { signal, seat } = buildPresses(city, banks, finishes, plate),
    standScale = COURSES[1].radius / 36;
  fixed.scale.set(standScale, 1, standScale);
  const cityLights = group(city);
  cityLights.scale.copy(fixed.scale);
  const guides = liftGuideLight(city, padsOnDeck),
    cheer = cheeringLights(cityLights),
    signalBlue = new T.Color(3895685),
    amberLamp = new T.Color(16759339),
    hotLamp = new T.Color(16730892);
  function render(cinematic) {
    ((key.intensity = 3.43 - 2.42 * cinematic),
      (fill.intensity = 1.2 - 0.63 * cinematic),
      (rim.intensity = 2.58 + cinematic * 1.36),
      cin || rim.color.set(8970239),
      (scene.environmentIntensity = 0.62 - 0.31 * cinematic));
    const phase = liftState(),
      play = hasLifts() && state === "fight";
    (guides(phase, play), cheer(filmTime, cin || exchange || state === "score" ? 1 : clamp(hitGlow)));
    for (let b = 0; b < 2; b++) {
      const lit = play && b === phase.bank,
        lamp = signal[b].emissive;
      ((banks[b].position.y = lit ? phase.height : 0),
        seat(b, banks[b].position.y),
        lit && phase.warning
          ? lamp.copy(amberLamp).multiplyScalar(1.12 + 1.07 * (1 + sin((phase.t - LIFT.warn) * 0.17)))
          : lit && phase.raised
            ? lamp.copy(hotLamp).multiplyScalar(3.45)
            : lamp.copy(signalBlue).multiplyScalar(0.41));
    }
  }
  function switchTo(on) {
    ((city.visible = on),
      (terrain.visible = petalMesh.visible = sky.visible = !on),
      (deck.material = on ? metal : original),
      scene.fog.color.set(on ? 3164532 : 12761004),
      (scene.fog.density = on ? 52e-4 : 46e-4),
      key.color.set(on ? 16772318 : 16766622),
      fill.color.set(on ? 13098495 : 12836351),
      fill.groundColor.set(on ? 5658497 : 9599092),
      (shadowAge = 1 / 0));
  }
  return { switchTo, render, banks, evening, light: finishes.light };
})();
function liftPose(c, m) {
  const active = hasLifts() && state === "fight" && !c.falling && !c.air && !c.tip,
    phase = active ? liftState() : null;
  if (!phase?.height && !m.ridingPad && !(active && c.padKick)) return;
  const x = m.root.position.x,
    z = m.root.position.z,
    a = m.root.rotation.y,
    sx = sin(a),
    cz = cos(a);
  let left = 0,
    right = 0,
    frontAxle = 0,
    rearAxle = 0;
  for (const [i, tire] of m.wheels.entries()) {
    let h = 0;
    if (phase?.height) {
      const wx = x + tire.x * cz + tire.z * sx,
        wz = z - tire.x * sx + tire.z * cz;
      for (let k = 4 * phase.bank; k < 4 * phase.bank + 4; k++)
        h = max(h, phase.height * padContact(padsOnDeck[k], wx, wz));
    }
    (((tire.steer || tire.w).position.y = tire.radius + h),
      i < 2 ? (frontAxle += h) : (rearAxle += h),
      i % 2 ? (right += h) : (left += h));
  }
  if (((m.ridingPad = left + right > 0), !active)) {
    m.under.position.y = 0;
    return;
  }
  const rebound = c.padKick * 0.046 * sin(c.padKick * 19);
  ((m.chassis.position.y += (left + right) * 0.25 + abs(rebound)),
    (m.chassis.rotation.x += (rearAxle - frontAxle) * 0.12 + rebound),
    (m.chassis.rotation.z += (right - left) * 0.19 + rebound * c.padLean),
    (m.under.position.y = max(left, right) * 0.48));
}
function displayVenue(id) {
  (selectCourse(venueCode(id)), (pitAxis.value = pitGrid()));
  const scale = R / BASE_RADIUS;
  (frame.scale.set(scale, 1, scale),
    deck.scale.set(scale, scale, 1),
    mirror.scale.set(scale, scale, 1),
    steelCity.switchTo(venueId === 1),
    dunes.switchTo(isBowl()),
    waterfall.switchTo(isFalls()),
    stadium.switchTo(isCrown()),
    petalArena.switchTo(isPetal()),
    setShadowQuality(),
    document.documentElement.classList.toggle("falls", isFalls()),
    show("jumpDemo", isBanked() && !isPetal()),
    document.documentElement.classList.toggle("bowl", isBanked()),
    text("venueNo", "0" + (venueId + 1)),
    text("venueName", venueNames[venueId]),
    text("siteName", ["雾岭竞速场", "钢城竞速场", "赤砂回旋场", "黑灼飞瀑场", "红土铁桩场", "金翼回环场"][venueId]),
    text(
      "siteEN",
      ["WULING ARENA", "STEEL CITY", "RED SAND BOWL", "OBSIDIAN FALLS", "CROWN ARENA", "GOLDWING ARENA"][venueId],
    ),
    (document.querySelector("#opening small").textContent = [
      "山 茶 村　 /　主 赛 场",
      "钢 之 城　 /　升 板 场",
      "职 业 赛　 /　回 旋 场",
      "黑 灼 石 山　 /　百 米 擂 台",
      "职 业 赛　 /　半 决 赛",
      "职 业 赛　 /　金 翼 场",
    ][venueId]),
    (document.querySelector("#opening strong").textContent = [
      "雾岭公开赛",
      "钢城公开赛",
      "赤砂回旋赛",
      "黑灼飞瀑场",
      "红土铁桩场",
      "金翼回环场",
    ][venueId]),
    document.documentElement.classList.toggle("steel", venueId === 1),
    $("venuePick").setAttribute(
      "aria-label",
      "当前" +
        venueNames[venueId] +
        "，切换至" +
        venueNames[mode === "squad" ? (venueId === 4 ? 5 : 4) : (venueId + 1) % venueNames.length],
    ),
    state === "home" && !$("home").hidden && modePick(mode));
}
function liftHUD() {
  const el = $("liftStatus");
  if (isCrown()) {
    const c = cars[localSeat()];
    if (((el.hidden = !0), !hasPylons() || state !== "fight" || cin || exchange || peril || c.falling || c.rim)) return;
    const axis = abs(c.p.x) > abs(c.p.z) ? "x" : "z",
      v = c.v[axis],
      d = c.p[axis] - Math.sign(c.p[axis]) * CROWN.shoulder;
    for (const p of pylons) {
      const s2 = postPhase(p.bank);
      if (s2.warning && hypot(p.x - c.p.x, p.z - c.p.z) < 18) {
        ((el.hidden = !1),
          el.classList.add("danger"),
          text("liftStatus", "附近起桩　·　" + (Math.ceil((PYLON.rise - s2.t) / 12) / 10).toFixed(1) + " s"));
        return;
      }
    }
    !c.vault &&
      abs(d) > 3.6 &&
      abs(d) < 17 &&
      d * v < 0 &&
      abs(v) > 5 &&
      min(abs(c.p.x), abs(c.p.z)) < 4.1 &&
      ((el.hidden = !1),
      el.classList.remove("danger"),
      text("liftStatus", abs(v) >= BOWL.takeoff ? "保持方向　·　冲坡飞跃" : "沿箭头加速　·　50 km/h"));
    return;
  }
  if (isBowl()) {
    const c = cars[localSeat()];
    ((el.hidden =
      state !== "fight" ||
      !!(exchange || peril || c.rim || cin || c.vault || c.air || c.falling || c.ult || drill) ||
      abs(abs(c.p.x) - BOWL.shoulder) > 3.9 ||
      abs(c.p.z) > 16 ||
      abs(c.p.z) < 4.4 ||
      c.v.z * c.p.z >= 0 ||
      abs(c.v.z) < 5),
      el.hidden ||
        (el.classList.remove("danger"),
        text("liftStatus", abs(c.v.z) >= BOWL.takeoff ? "保持方向　·　冲坡飞跃" : "沿箭头加速　·　50 km/h")));
    return;
  }
  if (!hasLifts() || state !== "fight" || exchange || peril || cars[localSeat()].rim || cin) {
    el.hidden = !0;
    return;
  }
  const s = liftState();
  if (((el.hidden = !s.warning && !s.raised), el.hidden)) return;
  el.classList.toggle("danger", s.raised);
  const remain = Math.ceil((LIFT.rise - s.t) / 12) / 10;
  text("liftStatus", s.warning ? "升板倒计时　" + remain.toFixed(1) + " s" : "升板中　≤ 30 km/h 安全");
}
function liftRadar(ctx, angle2, scale) {
  if (isCrown()) {
    (ctx.save(),
      ctx.rotate(angle2),
      ctx.scale(scale, scale),
      (ctx.strokeStyle = "#ffcf8e8c"),
      (ctx.lineWidth = 1.2),
      ctx.beginPath(),
      ctx.arc(0, 0, CROWN.base, 0, TAU),
      ctx.stroke());
    for (let i = 0; i < 4; i++)
      (ctx.rotate(PI / 2), (ctx.fillStyle = "#ffd48c8c"), ctx.fillRect(-5, CROWN.shoulder - 8, 10, 16));
    if (hasPylons())
      for (const p of pylons) {
        const s2 = postPhase(p.bank);
        (!s2.warning && !s2.height) ||
          (ctx.beginPath(),
          ctx.arc(-p.x, -p.z, s2.warning ? 3.9 : 3.4, 0, TAU),
          (ctx.fillStyle = s2.warning ? "#ffd044" : "#ff6444"),
          ctx.fill(),
          (ctx.strokeStyle = "#47201c"),
          ctx.stroke());
      }
    ctx.restore();
    return;
  }
  if (isBowl()) {
    (ctx.save(),
      ctx.rotate(angle2),
      ctx.scale(scale, scale),
      (ctx.lineWidth = 1),
      (ctx.strokeStyle = "#f59c555a"),
      ctx.beginPath(),
      ctx.arc(0, 0, 27, 0, TAU),
      ctx.stroke());
    for (const i of [-1, 1]) {
      const x = i * BOWL.shoulder;
      ((ctx.fillStyle = "#f496434e"), ctx.fillRect(x - 4, -8, 8, 16), (ctx.strokeStyle = "#ffce82d9"), ctx.beginPath());
      for (const sign of [-1, 1]) (ctx.moveTo(x - 3, 5 * sign), ctx.lineTo(x, sign * 2.5), ctx.lineTo(x + 3, sign * 5));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (!hasLifts()) return;
  const s = liftState();
  (ctx.save(), ctx.rotate(angle2));
  for (const q of padsOnDeck)
    ((ctx.fillStyle = q.bank !== s.bank ? "#74ccdc52" : s.warning ? "#ffda50" : s.raised ? "#ff5421" : "#74ccdc52"),
      ctx.fillRect((-q.x - q.hx) * scale, (-q.z - q.hz) * scale, 2 * q.hx * scale, 2 * q.hz * scale));
  ctx.restore();
}
const dunes = (() => {
  let seed2 = 5285717;
  const roll = () => (seed2 = (Math.imul(seed2, 1664525) + 1013904223) >>> 0) / 4294967296,
    R2 = COURSES[2].radius,
    root = group(scene),
    hall = group(root);
  root.visible = !1;
  const bronze = std(11690801, 0.81, 0.36),
    gilt = std(16496726, 0.73, 0.315),
    steel2 = std(8819102, 0.78, 0.34),
    black = std(1646646, 0.66, 0.48),
    inset = std(1052443, 0.36, 0.6),
    violet2 = std(4536672, 0.57, 0.46, { side: T.DoubleSide }),
    sails = std(3420236, 0.66, 0.37, { side: T.DoubleSide }),
    gold2 = glow(16758343, 2.25),
    white = glow(16772558, 3.45),
    red = glow(16270368, 2.2),
    ice = glow(5564159, 2.3);
  function radial(p, a, r, y) {
    const b = group(p, r * sin(a), y, r * cos(a));
    return ((b.rotation.y = a), b);
  }
  function arch(p, m, r, y, t = 0.12, n = 128) {
    return ring(p, m, r, t, 0, y, 0, n);
  }
  function skirt(m, base, top, y, h) {
    const shape = new T.CylinderGeometry(top, base, h, 144, 1, !0);
    return ((m.side = T.DoubleSide), mesh(hall, shape, m, 0, y + h / 2, 0));
  }
  function sand() {
    const n = mobileRender ? 1536 : 2048,
      c2 = cv(n),
      grit = cv(512),
      shade = c2.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (const [r, v] of [
      [0, "#a95537"],
      [0.27, "#bb6847"],
      [0.53, "#a64d34"],
      [0.66, "#b0573d"],
      [0.75, "#8e402b"],
      [0.87, "#b95a36"],
      [0.985, "#c47148"],
      [1, "#733424"],
    ])
      shade.addColorStop(r, v);
    ((c2.fillStyle = shade), c2.fillRect(0, 0, n, n));
    function dust(q, k) {
      const b = q === 512 ? grit : cv(q),
        map = b.createImageData(q, q),
        d = map.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = roll() * 198 + 26;
        ((d[i] = d[i + 1] = d[i + 2] = a), (d[i + 3] = 255));
      }
      (b.putImageData(map, 0, 0), (c2.globalAlpha = k), c2.drawImage(b.canvas, 0, 0, n, n));
    }
    c2.globalCompositeOperation = "overlay";
    for (const [size, amount] of [
      [18, 0.12],
      [64, 0.16],
      [185, 0.13],
      [512, 0.26],
    ])
      dust(size, amount);
    ((c2.globalCompositeOperation = "source-over"),
      (c2.globalAlpha = 1),
      c2.save(),
      c2.translate(n * 0.5, n * 0.5),
      c2.scale(n / (2 * R2), n / (2 * R2)));
    const arc = (r, w, ink2, a = 0, b = TAU) => {
        ((c2.strokeStyle = ink2), (c2.lineWidth = w), c2.beginPath(), c2.arc(0, 0, r, a, b), c2.stroke());
      },
      paint2 = (ink2, x, z, w, h) => {
        ((c2.fillStyle = ink2), c2.fillRect(x, z, w, h));
      },
      ochre = "#ffc46ca0",
      coal = "#351928a5",
      cream = "#ffe8a4bf";
    for (const [r, w, color] of [
      [4.6, 0.12, ochre],
      [5.3, 0.55, coal],
      [5.68, 0.077, cream],
      [7.6, 0.073, ochre],
      [23.7, 0.09, ochre],
      [24.3, 0.38, coal],
      [24.7, 0.14, cream],
      [26.3, 0.07, ochre],
      [29.8, 0.12, coal],
      [31.1, 0.13, ochre],
      [32, 0.39, coal],
      [32.4, 0.1, cream],
      [34, 0.11, ochre],
      [35.28, 0.41, "#311c2388"],
      [37.94, 0.11, ochre],
      [39.6, 0.35, coal],
      [40.22, 0.16, cream],
      [41.33, 0.87, "#311c23ce"],
    ])
      arc(r, w, color);
    for (let j = 0; j < 72; j++) {
      if (
        (c2.save(),
        c2.rotate((j * TAU) / 72),
        paint2(coal, -0.27, 24.45, 0.54, j % 3 ? 0.61 : 1.32),
        paint2(ochre, -0.17, 24.51, 0.34, j % 3 ? 0.16 : 0.45),
        paint2("#48202296", -0.04, 26.34, 0.08, 3.4),
        paint2("#ffd286c8", -0.92, 41.05, 1.84, 0.27),
        paint2(ochre, -0.078, 39.76, 0.156, 0.98),
        j % 2 ||
          (paint2(coal, -0.24, 5.3, 0.48, 0.94),
          paint2(ochre, -0.13, 5.85, 0.26, 0.24),
          paint2(cream, -0.048, 31.3, 0.096, 0.64),
          arc(30.35, 0.51, "#66332890", 0.013, 0.16)),
        !(j % 6))
      ) {
        (paint2(ochre, -0.08, 6.46, 0.16, 1.07), arc(23.32, 0.22, ochre, 0.035, 0.49));
        for (let k = 0; k < 8; k++) (paint2("#5c2b24b8", -0.77, 32.72, 1.54, 0.58), c2.rotate(TAU / 96));
      }
      c2.restore();
    }
    arc(3.83, 0.55, "#f9bb5885");
    for (let i = 0; i < 6; i++)
      (c2.save(),
        c2.rotate((i * PI) / 3),
        (c2.fillStyle = ochre),
        c2.beginPath(),
        c2.moveTo(-0.12, 0.92),
        c2.lineTo(0.78, 2.68),
        c2.lineTo(2.6, 1.92),
        c2.lineTo(0.68, 3.39),
        c2.lineTo(-0.62, 1.32),
        c2.closePath(),
        c2.fill(),
        c2.restore());
    arc(0.83, 0.19, cream);
    for (const side2 of [-1, 1])
      for (const sign of [-1, 1]) {
        (c2.save(), c2.translate(side2 * BOWL.shoulder, 0), c2.scale(1, sign));
        const lane = c2.createLinearGradient(-5.5, 0, 5.5, 0);
        for (const [f, s] of [
          [0, "#4d131a00"],
          [0.18, "#51131070"],
          [0.5, "#8b321f7a"],
          [0.82, "#51131070"],
          [1, "#4d131a00"],
        ])
          lane.addColorStop(f, s);
        paint2(lane, -5.5, 0, 11, 8.5);
        for (const edge of [-1, 1]) {
          (paint2("#37212ab8", edge * 3.83 - 0.24, 0, 0.48, 8.5), paint2(ochre, edge * 3.58 - 0.048, 0, 0.096, 8.5));
          for (let k = 0; k < 8; k++) paint2(k % 2 ? ochre : cream, edge * 3.83 - 0.135, 0.04 + k * 1.05, 0.27, 0.52);
        }
        for (let j = 0; j < 3; j++) {
          const z = BOWL.lip + 2.04 * j;
          (c2.beginPath(),
            c2.moveTo(-2.66, z + 0.84),
            c2.lineTo(0, z - 0.47),
            c2.lineTo(2.66, z + 0.84),
            (c2.lineWidth = 0.69),
            (c2.strokeStyle = "#3c1d1ba8"),
            c2.stroke(),
            (c2.lineWidth = 0.47),
            (c2.strokeStyle = j ? "#ffcb6ebf" : "#ffedafec"),
            c2.stroke());
        }
        paint2("#fcd78a99", -3.41, 8.52, 6.82, 0.11);
        for (let j = 0; j < 8; j++) paint2(ochre, j * 0.84 - 3.29, 0.05, 0.68, 0.23);
        c2.restore();
      }
    for (let i = 0; i < 61; i++) {
      (c2.save(), c2.translate((roll() - 0.5) * 37, (roll() - 0.5) * 37), c2.rotate(roll() * TAU));
      const rad = 5 + roll() * 31,
        lon = 0.09 + roll() * 1.82;
      for (const s of [-1, 1]) {
        arc(rad + s * 1.56, 0.46, "#280e1814", 0, lon);
        for (let k = 0; k < 5; k++)
          arc(rad + s * 1.56 + k * 0.065 - 0.13, 0.035, "#270d1927", roll() * 0.12, lon + roll() * 0.13);
      }
      c2.restore();
    }
    (c2.restore(),
      (c2.globalCompositeOperation = "overlay"),
      dust(n, 0.26),
      (c2.globalCompositeOperation = "source-over"),
      (c2.globalAlpha = 1));
    const m = std(16775149, 0.07, 0.88, { map: tex(c2) });
    return (mobileRender || ((m.bumpMap = tex(grit, !1, 7)), (m.bumpScale = 0.036)), m);
  }
  function dish(lo, hi, height, m, steps, count) {
    const p = [],
      u = [],
      idx = [];
    for (let j = 0; j <= steps; j++)
      for (let i = 0; i < count; i++) {
        const a = (TAU * i) / count,
          r = mix(lo, hi, j / steps),
          x = sin(a) * r,
          z = cos(a) * r,
          l = j * count + i,
          k = j * count + ((i + 1) % count);
        (p.push(x, trackHeight(x, z) + height, z),
          u.push(0.5 + x / (2 * R2), 0.5 - z / (2 * R2)),
          j < steps && idx.push(l, l + count, k, k, l + count, k + count));
      }
    const g = geo(p, u, idx),
      norm = g.attributes.normal;
    if (!lo) for (let i = 0; i < count; i++) norm.setXYZ(i, 0, 1, 0);
    const d = mesh(root, g, m);
    return ((d.castShadow = !1), d);
  }
  const track = dish(0, R2, 0, cutForLifts(sand(), 2), mobileRender ? 80 : 112, mobileRender ? 192 : 256);
  dish(R2 - 2.84, R2 - 0.11, 0.038, warning, 10, 144);
  const apron = mesh(hall, new T.RingGeometry(33, 44, 168), inset, 0, FLOOR, 0);
  apron.rotation.x = -PI / 2;
  for (const r of [36.3, 39, 41.7]) arch(hall, steel2, r, FLOOR + 0.01, 0.1);
  for (let j = 0; j < 72; j++) {
    const bay = radial(hall, (TAU * j) / 72, 39, FLOOR + 0.057);
    (box(bay, black, 0.44, 0.21, 7.6, 0, 0, 0),
      box(bay, bronze, 1.2, 0.18, 1.86, 0, 0.01, 1.2),
      box(bay, j % 3 ? bronze : gold2, 1.1, 0.07, 0.12, 0, 0.14, 1.65),
      box(bay, black, 1.43, 7, 0.5, 0, 3.54, 3.19),
      box(bay, bronze, 0.43, 7, 0.62, 0, 3.52, 3.18));
  }
  (skirt(inset, 34.1, 36 - 0.07, -4.7, 9.43),
    skirt(black, 43, 42.1, -4.7, 9.7),
    arch(hall, bronze, 36, 4.68, 0.14, 192),
    arch(hall, gilt, 36 - 0.08, 4.79, 0.052, 192),
    arch(hall, gold2, 41.7, 3.8, 0.07),
    arch(hall, black, 41.95, 4.95, 0.42));
  for (let i = 0; i < 144; i++) {
    const p = radial(hall, (TAU * i) / 144, 36.14, 4.64);
    (box(p, black, 1.36, 0.39, 0.47, 0, 0, 0),
      box(p, i % 3 ? bronze : gilt, 1.17, 0.073, 0.39, 0, 0.192, 0),
      box(p, i % 3 ? inset : gold2, 0.83, 0.068, 0.17, 0, 0.23, -0.02));
  }
  const covers = group(root);
  function disk(sign) {
    const z = COURSES[2].grid * sign,
      m = sign > 0 ? ice : red,
      p = group(covers, 0, 0, z);
    (cyl(p, black, 3.81, 0.056, 0, 3e-3, 0, 80),
      cyl(p, steel2, 3.24, 0.052, 0, 0.038, 0, 80),
      cyl(p, black, 2.67, 0.046, 0, 0.05, 0, 80));
    for (const [r, mat, w] of [
      [2.47, bronze, 0.056],
      [2.69, gilt, 0.045],
      [3.16, black, 0.052],
      [3.47, m, 0.064],
      [3.74, steel2, 0.061],
    ])
      arch(p, mat, r, 0.067, w);
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32,
        s = radial(p, a, 2.94, 0.073);
      (box(s, i % 4 ? black : gilt, 0.064, 0.017, 0.32, 0, 0, 0),
        i % 4 === 0 &&
          (cyl(s, steel2, 0.094, 0.05, 0, 0.011, 0.64, 6), box(s, steel2, 0.38, 0.016, 1.14, 0, 5e-3, -1.12)));
    }
    for (let i = -4; i <= 4; i++) box(p, steel2, 0.16, 0.012, 2 * sqrt(1.96 ** 2 - (i * 0.42) ** 2), i * 0.42, 0.08, 0);
  }
  (disk(1), disk(-1), merge(covers));
  function seats() {
    const t = standAtlas.rows(36, 7, "#191b2c", 18);
    return ((t.repeat.x = 12), basic(14798552, { map: t, side: T.DoubleSide }));
  }
  const crowd = seats();
  (skirt(black, 42, 43, 5, 1.7),
    skirt(crowd, 43, 49, 6.7, 5.9),
    skirt(inset, 49, 49.65, 12.6, 1.65),
    skirt(crowd, 49.65, 56.5, 14.25, 6.4),
    skirt(black, 56.5, 57.3, 20.65, 1.5));
  for (const [r, y] of [
    [42.7, 6.53],
    [48.7, 12.57],
    [49.33, 14.24],
    [56.41, 20.74],
    [57.27, 22],
  ])
    (arch(hall, bronze, r, y, 0.27),
      arch(hall, gilt, r - 0.16, y + 0.13, 0.1),
      arch(hall, gold2, r - 0.22, y - 0.12, 0.048));
  for (let i = 0; i < 96; i++) {
    const a = (TAU * i) / 96,
      g = radial(hall, a, 42.05, 5.75);
    (box(g, black, 2.56, 1.28, 0.67, 0, 0, 0),
      box(g, bronze, 0.14, 1.25, 0.78, 1.25, 0, 0),
      box(g, inset, 2.28, 0.81, 0.23, 0, 0, -0.33));
    for (let j = 0; j < 3; j++) box(g, (i + j) % 8 ? bronze : gold2, 1.89, 0.065, 0.08, 0, -0.22 + j * 0.22, -0.45);
    const q = radial(hall, a, 48.88, 13.37);
    (box(q, i % 4 ? black : bronze, 2.99, 1.1, 0.6, 0, 0, 0),
      box(q, i % 4 ? steel2 : gold2, 2.17, 0.081, 0.25, 0, 0.22, -0.24),
      i % 3 === 0 && box(q, gilt, 0.16, 1.19, 0.71, 1.46, 0, 0));
  }
  function crown(a, index) {
    const p = radial(hall, a, 0, 0),
      span = PI / 12;
    function at(u, v) {
      const alpha = span * u * (0.97 - 0.38 * v * v),
        bulge = 1 - u * u,
        h = 21.6 + v * (5.2 + 9.8 * bulge) + sin(PI * v) * 3.4,
        r = 57.56 + 3.08 * sin(v * PI) - v * v * (5.4 + 8.2 * bulge);
      return [sin(alpha) * r, h, cos(alpha) * r];
    }
    const points = [],
      uv = [],
      faces = [];
    for (let j = 0; j <= 10; j++)
      for (let i = 0; i <= 22; i++) {
        const k = j * 23 + i;
        (points.push(...at(i / 11 - 1, j / 10)),
          uv.push(i / 22, j / 10),
          j < 10 && i < 22 && faces.push(k, k + 23, k + 1, k + 1, k + 23, k + 24));
      }
    mesh(p, geo(points, uv, faces), index % 2 ? sails : violet2);
    const along = (u, m, d) =>
        tube(
          p,
          m,
          Array.from({ length: 9 }, (_, j) => at(u, j / 8)),
          d,
          10,
          6,
        ),
      across = (v, m, d) =>
        tube(
          p,
          m,
          Array.from({ length: 17 }, (_, j) => at(j / 8 - 1, v)),
          d,
          20,
          7,
        );
    (across(1, gilt, 0.44),
      across(0.93, bronze, 0.26),
      across(0.9, gold2, 0.068),
      across(0.44, steel2, 0.097),
      across(0.2, black, 0.15),
      along(0, bronze, 0.26));
    for (const s of [-1, 1]) {
      (along(s, gilt, 0.36), along(s * 0.85, bronze, 0.19), along(s * 0.48, steel2, 0.106));
      const cable = Array.from({ length: 7 }, (_, i) => at(s * (1 - i / 6), 0.11 + (0.8 * i) / 6));
      tube(p, bronze, cable, 0.18, 14, 6);
    }
    const rack = group(p, 0, 24.27, 54.7);
    ((rack.rotation.x = -0.37),
      box(rack, black, 11.9, 2.69, 1.25, 0, 0, 0),
      box(rack, gilt, 12.15, 0.18, 1.33, 0, 1.32, 0));
    for (let j = 0; j < 9; j++)
      for (let k = 0; k < 2; k++) {
        const x = (j - 4) * 1.26,
          y = k - 0.5;
        (box(rack, steel2, 1.14, 0.88, 0.31, x, y, -0.65), box(rack, white, 0.92, 0.64, 0.2, x, y, -0.89));
      }
    for (const s of [-1, 1]) {
      const pylon = radial(p, s * span, 57.1, 22.38);
      (box(pylon, black, 1.47, 9.27, 2.1, 0, 0, 0.1),
        box(pylon, bronze, 0.95, 8.6, 1.1, 0, 0.05, -0.65),
        box(pylon, gold2, 0.11, 6.83, 0.6, 0, 0.16, -1.1));
    }
  }
  for (let j = 0; j < 12; j++) crown((TAU * j) / 12, j);
  function pennant(warm) {
    const c2 = cv(192, 512),
      grad = c2.createLinearGradient(0, 0, 192, 0);
    for (const [x, l] of [
      [0, 0.48],
      [0.17, 0.85],
      [0.38, 1],
      [0.67, 0.64],
      [0.83, 0.79],
      [1, 0.41],
    ])
      grad.addColorStop(
        x,
        "rgb(" + [...(warm ? [191, 48, 23] : [36, 83, 149])].map((q) => floor(l * q)).join(",") + ")",
      );
    ((c2.fillStyle = grad),
      c2.fillRect(0, 0, 192, 512),
      (c2.strokeStyle = "#ffcb72"),
      (c2.lineWidth = 5),
      c2.strokeRect(9, 0, 174, 495));
    for (let i = 0; i < 3; i++)
      (c2.beginPath(),
        c2.moveTo(31, 341 + 35 * i),
        c2.lineTo(96, 373 + 35 * i),
        c2.lineTo(161, 341 + 35 * i),
        (c2.lineWidth = 13),
        c2.stroke());
    (c2.translate(96, 166),
      (c2.lineWidth = 8),
      (c2.strokeStyle = "#ffdfa3"),
      c2.beginPath(),
      c2.arc(0, 0, 58, 0, TAU),
      c2.stroke());
    for (let i = 0; i < 6; i++)
      (c2.rotate(PI / 3), c2.beginPath(), c2.moveTo(-3, 11), c2.lineTo(14, 41), c2.lineTo(37, 26), c2.stroke());
    return basic(16777215, { map: tex(c2), side: T.DoubleSide });
  }
  const pennants = [pennant(!0), pennant(!1)];
  for (let j = 0; j < 12; j++)
    if (j % 3) {
      const s = radial(hall, (TAU * j) / 12, 48.97, 16.35);
      (box(s, black, 4.49, 10.06, 1.09, 0, 0, 0.37),
        box(s, gilt, 5.22, 0.27, 1.47, 0, 4.84, 0.05),
        (mesh(s, new T.PlaneGeometry(4, 9.78), pennants[j % 2], 0, -0.12, -0.27).rotation.y = PI));
      for (const q of [-1, 1]) box(s, bronze, 0.13, 9.84, 0.68, q * 2.13, 0, -0.15);
    }
  const c = cv(1024, 320),
    panel2 = tex(c),
    screen = basic(16777215, { map: panel2, toneMapped: !1 });
  let last2 = "";
  function display(value) {
    if (last2 === value) return;
    last2 = value;
    const fade = c.createLinearGradient(0, 0, 0, 320);
    (fade.addColorStop(0, "#2c2544"),
      fade.addColorStop(0.45, "#17152b"),
      fade.addColorStop(1, "#080f20"),
      (c.fillStyle = fade),
      c.fillRect(0, 0, 1024, 320),
      c.save(),
      c.translate(512, 160));
    for (const s of [-1, 1]) {
      (c.save(), c.scale(s, 1));
      for (let i = 0; i < 5; i++) {
        const x = 179 + 62 * i;
        ((c.fillStyle = i < 2 ? "#ffae43" : "#73413b"),
          c.beginPath(),
          c.moveTo(x + 47, -103),
          c.lineTo(x, 0),
          c.lineTo(x + 47, 103),
          c.lineTo(x + 81, 103),
          c.lineTo(x + 33, 0),
          c.lineTo(x + 81, -103),
          c.fill());
      }
      c.restore();
    }
    ((c.fillStyle = "#fff4cf"),
      (c.textAlign = "center"),
      (c.textBaseline = "middle"),
      (c.font = "italic 900 139px Arial"),
      c.fillText(value, 0, 9, 337),
      (c.fillStyle = "#feba58"),
      (c.font = "bold 25px Arial"),
      c.fillText("A R E N A    /    0 3", 0, -97));
    for (let i = 0; i < 15; i++) c.fillRect(-139 + i * 19, 94, 13, 6);
    (c.restore(), (c.fillStyle = "#00011232"));
    for (let y = 0; y < 320; y += 4) c.fillRect(0, y, 1024, 1.4);
    panel2.needsUpdate = !0;
  }
  display("1V1");
  for (let i = 0; i < 4; i++) {
    const board = radial(hall, (PI * i) / 2, 46.47, 16.65);
    ((board.rotation.x = -0.15), box(board, black, 19.6, 6.76, 1.83, 0, 0, 0));
    const sign = mesh(board, new T.PlaneGeometry(18.63, 5.82), screen, 0, 0, -1);
    sign.rotation.y = PI;
    for (const s of [-1, 1]) {
      (box(board, gilt, 19.73, 0.22, 2.2, 0, s * 3.3, 0),
        box(board, bronze, 1.11, 7.54, 2.39, s * 10.02, 0, 0.16),
        box(board, gold2, 0.126, 5.58, 0.26, s * 9.99, 0, -1.2),
        box(board, black, 2.1, 1.82, 2.73, s * 10.07, -3.43, 0.2));
      for (let k = 0; k < 3; k++) box(board, gilt, 0.26, 1.59, 0.47, s * (9.48 + k * 0.52), -3.34, -1.04);
    }
  }
  (merge(hall),
    hall.scale.set(R2 / 36, 1, R2 / 36),
    hall.traverse((o) => {
      o.castShadow = o.receiveShadow = !1;
    }));
  function switchTo(on) {
    ((root.visible = on),
      (deck.visible = frame.visible = band.visible = !on),
      (mirror.visible = !on && quality === 2),
      (fence.position.y = on ? BOWL.wall : 0),
      skidMat.color.set(on ? 4727590 : 1510675),
      (skidMat.opacity = on ? 0.18 : 0.5),
      on &&
        ((terrain.visible = petalMesh.visible = !1),
        scene.fog.color.set(16168071),
        (scene.fog.density = 48e-4),
        key.color.set(16771009),
        fill.color.set(13031167),
        fill.groundColor.set(12156015)));
  }
  function render(cinematic) {
    (display(
      state === "count" && !arrival
        ? String(Math.ceil(countdown))
        : state === "fight" && mode !== "practice"
          ? String(Math.ceil(clock)).padStart(2, "0")
          : "1V1",
    ),
      sky.material.uniforms.hazeTime && (sky.material.uniforms.hazeTime.value = worldTime));
  }
  return { root, track, covers, switchTo, render };
})();
function bankAngle(o, x, z) {
  const [gx, gz] = bankGradient(x, z);
  o.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(up, V(-gx, 1, -gz).normalize()));
}
function bankPose(c, m, sub) {
  const p = m.root.position,
    { x, z } = p;
  if (c.falling || finish?.rolls?.some((r) => r.id === c.id && r.dropped)) return;
  const h = trackHeight(x, z),
    air = max(0, mix(c.prevVault || 0, c.vault || 0, sub) - h),
    shade = m.floorShade;
  if (shade.visible) {
    ((p.y += h), (shade.position.y += h), bankAngle(shade, x, z));
    return;
  }
  const yaw = m.root.rotation.y,
    s = sin(yaw),
    k = cos(yaw);
  let avg = 0,
    ax3 = 0,
    az = 0,
    bx = 0,
    bz = 0,
    mz = 0;
  for (const w of m.wheels) {
    const y = trackHeight(x + k * w.x + s * w.z, z - s * w.x + k * w.z);
    ((avg += y * 0.25), (ax3 += w.x * y), (az += w.z * y), (bx += w.x * w.x), (bz += w.z * w.z), (mz += w.z * 0.25));
  }
  ((ax3 /= max(0.01, bx)), (az = (az - 4 * mz * avg) / max(0.01, bz - 4 * mz * mz)));
  const wheels = V(-ax3 * k - az * s, 1, ax3 * s - az * k).normalize(),
    hub = avg - mz * az,
    plate = 0.081 * smooth(4.07, 3.02, hypot(x, abs(z) - pitGrid()));
  if (((p.y += max(hub, h - 0.085, air > 0 ? h + air : 0) + plate), !!c.vault || air > 0.03)) {
    const blend2 = smooth(0, 0.9, air),
      [gx, gz] = bankGradient(x, z),
      normal = V(-gx, 1, -gz).normalize().lerp(up, blend2).normalize();
    m.root.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(up, normal));
    const pitch = blend2 * clamp(c.flightV * 0.017, -0.27, 0.25);
    (m.shortTravel ? m.root.rotateX(-pitch) : (m.chassis.rotation.x -= pitch),
      (m.under.visible = !1),
      (shade.visible = !0),
      shade.position.set(x, h + 0.08, z),
      shade.rotation.set(-PI / 2, yaw, 0, "YXZ"),
      bankAngle(shade, x, z),
      (shade.material.opacity = 0.68 / (1 + 0.36 * air)));
  } else
    (hypot(x, z) > R - 2.85
      ? bankAngle(m.root, x, z)
      : m.root.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(up, wheels)),
      c.touchDown > 0 && (m.chassis.position.y -= 0.135 * sin((PI * c.touchDown) / 0.26)));
}
const waterfall = (() => {
    const root = group(scene),
      land = group(root),
      stage = group(root),
      water = group(root),
      time = { value: 0 };
    root.visible = !1;
    const radius = FALLS_RADIUS;
    let built = !1;
    const bronze = std(10574633, 0.73, 0.42),
      brass = std(14459991, 0.68, 0.34),
      slate = std(2241349, 0.64, 0.41),
      cherry = std(9646116, 0.22, 0.68),
      light2 = glow(16756039, 4.2),
      ice = glow(8185839, 1.9),
      pine = std(1392955, 0.06, 0.83, { flatShading: !0 }),
      sprout = std(4286793, 0.01, 0.88, { flatShading: !0 });
    function frameAt(parent, angle2, r, y = 0) {
      const g = group(parent, r * sin(angle2), y, r * cos(angle2));
      return ((g.rotation.y = angle2), g);
    }
    function floorTexture() {
      const N2 = mobileRender ? 1536 : 2560,
        g = cv(N2);
      (g.translate(N2 / 2, N2 / 2), g.scale(N2 / 100, N2 / 100));
      const wash = g.createRadialGradient(-5, -8, 0, 0, 0, 52);
      for (const [t, col] of [
        [0, "#73878d"],
        [0.38, "#566a74"],
        [0.77, "#566a74"],
        [0.92, "#425562"],
        [1, "#232e3c"],
      ])
        wash.addColorStop(t, col);
      ((g.fillStyle = wash), g.fillRect(-51, -51, 102, 102));
      function arc(r, w, c, a = 0, b = TAU) {
        (g.beginPath(), g.arc(0, 0, r, a, b), (g.lineWidth = w), (g.strokeStyle = c), g.stroke());
      }
      function poly(col, points) {
        ((g.fillStyle = col), g.beginPath());
        for (const [x, y] of points) g.lineTo(x, y);
        (g.closePath(), g.fill());
      }
      for (let i = 0; i < 530; i++) {
        (g.save(),
          g.translate(ran(-50, 50), ran(-50, 50)),
          g.scale(ran(0.3, 1.4), ran(0.12, 0.66)),
          g.rotate(ran(-1, 1)));
        const fade = g.createRadialGradient(0, 0, 0, 0, 0, 9);
        (fade.addColorStop(0, i % 3 ? "#192a3944" : "#b3d4cd38"),
          fade.addColorStop(1, "#23303a00"),
          (g.fillStyle = fade),
          g.fillRect(-9, -9, 18, 18),
          g.restore());
      }
      const brass2 = "#cba776",
        ivory = "#e7d2a7",
        dark = "#15212c",
        silver = "#a4c0c1";
      for (let j = 0; j < 6; j++) {
        const lo = [8.8, 12.5, 21, 30, 37, 43][j],
          hi = [12.5, 21, 30, 37, 43, 49.82][j],
          n = [24, 24, 36, 48, 60, 72][j],
          s = TAU / n;
        (arc(lo, 0.149, dark), arc(lo + 0.095, 0.043, silver));
        for (let i = 0; i < n; i++) {
          const a = s * i + (j % 2) * s * 0.5;
          (arc((lo + hi) * 0.5, hi - lo - 0.12, i % 3 ? "#7492a51b" : "#0713281a", a, a + s),
            g.save(),
            g.rotate(a),
            (g.fillStyle = "#162430cf"),
            g.fillRect(lo, -0.04, hi - lo, 0.078),
            (g.fillStyle = "#cce9eb8a"),
            g.fillRect(lo, 0.046, hi - lo, 0.035));
          for (let x of [lo + 0.37, hi - 0.37])
            for (let y of [-0.22, 0.22])
              ((g.fillStyle = "#0d1b24"),
                g.beginPath(),
                g.arc(x, y, 0.076, 0, TAU),
                g.fill(),
                (g.fillStyle = "#b3b9b8"),
                g.fillRect(x - 0.03, y - 0.068, 0.076, 0.05));
          g.restore();
        }
      }
      (arc(9.28, 0.63, dark),
        arc(9.12, 0.09, brass2),
        arc(9.54, 0.11, ivory),
        arc(11.85, 0.077, silver),
        arc(20.6, 0.24, "#dfbd834f"),
        arc(21.21, 0.075, brass2),
        arc(30.16, 0.06, silver),
        arc(37.38, 0.09, "#e6ca8a94"),
        arc(42.51, 0.24, brass2),
        arc(42.19, 0.062, ivory),
        arc(44.03, 1.43, "#10203180"),
        arc(46.52, 0.11, silver),
        arc(48.51, 0.44, brass2),
        arc(49.15, 0.09, ivory));
      for (let i = 0; i < 120; i++)
        (g.rotate(TAU / 120),
          (g.fillStyle = i % 5 ? silver : ivory),
          g.fillRect(47.22, 0, i % 5 ? 0.41 : 0.83, i % 5 ? 0.068 : 0.134),
          i % 2 ||
            poly("#d9bd80ab", [
              [43.43, -1.6],
              [44.67, -0.29],
              [44.67, 0.42],
              [43.43, -0.82],
            ]),
          i % 5 ||
            poly(brass2, [
              [9.65, -0.8],
              [10.68, -0.3],
              [11.46, 1.7],
              [10.42, 0.66],
              [9.79, 0.51],
            ]),
          i % 15 ||
            (poly("#16283572", [
              [12.65, -1.36],
              [18, -0.26],
              [20.46, 3.57],
              [17.5, 1.19],
              [12.63, 0.82],
            ]),
            poly("#eac07c8c", [
              [12.83, -1.03],
              [17.87, -0.17],
              [19.7, 2.6],
              [17.66, 0.45],
              [12.83, 0.63],
            ]),
            poly("#bdd8d74d", [
              [21.33, 1.43],
              [27.1, 3.71],
              [24.1, 4.2],
              [30.9, 12.8],
              [23.39, 5.32],
              [20.7, 5.6],
            ])));
      (g.save(), arc(6.55, 0.22, "#c4a67386"), arc(6.89, 0.065, "#ead3a596"));
      for (let i = 0; i < 6; i++)
        (g.rotate(PI / 3),
          poly("#d8b477c2", [
            [0.24, -1.68],
            [0.62, -4.56],
            [4.05, -5.76],
            [2.1, -3.62],
            [1.9, -1.24],
          ]));
      g.restore();
      for (let f of [-1, 1]) {
        (g.save(),
          g.translate(0, f * COURSES[3].grid),
          arc(3.52, 0.85, "#222e3c"),
          arc(3.2, 0.1, brass2),
          arc(3.91, 0.14, ivory));
        for (let i = 0; i < 24; i++)
          arc(3.6, 0.23, i % 3 ? brass2 : ivory, (i * TAU) / 24 + 0.04, ((i + 1) * TAU) / 24 - 0.04);
        g.restore();
      }
      for (let i = 0; i < 3700; i++) {
        const r = ran(0, 50),
          a = ran(0, TAU);
        arc(r, ran(0.012, 0.047), i % 2 ? "#e0eee42e" : "#0c10193a", a, a + ran(1e-3, 0.13));
      }
      const map = tex(g);
      return ((map.anisotropy = 8), map);
    }
    function makeDeck() {
      const normal = steelMap.normalMap.clone(),
        rough = steelMap.roughnessMap.clone();
      for (const m of [normal, rough]) (m.repeat.set(8, 8), (m.needsUpdate = !0));
      const plates = std(16777215, 0.39, 0.81, {
          map: floorTexture(),
          normalMap: normal,
          normalScale: new T.Vector2(0.26, 0.32),
          roughnessMap: rough,
          envMapIntensity: 1.07,
        }),
        floor2 = mesh(root, new T.CircleGeometry(radius, 240), cutForLifts(plates, 3));
      ((floor2.rotation.x = -PI / 2),
        (floor2.castShadow = !1),
        cyl(stage, cutForLifts(slate.clone()), 49.98, 2.68, 0, -1.39, 0, 180, 48.7),
        cyl(stage, cutForLifts(bronze.clone()), 48.91, 0.83, 0, -3.05, 0, 160, 45),
        cyl(stage, cutForLifts(slate.clone()), 45.1, 12.4, 0, -9.61, 0, 96, 26),
        cyl(stage, slate, 26, 44, 0, -37.8, 0, 48, 16));
      for (const [r, y, w, m] of [
        [49.89, -0.07, 0.105, brass],
        [49.8, -0.64, 0.14, ice],
        [49.53, -1.68, 0.18, brass],
        [48.59, -2.64, 0.17, bronze],
        [45, -3.49, 0.12, ice],
      ])
        ring(stage, m, r, w, 0, y, 0, 180);
      for (let i = 0; i < 96; i++) {
        const g = frameAt(stage, (i * TAU) / 96, 49.71);
        (box(g, slate, 2.92, 1.3, 0.69, 0, -1.01, 0),
          box(g, brass, 2.88, 0.12, 0.73, 0, -0.37, 0),
          box(g, i % 4 ? ice : light2, 1.68, 0.114, 0.076, 0, -0.76, 0.373),
          i % 4 ||
            ((box(g, bronze, 0.89, 4.57, 0.66, 0, -2.43, -0.27).rotation.x = 0.29),
            box(g, brass, 0.62, 0.31, 0.89, 0, -0.143, 0.058)));
      }
      (merge(stage),
        stage.traverse((o) => {
          o.castShadow = !1;
        }));
    }
    function rockSurface() {
      const g = cv(512),
        img = g.createImageData(512, 512),
        n = Float32Array.from({ length: 65536 }, rnd),
        at = (x, y) => n[(x & 255) + ((y & 255) << 8)];
      function noise(x, y) {
        const i = floor(x),
          j = floor(y),
          u = ease(x - i),
          v = ease(y - j);
        return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
      }
      for (let y = 0; y < 512; y++)
        for (let x = 0; x < 512; x++) {
          const u = x * 0.125,
            v = y * 0.125,
            fine = noise(u * 2, v * 2),
            a = noise(u * 0.2, v * 0.13),
            b = noise(u + a * 4, v * 0.42),
            w = noise(u * 0.27, v * 0.76),
            fault = abs(noise(u * 0.6 + b * 0.42, v * 0.123 + a) - 0.48),
            layer = noise(u * 0.17 + fine * 0.084, v * 1.6 + 0.77 * b),
            edge = smooth(0.03, 2e-3, fault) + smooth(0.07, 8e-3, abs(layer - 0.42)) * 0.56,
            dark = 0.48 + 0.52 * b + 0.24 * fine + 0.56 * w + 0.35 * layer - 0.49 * edge,
            moss2 = smooth(0.55, 0.89, a + 0.2 * fine - 0.2 * b) * 0.73,
            i = (y * 512 + x) * 4;
          ((img.data[i] = dark * mix(97, 63, moss2)),
            (img.data[i + 1] = dark * mix(106, 120, moss2)),
            (img.data[i + 2] = dark * mix(111, 70, moss2)),
            (img.data[i + 3] = 255));
        }
      g.putImageData(img, 0, 0);
      const m = tex(g);
      return (m.repeat.set(2, 2), m);
    }
    function geology() {
      const rockmap = rockSurface(),
        rock2 = [5465458, 8294540, 5399658, 3754325].map((c) => std(c, 0.11, 0.82, { flatShading: !0, map: rockmap })),
        crags = Array.from({ length: 11 }, () => {
          const geo2 = new T.CylinderGeometry(1, 1.24, 1, 9, 5),
            p = geo2.attributes.position,
            ox = ran(0, 6),
            oy = ran(0, 6);
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i),
              y = p.getY(i),
              z = p.getZ(i),
              scale =
                1 +
                0.163 * sin(ox + 7 * x + z * 9 + 2 * y) +
                0.094 * cos(z * 3 + oy + 19 * y) +
                0.073 * sin(39 * y + 0.19),
              top = smooth(0.16, 0.5, y) * (0.022 * sin(z * 6 + oy) + 0.035 * sin(z * 3 + x * 3 + ox));
            p.setXYZ(i, x * scale + 0.12 * sin(13 * y + oy), y + top, z * scale + 0.095 * cos(14 * y + ox));
          }
          return (geo2.computeVertexNormals(), geo2);
        }),
        foliage2 = new T.CylinderGeometry(0.07, 1, 1, 8),
        branch = foliage2.attributes.position;
      for (let i = 0; i < branch.count; i++) {
        const x = branch.getX(i),
          z = branch.getZ(i);
        branch.setY(i, branch.getY(i) + 0.12 * sin(33 * x + 13 * z));
      }
      foliage2.computeVertexNormals();
      function tree(g, x, y, z, size) {
        const p = group(g, x, y, z);
        p.rotation.z = ran(-0.18, 0.18);
        for (let j = 0; j < 3; j++) {
          const w = (0.37 - j * 0.064) * size,
            b = mesh(
              p,
              foliage2,
              j === 2 && size > 3 ? sprout : pine,
              sin(j) * size * 0.064,
              (0.25 + 0.22 * j) * size,
              0,
            );
          (b.scale.set(w, size * 0.62, w), (b.rotation.y = ran(-0.5, 0.5)));
        }
      }
      function pillar(p, x, y, z, w, depth, kind) {
        const h = y + 49,
          b = mesh(p, crags[floor(rnd() * crags.length)], rock2[kind], x, y - h / 2, z);
        return (b.scale.set(w, h, depth), b.rotation.set(ran(-0.058, 0.058), ran(-0.8, 0.8), ran(-0.06, 0.06)), b);
      }
      for (let i = 0; i < 120; i++) {
        const a = (i * TAU) / 120,
          r = ran(135, 192),
          h = ran(12, 58) + 19 * sin(7 * a + 0.25);
        pillar(land, r * sin(a), h, r * cos(a), ran(10, 25), ran(10, 23), i % 3);
      }
      const falls = [
        [0.035, 105, 32, 40],
        [-1.26, 105, 36, 43],
        [1.34, 123, 23, 29],
        [2.64, 109, 35, 45],
        [-2.46, 100, 29, 41],
      ];
      for (let i = 0; i < 150; i++) {
        const a = (i * TAU) / 150,
          r = ran(79, 113);
        if (falls.some(([b2, dist, height, w]) => abs(angle(a - b2)) < (w * 0.55 + 5) / dist)) continue;
        const h = ran(2, 18) + 17 * (0.53 + 0.5 * cos(7 * a - 1)),
          g = frameAt(land, a, r),
          b = pillar(g, 0, h, 0, ran(4, 9), ran(4, 11), i % 4);
        for (let j = 0; j < 3; j++)
          pillar(g, ran(-6, 6), h - ran(5, 29), -ran(2, 9), ran(1.9, 4.5), ran(3, 6), (i + j) % 4);
        for (let j = 0; j < 7; j++)
          tree(
            g,
            ran(-4, 4) + b.rotation.z * (-h - 49) * 0.5,
            h - 0.64,
            ran(-3, 3) + b.rotation.x * (h + 49) * 0.5,
            ran(2.4, 7.8),
          );
      }
      for (const [a, r, h, w] of falls) {
        const g = frameAt(land, a, r);
        for (let j = -7; j <= 7; j++) pillar(g, (w * j) / 14, h + ran(-2, 0.5), 10, 5, 6, Math.abs(j) % 4);
        sheet(a, r, h, w, ran(1, 6));
        for (const side2 of [1, -1]) {
          for (let j = 0; j < 12; j++) {
            const x = side2 * (w * 0.5 + ran(1, 12)),
              y = h + ran(-21, 8),
              z = ran(-11, 4);
            (pillar(g, x, y, z, ran(2.3, 5.7), ran(2.9, 6), j % 4), tree(g, x, y - 0.8, z, ran(2, 6)));
          }
          sheet(a + side2 * w * 54e-4, r - 6, h * 0.84, w * 0.115, ran(1, 7));
        }
      }
    }
    let curtain, cloud, flags, veil;
    const haze = [];
    function makeFlow() {
      const c = cv(256),
        pixels = c.createImageData(256, 256);
      for (let i = 0; i < pixels.data.length; i += 4)
        ((pixels.data[i] = rnd() * 255),
          (pixels.data[i + 1] = rnd() * 255),
          (pixels.data[i + 2] = rnd() * 255),
          (pixels.data[i + 3] = 255));
      c.putImageData(pixels, 0, 0);
      const noise = tex(c, !1);
      curtain = new T.ShaderMaterial({
        transparent: !0,
        side: T.DoubleSide,
        forceSinglePass: !0,
        depthWrite: !1,
        uniforms: { time, noise: { value: noise } },
        vertexShader: `varying vec2 coord;varying float depth;
      void main(){coord=uv;vec4 v=modelViewMatrix*vec4(position,1.);depth=-v.z;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying vec2 coord;varying float depth;uniform float time;uniform sampler2D noise;
      float N(vec2 p){return texture2D(noise,p/256.).r;}
      void main(){
        float id=floor(coord.x*.5), x=coord.x-id*2.,y=coord.y;
        float v=1.-sqrt(1.065-y);
        float seed=x*87.+id*61.7;
        float f=v*12.+time*2.43;
        float twist=(N(vec2(seed*.24,f*.69))-.5)*.71;
        float k=N(vec2(seed+twist,f*.36));
        float l=N(vec2(seed*4.+twist*1.3,f*2.2));
        float m=N(vec2(seed*12.+twist*3.,f*4.8));
        float sheets=N(vec2(seed*.22,v*1.3+id));
        float threads=k*.34+l*.16+m*.112+sheets*.47;
        float sides=smoothstep(.004,.063,min(x,1.-x)-.022*k);
        float foam=smoothstep(.32,.86,threads)+.35*smoothstep(.76,.99,y);
        float mist=(1.-smoothstep(.02,.46,y))*.85;
        float a=sides*smoothstep(.11,.47,threads)*smoothstep(0.,.053,1.-y);
        vec3 col=mix(vec3(.064,.213,.292),vec3(.65,.98,1.09),foam);
        col+=vec3(.74,.82,.73)*pow(max(l*m,0.),2.);
        col=mix(col,vec3(.41,.63,.68),mist+.26*smoothstep(70.,150.,depth));
        gl_FragColor=vec4(col,a*(.75+.235*foam));
      }`,
      });
      const q = cv(256),
        mist = q.createRadialGradient(128, 128, 1, 128, 128, 128);
      (mist.addColorStop(0, "#fffeeef7"),
        mist.addColorStop(0.43, "#d8faff82"),
        mist.addColorStop(1, "#e3ffff00"),
        (q.fillStyle = mist),
        q.fillRect(0, 0, 256, 256),
        (cloud = tex(q)),
        (veil = new T.SpriteMaterial({
          map: cloud,
          transparent: !0,
          opacity: 0.46,
          fog: !1,
          depthWrite: !1,
          color: 10935011,
        })));
    }
    function sheet(a, r, height, w, phase) {
      const g = new T.PlaneGeometry(w, height + 33, 22, 18),
        p = g.attributes.position,
        u = g.attributes.uv;
      for (let j = 0; j < p.count; j++) {
        const x = u.getX(j),
          y = u.getY(j);
        (p.setXYZ(
          j,
          p.getX(j) * (1 + 0.19 * (1 - y) ** 2) + 0.53 * sin(6 * y + phase),
          p.getY(j) + (0.62 * sin(x * 7 + phase) + 0.42 * sin(x * 25)) * y,
          -1.4 - 0.34 * cos(x * 11 + phase) - 5.7 * (1 - y) ** 1.75,
        ),
          u.setX(j, x + 2 * floor(15 * phase)));
      }
      const model = frameAt(water, a, r);
      mesh(model, g, curtain, 0, (height - 33) / 2, 0);
      for (let j = 0; j < (w > 20 ? 14 : 3); j++) {
        const m = new T.Sprite(veil),
          u2 = a + (ran(-0.64, 0.64) * w) / r,
          d = r - ran(11, 28),
          y = j < 4 ? ran(1, 7) : ran(-11, 2);
        (m.position.set(sin(u2) * d, y, cos(u2) * d),
          m.scale.set(ran(18, 37), ran(6, 11), 1),
          root.add(m),
          haze.push({ m, base: m.position.clone(), s: phase + j }));
      }
    }
    function heraldry() {
      const c = cv(256, 640),
        satin = c.createLinearGradient(0, 0, 256, 0);
      for (const [x, col] of [
        [0, "#731519"],
        [0.23, "#c23822"],
        [0.54, "#8c1018"],
        [0.85, "#c8331b"],
        [1, "#76111b"],
      ])
        satin.addColorStop(x, col);
      ((c.fillStyle = satin),
        c.fillRect(0, 0, 256, 640),
        (c.strokeStyle = "#f5ba56"),
        (c.lineWidth = 6),
        c.strokeRect(10, 15, 236, 608),
        (c.lineWidth = 2),
        c.strokeRect(19, 22, 218, 594),
        c.translate(128, 201));
      for (let i = 0; i < 6; i++) {
        (c.rotate(PI / 3), (c.fillStyle = "#ffda86"), c.beginPath());
        for (const [x, y] of [
          [0, -22],
          [18, -66],
          [63, -78],
          [32, -50],
          [26, -19],
        ])
          c.lineTo(x, y);
        (c.closePath(), c.fill());
      }
      ((c.fillStyle = "#ffe5a6"),
        c.rotate(-TAU),
        (c.font = "bold 99px serif"),
        (c.textAlign = "center"),
        c.fillText("黑", 0, 235),
        c.fillText("灼", 0, 349),
        (flags = std(16777215, 0.036, 0.78, { map: tex(c), side: T.DoubleSide, emissive: 3737862 })));
    }
    function banner(g, x, y, z) {
      box(g, brass, 3.6, 0.17, 0.18, x, y, z);
      const cloth = new T.PlaneGeometry(2.95, 7.56, 12, 12),
        p = cloth.attributes.position,
        u = cloth.attributes.uv;
      for (let j = 0; j < p.count; j++) {
        const b = 1 - u.getY(j),
          a = u.getX(j);
        (p.setZ(j, 0.28 * sin(a * 8 + b * 3) * b - 0.42 * b),
          p.setY(j, p.getY(j) + b ** 6 * 0.5 * (1 - abs(2 * a - 1))));
      }
      mesh(g, cloth, flags, x, y - 3.8, z).rotation.y = PI;
    }
    function pagoda(g, s) {
      const hall = group(g, 0, 0, 0);
      (hall.scale.setScalar(s),
        cyl(hall, slate, 4.44, 26, 0, -13.5, 0, 8, 6.5),
        cyl(hall, bronze, 5.07, 0.95, 0, -0.44, 0, 8, 4.78),
        cyl(hall, slate, 4.88, 0.46, 0, 0.14, 0, 8));
      for (let level = 0; level < 2; level++) {
        const t = group(hall, 0, 4.6 * level, 0),
          b = level ? 0.69 : 1;
        (t.scale.set(b, b, b), cyl(t, cherry, 2.84, 3.11, 0, 1.83, 0, 8));
        for (let j = 0; j < 8; j++) {
          const v = frameAt(t, (j * PI) / 4, 3.53);
          (cyl(v, cherry, 0.21, 3.5, 0, 1.82, 0, 8),
            cyl(v, brass, 0.28, 0.26, 0, 0.52, 0, 8),
            (box(v, bronze, 2.79, 0.14, 0.16, 1.39, 1.18, -0.55).rotation.y = PI / 8),
            box(v, light2, 1.28, 1.08, 0.58, 0, 2.12, -0.98));
          for (const dx of [-0.39, 0, 0.39]) box(v, slate, 0.071, 1.14, 0.15, dx, 2.12, -0.67);
          const roof2 = group(t);
          roof2.rotation.y = (j * PI) / 4;
          const outer = group(roof2, 0, 3.56, 5.38);
          ((outer.rotation.x = -0.23),
            box(outer, brass, 0.19, 0.21, 1.76, 0, 0, 0),
            orb(outer, light2, 0.22, 0.31, 0.22, 0, -0.57, 0.36, 7));
        }
        for (let j = 0; j < 4; j++) {
          const r = [5.65, 4.13, 3.04, 1.82, 0.53],
            y = [3.39, 3.66, 4.13, 4.89, 5.52];
          (cyl(t, slate, r[j + 1], y[j + 1] - y[j], 0, 0.5 * (y[j] + y[j + 1]), 0, 8, r[j]),
            cyl(t, j ? bronze : brass, r[j], 0.134, 0, y[j] - 0.05, 0, 8));
        }
      }
      (cyl(hall, brass, 0.024, 2.68, 0, 9.08, 0, 8, 0.43), orb(hall, light2, 0.23, 0.28, 0.23, 0, 10.29, 0, 8));
    }
    function outposts() {
      heraldry();
      const stone = std(4411738, 0.1, 0.84, { flatShading: !0 });
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + 0.37,
          r = 72 + (i % 3) * 1.8,
          g = frameAt(land, a, r, 3 + (i % 3) * 1.9);
        (cyl(g, stone, 6.32, 44, 0, -23, 0, 9, 9.5), pagoda(g, i % 2 ? 0.89 : 1.17));
        for (const side2 of [-1, 1]) {
          const x = side2 * 6.58;
          (cyl(g, slate, 0.28, 17, x, 0.35, -2.27, 9, 0.47),
            cyl(g, brass, 0.33, 0.63, x, 8.5, -2.27, 9),
            orb(g, light2, 0.32, 0.54, 0.32, x, 9.1, -2.27, 7),
            banner(g, x, 8.23, -2.49));
        }
      }
      for (let i = 0; i < 4; i++) {
        const bridge = group(land);
        bridge.rotation.y = (i * PI) / 2 + 0.37;
        const n = 22;
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n,
            y = 2.36 - 4.44 * sin(PI * t),
            g = frameAt(bridge, (PI / 4) * t, 72.35, y),
            yaw = atan2(-4.44 * PI * cos(PI * t), 57),
            plank = group(g);
          ((plank.rotation.z = yaw), box(plank, bronze, 2.48, 0.32, 2.41, 0, 0, 0));
          for (const s of [-1, 1])
            (box(plank, slate, 2.91, 0.17, 0.18, 0, 1.13, s * 1.08),
              box(plank, slate, 2.89, 0.18, 0.21, 0, -0.48, s * 1.06),
              j % 2 || box(g, cherry, 0.23, 2.21, 0.23, 0, 0.56, s * 1.08));
          j % 2 === 0 && orb(g, light2, 0.23, 0.37, 0.23, 0, 1.69, -1.08, 7);
        }
      }
    }
    function build() {
      const old = seed;
      ((seed = 4339976),
        makeDeck(),
        makeFlow(),
        geology(),
        outposts(),
        merge(land),
        merge(water),
        land.traverse((o) => {
          o.castShadow = o.receiveShadow = !1;
        }),
        water.traverse((o) => {
          o.castShadow = o.receiveShadow = !1;
        }),
        (seed = old),
        (built = !0));
    }
    function switchTo(on) {
      (on && !built && build(), (root.visible = on));
      const scale = R / BASE_RADIUS;
      (fence.scale.set(scale, 1, scale), band.scale.set(scale, scale, 1));
      const span = R + 6;
      (Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span }),
        key.shadow.camera.updateProjectionMatrix(),
        on &&
          ((deck.visible = frame.visible = terrain.visible = petalMesh.visible = mirror.visible = !1),
          scene.fog.color.set(10271679),
          (scene.fog.density = 578e-5),
          key.color.set(16771006),
          fill.color.set(12774143),
          fill.groundColor.set(8557470),
          skidMat.color.set(1516849),
          (skidMat.opacity = 0.54)));
    }
    function render(cinematic) {
      ((time.value = worldTime), sky.material.uniforms.hazeTime && (sky.material.uniforms.hazeTime.value = worldTime));
      for (const { m, base, s } of haze)
        ((m.position.x = base.x + sin(0.36 * worldTime + s) * 3.22),
          (m.position.y = base.y + cos(0.47 * worldTime + s) * 1.43));
      veil.opacity = 0.31 - cinematic * 0.17;
    }
    return { root, switchTo, render };
  })(),
  stadium = (() => {
    const root = group(scene),
      crowd = group(root),
      covers = group(root),
      sockets = group(root),
      posts = [];
    root.visible = !1;
    const radius = CROWN.radius;
    let built = !1,
      ram,
      bay,
      screen,
      occlusion,
      boardText = "",
      dust,
      lightBands,
      stream = 185611;
    const rand = () => (stream = (Math.imul(stream, 1664525) + 1013904223) >>> 0) / 4294967296,
      radial = (parent, a, r, y) => {
        const g = group(parent, r * sin(a), y, r * cos(a));
        return ((g.rotation.y = a), g);
      },
      emissive = glow(16759382, 1.7),
      brass = std(14064721, 0.74, 0.31),
      iron = std(3487563, 0.65, 0.38),
      slate = std(1448746, 0.47, 0.58);
    async function load() {
      const raw = phoneApp ? await phoneApp.bytes(colosseumData) : await Engine.modelBytes(colosseumData),
        { scene: parts2 } = await new Engine.GLTFLoader().parseAsync(raw.buffer, "");
      if (
        ((colosseumData = ""),
        (bay = parts2.getObjectByName("Grandstand")),
        (ram = parts2.getObjectByName("Ram")),
        !bay || !ram)
      )
        throw Error("红土场模型部件缺失");
      parts2.traverse((o) => {
        o.isMesh && ((o.material.side = T.DoubleSide), (o.castShadow = o.receiveShadow = !1));
      });
    }
    function trackPaint() {
      const size = mobileRender ? 1536 : 3072,
        c = cv(size);
      ((c.fillStyle = "#b5663f"), c.fillRect(0, 0, size, size));
      const noise = cv(512),
        n = noise.createImageData(512, 512);
      for (let i = 0; i < n.data.length; i += 4) {
        const q = floor(rand() * 256);
        n.data.set([q, q, q, 255], i);
      }
      noise.putImageData(n, 0, 0);
      function grain(strength) {
        (c.save(), (c.globalCompositeOperation = "soft-light"));
        for (const [j, a] of [
          [14, 0.18],
          [42, 0.24],
          [94, 0.2],
          [330, 0.24],
          [512, 0.27],
        ])
          ((c.globalAlpha = a * strength), c.drawImage(noise.canvas, 0, 0, j, j, 0, 0, size, size));
        c.globalAlpha = 0.5 * strength;
        for (let i = 0; i < size; i += 512) for (let j = 0; j < size; j += 512) c.drawImage(noise.canvas, i, j);
        c.restore();
      }
      (grain(0.48), c.save(), c.translate(size / 2, size / 2), c.scale(size / 160, size / 160));
      const fade = c.createRadialGradient(0, 0, 0, 0, 0, 80);
      for (const [t, color] of [
        [0, "#ffe4af36"],
        [0.24, "#f1bb801c"],
        [0.38, "#76280e27"],
        [0.5, "#fbb46e24"],
        [0.71, "#4b192c27"],
        [0.86, "#e3955340"],
        [1, "#4114275c"],
      ])
        fade.addColorStop(t, color);
      ((c.fillStyle = fade), c.fillRect(-80, -80, 160, 160));
      function arc(r, w, col, a = 0, b = TAU) {
        ((c.lineWidth = w), (c.strokeStyle = col), c.beginPath(), c.arc(0, 0, r, a, b), c.stroke());
      }
      function line(pts, w, col, fill2 = !1) {
        c.beginPath();
        for (const [i, [x, z]] of pts.entries()) i ? c.lineTo(x, z) : c.moveTo(x, z);
        ((c.lineWidth = w), (c.strokeStyle = col), (c.fillStyle = col), fill2 ? (c.closePath(), c.fill()) : c.stroke());
      }
      for (let j = 0; j < 2400; j++) {
        const a = TAU * rand(),
          r = 6 + 73 * rand(),
          w = 0.04 + 0.69 * rand() ** 4;
        arc(r, w, j % 3 ? "#35112010" : "#ffca8a19", a, a + 0.05 + 0.9 * rand());
      }
      for (let j = 0; j < 136; j++) {
        (c.save(), c.rotate(TAU * rand()), c.translate(rand() * 74 - 37, rand() * 74 - 37));
        const r = 8 + rand() * 34,
          a = TAU * rand(),
          b = a + 0.17 + rand() * 0.93;
        c.setLineDash(j % 4 ? [0.21, 0.047] : []);
        for (const s of [-1, 1])
          (arc(r + s * 0.9, 0.29, "#45112628", a, b), arc(r + s * 1.07, 0.04, "#fbd69642", a, b));
        c.restore();
      }
      for (const [r, w, col] of [
        [1.14, 0.23, "#61292395"],
        [2.36, 0.22, "#6d261e9c"],
        [3.46, 0.12, "#fac180c2"],
        [3.67, 0.27, "#6833217a"],
        [14.67, 0.11, "#592318a0"],
        [15.14, 0.21, "#ffcd8480"],
        [17.19, 0.17, "#481b1899"],
        [17.61, 0.3, "#512527c6"],
        [22.24, 0.27, "#471d1fd7"],
        [22.7, 0.09, "#fad494b0"],
        [27.12, 0.21, "#63271b82"],
      ])
        arc(r, w, col);
      for (let j = 0; j < 8; j++)
        (c.save(),
          c.rotate((j * PI) / 4),
          line(
            [
              [-0.51, 0.88],
              [0, j % 2 ? 2.02 : 3.23],
              [0.51, 0.88],
              [0, 1.17],
            ],
            0.07,
            j % 2 ? "#63291dd9" : "#ffdb95cf",
            !0,
          ),
          c.restore());
      (arc(19.93, 4.59, "#63312031"), arc(19.93, 1.64, "#73321942"));
      for (let j = 0; j < 84; j++)
        (c.save(),
          c.rotate((TAU * j) / 84),
          (c.fillStyle = j % 7 ? "#461c1ac9" : "#411d1b"),
          c.fillRect(-0.119, 17.67, 0.238, 4.4),
          (c.fillStyle = j % 7 ? "#fdd8a37d" : "#ffd991e8"),
          c.fillRect(0.17, 17.67, 0.097, 4.4),
          c.fillRect(-0.38, 19.84, 0.75, 0.24),
          j % 7 === 0 && (c.fillRect(-0.25, 22.18, 0.51, 0.97), c.fillRect(-0.25, 16.62, 0.51, 0.97)),
          c.restore());
      (arc(31.63, 1.12, "#521f226b"),
        arc(31.13, 0.13, "#ffe0a589"),
        arc(32.31, 0.095, "#ffe0a568"),
        c.setLineDash([2.72, 0.59]),
        arc(31.66, 0.82, "#39212bc0"),
        c.setLineDash([]),
        c.setLineDash([0.41, 0.39]),
        arc(30.79, 0.45, "#40191bba"),
        arc(32.53, 0.37, "#421d1bca"),
        c.setLineDash([]));
      for (const [r, w, a] of [
        [38, 0.22, 0.38],
        [40.2, 0.72, 0.43],
        [41.3, 0.21, 0.41],
        [45.4, 1.24, 0.41],
        [46.58, 0.28, 0.55],
        [48.2, 0.13, 0.64],
        [51, 0.52, 0.48],
        [63.2, 0.86, 0.26],
        [64.24, 0.16, 0.31],
      ])
        ((c.globalAlpha = a), arc(r, w, "#ffe2a2"), arc(r + w * 0.6, 0.12, "#92482a"));
      c.globalAlpha = 1;
      for (let i = 0; i < 56; i++)
        (c.save(),
          c.rotate((i * TAU) / 56),
          line(
            [
              [0, 32.91],
              [0, 76.44],
            ],
            0.103,
            "#49171e78",
          ),
          line(
            [
              [0.135, 33.08],
              [0.135, 76.3],
            ],
            0.086,
            "#efb47578",
          ),
          i % 2 === 0 &&
            line(
              [
                [-3.39, 51.35],
                [-3.39, 59.88],
                [3.39, 59.88],
                [3.39, 51.35],
              ],
              0.36,
              "#fbd09766",
            ),
          i % 7 === 0 &&
            line(
              [
                [-1.76, 63.11],
                [0, 69.1],
                [1.76, 63.11],
              ],
              0.49,
              "#ffcf957c",
            ),
          c.restore());
      (arc(55.35, 0.18, "#fce2b688"),
        arc(55.87, 0.075, "#622133bd"),
        arc(57.25, 1.26, "#52152e36"),
        arc(69, 0.2, "#ffca8792"),
        arc(69.51, 0.12, "#41132599"),
        arc(77.91, 3.42, "#481e31c5"),
        arc(76.39, 0.17, "#f8ae58"),
        arc(79.6, 0.39, "#ffca6b"));
      for (let j = 0; j < 120; j++)
        (c.save(),
          c.rotate((TAU * j) / 120),
          line(
            [
              [-1.25, 77.08],
              [0.86, 77.08],
              [1.57, 79.16],
              [-0.54, 79.16],
            ],
            0.02,
            j % 5 ? "#e7813699" : "#ffd787",
            !0,
          ),
          c.restore());
      for (let j = 0; j < 4; j++) {
        (c.save(),
          c.rotate((j * PI) / 2),
          c.translate(0, -CROWN.shoulder),
          (c.fillStyle = "#522620cc"),
          c.fillRect(-7.18, -9.67, 14.36, 19.34),
          (c.fillStyle = "#ae7448d1"),
          c.fillRect(-6.51, -9.35, 13.02, 18.7),
          (c.fillStyle = "#65362cb2"),
          c.fillRect(-5, -9.35, 10, 18.7));
        for (const s of [-1, 1]) {
          (line(
            [
              [s * 6.68, -9.37],
              [s * 6.68, 9.37],
            ],
            0.3,
            "#ffcd84",
          ),
            line(
              [
                [s * 4.06, -9.22],
                [s * 4.06, 9.22],
              ],
              0.17,
              "#ffd0919e",
            ),
            c.save(),
            c.scale(1, s),
            (c.fillStyle = "#43203185"),
            c.fillRect(-6.5, 3.18, 13, 0.5));
          for (let l = 0; l < 3; l++) {
            const z = 5.12 + l * 1.51;
            line(
              [
                [-3.07, z + 0.94],
                [0, z - 0.21],
                [3.07, z + 0.94],
              ],
              0.53,
              l === 0 ? "#fff2ce" : "#ffbf64e0",
            );
          }
          for (let k = 0; k < 8; k++)
            line(
              [
                [-6.47, -8.9 + 2.31 * k],
                [-5.09, -8.43 + 2.31 * k],
              ],
              0.79,
              "#28172ea6",
            );
          c.restore();
        }
        ((c.lineWidth = 0.215),
          (c.strokeStyle = "#f2a659af"),
          c.strokeRect(-7.12, -9.58, 14.24, 19.16),
          (c.lineWidth = 0.16),
          (c.strokeStyle = "#3c1c1a9a"),
          c.strokeRect(-3.74, -3.49, 7.48, 6.98));
        for (const s of [-1, 1])
          for (const t of [-1, 1])
            line(
              [
                [s * 7.15, t * 9.52],
                [s * 3.71, t * 3.48],
              ],
              0.148,
              "#4b1e1fcf",
            );
        c.restore();
      }
      for (const { x, z } of pylons) {
        (c.save(), c.translate(x, z), arc(2.48, 0.91, "#35162e49"), arc(2.53, 0.08, "#ffdf968a"));
        for (let j = 0; j < 8; j++) arc(2.72, 0.31, "#ffba6966", (j * PI) / 4, (j * PI) / 4 + 0.32);
        c.restore();
      }
      for (let i = 0; i < 35e3; i++) {
        c.fillStyle = i % 3 ? "#3d1e2440" : "#ffcf9859";
        const w = 0.026 + 0.14 * rand() ** 4;
        c.fillRect(160 * rand() - 80, 160 * rand() - 80, w, w * 0.56);
      }
      return (
        c.restore(),
        grain(0.28),
        cutForLifts(std(16777215, 0.027, 0.9, { map: tex(c), bumpMap: tex(noise, !1, 14), bumpScale: 0.022 }), 4)
      );
    }
    function dish(lo, hi, bias, material, n, k) {
      const pos = [],
        uv = [],
        ind = [];
      for (let j = 0; j <= n; j++)
        for (let i = 0; i < k; i++) {
          const a = (i * TAU) / k,
            r = mix(lo, hi, j / n),
            x = sin(a) * r,
            z = cos(a) * r,
            b = j * k + i,
            d = j * k + ((i + 1) % k);
          (pos.push(x, trackHeight(x, z) + bias, z),
            uv.push(0.5 + x / 160, 0.5 - z / 160),
            j < n && ind.push(b, b + k, d, d, b + k, d + k));
        }
      const g = geo(pos, uv, ind);
      if (!lo) for (let i = 0; i < k; i++) g.attributes.normal.setXYZ(i, 0, 1, 0);
      const floorMesh = mesh(root, g, material);
      return ((floorMesh.castShadow = !1), floorMesh);
    }
    function buildSurface() {
      (dish(0, radius, 0, trackPaint(), mobileRender ? 112 : 160, mobileRender ? 240 : 384),
        dish(radius - 1.15, radius - 0.08, 0.038, warning, 5, 240));
      const field = group(root);
      mesh(field, new T.CylinderGeometry(radius, radius, 12.4, 240, 1, !0), iron, 0, 1.76, 0);
      for (const h of [2.22, 5.61, 7.81]) ring(field, brass, radius, 0.12, 0, h, 0, 224);
      for (const s of [-1, 1]) {
        const well = group(covers, 0, 0, pitGrid() * s);
        cyl(well, slate, 4.86, 0.07, 0, 0.017, 0, 64);
        for (const r of [4.79, 4.3, 3.71, 1.02]) ring(well, brass, r, 0.06, 0, 0.072, 0, 64);
        for (let i = 0; i < 16; i++) {
          const spoke = radial(well, (TAU * i) / 16, 2.37, 0.074);
          (box(spoke, iron, 0.07, 0.028, 2.58, 0, 0, 0), box(spoke, emissive, 0.92, 0.036, 0.135, 0, 0, 2.12));
        }
      }
      (merge(field), merge(covers));
      for (const g of [field, covers]) g.traverse((o) => (o.castShadow = !1));
    }
    function spectators() {
      const m = basic(16440522, { map: standAtlas.rows(36, 7, "#121725", 18), side: T.DoubleSide }),
        verts = [],
        uv = [],
        ids = [];
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 2; j++) {
          const lo = 87 + j * 13.5,
            h = 18.46 + j * 11;
          for (let k = 0; k <= 12; k++) {
            const a = (i * PI) / 8 + mix(-0.177, 0.177, k / 12),
              l = verts.length / 3;
            (verts.push(sin(a) * lo, h, cos(a) * lo, sin(a) * (lo + 11.12), h + 7.34, cos(a) * (lo + 11.12)),
              uv.push(k / 12, 0, k / 12, 1),
              k < 12 && ids.push(l, l + 1, l + 2, l + 2, l + 1, l + 3));
          }
        }
      mesh(crowd, geo(verts, uv, ids), m);
    }
    function screens() {
      const rig = group(root);
      screen = tex(cv(1024, 256));
      const led = basic(16777215, { map: screen });
      for (let i = 0; i < 4; i++) {
        const t = radial(rig, (i * PI) / 2, 87, 26);
        for (const s of [-1, 1]) {
          (box(t, iron, 1.56, 16, 2.9, s * 12, -0.8, 1.5),
            box(t, brass, 0.28, 10.9, 2, s * 13.6, 0, -0.67),
            box(t, brass, 26, 0.42, 1.95, 0, s * 3.64, -0.32));
          for (let j = 0; j < 5; j++) box(t, emissive, 0.93, 0.29, 0.24, (j + 8) * s, s * 4.48, -1);
        }
        box(t, slate, 27, 8.55, 2, 0, 0, 0);
        const sign = mesh(t, new T.PlaneGeometry(25.51, 6.38), led, 0, 0, -1.13);
        sign.rotation.y = PI;
      }
      (merge(rig), rig.traverse((o) => (o.castShadow = o.receiveShadow = !1)));
    }
    function refreshBoard(label) {
      if (boardText === label) return;
      boardText = label;
      const c = screen.image.getContext("2d"),
        field = c.createLinearGradient(0, 0, 1024, 0);
      for (const [k, col] of [
        [0, "#ae3145"],
        [0.47, "#21132a"],
        [0.55, "#1c1b32"],
        [1, "#46588c"],
      ])
        field.addColorStop(k, col);
      ((c.fillStyle = field),
        c.fillRect(0, 0, 1024, 256),
        (c.textAlign = "center"),
        (c.textBaseline = "middle"),
        (c.fillStyle = "#ffc275"),
        (c.font = "bold 26px Arial"),
        c.fillText("C R O W N     /     0 5", 512, 36),
        (c.font = "900 italic 150px Arial"),
        (c.fillStyle = "#fff0d0"),
        c.fillText(label, 512, 143, 310));
      for (const s of [-1, 1]) {
        (c.save(), c.translate(512, 128), c.scale(s, 1));
        for (let j = 0; j < 4; j++) {
          const x = 177 + j * 88;
          ((c.fillStyle = j === 0 ? "#ffca76" : j === 1 ? "#ffd793af" : "#ffd79355"),
            c.beginPath(),
            c.moveTo(x, 0),
            c.lineTo(x + 68, -102),
            c.lineTo(x + 109, -102),
            c.lineTo(x + 41, 0),
            c.lineTo(x + 109, 102),
            c.lineTo(x + 68, 102),
            c.fill());
        }
        c.restore();
      }
      c.fillStyle = "#02041557";
      for (let j = 0; j < 256; j += 4) c.fillRect(0, j, 1024, 1);
      screen.needsUpdate = !0;
    }
    function instances(base, parent, count) {
      const list = [];
      return (
        base.traverse((o) => {
          if (!o.isMesh) return;
          const copy = new T.InstancedMesh(o.geometry, o.material, count);
          ((copy.frustumCulled = !1),
            (copy.castShadow = !1),
            (copy.receiveShadow = !1),
            parent.add(copy),
            list.push(copy));
        }),
        list
      );
    }
    function mechanism() {
      const mask = cv(128),
        f = mask.createRadialGradient(64, 64, 6, 64, 64, 64);
      (f.addColorStop(0, "#100b19ba"),
        f.addColorStop(0.56, "#210e2061"),
        f.addColorStop(1, "#1b132900"),
        (mask.fillStyle = f),
        mask.fillRect(0, 0, 128, 128));
      const shadow2 = basic(16777215, { map: tex(mask), transparent: !0, depthWrite: !1 }),
        matte = std(5653063, 0.61, 0.67),
        burnish = std(11043168, 0.59, 0.44),
        glowGeo = new T.RingGeometry(1.934, 2.15, 48).rotateX(-PI / 2),
        dark = std(2105129, 0.35, 0.62),
        flame = basic(16757320, blend),
        patch = new T.PlaneGeometry(8, 8).rotateX(-PI / 2),
        aura = basic(16756032, { ...blend, map: tex(mask) });
      for (const { x, z, bank } of pylons) {
        const base = group(sockets, x, 0, z);
        (cyl(base, dark, 2.31, 0.057, 0, 0, 0, 40),
          ring(base, matte, 2.22, 0.086, 0, 0.018, 0, 40),
          ring(base, burnish, 1.95, 0.044, 0, 0.035, 0, 40));
        for (let j = 0; j < 12; j++) {
          const tab = radial(base, (j * PI) / 6, 2.188, 0.065);
          box(tab, burnish, 0.31, 0.04, 0.14, 0, 0, 0);
        }
        const lamp = mesh(root, glowGeo, flame.clone(), x, 0.08, z),
          glow2 = mesh(root, patch, aura.clone(), x, 0.106, z),
          shade = mesh(root, patch, shadow2.clone(), x, 0.094, z),
          cap = mesh(root, glowGeo, flame.clone(), x, 0, z);
        (cap.scale.setScalar(0.897), posts.push({ x, z, bank, glow: glow2, lamp, shade, cap }));
      }
      (merge(sockets), sockets.traverse((o) => (o.castShadow = !1)));
      const layers = instances(ram, root, posts.length);
      ((occlusion = new T.InstancedBufferAttribute(new Float32Array(posts.length), 1)),
        occlusion.setUsage(T.DynamicDrawUsage));
      for (const part of layers) {
        ((part.instanceMatrix = layers[0].instanceMatrix), part.geometry.setAttribute("postFade", occlusion));
        const material = (part.material = part.material.clone());
        ((material.onBeforeCompile = (shader) => {
          ((shader.vertexShader =
            `attribute float postFade; varying float pillarCut;
` +
            shader.vertexShader.replace(
              "#include <project_vertex>",
              `pillarCut=postFade;
#include <project_vertex>`,
            )),
            (shader.fragmentShader =
              `varying float pillarCut;
` +
              shader.fragmentShader.replace(
                "#include <clipping_planes_fragment>",
                `#include <clipping_planes_fragment>
if(pillarCut>0. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))<pillarCut)discard;`,
              )));
        }),
          (material.customProgramCacheKey = () => "pylon-visibility-v1"),
          (part.castShadow = !mobileRender),
          (part.receiveShadow = !mobileRender));
      }
      ((lightBands = layers[0]), lightBands.instanceMatrix.setUsage(T.DynamicDrawUsage));
      const cloud = cv(64),
        grad = cloud.createRadialGradient(32, 32, 0, 32, 32, 32);
      (grad.addColorStop(0, "#ffdea4c5"),
        grad.addColorStop(0.42, "#e0936360"),
        grad.addColorStop(1, "#cc704100"),
        (cloud.fillStyle = grad),
        cloud.fillRect(0, 0, 64, 64));
      const count = mobileRender ? 6 : 13,
        g = new T.BufferGeometry(),
        buffer = new T.BufferAttribute(new Float32Array(3 * posts.length * count), 3);
      g.setAttribute("position", buffer);
      const mat2 = new T.PointsMaterial({
        color: 16764826,
        map: tex(cloud),
        size: 2.1,
        transparent: !0,
        depthWrite: !1,
        opacity: 0.68,
      });
      ((dust = new T.Points(g, mat2)), (dust.frustumCulled = !1), root.add(dust));
    }
    function build() {
      const layers = instances(bay, crowd, 16);
      for (const layer of layers) {
        for (let i = 0; i < 16; i++) layer.setMatrixAt(i, new T.Matrix4().makeRotationY((i * TAU) / 16));
        layer.instanceMatrix.needsUpdate = !0;
      }
      (spectators(), screens(), buildSurface(), mechanism(), (built = !0));
    }
    function switchTo(on) {
      ((root.visible = on),
        on &&
          (built || build(),
          (deck.visible = frame.visible = terrain.visible = petalMesh.visible = mirror.visible = band.visible = !1),
          (fence.position.y = CROWN.wall),
          scene.fog.color.set(15973010),
          (scene.fog.density = 242e-5),
          key.color.set(16771014),
          fill.color.set(12835582),
          fill.groundColor.set(12285537),
          skidMat.color.set(4004392),
          (skidMat.opacity = 0.29)));
    }
    const mat = new T.Matrix4();
    function render() {
      (sky.material.uniforms.hazeTime && (sky.material.uniforms.hazeTime.value = worldTime),
        (covers.visible = !racing() || demo),
        refreshBoard(
          state === "fight" && mode !== "practice"
            ? String(Math.ceil(clock)).padStart(2, "0")
            : state === "count" && !arrival
              ? String(max(1, Math.ceil(countdown)))
              : "1V1",
        ));
      const phases = [0, 1, 2].map((i) =>
          postPhase(i, hasPylons() && (state === "fight" || state === "finish") ? liftTick : 0),
        ),
        particles2 = dust.geometry.attributes.position,
        steps = mobileRender ? 6 : 13;
      let written = 0;
      const follow = cars[localSeat()].p,
        eye = camera.position,
        ex = eye.x - follow.x,
        ez = eye.z - follow.z,
        length = ex * ex + ez * ez;
      for (let i = 0; i < posts.length; i++) {
        const { bank, x, z, lamp, shade, cap, glow: glow2 } = posts[i],
          { height: h, t, warning: w } = phases[bank],
          a = clamp(((x - follow.x) * ex + (z - follow.z) * ez) / max(0.01, length)),
          dist = hypot(x - follow.x - a * ex, z - follow.z - a * ez),
          clear = mix(bankAbove(cars[localSeat()]) + 0.24, eye.y, a) - 0.85,
          fade = h > 0.25 && a > 0.015 ? 0.92 * smooth(3.32, 1.97, dist) * smooth(clear, clear + 1.07, h) : 0;
        if (
          (occlusion.setX(i, fade),
          mat.makeTranslation(x, h - 6.354, z),
          lightBands.setMatrixAt(i, mat),
          (shade.visible = h > 0.05),
          shade.visible &&
            (shade.position.set(x + h * 0.23, 0.098, z - h * 0.17), (shade.material.opacity = 0.71 * clamp(h))),
          (lamp.visible = glow2.visible = w || h > 0),
          (cap.visible = h > 0.45),
          lamp.visible)
        ) {
          const pulse = 0.5 + 0.5 * sin(t * (0.122 + 24e-5 * t));
          (lamp.material.color.set(w ? 16758839 : 16333336).multiplyScalar(w ? 1.2 + 2.9 * pulse : 1.97),
            glow2.material.color.copy(lamp.material.color).multiplyScalar(0.67),
            cap.material.color.copy(lamp.material.color),
            (cap.position.y = h - 0.106),
            (cap.material.opacity = 1 - fade));
        }
        const q = (t - PYLON.rise) / 105;
        if (t >= 0 && q >= 0 && q < 1)
          for (let k = 0; k < steps; k++) {
            const angle2 = k * 2.39 + i,
              r = 2.1 + q * (1.7 + 0.56 * sin(k * 5));
            (particles2.setXYZ(
              written++,
              x + r * sin(angle2),
              (0.47 + 0.63 * sin(k * 7)) * sin(q * PI) + 1.06 * q,
              z + r * cos(angle2),
            ),
              (dust.material.opacity = 0.62 * (1 - q)));
          }
      }
      ((dust.visible = written > 0),
        written && (dust.geometry.setDrawRange(0, written), (particles2.needsUpdate = !0)),
        (lightBands.instanceMatrix.needsUpdate = !0),
        (occlusion.needsUpdate = !0));
    }
    return { root, load, switchTo, render, posts };
  })(),
  petalArena = (() => {
    const root = group(scene),
      hall = group(root),
      lids = group(root);
    root.visible = !1;
    let built = !1,
      seed2 = 391042,
      screen,
      board,
      caption;
    const rand = () => (seed2 = (Math.imul(seed2, 1664525) + 1013904223) >>> 0) / 4294967296;
    function metal(c, m = 0.57, r = 0.38) {
      const mat = std(c, m, r, { side: T.DoubleSide });
      return (
        (mat.customProgramCacheKey = () => "petal-alloy-2"),
        (mat.onBeforeCompile = (shader) => {
          ((shader.uniforms.forgeGrain = { value: raceFinish.grain() }),
            (shader.uniforms.forgeQ = finishQuality),
            (shader.vertexShader =
              `varying vec3 vForge;
` +
              shader.vertexShader.replace(
                "#include <project_vertex>",
                `vForge=(modelMatrix*vec4(transformed,1.)).xyz;
#include <project_vertex>`,
              )),
            (shader.fragmentShader =
              `varying vec3 vForge; uniform sampler2D forgeGrain; uniform float forgeQ;
` +
              shader.fragmentShader
                .replace(
                  "#include <roughnessmap_fragment>",
                  `#include <roughnessmap_fragment>
        vec2 forgeP=vec2(vForge.x+vForge.z,vForge.y+.087*(vForge.x-vForge.z));
        float forgeFoot=max(length(dFdx(forgeP)),length(dFdy(forgeP)));
        float forgeWash=.71+.29*smoothstep(3.,28.,vForge.y);
        float forgeSteel=0.;
        if(forgeQ>.5){
          forgeSteel=texture2D(forgeGrain,forgeP/vec2(25.,9.)).a-.5;
          if(forgeQ>1.5){
            float brushing=texture2D(forgeGrain,forgeP/vec2(19.,2.7)).b-.5;
            forgeSteel+=brushing*(1.-smoothstep(.06,.33,forgeFoot));
          }
        }
        roughnessFactor=clamp(roughnessFactor+.05+forgeSteel*.18,.20,.76);
        diffuseColor.rgb*=(1.+forgeSteel*.19)*forgeWash;`,
                )
                .replace(
                  "#include <opaque_fragment>",
                  `float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight=outgoingLight*mix(.73,1.,smoothstep(1.,15.,vForge.y))
          +vec3(.34,.47,.72)*edge*edge*.043*smoothstep(7.,36.,vForge.y);
        #include <opaque_fragment>`,
                )));
        }),
        mat
      );
    }
    const brass = metal(15906118, 0.68, 0.31),
      bronze = metal(11826003),
      pearl = metal(16769743, 0.18, 0.4),
      alloy = metal(5657972),
      ink2 = metal(1709866),
      gun2 = metal(3157318),
      violet2 = metal(6640789, 0.33, 0.46),
      lip = metal(15842525, 0.29, 0.42),
      shell = metal(12158151, 0.31, 0.4),
      light2 = glow(16772558, 2.6),
      ice = glow(9759487, 2.3);
    function radial(parent, a, r, y = 0) {
      const g = group(parent, r * sin(a), y, r * cos(a));
      return ((g.rotation.y = a), g);
    }
    function patch(parent, mat, n, m, pos, repeat = 1) {
      const points = [],
        uv = [],
        tri = [];
      for (let j = 0; j <= m; j++)
        for (let i = 0; i <= n; i++) {
          const s = i / n,
            t = j / m,
            b = points.length / 3;
          (points.push(...pos(s, t)),
            uv.push(s * repeat, t),
            i < n && j < m && tri.push(b, b + n + 1, b + 1, b + 1, b + n + 1, b + n + 2));
        }
      const obj = mesh(parent, geo(points, uv, tri), mat);
      return ((obj.castShadow = !1), obj);
    }
    function wingPath(c) {
      (c.beginPath?.(),
        c.moveTo(0, 13.45),
        c.bezierCurveTo(29.1, 13.45, 27.4, -33.6, 41.8, -47.8),
        c.bezierCurveTo(56.1, -57.1, 66.9, -46.7, 55.2, -33.6),
        c.bezierCurveTo(43.6, -20.6, 23.1, -8.7, 21.8, 10.7),
        c.bezierCurveTo(20.8, 25.7, 32.2, 36.8, 41.1, 36.8),
        c.bezierCurveTo(46.3, 36.8, 44.5, 34.1, 42.8, 32.1),
        c.bezierCurveTo(33.5, 21.2, 51.7, 4.6, 64.1, 6.8),
        c.bezierCurveTo(78.7, 9.4, 64, 33.4, 46.5, 40.1),
        c.bezierCurveTo(33.8, 45, 19.4, 46.2, 10.3, 34.9),
        c.bezierCurveTo(5.15, 28.5, 4.3, 25.1, 0, 25.1));
    }
    function enamel() {
      const size = mobileRender ? 1536 : 3072,
        c = cv(size),
        g = c.createRadialGradient(size * 0.44, size * 0.48, size * 0.01, size * 0.48, size * 0.44, size * 0.59);
      (g.addColorStop(0, "#99889b"),
        g.addColorStop(0.31, "#776e86"),
        g.addColorStop(0.72, "#5e556e"),
        g.addColorStop(1, "#383444"),
        (c.fillStyle = g),
        c.fillRect(0, 0, size, size),
        c.translate(size / 2, size / 2),
        c.scale(size / 160, size / 160),
        c.rotate(-PI / 2),
        c.save());
      const courseRings = [5.9, 14.95, 23.4, 32, 40, 48, 56, 64, 70.4, 76.72],
        markArc = (r, begin2, to, w, color) => {
          ((c.lineWidth = w), (c.strokeStyle = color), c.beginPath(), c.arc(0, 0, r, begin2, to), c.stroke());
        };
      for (let n = 0; n < courseRings.length - 1; n++) {
        const r = courseRings[n],
          outer = courseRings[n + 1],
          sectors = [12, 18, 24, 28, 32, 36, 42, 48, 56][n],
          step = TAU / sectors;
        (c.save(), c.rotate((n % 2 ? 0.31 : 0.74) * step));
        for (let j = 0; j < sectors; j++) {
          (c.rotate(step),
            c.beginPath(),
            c.arc(0, 0, r + 0.09, 0, step),
            c.arc(0, 0, outer - 0.068, step, 0, !0),
            c.closePath(),
            (c.fillStyle = ["#e4e9f909", "#161b3212", "#1c1b310d", "#ffd9a80a", "#351f3212"][(j * 7 + n * 3) % 5]),
            c.fill(),
            (c.fillStyle = "#15142790"),
            c.fillRect(r, 4e-3, outer - r, 0.09),
            (c.fillStyle = "#fff8e752"),
            c.fillRect(r + 0.06, 0.103, outer - r - 0.12, 0.044));
          for (const y of [-0.32, 0.32]) {
            const x = r + 0.4;
            ((c.fillStyle = "#070d24a0"),
              c.beginPath(),
              c.arc(x, y, 0.11, 0, TAU),
              c.fill(),
              (c.fillStyle = "#ccc5d6c9"),
              c.fillRect(x - 0.069, y - 0.036, 0.14, 0.059));
          }
          (n === 1 || n === 4 || n === 7) &&
            ((c.fillStyle = "#120f25a8"),
            c.fillRect(outer - 0.97, -0.185, 0.49, 0.37),
            (c.fillStyle = "#bda39b"),
            c.fillRect(outer - 0.91, -0.123, 0.37, 0.1));
        }
        (c.restore(), markArc(r, 0, TAU, 0.12, "#1013248c"), markArc(r + 0.096, 0, TAU, 0.062, "#e9e9f344"));
      }
      for (const side2 of [-1, 1]) {
        (c.save(), c.translate(-side2 * 9.4, 0));
        for (const [r, w, color] of [
          [4.71, 0.21, "#151522b0"],
          [4.84, 0.08, "#efc796aa"],
          [5.12, 0.45, "#3f324550"],
          [5.37, 0.07, "#19172dc9"],
          [5.43, 0.055, "#ffdec883"],
        ])
          markArc(r, 0, TAU, w, color);
        for (let i = 0; i < 32; i++)
          (c.rotate(PI / 16),
            i % 4 === 0
              ? ((c.fillStyle = "#eab668cc"), c.fillRect(4.98, -0.106, 0.29, 0.212))
              : markArc(5.1, 0.025, 0.165, 0.074, "#211e3e98"));
        c.restore();
      }
      c.restore();
      for (const r of [76.8, 78.75, 79.5])
        (c.beginPath(),
          c.arc(0, 0, r, 0, TAU),
          (c.strokeStyle = r < 70 ? "#3c344e42" : r === 78.75 ? "#dab993" : "#403950"),
          (c.lineWidth = r < 70 ? 0.06 : 0.19),
          c.stroke());
      for (const s of [-1, 1]) {
        (c.save(), c.scale(s, 1), wingPath(c));
        for (const [w, clr] of [
          [0.78, "#39223949"],
          [0.64, "#573349"],
          [0.53, "#f3b450"],
          [0.29, "#ffdfa2"],
        ])
          ((c.strokeStyle = clr), (c.lineWidth = w), c.stroke());
        c.restore();
      }
      for (let i = 0; i < 240; i++)
        (c.rotate(TAU / 240),
          (c.fillStyle = i % 6 ? "#edc48888" : "#fae3bf"),
          c.fillRect(77.3, -0.085, i % 6 ? 0.49 : 1.1, 0.17));
      for (let i = 0; i < 18e3; i++)
        ((c.fillStyle = i % 3 ? "#362c4524" : "#fff1ed2a"),
          c.fillRect(rand() * 160 - 80, rand() * 160 - 80, rand() * 0.42, 0.05));
      c.save();
      for (let j = 0; j < 46; j++) {
        (c.save(), c.rotate(rand() * TAU), c.translate(rand() * 89 - 44, rand() * 96 - 48));
        const r = 7 + rand() * 23,
          arc = 0.3 + rand() * 1.38;
        c.rotate(rand() * TAU);
        for (const dir of [-1, 1])
          for (let i = 0; i < 5; i++) {
            const rad = r + dir * 1.14 + (i - 2) * 0.083;
            (c.beginPath(),
              c.arc(0, 0, rad, rand() * 0.23, arc + rand() * 0.15),
              (c.lineWidth = 0.052 + rand() * 0.087),
              (c.strokeStyle = i % 2 ? "#1916281f" : "#2b203312"),
              c.stroke());
          }
        c.restore();
      }
      return (c.restore(), cutForLifts(std(15919607, 0.24, 0.58, { map: tex(c) }), 5));
    }
    function inlay() {
      const curve = new T.Path();
      wingPath(curve);
      const n = mobileRender ? 396 : 650,
        points = curve.getSpacedPoints(n),
        gilded = metal(16761163, 0.57, 0.26),
        edge = metal(16768396, 0.7, 0.21);
      (gilded.emissive.setHex(5251840), (gilded.emissiveIntensity = 0.46));
      for (const sign of [-1, 1]) {
        const strip = points.map((p, i) => {
          const a = points[max(0, i - 1)],
            b = points[min(n, i + 1)],
            dx = i === 0 || i === n ? 0 : b.y - a.y,
            dz = sign * (b.x - a.x),
            len = hypot(dx, dz);
          return [p.y, sign * p.x, -dz / len, dx / len];
        });
        for (const [l, r, h, k, mat] of [
          [-0.38, -0.288, 8e-3, 0.058, bronze],
          [-0.288, -0.239, 0.058, 0.091, edge],
          [-0.239, 0.239, 0.091, 0.091, gilded],
          [0.239, 0.288, 0.091, 0.058, edge],
          [0.288, 0.38, 0.058, 8e-3, bronze],
        ])
          patch(hall, mat, n, 1, (s, t) => {
            const [cx, cz, nx, nz] = strip[Math.round(s * n)],
              off = mix(l, r, t),
              x = cx + 0.78 * off * nx,
              z = cz + 0.78 * off * nz;
            return [x, petalHeight(x, z) + mix(h, k, t), z];
          });
      }
      for (const [r1, r2, y1, y2, mat] of [
        [76.88, 77.08, 0.012, 0.074, alloy],
        [77.08, 78.41, 0.074, 0.074, gun2],
        [78.41, 78.61, 0.074, 0.12, brass],
        [78.61, 78.86, 0.12, 0.014, bronze],
        [79.83, 80, 0.059, -0.06, alloy],
      ])
        patch(hall, mat, 320, 1, (s, t) => {
          const r = mix(r1, r2, t),
            x = sin(s * TAU) * r,
            z = cos(s * TAU) * r;
          return [x, petalHeight(x, z) + mix(y1, y2, t), z];
        });
      for (let i = 0; i < 120; i++) {
        const a = (TAU * i) / 120,
          r = 77.76,
          x = r * sin(a),
          z = r * cos(a);
        box(hall, i % 5 ? alloy : brass, 0.093, 0.05, i % 5 ? 0.53 : 1.06, x, petalHeight(x, z) + 0.09, z).rotation.y =
          a;
      }
    }
    function serviceRing() {
      const c = cv(240, 222);
      ((c.fillStyle = "#08131c"), c.fillRect(0, 0, 240, 222));
      for (let a = -1; a <= 20; a++)
        for (let b = -1; b <= 16; b++) {
          const x = a * 12,
            y = ((b + (a & 1) * 0.5) * 222) / 16;
          c.beginPath();
          for (let k = 0; k < 6; k++) c.lineTo(x + 7.31 * cos((k * PI) / 3), y + 7.31 * sin((k * PI) / 3));
          (c.closePath(),
            (c.fillStyle = (a + b) % 3 ? "#424a5c" : "#4a5262"),
            c.fill(),
            (c.strokeStyle = "#838d9c"),
            (c.lineWidth = 0.49),
            c.stroke());
        }
      const t = tex(c),
        catwalk = metal(8423321, 0.59, 0.45),
        mat = std(12305365, 0.62, 0.38, { map: t, bumpMap: t, bumpScale: 0.023, side: T.DoubleSide });
      patch(
        hall,
        mat,
        320,
        2,
        (s, t2) => {
          const r = mix(78.84, 79.91, t2);
          return [r * sin(s * TAU), 4.287 + 0.038 * sin(PI * t2), r * cos(s * TAU)];
        },
        292,
      );
      const ringStrip = (m, r, h, w, dy) =>
        patch(hall, m, 200, 1, (s, t2) => {
          const radius = r + w * t2;
          return [radius * sin(s * TAU), h + dy * t2, radius * cos(s * TAU)];
        });
      (ringStrip(obsidian, 80.08, 4.07, 0.19, -8.6),
        ringStrip(enamelBlue, 84.27, 3.14, 0.13, -14.1),
        ringStrip(catwalk, 83.06, 3.34, 3.25, 0.07),
        ringStrip(ink2, 83.05, 3.34, 0.064, -1.4),
        ringStrip(frameSteel, 82.78, 3.26, 0.34, 0.13),
        ringStrip(ink2, 80, -7.2, 6.9, -0.1));
      for (let j = 0; j < 96; j++) {
        const p = radial(hall, (j * PI) / 48, 84, 0);
        (box(p, gun2, 1.18, 9.56, 0.71, 0, -1.92, 0),
          box(p, frameSteel, 0.24, 9.64, 0.32, 0.33, -1.9, -0.37),
          j % 3 === 0 && box(p, ice, 0.19, 5.6, 0.31, -0.31, -2, -0.37));
      }
      for (let i = 0; i < 16; i++) {
        const p = radial(hall, ((i + 0.5) * PI) / 8, 131.4);
        for (const s of [-1, 1])
          ((box(p, alloy, 2.71, 22, 4, 1.84 * s, 8.9, -0.11).rotation.z = -0.085 * s),
            (box(p, bronze, 0.46, 21.7, 1.8, 1.9 * s, 8.51, 1.77).rotation.z = -0.085 * s));
        box(p, ink2, 6.1, 3.72, 2.34, 0, 19, 2.1);
        for (let j = -1; j <= 1; j++) box(p, warm, 4.7, 0.21, 0.62, 0, 19 + 0.67 * j, 3.42);
        box(p, obsidian, 4.06, 18.7, 5.3, 0, -12.36, 2.97).rotation.x = -0.24;
      }
      ringStrip(gun2, 132, -7.01, 6.88, -0.46);
      for (const [y, r] of [
        [-7.46, 138.7],
        [-6.27, 138.7],
        [-5.73, 138.7],
      ])
        ring(hall, bronze, r, 0.105, 0, y, 0, 192);
      for (let i = 0; i < 160; i++) {
        const a = (i * PI) / 80;
        box(hall, alloy, 0.18, 1.78, 0.18, sin(a) * 138.7, -6.58, cos(a) * 138.7);
      }
    }
    function track() {
      const n = mobileRender ? 224 : 320,
        m = mobileRender ? 90 : 144;
      function floorPart(from, to, height, mat, rows) {
        const obj = patch(root, mat, n, rows, (s, t) => {
            const r = mix(from, to, t),
              x = sin(s * TAU) * r,
              z = cos(s * TAU) * r;
            return [x, petalHeight(x, z) + height, z];
          }),
          { position: p, uv, normal } = obj.geometry.attributes;
        for (let i = 0; i < p.count; i++)
          (uv.setXY(i, 0.5 + p.getX(i) / 160, 0.5 - p.getZ(i) / 160), i <= n && !from && normal.setXYZ(i, 0, 1, 0));
      }
      (floorPart(0, 80, 0, enamel(), m), serviceRing(), inlay());
      for (const [x, z] of [
        [5.6, 0],
        [7.16, -1.65],
        [7.16, 1.65],
      ])
        (cyl(hall, ink2, 0.55, 0.025, x, 0.014, z, 24),
          ring(hall, frameSteel, 0.451, 0.055, x, 0.039, z, 24),
          cyl(hall, frosted, 0.39, 0.027, x, 0.028, z, 20),
          cyl(hall, light2, 0.26, 0.026, x, 0.035, z, 20));
      mesh(hall, new T.CylinderGeometry(80, 80, 11, 192, 1, !0), ink2, 0, -1.3, 0);
      for (const h of [4.18, 3.72, 1.48]) ring(hall, h === 3.72 ? ice : brass, 80, 0.105, 0, h, 0, 192);
      for (const side2 of [-1, 1]) {
        const hub = group(lids, 0, 0, side2 * COURSES[5].grid);
        (cyl(hub, gun2, 4.83, 0.057, 0, 0.019, 0, 64), cyl(hub, alloy, 3.92, 0.048, 0, 0.052, 0, 64));
        for (const r of [1.18, 3.34, 4.03, 4.69]) ring(hub, r === 3.34 ? ice : pearl, r, 0.074, 0, 0.068, 0, 64);
        for (let i = 0; i < 16; i++) {
          const p = radial(hub, (i * PI) / 8, 2.23, 0.084);
          (box(p, ink2, 0.075, 0.046, 2.15, 0, 0, 0), box(p, ice, 0.78, 0.06, 0.21, 0, 0, 2.04));
        }
      }
      merge(lids);
    }
    function fans() {
      return basic(14538991, { map: standAtlas.rows(72, 5, "#1a1b2b", 18), side: T.DoubleSide });
    }
    const enamelBlue = metal(2437705, 0.41, 0.31),
      frameSteel = metal(8820132, 0.65, 0.31),
      obsidian = metal(1053993, 0.38, 0.49),
      night = basic(526867),
      frosted = metal(12698056, 0.46, 0.38),
      warm = glow(16761978, 1.57),
      signal = glow(16135986, 1.72);
    function plane(parent, mat, w, h, x, y, z) {
      const m = mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z);
      return ((m.rotation.y = PI), m);
    }
    function plate(parent, mat, xy, z, d = 0.54, b = 0.08) {
      const shape = new T.Shape(xy.map(([x, y]) => new T.Vector2(x, y)));
      return mesh(
        parent,
        new T.ExtrudeGeometry(shape, {
          depth: d,
          bevelEnabled: b > 0,
          bevelSize: b,
          bevelThickness: b,
          bevelSegments: 1,
          steps: 1,
        }),
        mat,
        0,
        0,
        z,
      );
    }
    function disc(parent, mat, r, x, y, z, d = 0.24, n = 24) {
      const c = cyl(parent, mat, r, d, x, y, z, n);
      return ((c.rotation.x = PI / 2), c);
    }
    function seam(parent, mat, r, d, x, y, z, n = 24) {
      const o = ring(parent, mat, r, d, x, y, z, n);
      return ((o.rotation.x = 0), o);
    }
    function gallery() {
      const audience = fans(),
        lamps = cv(192);
      ((lamps.fillStyle = "#0b1017"), lamps.fillRect(0, 0, 192, 192), lamps.translate(96, 96));
      for (let j = 0; j < 7; j++) {
        const x = j ? 57 * sin((PI * j) / 3) : 0,
          y = j ? 57 * cos((PI * j) / 3) : 0,
          glow2 = lamps.createRadialGradient(x, y, 2, x, y, 25);
        for (const [r, c] of [
          [0, "#ffffff"],
          [0.53, "#dedfec"],
          [0.7, "#9697a9"],
          [0.81, "#182330"],
          [0.93, "#64717f"],
          [1, "#03060f"],
        ])
          glow2.addColorStop(r, c);
        ((lamps.fillStyle = glow2), lamps.beginPath(), lamps.arc(x, y, 25, 0, TAU), lamps.fill());
      }
      const ports = basic(16777215, { map: tex(lamps) });
      ports.color.multiplyScalar(1.28);
      for (let i = 0; i < 8; i++) {
        const bay = radial(hall, ((i + 0.5) * PI) / 4, 0),
          span = 0.36,
          tower = i === 1 || i === 2,
          gate = i === 5 || i === 6,
          left = i % 2 === 0,
          opening = tower ? 0.475 : gate ? 0.323 : 0.334,
          strip = (mat, r, h, dr, dy, arc = span, repeat = 1) =>
            patch(
              bay,
              mat,
              24,
              1,
              (s, t) => {
                const trim =
                    h < 11.6
                      ? opening
                      : h < 15.5
                        ? tower
                          ? 0.412
                          : gate
                            ? 0.275
                            : 0.286
                        : h < 23.4
                          ? tower
                            ? 0.122
                            : 0.217
                          : 0,
                  cut = min(arc, PI / 8 - trim),
                  a = mix(left ? -cut : -arc, left ? arc : cut, s),
                  k = r + dr * t;
                return [sin(a) * k, h + dy * t, cos(a) * k];
              },
              repeat,
            );
        (patch(bay, obsidian, 22, 1, (s, t) => {
          const a = (s * 2 - 1) * 0.396;
          return [sin(a) * 95, -6 + t * 26, cos(a) * 95];
        }),
          strip(ink2, 86, -5, 1, 17, 0.398),
          strip(obsidian, 85.59, 4.05, 0.23, 6.95, 0.397),
          strip(frameSteel, 85.86, 10.84, 1.5, 0.4, 0.395),
          strip(alloy, 85.41, 4.54, 0.22, 0.31, 0.397),
          strip(enamelBlue, 85.44, 3.45, 1.12, -3.06, 0.397));
        for (let j = 0; j < 5; j++) {
          const r = 87 + j * 5.5,
            h = 11 + j * 6.45;
          (strip(ink2, r, h, 0, 1.49),
            strip(frosted, r - 0.11, h + 1.43, 0.04, 0.41),
            strip(audience, r, h + 1.88, 5.5, 4.63, span - 6e-3, 1.23),
            strip(frameSteel, r - 0.03, h + 0.59, 0.05, 0.18));
          for (let k = 1; k < 4; k++)
            strip(k === 2 ? frameSteel : alloy, r + k * 1.375 - 0.13, h + 1.73 + k * 1.157, 0, 0.19, span - 3e-3);
          strip(pearl, r - 0.17, h + 1.79, 0.04, 0.108);
          for (const side2 of [-1, 1]) {
            if ((left ? side2 < 0 : side2 > 0) && j < 3) continue;
            const stair = radial(bay, (span + 0.012) * side2, r, h + 1.6);
            box(stair, ink2, 3.4, 0.59, 8.68, 0, 2.34, 2.44).rotation.x = -0.86;
            for (let n = 0; n < 7; n++) box(stair, bronze, 2.76, 0.25, 0.81, 0, n * 0.92, n * 0.78);
            for (const s of [-1, 1])
              ((box(stair, bronze, 0.29, 0.51, 8.53, 1.51 * s, 3.12, 2.68).rotation.x = -0.86),
                (box(stair, brass, 0.094, 0.18, 8.56, 1.51 * s, 4.08, 2.68).rotation.x = -0.86));
          }
        }
        const covered = i !== 1 && i !== 2,
          canopy = (s, t) => {
            const a = (s - 0.5) * 0.706,
              r = (covered ? 97 : 107) + (covered ? 15 : 5) * t,
              y = 47.6 + (covered ? 4.23 : 1.91) * sin(PI * t * 0.8) - 1.72 * (2 * s - 1) ** 2;
            return [sin(a) * r, y, cos(a) * r];
          };
        (patch(bay, covered ? pearl : alloy, 24, 6, canopy),
          strip(gun2, 111, 42, 1, 9, 0.398),
          strip(ink2, covered ? 98 : 107, 44, covered ? 14 : 5, 4, 0.356));
        for (const t of [-0.339, 0, 0.339]) {
          const post = radial(bay, t, 100, 0);
          (box(post, gun2, 1.27, 11.61, 1.27, 0, 42, 6.7),
            (box(post, bronze, 0.97, 0.77, 12.8, 0, 44, 2.7).rotation.x = -0.31),
            (box(post, alloy, 1.17, 0.82, 10.6, 0, 42, 2.4).rotation.x = 0.51));
        }
        patch(bay, obsidian, 24, 1, (s, t) => {
          let [x, y, z] = canopy(s, 0);
          return [x, y - 1.65 * t, z];
        });
        for (const v of [0, 1])
          tube(
            bay,
            v ? bronze : frosted,
            Array.from({ length: 13 }, (_, j) => {
              const [x, y, z] = canopy(j / 12, 0);
              return [x, y - v * 1.62, z];
            }),
            0.17,
            26,
            4,
          );
        for (let k = 0; k <= 9; k++)
          tube(
            bay,
            bronze,
            [0, 0.32, 0.67, 1].map((t) => canopy(k / 9, t)),
            0.092,
            6,
            4,
          );
        for (let j = -6; j <= 6; j++) {
          if (PI / 8 + (left ? 1 : -1) * j * 0.049 < opening + 0.024) continue;
          const lamp = radial(bay, j * 0.049, 85.18, 7.81);
          (box(lamp, obsidian, 3.25, 3.18, 0.69, 0, 0, 0), plane(lamp, ports, 2.97, 2.97, 0, 0, -0.36));
        }
      }
    }
    function crowns() {
      const lining = metal(3156561, 0.35, 0.52),
        foil = cv(256, 384),
        wash = foil.createLinearGradient(0, 0, 256, 0);
      for (const [t, c] of [
        [0, "#af78b4"],
        [0.09, "#e7a6d9"],
        [0.27, "#ffc8e6"],
        [0.51, "#f1a6df"],
        [0.79, "#ffd2eb"],
        [0.97, "#db98c4"],
        [1, "#c882af"],
      ])
        wash.addColorStop(t, c);
      ((foil.fillStyle = wash), foil.fillRect(0, 0, 256, 384));
      const band2 = foil.createLinearGradient(0, 0, 0, 384);
      (band2.addColorStop(0, "#ffe0ef38"),
        band2.addColorStop(0.33, "#fbf4ff0f"),
        band2.addColorStop(1, "#421656a9"),
        (foil.fillStyle = band2),
        foil.fillRect(0, 0, 256, 384));
      for (let i = 0; i < 256; i += 4)
        ((foil.fillStyle = i % 16 ? "#fffeff03" : "#4d123309"), foil.fillRect(i, 0, 0.8, 384));
      for (let j = 16; j < 384; j += 86) {
        ((foil.fillStyle = "#3b183e78"),
          foil.fillRect(0, j, 256, 2.4),
          (foil.fillStyle = "#ffdaaace"),
          foil.fillRect(0, j + 2, 256, 1.3));
        for (let k = 8; k < 256; k += 40) ((foil.fillStyle = "#65313da6"), foil.fillRect(k, j - 4, 3, 3));
      }
      const skin = std(16378355, 0.48, 0.38, { map: tex(foil), side: T.DoubleSide }),
        pearlSkin = skin.clone();
      pearlSkin.color.setHex(14071533);
      for (let i = 0; i < 16; i++) {
        const bay = radial(hall, (i * PI) / 8, 0),
          high = !(i % 2),
          tower = i % 8 === 4,
          height = tower ? 60 : high ? (i % 4 ? 74 : 79) : i % 4 === 1 ? 65 : 69,
          p = (s, t, outer = 0) => {
            const q = 2 * s - 1,
              a = q * 0.19,
              notch = high ? max(0, 1 - abs(q) * 3.1) * (i % 4 === 2 ? 5.1 : 2.7) : 0,
              curl = (tower ? 26 : high ? 37 : 28) * t ** 5,
              r = 129.7 + 2.4 * sin(t * PI) - curl + (2.28 + 4 * t) * q * q + outer * (1 - 0.76 * t ** 4),
              y =
                2 +
                t * height +
                sin(t * PI) * 6.2 -
                (tower ? 6 : high ? 15 : 10) * q * q * t -
                t ** 5 * (notch + abs(q) * 1.91) +
                outer * t ** 3;
            return [sin(a) * r, y, cos(a) * r];
          };
        (patch(bay, lining, 20, 18, p), patch(bay, high ? skin : pearlSkin, 20, 18, (s, t) => p(s, t, 1.42)));
        for (const s of [0, 1]) {
          const d = s ? 1 : -1;
          (patch(bay, brass, 4, 18, (a, t) =>
            p(
              s + d * [-0.032, -9e-3, 7e-3, 3e-3, -0.029][Math.round(a * 4)],
              t,
              [-0.24, -0.32, 0.28, 1.58, 1.84][Math.round(a * 4)],
            ),
          ),
            tube(
              bay,
              bronze,
              Array.from({ length: 19 }, (_, k) => p(s - d * 0.032, k / 18, 1.83)),
              0.093,
              36,
              5,
            ));
        }
        patch(bay, brass, 40, 4, (s, t) => {
          const k = Math.round(4 * t);
          return p(s, [0.977, 0.997, 1.007, 1, 0.978][k], [-0.32, -0.4, 0.63, 1.7, 1.95][k]);
        });
        for (const s of [0.25, 0.5, 0.75]) {
          const ridge = Array.from({ length: 11 }, (_, j) => p(s, 0.18 + (0.81 * j) / 10, 1.54));
          tube(bay, high ? lip : shell, ridge, s === 0.5 ? 0.124 : 0.082, 18, 4);
        }
        for (const t of [0.76, 0.885])
          tube(
            bay,
            t === 0.76 ? alloy : bronze,
            Array.from({ length: 13 }, (_, j) => p(j / 12, t, -0.24)),
            t === 0.76 ? 0.29 : 0.129,
            18,
            5,
          );
        if (high && !tower && i % 4 === 2)
          for (const sign of [-1, 1]) {
            const cap = (s, t) => {
              const r = 82.9 + 11.4 * t + s * (2.85 + 0.86 * t);
              return [sign * (0.01 + (3.35 + t ** 1.41 * 12.42) * s), 3.7 + 43.8 * t, r];
            };
            patch(bay, ink2, 2, 12, cap);
            const rib = [0, 0.16, 0.36, 0.64, 0.89, 1];
            for (const s of [0.058, 0.89, 1])
              tube(
                bay,
                s === 1 ? bronze : alloy,
                rib.map((t) => cap(s, t)),
                s === 1 ? 0.29 : 0.14,
                14,
                5,
              );
            for (const t of [0.22, 0.64, 0.84]) {
              const [x, y, z] = cap(0.42, t);
              box(bay, brass, 0.62, 0.91, 0.25, x, y, z - 0.42).rotation.z = -sign * 0.43;
            }
          }
        if (high) {
          const rib = radial(bay, 0, 90, 0);
          for (let s of [-1, 1])
            (tube(
              rib,
              bronze,
              [
                [s * 1.8, 4, -3],
                [s * 2.2, 15, 2],
                [s * 0.86, 43, 18],
                [0, 54, 17],
              ],
              0.87,
              9,
              5,
            ),
              tube(
                rib,
                brass,
                [
                  [s * 1.5, 4, -4],
                  [s * 2, 15, 0.8],
                  [s * 0.75, 43, 17],
                ],
                0.19,
                8,
                4,
              ));
        }
      }
    }
    function perimeter() {
      const glass = metal(2503768, 0.5, 0.22),
        amber2 = glow(16760189, 1.24);
      for (const [r, r2, h, y, mat] of [
        [132, 134, 12, -3, gun2],
        [134, 141, 16, -17, ink2],
        [141, 155, 98, -74, violet2],
      ])
        mesh(hall, new T.CylinderGeometry(r, r2, h, 160, 1, !0), mat, 0, y, 0);
      for (const [r, y, w, mat] of [
        [132, 2.1, 1.26, alloy],
        [133, 1.15, 0.28, brass],
        [134, -8.8, 1.21, alloy],
        [135, -9.6, 0.28, amber2],
        [141, -24, 1.8, bronze],
      ])
        ring(hall, mat, r, w, 0, y, 0, 160);
      for (let i = 0; i < 16; i++) {
        const p = radial(hall, (i * PI) / 8, 0),
          band2 = (s, t) => {
            const q = s * 2 - 1,
              r = 130.3 + 4 * q * q - 1.85 * t,
              a = q * 0.173;
            return [sin(a) * r, 2.6 + t * (16 - 7 * q * q), cos(a) * r];
          };
        patch(p, glass, 18, 2, band2);
        for (const t of [0, 0.15, 0.48, 0.96, 1])
          tube(
            p,
            t === 0.96 ? amber2 : bronze,
            Array.from({ length: 9 }, (_, j) => band2(j / 8, t)),
            t === 1 ? 0.54 : 0.21,
            18,
            5,
          );
        for (let j = -6; j <= 6; j++) {
          const v = radial(p, j * 0.028, 132.85, -3.47);
          (box(v, j % 3 ? glass : ink2, 3.41, 7.12, 1.76, 0, 0, 0),
            box(v, amber2, 3, 0.34, 0.42, 0, 2.51, 0.92),
            j % 3 === 0 && box(v, alloy, 0.69, 9.8, 2.9, 1.69, 0, 0));
          const s = j / 12 + 0.5;
          tube(p, j % 3 ? alloy : brass, [band2(s, 0), band2(s, 0.45), band2(s, 1)], j % 3 ? 0.176 : 0.37, 4, 5);
        }
        if (i % 2 === 0) {
          const door = group(p, 0, -3.4, 135.43);
          box(door, ink2, 14.8, 8.73, 3, 0, 0, 0);
          for (let j = -2; j <= 2; j++) box(door, glass, 2.26, 6.72, 1, j * 2.52, -0.6, 1.41);
          for (const side2 of [-1, 1])
            (box(door, brass, 0.68, 8.9, 2.3, side2 * 7.41, 0, 1.4),
              box(door, amber2, 0.17, 6.6, 0.53, side2 * 6.66, -0.4, 1.89));
          (box(door, alloy, 18, 1.26, 7, 0, 4.3, 1.4), box(door, amber2, 16.7, 0.23, 0.5, 0, 4.37, 4.87));
        }
      }
    }
    let portal,
      display,
      screenState = "",
      hasStarted = !1,
      goAt = -1;
    function arch(bay) {
      const cone = metal(2238261, 0.4, 0.44),
        alloyRim = metal(10069685, 0.77, 0.23),
        beacon = glow(14705151, 3),
        weave = cv(72);
      ((weave.fillStyle = "#131421"),
        weave.fillRect(0, 0, 72, 72),
        (weave.strokeStyle = "#424253"),
        (weave.lineWidth = 1.4));
      for (let i = -9; i <= 18; i++)
        (weave.beginPath(),
          weave.moveTo(i * 8, 0),
          weave.lineTo(i * 8 - 72, 72),
          weave.moveTo(i * 8, 72),
          weave.lineTo(i * 8 - 72, 0),
          weave.stroke());
      const vent = std(11843783, 0.33, 0.48, { map: tex(weave, !0, 13), side: T.DoubleSide });
      function shield(mat, half, peak, z, d) {
        return plate(
          bay,
          mat,
          [
            [-half, 1],
            [-half * 0.94, 10],
            [-half * 0.73, peak * 0.57],
            [-half * 0.41, peak * 0.81],
            [0, peak],
            [half * 0.41, peak * 0.81],
            [half * 0.73, peak * 0.57],
            [half * 0.94, 10],
            [half, 1],
          ],
          z,
          d,
          0.21,
        );
      }
      (shield(gun2, 25.6, 56.9, -1.33, 7),
        shield(frameSteel, 23.4, 57.6, -1.85, 1.01),
        shield(ink2, 22.6, 57.15, -2.37, 1.04),
        shield(obsidian, 20.7, 54.5, -2.89, 0.93));
      const shell2 = shield(vent, 19.8, 52.7, -3.45, 0.7),
        g = shell2.geometry.attributes;
      for (let i = 0; i < g.position.count; i++) g.uv.setXY(i, g.position.getX(i) / 44, g.position.getY(i) / 44);
      function speaker(x, y, r) {
        (disc(bay, obsidian, r * 1.09, x, y, -3.94, 0.82, 28),
          seam(bay, gun2, r, 0.115 * r, x, y, -4.43, 30),
          seam(bay, alloyRim, r * 0.95, 0.037 * r, x, y, -4.58, 32),
          seam(bay, bronze, r * 0.87, 0.024 * r, x, y, -5.18, 28));
        for (let i = 0; i < 8; i++) {
          const a = (TAU * i) / 8;
          box(
            bay,
            i % 2 === 0 ? warm : frameSteel,
            0.105 * r,
            0.034 * r,
            0.145,
            x + r * 0.956 * cos(a),
            y + r * 0.956 * sin(a),
            -4.923,
          ).rotation.z = a + PI / 2;
        }
        const bowl = mesh(bay, new T.CylinderGeometry(r * 0.36, r * 0.884, 0.21 * r, 32, 1, !0), cone, x, y, -4.76);
        ((bowl.rotation.x = PI / 2),
          seam(bay, gun2, 0.66 * r, 0.031 * r, x, y, -4.84, 28),
          seam(bay, alloy, 0.365 * r, 0.055 * r, x, y, -4.71, 24),
          orb(bay, frameSteel, 0.31 * r, 0.31 * r, 0.183 * r, x, y, -4.68, 12));
        for (let k = 0; k < 6; k++)
          disc(bay, frameSteel, 0.057 * r, x + r * cos((k * PI) / 3), y + r * sin((k * PI) / 3), -4.77, 0.11, 6);
      }
      (speaker(0, 40.85, 2.68), speaker(0, 33.57, 3.69));
      for (const s of [-1, 1]) {
        const path = [
          [21.85, 2],
          [19.39, 14],
          [13.42, 32],
          [7.2, 45],
          [0, 58],
        ];
        (tube(
          bay,
          gun2,
          path.map(([x, y]) => [s * x, y, -4.38]),
          1.39,
          18,
          6,
        ),
          tube(
            bay,
            alloyRim,
            path.map(([x, y]) => [s * (x + 0.46), y, -5.56]),
            0.14,
            18,
            5,
          ),
          tube(
            bay,
            ink2,
            [
              [s * 20.4, 4, -4.4],
              [s * 11.1, 29, -4.5],
              [0, 54, -4.5],
            ],
            0.37,
            12,
            6,
          ),
          tube(
            bay,
            bronze,
            path.map(([x, y]) => [s * (x - 0.45), y, -5.77]),
            0.19,
            18,
            5,
          ),
          tube(
            bay,
            warm,
            path.slice(1).map(([x, y]) => [s * (x - 0.45), y, -5.985]),
            0.062,
            18,
            4,
          ),
          plate(
            bay,
            enamelBlue,
            [
              [s * 19, 2],
              [s * 30, 3],
              [s * 26, 24],
              [s * 18, 39],
              [s * 8, 50],
              [s * 15, 29],
            ],
            -2.7,
            5,
            0.13,
          ));
        for (let j = 0; j < 3; j++) speaker(s * (15.45 - j * 1.37), 8.52 + j * 5.36, 2.06 - j * 0.24);
        (box(bay, gun2, 3.65, 24, 3, s * 26, 13, -4.01),
          box(bay, ink2, 2.46, 6.42, 1, s * 26, 13, -5.66),
          disc(bay, alloy, 1.16, s * 26, 13, -6.26, 0.46),
          orb(bay, beacon, 0.57, 0.82, 0.38, s * 26, 13, -6.6, 12));
        for (let j = 0; j < 5; j++) box(bay, frameSteel, 0.49, 0.095, 0.12, s * 26, 9 + j * 0.42, -6.33);
      }
      ((portal = cv(512)),
        (display = tex(portal)),
        box(bay, gun2, 21.31, 23.72, 1.61, 0, 15.87, -4.61),
        box(bay, frameSteel, 20.19, 22.76, 0.54, 0, 15.87, -5.65),
        box(bay, ink2, 19.86, 22.31, 0.31, 0, 15.87, -6.03),
        plane(bay, led(display, !1), 19.22, 21.76, 0, 15.87, -6.25),
        surround(bay, 19.22, 21.76, 15.87, -6.25),
        box(bay, obsidian, 23.62, 1.41, 2.9, 0, 4.34, -5.34),
        box(bay, frameSteel, 22, 0.19, 1, 0, 4.89, -6.8));
      for (let s of [-1, 1]) box(bay, light2, 4.66, 0.15, 0.25, s * 7.82, 4.7, -6.83);
    }
    function paintPortal(label) {
      if (screenState === label) return;
      screenState = label;
      const c = portal,
        battle = label === "BATTLE",
        green = label === "GO",
        g = c.createRadialGradient(245, 240, 4, 256, 256, 350);
      if (
        (g.addColorStop(0, battle ? "#fff3ac" : "#183055"),
        g.addColorStop(0.58, battle ? "#d6a240" : "#071630"),
        g.addColorStop(1, battle ? "#70401b" : "#02050d"),
        (c.fillStyle = g),
        c.fillRect(0, 0, 512, 512),
        c.save(),
        c.translate(256, 256),
        (c.lineWidth = 2),
        battle)
      )
        battleMark(c, !1);
      else {
        for (let k = 0; k < 68; k++)
          ((c.fillStyle = k % 3 ? "#3d6ea7" : "#ffffff"),
            c.fillRect(((k * 221) % 509) - 254, ((k * k * 37) % 503) - 251, k % 3 ? 1 : 2, 2));
        ((c.shadowColor = "#338dff"), (c.shadowBlur = 19));
        for (const r of [86, 125, 144])
          ((c.strokeStyle = "#92cbff"),
            (c.lineWidth = 5),
            c.beginPath(),
            c.ellipse(0, 176, r, r * 0.19, 0, 0, TAU),
            c.stroke());
        if (green || label === "RED")
          for (let j = 0; j < 4; j++) {
            const y = -173 + 88 * j;
            ((c.lineWidth = 3),
              (c.strokeStyle = "#95b9da"),
              c.strokeRect(-52, y - 43, 104, 86),
              (c.shadowColor = green ? "#27ffc6" : "#ff3150"),
              (c.shadowBlur = 28),
              (c.fillStyle = green ? "#65ffdb" : "#ff3443"),
              c.beginPath(),
              c.arc(0, y, 34, 0, TAU),
              c.fill(),
              (c.fillStyle = "#fff"),
              c.beginPath(),
              c.arc(0, y, 19, 0, TAU),
              c.fill());
          }
        else
          ((c.font = "bold 354px Georgia, serif"),
            (c.textAlign = "center"),
            (c.strokeStyle = "#387bff"),
            (c.lineWidth = 12),
            c.strokeText(label, 0, 101),
            (c.fillStyle = "#e9f7ff"),
            c.fillText(label, 0, 101));
      }
      (c.restore(), (c.fillStyle = "#08152c32"));
      for (let i = 0; i < 512; i += 4) c.fillRect(0, i, 512, 1);
      display.needsUpdate = !0;
    }
    function galleryGlass(c) {
      (c.save(), c.scale(1 / 2, 1 / 2));
      const wash = c.createLinearGradient(0, 0, 0, 256);
      for (const [p, col] of [
        [0, "#080e1e"],
        [0.2, "#17263a"],
        [0.47, "#384e65"],
        [0.7, "#1d2c42"],
        [1, "#050e21"],
      ])
        wash.addColorStop(p, col);
      ((c.fillStyle = wash), c.fillRect(0, 0, 1024, 256));
      for (let i = 0; i < 13; i++) {
        const x = 44 + i * 78;
        ((c.fillStyle = "#10182c"),
          c.fillRect(x - 35, 25, 65, 114),
          (c.fillStyle = "#6d766f"),
          c.fillRect(x - 34, 27, 62, 5));
        const lamp = c.createRadialGradient(x, 40, 5, x, 40, 76);
        for (const [k, v] of [
          [0, "#ffc980eb"],
          [0.35, "#ed995974"],
          [1, "#fba04e00"],
        ])
          lamp.addColorStop(k, v);
        ((c.fillStyle = lamp),
          c.fillRect(x - 76, 0, 152, 122),
          (c.fillStyle = "#ffeac2"),
          c.fillRect(x - 22, 38, 44, 4),
          (c.fillStyle = "#d8994c"),
          c.fillRect(x - 24, 43, 48, 2));
        for (let n = 0; n < 3; n++)
          ((c.fillStyle = n === 1 ? "#dcb17e78" : "#eead6633"), c.fillRect(x - 24, 76 + n * 8, 48, 3));
      }
      for (let i = 0; i < 9; i++) {
        let x = 54 + i * 114;
        ((c.fillStyle = "#0d1b2a"),
          c.fillRect(x - 34, 138, 68, 44),
          c.fillRect(x - 4, 176, 8, 14),
          (c.fillStyle = "#5889a6"),
          c.fillRect(x - 30, 142, 60, 31),
          (c.fillStyle = "#c0f8ff"),
          c.fillRect(x - 26, 145, 19, 3));
        for (let j = 0; j < 5; j++) c.fillRect(x + 4 + j * 4, 169, 2, -(3 + ((j * 7 + i) % 14)));
      }
      ((c.fillStyle = "#162334"),
        c.fillRect(0, 188, 1024, 19),
        (c.fillStyle = "#b5dfff99"),
        c.fillRect(0, 187, 1024, 2.8));
      for (let j = 0; j < 7; j++)
        (c.beginPath(),
          c.moveTo(0, 56 + j * 17),
          c.quadraticCurveTo(512, 135 + j * 12, 1024, 56 + j * 17),
          (c.strokeStyle = j % 2 ? "#b9e0ff38" : "#98b7cd19"),
          (c.lineWidth = j % 2 ? 2 : 6),
          c.stroke());
      for (const [x, w] of [
        [88, 14],
        [121, 50],
        [422, 80],
        [509, 7],
        [808, 30],
        [856, 5],
        [968, 73],
      ])
        ((c.fillStyle = "#d5f6ff17"),
          c.beginPath(),
          c.moveTo(x, 0),
          c.lineTo(x + w, 0),
          c.lineTo(x + w - 145, 256),
          c.lineTo(x - 145, 256),
          c.fill());
      c.restore();
    }
    function wingBadge(c, x, y, scale, ink3) {
      (c.save(), c.translate(x, y), c.scale(scale, scale), (c.fillStyle = c.strokeStyle = ink3));
      for (const side2 of [-1, 1]) {
        (c.save(), c.scale(side2, 1));
        for (let j = 0; j < 3; j++) {
          const b = -36 + 21 * j,
            w = 103 - j * 19;
          (c.beginPath(),
            c.moveTo(27, b + 9),
            c.lineTo(w, b - 4),
            c.lineTo(w - 14, b + 12),
            c.lineTo(30, b + 22),
            c.fill());
        }
        c.restore();
      }
      ((c.lineWidth = 5),
        c.beginPath(),
        c.arc(0, 0, 27, 0, TAU),
        c.stroke(),
        c.beginPath(),
        c.moveTo(-4, 19),
        c.lineTo(-15, 1),
        c.lineTo(4, -18),
        c.lineTo(15, -1),
        c.fill(),
        c.restore());
    }
    function gantryCrest(bay) {
      for (const side2 of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const v = 24.669999999999998 - 0.49 * j,
            w = 4.92 - j * 0.77;
          plate(
            bay,
            j === 1 ? brass : bronze,
            [
              [side2 * 1.14, v],
              [side2 * w, v + 0.52],
              [side2 * (w - 0.6), v + 0.09],
              [side2 * 1.12, v - 0.34],
            ],
            -6.66,
            0.24,
            0.026,
          );
        }
      (disc(bay, enamelBlue, 1.37, 0, 24.15, -6.74, 0.35, 32),
        seam(bay, brass, 1.36, 0.113, 0, 24.15, -6.96, 32),
        seam(bay, warm, 1.02, 0.047, 0, 24.15, -6.98, 24),
        plate(
          bay,
          brass,
          [
            [0.19, 24.15 + 0.88],
            [0.68, 24.15 + 0.1],
            [-0.28, 24.15 - 0.88],
            [-0.66, 24.15 - 0.19],
          ],
          -7.04,
          0.23,
          0.039,
        ));
      for (const side2 of [-1, 1]) {
        for (let i = 0; i < 5; i++) box(bay, obsidian, 0.09, 1.85, 0.16, side2 * 9.1 + (i - 2) * 0.64, 9, -7.14);
        for (const p of [-1, 1]) box(bay, ink2, 3.44, 0.066, 0.16, side2 * 9.1, 9 + p * 0.315, -7.16);
        for (let k = 0; k < 9; k++)
          box(bay, frameSteel, 0.24, 0.93, 0.28, side2 * (0.57 + 0.6 * k), 8.1, -6.68).rotation.z = -side2 * 0.32;
      }
      for (const y2 of [12.87, 21.46, 29.98, 38.5]) {
        box(bay, ink2, 23.81, 0.33, 0.64, 0, y2, -6.54);
        for (const s of [-1, 1]) box(bay, warm, 9.7, 0.076, 0.18, s * 5.61, y2 - 0.05, -6.9);
      }
    }
    function terraceTrim() {
      const lens2 = cv(512, 96);
      ((lens2.fillStyle = "#070c18"), lens2.fillRect(0, 0, 512, 96));
      for (let i = 0; i < 11; i++)
        for (let j = 0; j < 2; j++) {
          const x = 26 + 46 * i,
            y = 26 + 44 * j,
            g = lens2.createRadialGradient(x, y, 1, x, y, 26);
          for (const [k, v] of [
            [0, "#ffffff"],
            [0.31, "#fff9e3"],
            [0.49, "#c5e1ff"],
            [0.67, "#89a3bd"],
            [0.73, "#26374d"],
            [0.83, "#516273"],
            [1, "#091522"],
          ])
            g.addColorStop(k, v);
          ((lens2.fillStyle = g), lens2.fillRect(x - 21, y - 21, 42, 42));
        }
      const bulbs = basic(16777215, { map: tex(lens2) });
      bulbs.color.multiplyScalar(2.2);
      const scatter = cv(192, 64);
      (scatter.save(), scatter.scale(1, 1 / 3));
      const halo = scatter.createRadialGradient(96, 96, 0, 96, 96, 96);
      for (const [n, c] of [
        [0, "#fff5ccdb"],
        [0.38, "#ffefd663"],
        [0.68, "#add5ff25"],
        [1, "#bce6ff00"],
      ])
        halo.addColorStop(n, c);
      ((scatter.fillStyle = halo), scatter.fillRect(0, 0, 192, 192), scatter.restore());
      const bloom2 = basic(16775136, { ...blend, map: tex(scatter), opacity: 0.41 });
      for (let b = 0; b < 8; b++) {
        const tower = b === 1 || b === 2;
        for (let n of [-1, 1]) {
          const face = radial(hall, ((b + 0.5) * PI) / 4 + n * 0.19, tower ? 105.6 : 96.6, 44.35),
            rack = group(face, 0, -0.65, 0);
          ((rack.rotation.x = -0.43),
            box(rack, obsidian, 13.44, 2.87, 1.2, 0, 0, 0.05),
            box(rack, frameSteel, 13.05, 2.64, 0.23, 0, 0, -0.64),
            plane(rack, bulbs, 12.66, 2.34, 0, 0, -0.78),
            plane(rack, bloom2, 26, 9, 0, 0, -0.98),
            box(rack, gun2, 13.57, 0.23, 2.3, 0, 1.52, -0.38));
          for (const side2 of [-1, 1])
            (box(face, alloy, 0.31, 3.28, 0.56, side2 * 5.42, 1.1, 0.21),
              box(rack, brass, 0.19, 2.99, 1.62, side2 * 6.66, 0, 0));
        }
      }
      const cloth = cv(256, 640),
        dye = cloth.createLinearGradient(0, 0, 256, 0);
      for (const [u, c] of [
        [0, "#181329"],
        [0.09, "#4a243e"],
        [0.36, "#91324a"],
        [0.59, "#b0474d"],
        [0.85, "#712235"],
        [1, "#281a32"],
      ])
        dye.addColorStop(u, c);
      ((cloth.fillStyle = dye), cloth.fillRect(0, 0, 256, 640));
      for (let n = 0; n < 640; n += 5) ((cloth.fillStyle = "#070d221f"), cloth.fillRect(0, n, 256, 1));
      cloth.fillStyle = "#f1b45e";
      for (const x of [8, 17, 236, 245]) cloth.fillRect(x, 0, 3, 640);
      for (const y of [26, 43, 566, 584]) cloth.fillRect(17, y, 222, 4);
      wingBadge(cloth, 128, 157, 0.92, "#ffe39b");
      for (let j = 0; j < 5; j++)
        ((cloth.strokeStyle = j === 4 ? "#ffd782" : "#e3935f9a"),
          (cloth.lineWidth = j === 4 ? 9 : 4),
          cloth.beginPath(),
          cloth.moveTo(32, 258 + 33 * j),
          cloth.lineTo(128, 364 + 33 * j),
          cloth.lineTo(224, 258 + 33 * j),
          cloth.stroke());
      const fabric = std(16774636, 0.074, 0.74, { map: tex(cloth), side: T.DoubleSide });
      for (let i = 1; i < 8; i += 2) {
        const bay = radial(hall, (i * PI) / 4, 0, 0);
        for (const dir of [-1, 1]) {
          const x = dir * 5.15,
            banner = patch(bay, fabric, 10, 8, (s, t) => {
              const y = 21.8 + 18.6 * t + 1.83 * abs(s - 0.5) * (1 - t);
              return [x + (s - 0.5) * 5.74, y, 81.52 + y * 0.226 + 0.26 * sin(TAU * s * 1.5 + 0.44 * t)];
            });
          ((banner.frustumCulled = !0), box(bay, brass, 6.78, 0.27, 0.51, x, 40.5, 90.75));
          for (const end of [-1, 1]) box(bay, bronze, 0.35, 1.72, 3.39, x + end * 2.77, 40.83, 92);
        }
      }
    }
    function officials(bay) {
      const glazing = cv(512, 128);
      galleryGlass(glazing);
      const interior = tex(glazing),
        glass = std(12768480, 0.22, 0.2, {
          map: interior,
          emissiveMap: interior,
          emissive: new T.Color(14412799),
          emissiveIntensity: 0.56,
        }),
        red = glow(15676464, 1.16);
      gantryCrest(bay);
      const door = cv(512, 144),
        face = door.createLinearGradient(0, 0, 0, 144);
      for (const [y, tint] of [
        [0, "#0d111d"],
        [0.22, "#384159"],
        [0.86, "#1d2336"],
        [1, "#0c111d"],
      ])
        face.addColorStop(y, tint);
      ((door.fillStyle = face), door.fillRect(0, 0, 512, 144));
      for (let i = 0; i < 4; i++) {
        const x = 128 * i;
        ((door.fillStyle = "#060a13"),
          door.fillRect(x, 0, 4, 144),
          door.fillRect(x + 3, 118, 122, 11),
          (door.fillStyle = "#61657a"),
          door.fillRect(x + 4, 5, 1, 115));
        for (let j = 0; j < 8; j++) door.fillRect(x + 9, 15 + j * 12, 108, 1);
        for (let n = 0; n < 6; n++) {
          const a = x + 6 + 20 * n;
          ((door.fillStyle = "#e3a24c"),
            door.beginPath(),
            door.moveTo(a, 119),
            door.lineTo(a + 9, 119),
            door.lineTo(a + 16, 128),
            door.lineTo(a + 7, 128),
            door.fill());
        }
      }
      for (const sign of [-1, 1]) {
        (door.save(), door.translate(256, 64), door.scale(sign, 1));
        for (let i = 0; i < 3; i++) {
          (door.beginPath(), (door.strokeStyle = i ? "#998061" : "#debc7a"), (door.lineWidth = 7));
          const x = 67 - 17 * i;
          (door.moveTo(x, -26), door.lineTo(x - 18, 0), door.lineTo(x, 26), door.stroke());
        }
        door.restore();
      }
      const doors = metal(15002362, 0.45, 0.47);
      ((doors.map = tex(door)),
        (doors.emissiveMap = doors.map),
        doors.emissive.setHex(8091781),
        (doors.emissiveIntensity = 0.42),
        box(bay, ink2, 25, 47, 13, 0, 24, 3.57));
      for (const s of [-1, 1]) {
        const spar = group(bay, s * 12.22, 0, 0);
        (box(spar, obsidian, 2.14, 47, 5, 0, 24, -2.65),
          box(spar, frameSteel, 0.41, 45.13, 1.3, s * 0.6, 23.54, -5.31),
          box(spar, bronze, 0.64, 41.5, 1.5, -s * 0.72, 23.5, -5.37));
        for (let y = 6; y <= 43; y += 3.75) box(spar, alloy, 1.49, 0.46, 1.72, 0, y, -5.38).rotation.z = 0.67 * s;
        const tunnel = radial(bay, s * 0.325, 0, 0);
        (tunnel.position.set(27.15 * s, 0, -3.8),
          plate(
            tunnel,
            obsidian,
            [
              [-15, 3],
              [-14.2, 12.6],
              [-11.6, 15.8],
              [11.6, 15.8],
              [14.2, 12.6],
              [15, 3],
            ],
            -2.18,
            3.65,
            0.18,
          ),
          box(tunnel, night, 23.26, 6.84, 0.58, 0, 9.54, -2.69),
          plane(tunnel, doors, 22.84, 6.63, 0, 9.46, -3.025));
        for (let k = -2; k <= 2; k++) box(tunnel, gun2, k ? 0.24 : 0.32, 6.77, 0.32, 5.62 * k, 9.52, -3.1);
        for (const s2 of [-1, 1]) {
          (box(tunnel, frameSteel, 8.67, 0.29, 0.33, s2 * 5.74, 12.46, -3.4),
            box(tunnel, warm, 8.25, 0.142, 0.26, s2 * 5.74, 12.22, -3.42));
          for (let n = 0; n < 3; n++) box(tunnel, brass, 0.58, 0.15, 0.18, s2 * (10.48 - n * 0.87), 6.43, -3.28);
        }
        for (const side2 of [-1, 1])
          (plate(
            tunnel,
            bronze,
            [
              [11 * side2, 4.65],
              [14.6 * side2, 4.65],
              [14.2 * side2, 14.81],
              [10.5 * side2, 12.54],
            ],
            -3.57,
            1.55,
            0.12,
          ),
            (box(tunnel, warm, 0.64, 6.4, 0.33, 11.54 * side2, 8.68, -3.91).rotation.z = side2 * 0.12));
        for (let j = 0; j < 16; j++)
          box(tunnel, frameSteel, 0.63, 0.41, 3.5, (j - 7.5) * 1.65, 14.05, -2.38).rotation.x = -0.45;
        (box(tunnel, alloy, 28, 0.64, 1.76, 0, 13.5, -3.8),
          box(tunnel, pearl, 26.33, 0.26, 1, 0, 13.87, -4.18),
          box(tunnel, enamelBlue, 26.26, 2.6, 2.4, 0, 4.34, -3.24));
      }
      (plate(
        bay,
        enamelBlue,
        [
          [-12, 3],
          [-12, 10],
          [-8, 13.88],
          [8, 13.88],
          [12, 10],
          [12, 3],
        ],
        -5.4,
        4,
        0.16,
      ),
        box(bay, frameSteel, 23.71, 4.69, 1, 0, 8.97, -5.78),
        box(bay, ink2, 13, 1.55, 0.45, 0, 8.12, -6.36));
      for (const s of [-1, 1])
        (box(bay, obsidian, 4.09, 2.54, 0.7, s * 9.1, 9, -6.48), box(bay, red, 3.49, 1.86, 0.3, s * 9.1, 9, -6.97));
      for (let j = 0; j < 3; j++) {
        const y = 17.8 + j * 8.55;
        (box(bay, gun2, 22.4, 8, 10, 0, y, 0), box(bay, glass, 20, 5.94, 1, 0, y, -5.11));
        for (let k = -4; k <= 4; k++)
          (box(bay, ink2, 0.18, 5.79, 0.4, 2.13 * k, y, -5.71),
            box(bay, frameSteel, 0.06, 5.23, 0.24, 2.13 * k + 0.14, y, -5.77),
            box(bay, bronze, 0.145, 1.31, 0.17, 2.13 * k, y - 2.05, -7.04));
        (box(bay, alloy, 26.4, 0.77, 12, 0, y - 3.5, -0.9),
          box(bay, frameSteel, 25.7, 0.24, 1.3, 0, y - 3, -6.43),
          box(bay, alloy, 21, 0.11, 0.16, 0, y - 1.39, -7.06),
          box(bay, brass, 21, 0.09, 0.19, 0, y - 1.26, -7.06),
          box(bay, obsidian, 22.81, 0.58, 0.91, 0, y + 2.34, -5.95));
        for (const s of [-1, 1]) box(bay, warm, 4.38, 0.081, 0.14, s * 7.2, y + 2.25, -6.44);
        if (
          (box(bay, pearl, 23.65, 0.59, 10, 0, y + 3.11, -1.29),
          box(bay, brass, 23.9, 0.21, 0.58, 0, y + 2.67, -6.11),
          j === 1)
        ) {
          const arc = (r, y2) =>
            Array.from({ length: 13 }, (_, k) => [r * cos((k * PI) / 12), y2 + r * 0.67 * sin((k * PI) / 12), -6.37]);
          (plate(
            bay,
            night,
            arc(6, y - 2.01).map(([x, y2]) => [x, y2]),
            -6.11,
            0.35,
            0.025,
          ),
            tube(bay, frosted, arc(6.06, y - 2.01), 0.36, 19, 6),
            box(bay, obsidian, 15.3, 1.12, 0.51, 0, y - 2.21, -6.11));
        } else for (let k = -3; k <= 3; k++) box(bay, k === 0 ? brass : ink2, 1.26, 1, 0.42, k * 2.05, y - 1.31, -5.91);
        for (const s of [-1, 1])
          ((box(bay, alloy, 2.4, 5.46, 2.99, s * 9.96, y, -5.01).rotation.z = -0.14 * s),
            (box(bay, warm, 0.22, 4.63, 0.17, s * 9.97, y, -6.61).rotation.z = -0.14 * s));
      }
      const lights = [15780397, 16750926, 9759820, 5421776, 10256876, 16730281].map((c) => glow(c, 1.25));
      box(bay, ink2, 27.8, 6.89, 6.53, 0, 42.22, -3.07);
      for (let n = 0; n < 6; n++) {
        const x = (2.5 - n) * 4.32;
        (box(bay, alloy, 4.12, 5.32, 0.61, x, 42.22, -6.23),
          box(bay, obsidian, 3.97, 5.1, 0.14, x, 42.22, -6.58),
          box(bay, frameSteel, 4.16, 0.12, 1.3, x, 45.07, -6.52));
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < 4; k++) {
            const bx = x + (k - 1.5) * 0.96,
              by = 42.22 + (j - 1.5) * 1.18;
            (disc(bay, gun2, 0.454, bx, by, -6.7, 0.21, 10),
              disc(bay, lights[n], 0.346, bx, by, -6.84, 0.12, 12),
              disc(bay, light2, 0.104, bx + 0.071, by + 0.094, -6.92, 0.055, 6));
          }
      }
      for (const [w, y, mat] of [
        [28.5, 38.65, brass],
        [30.5, 46.14, frosted],
        [23, 47.18, gun2],
        [17, 50.43, pearl],
        [12.9, 53.62, bronze],
      ])
        (box(bay, mat, w, 0.61, 12.18, 0, y, -1.22),
          y > 46 && box(bay, obsidian, w * 0.57, 3.5, 8, 0, y + 1.81, -0.23));
      (box(bay, brass, 2.21, 8.75, 3, 0, 55.1, -4.1), box(bay, light2, 1.27, 1.33, 1.15, 0, 59.75, -4.1));
    }
    const panelTime = { value: 0 };
    function led(map, wide) {
      map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
      const mat = basic(16777215, { map });
      return (
        (mat.customProgramCacheKey = () => (wide ? "match-board" : "gate-board")),
        (mat.onBeforeCompile = (shader) => {
          ((shader.uniforms.panelClock = panelTime),
            (shader.uniforms.panelDetail = finishQuality),
            (shader.fragmentShader =
              `uniform float panelClock,panelDetail;
` +
              shader.fragmentShader.replace(
                "#include <map_fragment>",
                `
        #include <map_fragment>
        vec2 uvLED=vMapUv, panel=uvLED*${wide ? "vec2(10.,5.)" : "vec2(6.,7.)"};
        vec2 dLED=fwidth(panel),sep=abs(fract(panel+.5)-.5);
        float joint=1.-min(smoothstep(.0,.011+dLED.x*.63,sep.x),smoothstep(.0,.011+dLED.y*.63,sep.y));
        float fall=dot(uvLED-.5,uvLED-.5);
        float arc=uvLED.y-.09*uvLED.x+.012*sin(panelClock*1.2);
        vec3 displayRGB=diffuseColor.rgb;
        displayRGB*=1.13-fall*.85-joint*.39*(1.-smoothstep(.018,.18,max(dLED.x,dLED.y)));
        if(panelDetail>1.5){
          vec2 pointUV=panel*vec2(32.,30.);
          float dotLED=length(fract(pointUV)-.5);
          float amount=1.-smoothstep(.23,.65,max(dLED.x*32.,dLED.y*30.));
          displayRGB*=1.+amount*(.15-.63*smoothstep(.32,.56,dotLED));
        }
        displayRGB+=vec3(.045,.061,.082)*(smoothstep(.71,.94,arc)+.28*smoothstep(.84,.96,uvLED.x));
        diffuseColor.rgb=displayRGB;
      `,
              )));
        }),
        mat
      );
    }
    function surround(host, w, h, cy, z) {
      const X = w / 2,
        Y = h / 2;
      for (const s of [-1, 1]) {
        (box(host, gun2, w + 0.96, 0.36, 0.45, 0, cy + s * (Y + 0.22), z - 0.07),
          box(host, frameSteel, w + 0.99, 0.066, 0.19, 0, cy + s * (Y + 0.39), z - 0.31),
          box(host, enamelBlue, 0.34, h + 0.44, 0.36, s * (X + 0.23), cy, z - 0.08),
          box(host, bronze, 0.087, h + 0.3, 0.22, s * (X + 0.39), cy, z - 0.25));
        for (let i = -3; i <= 3; i++)
          disc(host, frameSteel, 0.078, (i * (X - 0.9)) / 3, cy + s * (Y + 0.23), z - 0.31, 0.054, 8);
        for (const b of [-1, 1]) {
          const lug = group(host, s * X, cy + b * Y, z);
          (plate(
            lug,
            gun2,
            [
              [s * 0.63, -b * 1.94],
              [s * 0.63, b * 0.63],
              [-s * 2.1, b * 0.63],
              [-s * 1.6, b * 0.15],
              [s * 0.15, b * 0.15],
              [s * 0.15, -b * 1.46],
            ],
            -0.51,
            0.38,
            0.042,
          ),
            disc(lug, bronze, 0.17, s * 0.38, b * 0.37, -0.59, 0.17, 8),
            disc(lug, ink2, 0.075, s * 0.38, b * 0.37, -0.68, 0.04, 6),
            box(lug, warm, 0.075, 0.69, 0.1, s * 0.39, -b * 0.76, -0.55));
        }
      }
    }
    function battleMark(c, wide) {
      const W2 = wide ? 448 : 256,
        H2 = wide ? 192 : 256;
      c.save();
      const backdrop = c.createRadialGradient(0, -36, 0, 0, 0, wide ? 480 : 344);
      for (const [t, col] of wide
        ? [
            [0, "#4aa866"],
            [0.44, "#107251"],
            [0.84, "#03352f"],
            [1, "#041522"],
          ]
        : [
            [0, "#ffe295"],
            [0.51, "#cc8633"],
            [0.83, "#653113"],
            [1, "#27111a"],
          ])
        backdrop.addColorStop(t, col);
      ((c.fillStyle = backdrop), c.fillRect(-W2, -H2, W2 * 2, H2 * 2));
      const shade = wide ? "#75fad977" : "#ffe09f8c";
      for (const r of [125, 155, 165, 205, 215, 229, 254])
        ((c.strokeStyle = shade),
          (c.lineWidth = r === 205 ? 5 : 1.6),
          c.beginPath(),
          c.arc(0, 0, r, 0, TAU),
          c.stroke());
      c.save();
      for (let i = 0; i < 96; i++)
        (c.rotate(TAU / 96), (c.fillStyle = i % 4 ? shade : "#fff2b9a4"), c.fillRect(-1.65, 168, 3.3, i % 4 ? 8 : 26));
      c.restore();
      for (const dir of [-1, 1]) {
        (c.save(), c.scale(dir, 1));
        for (let i = 0; i < 4; i++) {
          c.fillStyle = wide ? "#5febb553" : "#7e31119c";
          const y = 14 + i * 16;
          (c.beginPath(),
            c.moveTo(160, y),
            c.lineTo(W2 + 1, y - 89),
            c.lineTo(W2 + 1, y - 84),
            c.lineTo(160, y + 3),
            c.fill());
        }
        if (wide)
          for (let k = 0; k < 3; k++)
            ((c.strokeStyle = "#d7f59a"),
              (c.lineWidth = 6),
              c.beginPath(),
              c.moveTo(399 - k * 19, -30),
              c.lineTo(375 - k * 19, 0),
              c.lineTo(399 - k * 19, 30),
              c.stroke());
        c.restore();
      }
      (wide && c.scale(1.15, 1.15),
        c.rotate(wide ? -0.061 : -0.155),
        c.transform(1, 0, -0.21, 1, 0, 0),
        c.beginPath(),
        c.moveTo(-227, -62),
        c.lineTo(-40, -62),
        c.lineTo(0, -84),
        c.lineTo(43, -62),
        c.lineTo(231, -62),
        c.lineTo(207, 62),
        c.lineTo(40, 62),
        c.lineTo(0, 88),
        c.lineTo(-40, 62),
        c.lineTo(-231, 62),
        c.closePath(),
        (c.fillStyle = wide ? "#062f32" : "#552119"),
        (c.strokeStyle = "#ffbe4a"),
        (c.lineWidth = 4),
        (c.shadowColor = "#180e12"),
        (c.shadowBlur = 13),
        (c.shadowOffsetY = 10),
        c.fill(),
        (c.shadowBlur = c.shadowOffsetY = 0),
        c.stroke());
      const shine = c.createLinearGradient(0, -55, 0, 55);
      for (const [p, col] of [
        [0, "#ffffe3"],
        [0.43, "#ffeca5"],
        [0.48, "#ffcf54"],
        [0.54, "#f69324"],
        [1, "#ffe58a"],
      ])
        shine.addColorStop(p, col);
      ((c.font = "normal 121px Impact, Arial Black, sans-serif"),
        (c.lineJoin = "round"),
        (c.textAlign = "center"),
        "letterSpacing" in c && (c.letterSpacing = "4px"),
        (c.lineWidth = 15),
        (c.strokeStyle = "#241120"),
        c.strokeText("BATTLE", 0, 48, 431),
        (c.lineWidth = 9),
        (c.strokeStyle = "#9b4114"),
        c.strokeText("BATTLE", 0, 47, 431),
        (c.lineWidth = 1.55),
        (c.strokeStyle = "#fff1c4"),
        c.strokeText("BATTLE", 0, 42, 431),
        (c.fillStyle = shine),
        c.fillText("BATTLE", 0, 42, 431),
        c.restore());
    }
    function booths() {
      ((board = cv(896, 384)), (screen = tex(board)));
      const video = led(screen, !0);
      (officials(radial(hall, PI / 2, 89)), arch(radial(hall, PI * 1.5, 89)));
      for (let side2 of [-1, 1]) {
        const bay = radial(hall, side2 > 0 ? 0 : PI, 89, 0),
          rack = group(bay, 0, 20.43, -2.5);
        ((rack.rotation.x = -0.137),
          box(rack, ink2, 35.3, 17.89, 4.91, 0, 0, 1),
          box(rack, frameSteel, 34.71, 16.92, 0.83, 0, 0, -1.84),
          box(rack, obsidian, 34.25, 16.45, 0.68, 0, 0, -2.38),
          plane(rack, video, 32.7, 14.73, 0, 0, -2.77),
          surround(rack, 32.7, 14.73, 0, -2.77));
        for (let s of [-1, 1]) {
          const cheek = group(bay, 17.63 * s, 0, -3.09);
          (plate(
            cheek,
            alloy,
            [
              [0, 4],
              [0, 27.9],
              [8 * s, 18.1],
              [15 * s, 12.35],
              [15 * s, 5],
            ],
            -1.1,
            4.9,
            0.12,
          ),
            plate(
              cheek,
              frameSteel,
              [
                [s * 0.44, 12.4],
                [s * 0.44, 26],
                [s * 13.66, 12.4],
              ],
              -1.46,
              0.42,
              0.04,
            ));
          for (let j = 0; j < 6; j++) {
            const w = 11.85 - j * 1.9,
              x = s * (6.43 - j * 0.94),
              y = 13.21 + j * 1.9;
            (box(cheek, enamelBlue, w, 0.53, 0.61, x, y, -1.73),
              box(cheek, gun2, w, 0.14, 0.41, x, y - 0.24, -2.07),
              box(cheek, j < 3 ? ice : warm, w * 0.58, 0.086, 0.12, x - 0.12 * w * s, y + 0.11, -2.11));
          }
          ((box(cheek, bronze, 0.43, 18.82, 0.62, 7.01 * s, 19.08, -1.69).rotation.z = 0.76 * s),
            box(cheek, bronze, 0.36, 17.3, 1.56, 0, 19.82, -1.76),
            box(cheek, ice, 1.71, 0.22, 1, s * 3.1, 11.39, -1.72));
        }
        (box(bay, obsidian, 34, 8.91, 6, 0, 7.22, 0), box(bay, ink2, 33.3, 2.44, 5.33, 0, 11.27, -2.08));
        for (let j = 0; j < 7; j++) box(bay, frameSteel, 31, 0.29, 0.59, 0, 4.88 + 0.89 * j, -3.11);
        box(bay, brass, 35, 0.36, 2, 0, 11.52, -3.93);
        for (let j = -3; j <= 3; j++) {
          const x = j * 4.32;
          (box(bay, gun2, 0.29, 6.27, 0.64, x, 7.5, -3.53), box(bay, alloy, 3.84, 0.78, 0.48, x, 11.09, -4.76));
          for (let k = -4; k <= 4; k++) box(bay, ink2, 0.23, 0.47, 0.18, x + k * 0.36, 11.09, -5.03).rotation.z = 0.2;
        }
      }
      for (let k = 0; k < 8; k++) {
        if (k === 1 || k === 2) continue;
        const p = radial(hall, ((k + 0.5) * PI) / 4, 85.32, 4);
        (box(p, ink2, 10, 3.72, 1.9, 0, 0.23, 0), box(p, alloy, 11, 0.31, 2, 0, 2.15, -0.54));
        for (let j = -2; j <= 2; j++) box(p, alloy, 9.6, 0.16, 1, j * 0.012, j * 0.56, -0.56);
        for (const s of [-1, 1]) box(p, light2, 0.21, 2.64, 0.48, s * 5, 0.27, -0.82);
      }
      (paint2("BATTLE"), paintPortal("BATTLE"));
    }
    let alignAt = -1;
    function paint2(label) {
      const idle = label === "BATTLE",
        double = !idle && cars.length === 4;
      let stamp = label;
      if (idle) alignAt = -1;
      else {
        if (caption?.startsWith(label + "|") && realT < alignAt) return;
        alignAt = realT + 0.2;
        for (const c of cars) stamp += "|" + c.s.name + ":" + (c.out ? -1 : Math.ceil(clamp(c.hp / 100) * 14));
      }
      if (caption !== stamp) {
        if (((caption = stamp), board.save(), board.translate(448, 192), idle)) battleMark(board, !0);
        else {
          const c = board,
            g = c.createRadialGradient(0, -40, 4, 0, -40, 488);
          for (const [k, col] of [
            [0, "#193e46"],
            [0.55, "#122535"],
            [1, "#060e20"],
          ])
            g.addColorStop(k, col);
          ((c.fillStyle = g),
            c.fillRect(-448, -192, 896, 384),
            (c.lineWidth = 2),
            (c.textAlign = "center"),
            (c.textBaseline = "middle"));
          for (const [idx, dir] of [
            [0, -1],
            [1, 1],
          ]) {
            const x = dir * 294,
              col = idx ? "#ffaf60" : "#87e5ff";
            (c.save(), c.scale(dir, 1));
            const grad = c.createLinearGradient(131, 0, 435, 0);
            (grad.addColorStop(0, idx ? "#7f3521" : "#184571"),
              grad.addColorStop(1, idx ? "#521e16" : "#103759"),
              (c.fillStyle = grad),
              c.beginPath(),
              c.moveTo(110, -162),
              c.lineTo(449, -162),
              c.lineTo(449, 162),
              c.lineTo(110, 162),
              c.lineTo(150, 0),
              c.fill(),
              (c.strokeStyle = col),
              (c.lineWidth = 8),
              c.beginPath(),
              c.moveTo(446, -169),
              c.lineTo(114, -169),
              c.lineTo(153, 0),
              c.lineTo(114, 169),
              c.lineTo(446, 169),
              c.stroke(),
              (c.fillStyle = col));
            for (let i = 0; i < 4; i++) c.fillRect(418 - 14 * i, -151, 8, 17);
            (c.restore(),
              (c.font = "bold 23px Arial,sans-serif"),
              (c.fillStyle = col),
              c.fillText(idx ? "B   /   02" : "A   /   01", x, -133));
            for (let row = 0; row < (double ? 2 : 1); row++) {
              const car2 = cars[idx + row * 2],
                y = double ? -65 + row * 128 : -17,
                hp = car2.out ? 0 : Math.ceil(clamp(car2.hp / 100) * 14);
              ((c.fillStyle = car2.out ? "#bbaca1" : "#fffcf5"),
                (c.font = "900 " + (car2.out ? 38 : double ? 53 : 60) + 'px "Microsoft YaHei",system-ui,sans-serif'),
                c.fillText(car2.out ? car2.s.name + " · 退场" : car2.s.name, x, y, 235));
              for (let b = 0; b < 14; b++)
                ((c.fillStyle = b < hp ? (hp <= 3 ? "#ff4931" : col) : "#0b1627"),
                  c.fillRect(x - 111 + b * 16, y + 39, 13, 16));
            }
          }
          (wingBadge(c, 0, -112, 0.68, "#ffde89"),
            (c.font = "900 153px Consolas,monospace"),
            (c.fillStyle = +label <= 10 ? "#ff7151" : "#fff1be"),
            (c.shadowColor = "#020713"),
            (c.shadowBlur = 12),
            c.fillText(label, 0, 10, 237),
            (c.shadowBlur = 0),
            (c.fillStyle = "#fdce89"),
            (c.font = "bold 37px Arial,sans-serif"),
            c.fillText(double ? "2 v 2" : "1 v 1", 0, 118),
            (c.fillStyle = "#050c1821"));
          for (let y = -192; y < 192; y += 4) c.fillRect(-448, y, 896, 1);
        }
        (board.restore(), (screen.needsUpdate = !0));
      }
    }
    function switchTo(on) {
      if (((root.visible = on), !on)) {
        ((hasStarted = !1), (goAt = -1));
        return;
      }
      if (!built) {
        (track(), gallery(), crowns(), perimeter(), booths(), terraceTrim(), merge(hall));
        for (const group2 of [hall, lids])
          group2.traverse((o) => {
            o.castShadow = !1;
          });
        built = !0;
      }
      ((deck.visible = frame.visible = terrain.visible = petalMesh.visible = mirror.visible = band.visible = !1),
        (fence.position.y = 4.25),
        scene.fog.color.set(12896216),
        (scene.fog.density = 112e-5),
        key.color.set(16771035),
        fill.color.set(13491967),
        fill.groundColor.set(11435157),
        skidMat.color.set(3219506),
        (skidMat.opacity = 0.26));
    }
    function render() {
      ((panelTime.value = realT), (lids.visible = !racing() || demo));
      const counting = state === "count" && !arrival && countdown > 0 && !demo,
        match = state === "fight" && mode !== "practice" && !demo;
      match ? hasStarted || ((goAt = realT), (hasStarted = !0)) : ((goAt = -1), (hasStarted = !1));
      const label = counting
        ? countdown <= 0.37
          ? "RED"
          : String(Math.ceil(countdown))
        : match && realT - goAt < 0.84
          ? "GO"
          : "BATTLE";
      (paintPortal(label),
        paint2(match && realT - goAt >= 0.84 ? String(Math.ceil(clock)).padStart(2, "0") : "BATTLE"));
    }
    return { root, render, switchTo };
  })();
function beetleWorkshop(T2, detail = 1) {
  const V2 = (...xyz) => new T2.Vector3(...xyz),
    PI2 = Math.PI,
    TAU2 = 2 * PI2,
    { sin: sin2, cos: cos2, pow: pow2, abs: abs2, max: max2, min: min2, sqrt: sqrt2 } = Math,
    tiers = [
      "BDEFCABEFDCABFEABD",
      "CFABEBDFAECDBAFFECD",
      "DABFEBCADFEBDAFCEBAB",
      "EBFCDAEBFCCDAEFBADEBD",
      "ABCDEAFCBBCEDABFCDEBAF",
    ],
    widths = { A: 1.33, B: 0.92, C: 0.93, D: 0.88, E: 1.245, F: 0.785 },
    stagger = [
      [1, -1, 12, -5, 5, 0, 1, -6, -5, -5, 0, 2, 3, 3, 1, -1, 4, -5],
      [-5, 6, -12, -7, 2, 4, 3, 3, -1, -5, 2, 3, -1, -4, -3, 1, -5, -1, -1],
      [3, -3, 3, 1, 1, 1, -3, 2, -4, 5, -5, -1, 1, -5, -11, 7, -4, 3, 5, -5],
      [4, -4, -1, -5, -2, 5, -2, 12, -4, 3, 5, 10, -16, -3, -2, -7, 9, -4, 1, 0, -3],
      [6, -5, 11, -9, 7, -1, 16, 2, -18, -5, 3, -3, 0, -5, 0, 3, -6, 6, -3, 2, 5, -5],
    ],
    palette = {
      A: ["#f4eee0", "#b4bec6", "#313b50", "#161b29", "#d98a33", "#fdca91", "#332b2d", "#504033", "#281f24"],
      B: ["#138156", "#0a5f45", "#163f34", "#112f2b", "#f9b52e", "#ffc38a", "#43302a", "#325441", "#212421"],
      C: ["#cfa458", "#a67237", "#645140", "#382b30", "#f3d996", "#ffc186", "#442d28", "#743e29", "#342126"],
      E: ["#93a8b7", "#526775", "#354957", "#2d3540", "#bc9658", "#e7a36c", "#392925", "#255175", "#1d2431"],
      F: ["#f5583b", "#bc4030", "#84362d", "#572e38", "#ffd25c", "#ffcb99", "#68332b", "#77402b", "#4b2928"],
      D: ["#d9d9ad", "#8eaa92", "#445e59", "#313039", "#c8deca", "#ffd5ac", "#54392f", "#264039", "#2e252a"],
    },
    info = {
      A: [0.741, 1.357, 1.751, 0.28, 0.239, 0.244, 0.421, 0.333, 0.355, 0.205],
      B: [0.81, 1.244, 1.593, 0.199, 0.198, 0.194, 0.212, 0.285, 0.294, 0.107],
      C: [0.803, 1.245, 1.599, 0.191, 0.195, 0.184, 0.207, 0.28, 0.281, 0.104],
      E: [0.746, 1.327, 1.656, 0.258, 0.236, 0.233, 0.37, 0.306, 0.319, 0.168],
      F: [0.75, 1.048, 1.312, 0.193, 0.179, 0.177, 0.164, 0.228, 0.232, 0.085],
      D: [0.762, 1.184, 1.524, 0.178, 0.184, 0.173, 0.192, 0.269, 0.27, 0.099],
    },
    group2 = (name, p, x = 0, y = 0, z = 0) => {
      const a = new T2.Group();
      return ((a.name = name), a.position.set(x, y, z), p && p.add(a), a);
    },
    alloy = new T2.MeshStandardMaterial({ vertexColors: !0, metalness: 0.155, roughness: 0.39, envMapIntensity: 0.62 }),
    satin = new T2.MeshStandardMaterial({ vertexColors: !0, metalness: 0.033, roughness: 0.52, envMapIntensity: 0.44 }),
    enamel = new T2.MeshStandardMaterial({ vertexColors: !0, metalness: 0.08, roughness: 0.38, envMapIntensity: 0.53 }),
    stone = new T2.MeshStandardMaterial({ vertexColors: !0, metalness: 0.028, roughness: 0.78, envMapIntensity: 0.32 });
  ((stone.name = "Slate and ivory treads"),
    (alloy.name = "Pearlescent shell"),
    (satin.name = "Satin"),
    (enamel.name = "Visor and cheeks"));
  const colors = /* @__PURE__ */ new Map();
  function rgb(c) {
    return (colors.has(c) || colors.set(c, new T2.Color(c)), colors.get(c));
  }
  function seg(n) {
    return max2(5, Math.round(n * [0.65, 1, 1.9][detail]));
  }
  const spin = new T2.Euler(),
    rot = new T2.Quaternion(),
    m = new T2.Matrix4(),
    unit = V2(1, 1, 1),
    normal = new T2.Matrix3(),
    vertex = V2(),
    dir = V2(),
    down2 = V2(0, -1, 0),
    delta = V2();
  function pen(parent, name, material = alloy) {
    const pos = [],
      norm = [],
      col = [],
      idx = [];
    function put(c, g, x = 0, y = 0, z = 0, angles = null, scale = unit, tints = null) {
      (angles ? rot.setFromEuler(spin.set(...angles)) : rot.identity(),
        m.compose(vertex.set(x, y, z), rot, scale),
        normal.getNormalMatrix(m));
      const base = pos.length / 3,
        p = g.attributes.position,
        n = g.attributes.normal,
        C = rgb(c);
      for (let i = 0; i < p.count; i++) {
        (vertex.fromBufferAttribute(p, i).applyMatrix4(m),
          dir.fromBufferAttribute(n, i).applyMatrix3(normal).normalize(),
          pos.push(vertex.x, vertex.y, vertex.z),
          norm.push(dir.x, dir.y, dir.z));
        const light2 = 0.91 + min2(0.09, dir.y * 0.09) - 0.12 * max2(0, -dir.y);
        tints
          ? col.push(tints[3 * i] * light2, tints[3 * i + 1] * light2, tints[3 * i + 2] * light2)
          : col.push(C.r * light2, C.g * light2, C.b * light2);
      }
      if (g.index) for (const v of g.index.array) idx.push(base + v);
      else for (let i = 0; i < p.count; i++) idx.push(base + i);
      g.dispose();
    }
    function orb2(c, x, y, z, a, b, d, angles = null, n = 10) {
      const k = seg(n);
      put(c, new T2.SphereGeometry(1, k, max2(4, Math.ceil(k * 0.58))), x, y, z, angles, V2(a, b, d));
    }
    function tube2(c, points, r, n = 6, sides = 6, loop = !1) {
      const pts = points.map((p) => V2(...p)),
        path = points.length === 2 ? new T2.LineCurve3(...pts) : new T2.CatmullRomCurve3(pts, loop);
      put(c, new T2.TubeGeometry(path, points.length === 2 ? 1 : seg(n), r, seg(sides), loop));
    }
    function tor(c, x, y, z, r, w, angles = null, sx = 1, sy = 1, n = 16) {
      put(c, new T2.TorusGeometry(r, w, seg(5), seg(n)), x, y, z, angles, V2(sx, sy, 1));
    }
    function sign(v, e) {
      return Math.sign(v) * pow2(abs2(v), e);
    }
    function shell(c, rows, n = 14, e = 1) {
      const verts = [],
        tri = [],
        k = seg(n);
      for (let j = 0; j < rows.length; j++) {
        const [y, a, b, z = 0, x = 0, tilt = 0, notch = 0] = rows[j];
        for (let i = 0; i < k; i++) {
          const t = (TAU2 * i) / k,
            co = cos2(t),
            si = sin2(t);
          if (
            (verts.push(
              x + a * sign(si, e),
              y - tilt * co - (co > 0 ? notch * max2(0, 1 - abs2(sign(si, e)) * 1.345) : 0),
              z - b * sign(co, e),
            ),
            j)
          ) {
            const l = (j - 1) * k + i,
              r = (j - 1) * k + ((i + 1) % k);
            tri.push(l, l + k, r, r, l + k, r + k);
          }
        }
      }
      for (const j of [0, rows.length - 1]) {
        const start = verts.length / 3;
        for (let i = 0; i < k; i++) {
          const l = (j * k + i) * 3;
          verts.push(verts[l], verts[l + 1], verts[l + 2]);
        }
        const [y, , , z = 0, x = 0] = rows[j];
        verts.push(x, y, z);
        for (let i = 0; i < k; i++) {
          const l = start + i,
            r = start + ((i + 1) % k);
          tri.push(start + k, j ? r : l, j ? l : r);
        }
      }
      const g = new T2.BufferGeometry();
      (g.setAttribute("position", new T2.Float32BufferAttribute(verts, 3)),
        g.setIndex(tri),
        g.computeVertexNormals(),
        put(c, g));
    }
    function block(c, x, y, z, w, h, d, angles = null) {
      put(c, new T2.BoxGeometry(w, h, d), x, y, z, angles);
    }
    function panel2(c, border, centre) {
      const pts = [centre, ...border],
        tri = [];
      for (let j = 1; j < pts.length; j++) tri.push(0, j, j === pts.length - 1 ? 1 : j + 1);
      const g = new T2.BufferGeometry();
      (g.setAttribute("position", new T2.Float32BufferAttribute(pts.flat(), 3)),
        g.setIndex(tri),
        g.computeVertexNormals(),
        g.attributes.normal.getZ(0) > 0 && (g.setIndex(tri.reverse()), g.computeVertexNormals()),
        put(c, g));
    }
    function ribbon(c, outside, inside, closed = !0, reflex = null) {
      const n = outside.length,
        cc = rgb(c),
        start = pos.length / 3,
        light2 = reflex ? rgb(reflex) : cc;
      for (let i = 0; i < n; i++)
        for (const p of [outside[i], inside[i]]) {
          (pos.push(...p), dir.set(p[0] * 1.95, p[1] * 2.33, -1).normalize());
          const f = reflex ? pow2(max2(0, -sin2((i * TAU2) / n)), 1.4) * (p === outside[i] ? 0.9 : 0.52) : 0;
          (norm.push(dir.x, dir.y, dir.z),
            col.push(cc.r + (light2.r - cc.r) * f, cc.g + (light2.g - cc.g) * f, cc.b + (light2.b - cc.b) * f));
        }
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = start + 2 * i,
          k = start + 2 * ((i + 1) % n);
        idx.push(j, j + 1, k, j + 1, k + 1, k);
      }
    }
    function finish2() {
      const g = new T2.BufferGeometry();
      for (const [a, data] of [
        ["position", pos],
        ["normal", norm],
        ["color", col],
      ])
        g.setAttribute(a, new T2.Float32BufferAttribute(data, 3));
      (g.setIndex(idx), g.computeBoundingSphere());
      const mesh2 = new T2.Mesh(g, material);
      return ((mesh2.name = name), parent.add(mesh2), mesh2);
    }
    return { orb: orb2, tube: tube2, shell, tor, block, finish: finish2, panel: panel2, ribbon, put };
  }
  function model(id) {
    const [coat, shade, edge, suit, trim, skin, brow, iris, ink2] = palette[id],
      [hip, sh, hd, hx, hy, hz, sx, upLen, loLen, leg] = info[id],
      A2 = id === "A",
      B2 = id === "B",
      C = id === "C",
      D = id === "D",
      E = id === "E",
      F = id === "F",
      root = group2("Beetle_" + id),
      spine = group2("Spine", root, 0, hip, 0),
      neck = group2("Neck", spine, 0, hd - hip, A2 ? -0.066 : -0.036),
      arms = [];
    F && neck.scale.setScalar(0.956);
    const pale = "#fff4d9",
      eyeY = hy * (E ? -0.051 : F ? -0.012 : A2 ? -0.014 : B2 ? -0.101 : C ? 0.025 : -7e-3),
      profile = (
        E
          ? [
              [-0.976, 0.32, 0.503, -0.503],
              [-0.913, 0.538, 0.689, -0.424],
              [-0.762, 0.761, 0.872, -0.357],
              [-0.61, 0.941, 0.965, -0.301],
              [-0.468, 0.982, 0.983, -0.25],
              [-0.263, 0.891, 0.944, -0.227],
              [0.069, 0.843, 0.943, -0.187],
              [0.355, 0.828, 0.946, -0.131],
              [0.649, 0.743, 0.731, -0.087],
              [0.823, 0.461, 0.498, -0.088],
            ]
          : F
            ? [
                [-0.919, 0.147, 0.285, -0.518],
                [-0.898, 0.26, 0.401, -0.493],
                [-0.838, 0.432, 0.582, -0.419],
                [-0.746, 0.596, 0.724, -0.372],
                [-0.636, 0.738, 0.846, -0.314],
                [-0.553, 0.82, 0.899, -0.293],
                [-0.473, 0.865, 0.933, -0.269],
                [-0.397, 0.882, 0.955, -0.237],
                [-0.321, 0.882, 0.966, -0.207],
                [-0.213, 0.87, 0.965, -0.168],
                [-0.062, 0.862, 0.966, -0.139],
                [0.13, 0.871, 0.949, -0.117],
                [0.347, 0.854, 0.907, -0.098],
                [0.595, 0.762, 0.801, -0.063],
                [0.835, 0.512, 0.615, -0.035],
              ]
            : A2
              ? [
                  [-1, 0.254, 0.383, -0.486],
                  [-0.94, 0.554, 0.667, -0.413],
                  [-0.806, 0.816, 0.868, -0.342],
                  [-0.641, 0.956, 0.99, -0.267],
                  [-0.525, 0.997, 1.004, -0.24],
                  [-0.4, 1.002, 1.004, -0.218],
                  [-0.18, 0.936, 0.978, -0.185],
                  [0.12, 0.852, 0.962, -0.174],
                  [0.37, 0.802, 0.903, -0.163],
                  [0.675, 0.657, 0.747, -0.118],
                  [0.86, 0.35, 0.52, -0.106],
                ]
              : B2
                ? [
                    [-0.859, 0.183, 0.292, -0.59],
                    [-0.794, 0.353, 0.477, -0.462],
                    [-0.632, 0.537, 0.667, -0.396],
                    [-0.456, 0.633, 0.795, -0.348],
                    [-0.286, 0.642, 0.883, -0.277],
                    [-0.04, 0.711, 0.92, -0.24],
                    [0.22, 0.766, 0.911, -0.211],
                    [0.532, 0.699, 0.721, -0.182],
                    [0.7, 0.5, 0.598, -0.111],
                  ]
                : C
                  ? [
                      [-0.969, 0.19, 0.363, -0.489],
                      [-0.903, 0.379, 0.57, -0.396],
                      [-0.733, 0.606, 0.751, -0.305],
                      [-0.506, 0.764, 0.888, -0.236],
                      [-0.265, 0.844, 0.934, -0.197],
                      [0.058, 0.895, 0.976, -0.177],
                      [0.359, 0.887, 0.942, -0.145],
                      [0.612, 0.808, 0.82, -0.132],
                      [0.804, 0.472, 0.58, -0.088],
                    ]
                  : [
                      [-0.978, 0.133, 0.291, -0.595],
                      [-0.918, 0.298, 0.464, -0.489],
                      [-0.745, 0.506, 0.625, -0.414],
                      [-0.546, 0.688, 0.824, -0.308],
                      [-0.295, 0.805, 0.933, -0.214],
                      [0.082, 0.862, 0.966, -0.183],
                      [0.35, 0.878, 0.937, -0.144],
                      [0.69, 0.71, 0.745, -0.124],
                      [0.819, 0.484, 0.537, -0.09],
                    ]
      ).map(([y, w, d, z]) => [y * hy, w * hx, d * hz, z * hz]),
      expo = E ? 0.797 : F ? 0.883 : A2 ? 0.855 : C ? 0.869 : 0.912;
    function faceDepth(x, y) {
      let n = 1;
      for (; n < profile.length - 1 && profile[n][0] < y;) n++;
      const a = profile[n - 1],
        b = profile[n],
        t = max2(0, min2(1, (y - a[0]) / (b[0] - a[0]))),
        f = (k) => a[k] + t * (b[k] - a[k]);
      return f(3) - f(2) * pow2(max2(2e-3, 1 - pow2(abs2(x) / f(1), 2 / expo)), expo * 0.5);
    }
    const eyeX = hx * (E ? 0.393 : F ? 0.463 : A2 ? 0.377 : B2 ? 0.326 : C ? 0.402 : 0.371),
      ex = hx * (E ? 0.177 : F ? 0.158 : A2 ? 0.142 : B2 ? 0.151 : C ? 0.192 : 0.186),
      ey = hy * (E ? 0.168 : F ? 0.221 : A2 ? 0.216 : B2 ? 0.156 : C ? 0.192 : 0.207);
    {
      const { orb: orb2, tube: tube2, tor, shell, finish: finish2 } = pen(neck, "Mask_" + id, enamel);
      if ((shell(skin, profile, 44, expo), C)) {
        const lensZ = -hz * 1.174;
        for (const s of [-1, 1])
          (tor("#55332b", s * eyeX, eyeY, lensZ, 0.049, 345e-5, [0, -s * 0.338, 0], 1.01, 1, 25),
            tube2(
              "#634132",
              [
                [s * (eyeX + 0.047), eyeY + 2e-3, lensZ + 0.016],
                [s * 0.146, eyeY + 8e-3, -0.184],
                [s * 0.178, eyeY + 2e-3, -0.067],
              ],
              45e-4,
              6,
            ),
            orb2("#d4a563", s * (eyeX + 0.047), eyeY + 1e-3, lensZ + 0.016, 65e-4, 7e-3, 6e-3, null, 8));
        tube2(
          "#55332b",
          [
            [-0.029, eyeY + 2e-3, -hz * 1.263],
            [-0.018, eyeY + 8e-3, -hz * 1.271],
            [0.018, eyeY + 8e-3, -hz * 1.271],
            [0.029, eyeY + 2e-3, -hz * 1.263],
          ],
          38e-4,
          7,
        );
      }
      const nose = -hy * (E ? 0.246 : F ? 0.283 : A2 ? 0.235 : B2 ? 0.275 : C ? 0.302 : 0.291);
      orb2(
        E ? "#da9057" : F ? "#ffac80" : A2 ? "#f4b37e" : "#f7b781",
        0,
        nose,
        faceDepth(0, nose) - 8e-4,
        hx * (E ? 0.088 : F ? 0.033 : A2 ? 0.059 : 0.043),
        hy * (E ? 0.051 : 0.031),
        hz * (E ? 0.048 : 0.033),
        null,
        9,
      );
      const mask = finish2(),
        { position: p, color: c } = mask.geometry.attributes;
      for (let j = 0; j < profile.length * seg(44); j++) {
        const x = abs2(p.getX(j)) / hx,
          y = p.getY(j) / hy;
        if (p.getZ(j) > -0.52 * hz) continue;
        const f =
          Math.exp(
            -(
              ((x - (A2 ? 0.618 : F ? 0.562 : 0.487)) / 0.267) ** 2 +
              ((y + (B2 ? 0.356 : F ? 0.398 : 0.314)) / 0.185) ** 2
            ),
          ) * (E ? 0.247 : F ? 0.386 : A2 ? 0.27 : B2 ? 0.39 : C ? 0.245 : 0.185);
        c.setXYZ(j, c.getX(j) * (1 + 0.035 * f), c.getY(j) * (1 - f), c.getZ(j) * (1 - 0.78 * f));
      }
    }
    function features(voice = 0, lift = 0, react = 0, closed = 0, look2 = 0) {
      const holder = new T2.Group(),
        { ribbon, finish: finish2 } = pen(holder, "Expression_" + id, satin);
      function strip(c, lo, hi, n2) {
        const lower = [],
          upper = [];
        for (let i = 0; i <= n2; i++) {
          const t = (2 * i) / n2 - 1;
          (lower.push(lo(t)), upper.push(hi(t)));
        }
        ribbon(c, lower, upper, !1);
      }
      const n = seg(24),
        point = (x, y, d) => [x, y, faceDepth(x, y) - d];
      for (const s of [-1, 1]) {
        let rim3 = function (cx, cy, rx, ry, z, border = !1) {
            const pts = [];
            for (let i = 0; i < n; i++) {
              const t = (TAU2 * i) / n,
                u = cos2(t),
                v = sin2(t),
                pad2 = border
                  ? F
                    ? 0.032 + 0.09 * max2(0, v)
                    : v > 0
                      ? E
                        ? 0.148
                        : D
                          ? 0.133
                          : B2
                            ? 0.128
                            : 0.095
                      : 0.048
                  : 0;
              pts.push(eye(cx + (rx + pad2 * 0.67) * u, cy + (ry + pad2) * v, z));
            }
            return pts;
          },
          browEdge2 = function (q, edge2) {
            const t = (1 + s * q) / 2,
              xx =
                s *
                hx *
                (E
                  ? 0.125 + 0.524 * t
                  : F
                    ? 0.257 + 0.39 * t
                    : A2
                      ? 0.124 + 0.487 * t
                      : B2
                        ? 0.142 + 0.371 * t
                        : C
                          ? 0.221 + 0.383 * t
                          : 0.149 + 0.425 * t),
              arch = 4 * t * (1 - t),
              end = sqrt2(max2(0, 1 - pow2(max2(0, (abs2(q) - 0.79) / 0.21), 2))),
              yy =
                hy *
                (E
                  ? 0.123 + 0.222 * t + 0.031 * arch + lift * (0.06 - 0.09 * t + 0.012 * s)
                  : F
                    ? 0.298 + 0.051 * arch - 0.02 * t + lift * (0.034 + 0.015 * t + 0.022 * s)
                    : A2
                      ? 0.306 + 0.04 * t + 0.02 * arch + lift * (0.037 - 0.034 * t + 9e-3 * s)
                      : B2
                        ? 0.11 + 0.032 * arch - 0.016 * t + lift * (0.032 - 0.017 * t + s * 9e-3)
                        : C
                          ? 0.362 + 9e-3 * arch - 0.012 * t + lift * (0.041 - 9e-3 * t - 8e-3 * s)
                          : 0.253 + 0.137 * t + 0.025 * arch + lift * (0.061 - 0.057 * t + 0.015 * s)),
              h = hy * (E ? 0.049 : F ? 0.023 : A2 ? 0.043 : B2 ? 0.03 : C ? 0.04 : 0.036) * (1.05 - 0.26 * t) * end;
            return point(xx, yy + h * edge2, 65e-4);
          };
        var rim2 = rim3,
          browEdge = browEdge2;
        const x = s * eyeX,
          tilt = E ? 0.276 : F ? 0.076 : A2 ? 0.113 : B2 ? 0.12 : C ? 0.018 : 0.049,
          above = E ? 0.879 : F ? 0.974 : A2 ? 1.012 : B2 ? 0.965 : C ? 0.957 : 0.992,
          below = E ? 0.79 : F ? 0.878 : A2 ? 0.851 : B2 ? 0.674 : C ? 0.927 : 0.713,
          taper = E ? -0.046 : F ? 0.105 : A2 ? 0.018 : B2 ? -0.048 : 8e-3,
          pinch = react * (E ? 0.244 : F ? 0.099 : A2 ? 0.117 : B2 ? 0.296 : C ? -0.075 : 0.089),
          eye = (u, v, z) => {
            const a = closed ? u : u * (1 - taper * v),
              full = 1 - a * a,
              py2 =
                eyeY +
                ey *
                  (s * a * tilt +
                    (closed
                      ? (E ? 0.192 : F ? 0.493 : A2 ? 0.31 : B2 ? 0.439 : C ? 0.163 : 0.238) * full +
                        (B2 ? 0.045 : -0.052)
                      : (v < 0
                          ? -below * pow2(-v, E ? 0.81 : F ? 0.836 : D ? 0.71 : B2 ? 0.911 : 0.996)
                          : (E ? pow2(v, 0.818) : v) * above) *
                          (1 - pinch) +
                        pinch * full * (B2 ? 0.75 : 0.47) +
                        (A2 ? 8e-3 : B2 ? 0.074 : C ? 6e-3 : 3e-3) * full));
            return point(x + ex * a, py2, closed ? 21e-4 : z);
          },
          dx =
            (E ? -0.017 : F ? 0.014 : A2 ? -0.056 : B2 ? 0.023 : C ? 8e-3 : -0.033) -
            s * (A2 ? 0.018 : C ? 0.025 : F ? 0.058 : 0.047) +
            look2 * (B2 ? 0.106 : F ? 0.068 : 0.083),
          dy =
            (E ? -0.018 : F ? 0.018 : A2 ? -0.048 : B2 ? -0.063 : C ? 0.026 : -0.065) +
            react * (A2 ? 0.051 : B2 ? 0.046 : C ? 0.023 : 0.034),
          ix = E ? 0.811 : F ? 0.875 : A2 ? 0.885 : B2 ? 0.792 : C ? 0.898 : 0.879,
          iy = E ? 0.902 : F ? 0.911 : A2 ? 0.921 : B2 ? 0.854 : C ? 0.901 : 0.925,
          px =
            (E ? 0.579 : F ? 0.731 : A2 ? 0.681 : B2 ? 0.528 : C ? 0.604 : 0.72) +
            react * (A2 ? -0.025 : B2 ? 0.039 : C ? -0.087 : -0.034),
          py =
            (E ? 0.673 : F ? 0.758 : A2 ? 0.719 : B2 ? 0.608 : C ? 0.624 : 0.756) +
            react * (A2 ? -0.027 : B2 ? 0.036 : C ? -0.097 : -0.039),
          outer = rim3(0, 0, 1, 1, 46e-4, !0),
          white = rim3(0, 0, 1, 1, 51e-4),
          limbal = rim3(dx, dy, ix, iy, 61e-4),
          body = rim3(dx, dy, ix - 0.066, iy - 0.057, 695e-5),
          pupil = rim3(dx, dy + 0.025, px, py, 82e-4),
          centre = rim3(dx, dy + 0.025, 1e-3, 1e-3, 91e-4);
        (ribbon(ink2, outer, white),
          ribbon("#fff2da", white, limbal),
          ribbon(
            E ? "#1b273e" : F ? "#402224" : A2 ? "#352929" : B2 ? "#2a362c" : C ? "#492126" : "#243329",
            limbal,
            body,
          ),
          ribbon(
            iris,
            body,
            pupil,
            !0,
            E ? "#62a5ca" : F ? "#bf7438" : A2 ? "#a47b4b" : B2 ? "#6f9951" : C ? "#c56c3b" : "#5a7f63",
          ),
          ribbon(
            E ? "#111827" : F ? "#25191b" : A2 ? "#221b1b" : B2 ? "#1d2222" : C ? "#331719" : "#191d20",
            pupil,
            centre,
          ));
        const glint = (u, v, r) => {
          const a = rim3(u, v, r, (r * ex) / ey, 0.0103),
            b = rim3(u, v, 1e-3, 1e-3, 0.0108);
          ribbon("#fffdf1", a, b);
        };
        (glint(
          dx + (A2 ? -0.228 : B2 ? 0.205 : C ? 0.272 : 0.247),
          dy + (A2 ? 0.204 : B2 ? 0.386 : C ? 0.327 : 0.319),
          E ? 0.106 : F ? 0.153 : A2 ? 0.147 : B2 ? 0.162 : C ? 0.131 : 0.117,
        ),
          F && glint(dx - 0.265, dy - 0.281, 0.048));
        const seam = (u, h) => {
          const v = 1 - u * u,
            xx = u * ex + x,
            yy =
              eyeY +
              ey *
                (s * u * tilt +
                  (E ? 0.192 : F ? 0.493 : A2 ? 0.31 : B2 ? 0.439 : C ? 0.163 : 0.238) * v +
                  (B2 ? 0.045 : -0.052) +
                  h * 0.129 * sqrt2(max2(0, v)));
          return point(xx, yy, closed ? 62e-4 : -4e-3);
        };
        (strip(
          ink2,
          (u) => seam(u, -1),
          (u) => seam(u, 1),
          seg(16),
        ),
          strip(
            brow,
            (q) => browEdge2(q, -1),
            (q) => browEdge2(q, 1),
            seg(16),
          ));
      }
      const w =
          hx *
          (E
            ? 0.435 + voice * 0.082
            : F
              ? 0.153 + voice * 0.152
              : A2
                ? 0.378 + voice * 0.057
                : B2
                  ? 0.288 + voice * 0.073
                  : C
                    ? 0.163 - voice * 0.027
                    : 0.158 + voice * 0.063),
        top =
          hy *
          (E
            ? -0.517 + voice * 0.045
            : F
              ? -0.491 + voice * 0.081
              : A2
                ? -0.501 + voice * 0.036
                : B2
                  ? -0.487 + voice * 0.047
                  : C
                    ? -0.614 + voice * 0.067
                    : -0.567 + voice * 0.055),
        depth =
          hy *
          (E
            ? 0.107 + voice * 0.125
            : F
              ? 0.127 + voice * 0.161
              : A2
                ? 0.121 + voice * 0.089
                : B2
                  ? 0.114 + voice * 0.167
                  : C
                    ? 0.092 + voice * 0.13
                    : 0.047 + voice * 0.172);
      function mouth(u, f, d) {
        const curve = E
            ? 0.06 + 0.076 * voice
            : F
              ? -0.045 + 0.079 * voice
              : A2
                ? 0.04 + 0.044 * voice
                : B2
                  ? 0.062 + 0.027 * voice
                  : C
                    ? -0.036 - 0.044 * voice
                    : 0.024 - 0.058 * voice,
          skew = (E ? 0.018 : F ? -0.012 : A2 ? 0.02 : B2 ? -0.013 : C ? 0.012 : 0.037) * (1 - voice * 0.67),
          xx = w * u + hx * (C ? 0.019 : D ? -0.023 : 4e-3) * (1 - voice),
          yy =
            top +
            hy * (curve * u * u + skew * u) -
            depth * f * pow2(max2(0, 1 - u * u), E ? 0.611 : F ? 0.573 : C ? 0.531 : D ? 0.658 : A2 ? 0.58 : 0.731);
        return point(xx, yy, d);
      }
      const m2 = seg(21);
      (strip(
        A2 ? "#642c24" : "#4f2224",
        (u) => mouth(u, 1, 45e-4),
        (u) => mouth(u, 0, 45e-4),
        m2,
      ),
        strip(
          "#351a20",
          (u) => mouth(0.956 * u, 0.88, 53e-4),
          (u) => mouth(0.956 * u, 0.127, 53e-4),
          m2,
        ));
      const teeth = (u, h) => {
        const a = E ? 0.922 : F ? 0.65 : A2 ? 0.833 : B2 ? 0.789 : C ? 0.647 : 0.59,
          t = u * a,
          roof2 = E ? 0.065 : F ? 0.134 : A2 ? 0.267 : B2 ? 0.03 : C ? 0.102 : 0.068,
          width = E
            ? 0.841 - 0.417 * voice
            : F
              ? 0.058 + 0.14 * voice
              : A2
                ? 0.626 - 0.155 * voice
                : B2
                  ? 0.466 - 0.251 * voice
                  : C
                    ? 0.495 - 0.41 * voice
                    : 0.071 + 0.097 * voice;
        return mouth(t, roof2 + h * width * pow2(max2(0, 1 - u * u), 0.475), 68e-4);
      };
      strip(
        pale,
        (u) => teeth(u, 1),
        (u) => teeth(u, 0),
        m2,
      );
      const tongue = (u, h) =>
        mouth(
          u * (E ? 0.54 : F ? 0.788 : A2 ? 0.587 : B2 ? 0.666 : C ? 0.532 : 0.57),
          0.936 -
            h *
              (E ? 0.114 : F ? 0.322 : A2 ? 0.078 : B2 ? 0.27 : C ? 0.141 : 0.225) *
              (0.4 + 0.6 * voice) *
              (1 - u * u),
          64e-4,
        );
      return (
        strip(
          "#d17261",
          (u) => tongue(u, 0),
          (u) => tongue(u, 1),
          m2,
        ),
        finish2()
      );
    }
    const face = features(),
      geometry = face.geometry;
    if (
      ((geometry.morphTargetsRelative = !0),
      (geometry.morphAttributes.position = ["Voice", "Brow", "Eyelids", "Blink", "Glance"].map((name, index) => {
        const flags = [0, 0, 0, 0, 0];
        flags[index] = 1;
        const other = features(...flags),
          a = other.geometry.attributes.position,
          b = geometry.attributes.position;
        for (let j = 0; j < a.array.length; j++) a.array[j] -= b.array[j];
        return ((a.name = name), other.geometry.dispose(), a);
      })),
      face.updateMorphTargets(),
      neck.add(face),
      E || F)
    ) {
      const { orb: orb2, shell, tube: tube2, finish: finish2 } = pen(neck, "Crown_" + id),
        dome = (c, path, n = 24, e = 0.94) =>
          shell(
            c,
            path.map(([y, x, z, d = 0, l = 0, v = 0]) => [y * hy, x * hx, z * hz, d * hz, 0, l * hy, v * hy]),
            n,
            e,
          );
      if (E) {
        (dome("#191e2a", [
          [-0.67, 0.39, 0.4, 0.412],
          [-0.491, 0.77, 0.684, 0.326],
          [-0.203, 0.966, 0.812, 0.224],
          [0.253, 0.983, 0.825, 0.099],
          [0.648, 0.73, 0.691, 0.08],
          [0.91, 0.394, 0.384, 0.023],
        ]),
          dome(
            "#473932",
            [
              [0.249, 1.008, 1.092, -0.089, -0.26, 0.193],
              [0.282, 1.033, 1.113, -0.092, -0.271, 0.195],
              [0.307, 1.052, 1.125, -0.093, -0.275, 0.187],
            ],
            32,
          ),
          dome(
            "#252b37",
            [
              [0.307, 1.052, 1.125, -0.093, -0.275, 0.187],
              [0.48, 1.016, 1.084, -0.055, -0.22, 0.15],
              [0.681, 0.928, 0.947, -0.033, -0.122, 0.081],
              [0.829, 0.769, 0.802, 7e-3, -0.069, 0.035],
              [0.966, 0.523, 0.546, 0.03],
              [1.027, 0.287, 0.313, 0.038],
              [1.05, 0.115, 0.164, 0.038],
            ],
            32,
          ));
        for (const s of [-1, 1])
          (orb2("#1c222e", s * 0.232, -5e-3, 4e-3, 0.065, 0.135, 0.142, [0.19, 0, -s * 0.103], 16),
            orb2("#3a434d", s * 0.274, -0.018, -8e-3, 0.036, 0.098, 0.108, null, 13),
            orb2(edge, s * 0.298, -0.018, -6e-3, 0.019, 0.075, 0.081, null, 13),
            orb2("#aa8c5b", s * 0.313, -0.017, -7e-3, 9e-3, 0.027, 0.03, null, 11),
            shell(
              "#504331",
              [
                [9e-3, 0.044, 0.065, -0.082, s * 0.207],
                [0.062, 0.058, 0.084, -0.076, s * 0.207],
                [0.098, 0.057, 0.076, -0.075, s * 0.212],
                [0.106, 0.056, 0.075, -0.074, s * 0.213],
              ],
              15,
              0.843,
            ),
            shell(
              "#947442",
              [
                [0.106, 0.056, 0.075, -0.074, s * 0.213],
                [0.128, 0.053, 0.07, -0.07, s * 0.215],
                [0.196, 0.041, 0.054, -0.059, s * 0.222],
                [0.308, 0.028, 0.039, -0.049, s * 0.232],
                [0.463, 0.017, 0.024, -0.051, s * 0.249],
                [0.518, 0.014, 0.019, -0.063, s * 0.254],
                [0.54, 0.011, 0.016, -0.071, s * 0.251],
                [0.558, 3e-3, 5e-3, -0.086, s * 0.219],
              ],
              14,
              0.785,
            ),
            tube2(
              "#ccaa6c",
              [
                [s * 0.19, 0.136, -0.138],
                [s * 0.207, 0.204, -0.108],
                [s * 0.22, 0.313, -0.083],
                [s * 0.237, 0.455, -0.071],
                [s * 0.247, 0.521, -0.078],
              ],
              33e-4,
              7,
            ),
            tube2(
              "#515b67",
              [
                [s * 0.106, 0.117, -0.208],
                [s * 0.126, 0.162, -0.151],
                [s * 0.13, 0.192, -0.055],
                [s * 0.129, 0.192, 0.059],
                [s * 0.134, 0.15, 0.151],
              ],
              44e-4,
              9,
            ));
      } else {
        (dome("#9c382b", [
          [-0.695, 0.389, 0.425, 0.314],
          [-0.523, 0.647, 0.606, 0.325],
          [-0.226, 0.935, 0.753, 0.255],
          [0.304, 0.97, 0.783, 0.176],
          [0.647, 0.833, 0.704, 0.151],
          [0.938, 0.512, 0.461, 0.099],
        ]),
          dome(
            "#b8422e",
            [
              [0.144, 1.021, 1.032, -0.096, -0.377, 0.029],
              [0.189, 1.049, 1.078, -0.088, -0.392, 0.027],
              [0.237, 1.059, 1.114, -0.096, -0.387, 0.031],
            ],
            28,
          ),
          dome(
            "#ed5037",
            [
              [0.237, 1.059, 1.114, -0.096, -0.387, 0.031],
              [0.353, 1.073, 1.114, -0.069, -0.311, 0.014],
              [0.595, 0.982, 1.039, -0.022, -0.238],
              [0.844, 0.819, 0.899, 0.012, -0.081],
              [0.977, 0.595, 0.671, 0.018],
              [1.049, 0.329, 0.428, 0.041],
              [1.071, 0.136, 0.217, 0.043],
            ],
            28,
          ),
          tube2(
            "#ff9160",
            [
              [0, 0.121, -0.19],
              [0, 0.151, -0.159],
              [0, 0.175, -0.12],
              [0, 0.192, -0.066],
              [0, 0.194, 0.018],
              [0, 0.184, 0.091],
              [0, 0.144, 0.154],
              [0, 0.102, 0.181],
            ],
            65e-4,
            12,
          ));
        for (const s of [-1, 1])
          (shell(
            "#da4634",
            [
              [-0.099, 0.023, 0.034, -0.01, s * 0.161],
              [-0.058, 0.05, 0.079, -0.016, s * 0.17],
              [6e-3, 0.053, 0.098, -0.02, s * 0.169],
              [0.082, 0.049, 0.096, -0.011, s * 0.166],
              [0.125, 0.032, 0.08, 0.011, s * 0.151],
            ],
            14,
            0.87,
          ),
            orb2("#ba3a2f", s * 0.198, -8e-3, -0.032, 0.036, 0.084, 0.091, null, 15),
            orb2("#fff1d9", s * 0.216, -9e-3, -0.032, 0.028, 0.073, 0.078, null, 15),
            orb2("#ffb649", s * 0.24, -9e-3, -0.033, 0.015, 0.041, 0.043, null, 12),
            orb2("#e64d35", s * 0.248, -9e-3, -0.033, 0.011, 0.025, 0.027, null, 10),
            shell(
              "#ae392c",
              [
                [0.097, 0.032, 0.037, 0.031, s * 0.124],
                [0.132, 0.032, 0.042, 0.042, s * 0.138],
                [0.153, 0.021, 0.029, 0.06, s * 0.153],
                [0.169, 9e-3, 0.018, 0.078, s * 0.169],
              ],
              12,
            ),
            orb2("#ff7950", s * 0.168, 0.166, 0.078, 0.022, 0.021, 0.031, [-0.24, -0.16, s * 0.379], 11));
      }
      finish2();
    } else {
      const { orb: orb2, tube: tube2, tor, shell, finish: finish2 } = pen(neck, "Crown_" + id),
        hat = B2 ? trim : coat,
        band2 = A2 ? edge : B2 ? "#ad6520" : C ? "#6c7061" : edge,
        scaled = (c, rows, n = 22, e = 0.97) =>
          shell(
            c,
            rows.map(([a, b, d, z = 0, x = 0, l = 0]) => [a * hy, b * hx, d * hz, z * hz, x * hx, l * hy]),
            n,
            e,
          );
      (scaled(
        A2 ? edge : B2 ? "#23573e" : C ? "#655034" : "#607765",
        [
          [A2 ? -0.715 : -0.68, 0.424, 0.415, 0.372],
          [-0.547, 0.768, 0.692, 0.336],
          [-0.247, 0.944, 0.839, 0.27],
          [0.18, 0.941, 0.816, 0.143],
          [0.531, 0.804, 0.684, 0.122],
          [0.833, 0.521, 0.49, 0.103],
          [0.969, 0.334, 0.32, 0.126],
        ],
        20,
      ),
        A2
          ? (scaled(
              band2,
              [
                [0.194, 0.987, 1.035, -0.043, 0, -0.257],
                [0.253, 1.018, 1.084, -0.043, 0, -0.265],
                [0.29, 1.044, 1.11, -0.047, 0, -0.262],
              ],
              26,
            ),
            scaled(
              hat,
              [
                [0.29, 1.044, 1.11, -0.047, 0, -0.262],
                [0.37, 1.056, 1.118, -0.04, 0, -0.249],
                [0.581, 0.982, 1.02, -0.03, 0, -0.198],
                [0.835, 0.809, 0.855, 9e-3, 0, -0.103],
                [1.014, 0.57, 0.654, 0.053],
                [1.094, 0.287, 0.361, 0.067],
                [1.111, 0.103, 0.124, 0.082],
              ],
              26,
            ))
          : B2
            ? (scaled(
                band2,
                [
                  [0.108, 1.075, 1.11, -0.108, 0, -0.106],
                  [0.141, 1.169, 1.259, -0.145, 0, -0.099],
                  [0.15, 1.186, 1.29, -0.153, 0, -0.092],
                ],
                24,
                0.86,
              ),
              scaled(
                trim,
                [
                  [0.15, 1.186, 1.29, -0.153, 0, -0.092],
                  [0.214, 1.185, 1.295, -0.15, 0, -0.086],
                  [0.273, 1.033, 1.205, -0.123, 0, -0.077],
                  [0.432, 0.964, 1.119, -0.087, 0, -0.058],
                  [0.723, 0.818, 0.932, -0.025],
                  [0.975, 0.599, 0.757, 0.011],
                  [1.175, 0.39, 0.562, 0.034],
                  [1.227, 0.244, 0.324, 0.04],
                ],
                24,
                0.892,
              ),
              scaled(
                "#c48526",
                [
                  [1.197, 0.247, 0.335, 0.04],
                  [1.239, 0.205, 0.289, 0.04],
                  [1.255, 0.135, 0.159, 0.048],
                ],
                16,
              ),
              tube2(
                "#ffdd73",
                [
                  [0, 0.066, -0.252],
                  [0, 0.12, -0.213],
                  [0, 0.192, -0.148],
                  [0, 0.233, -0.099],
                  [0, 0.247, -0.055],
                ],
                8e-3,
                9,
              ))
            : (scaled(
                band2,
                [
                  [0.213, 1.012, 1.064, -0.072, 0, -(C ? 0.282 : 0.289)],
                  [0.287, 1.035, 1.094, -0.069, 0, -(C ? 0.258 : 0.287)],
                  [0.358, 1.025, 1.098, -0.059, 0, -0.222],
                ],
                24,
                0.909,
              ),
              scaled(
                C ? "#b68d4f" : "#abb99b",
                [
                  [0.358, 1.025, 1.098, -0.059, 0, -0.222],
                  [0.444, 1.039, 1.093, -0.047, 0, -0.221],
                  [0.715, 0.92, 0.983, 0.012, 0, -0.114],
                  [0.921, 0.764, 0.804, 0.047, 0, -0.038],
                  [1.064, 0.478, 0.553, 0.067],
                  [1.115, 0.218, 0.303, 0.082],
                ],
                24,
                0.93,
              ),
              C
                ? (orb2("#806543", 0, 0.158, -0.172, 0.054, 0.051, 0.014, [0.72, 0, 0], 16),
                  orb2("#c9c9b5", 0, 0.164, -0.18, 0.044, 0.043, 0.011, [0.72, 0, 0], 16),
                  orb2("#8d876e", 0, 0.169, -0.186, 0.016, 0.016, 7e-3, [0.72, 0, 0], 12))
                : tube2(
                    "#e8e6cb",
                    [
                      [0, 0.121, -0.194],
                      [0, 0.15, -0.158],
                      [0, 0.181, -0.123],
                      [0, 0.204, -0.041],
                      [0, 0.205, 0.054],
                      [0, 0.183, 0.121],
                    ],
                    9e-3,
                    13,
                  )));
      for (const s of [-1, 1]) {
        const sidePanel = (c, rows, n, e) =>
          scaled(
            c,
            rows.map(([a, b, d, z, x]) => [a, b, d, z, s * x]),
            n,
            e,
          );
        if (A2)
          (sidePanel(
            "#c4c7c1",
            [
              [-0.549, 0.079, 0.173, -0.196, 0.913],
              [-0.349, 0.113, 0.373, -0.126, 0.939],
              [0.041, 0.108, 0.453, -0.023, 0.945],
              [0.39, 0.099, 0.412, -0.018, 0.91],
            ],
            13,
            0.64,
          ),
            sidePanel(
              hat,
              [
                [-0.548, 0.064, 0.145, -0.183, 0.942],
                [-0.343, 0.112, 0.377, -0.132, 0.949],
                [0.103, 0.133, 0.434, -0.099, 0.953],
                [0.353, 0.094, 0.43, -0.071, 0.934],
                [0.491, 0.068, 0.317, -0.053, 0.912],
              ],
              13,
              0.69,
            ),
            orb2("#99a4a5", s * 0.298, -0.017, -0.011, 0.014, 0.044, 0.044, null, 12),
            orb2(trim, s * 0.309, -0.017, -0.011, 6e-3, 0.02, 0.02, null, 10),
            shell(
              edge,
              [
                [0.161, 0.043, 0.05, 8e-3, s * 0.137],
                [0.219, 0.039, 0.039, 0.015, s * 0.147],
                [0.288, 0.027, 0.029, 0.037, s * 0.181],
                [0.346, 0.018, 0.022, 0.055, s * 0.204],
              ],
              11,
            ),
            orb2("#e8a444", s * 0.205, 0.347, 0.055, 0.027, 0.039, 0.032, [0.35, 0, -s * 0.417], 11),
            tube2(
              "#667888",
              [
                [s * 0.079, 0.162, -0.253],
                [s * 0.075, 0.199, -0.218],
                [s * 0.064, 0.238, -0.166],
                [s * 0.061, 0.26, -0.064],
                [s * 0.061, 0.263, 0.08],
                [s * 0.076, 0.235, 0.173],
              ],
              55e-4,
              13,
            ));
        else if (B2)
          (sidePanel(
            "#0b6845",
            [
              [-0.529, 0.066, 0.125, -0.367, 0.577],
              [-0.408, 0.113, 0.317, -0.328, 0.667],
              [-0.088, 0.174, 0.466, -0.192, 0.77],
              [0.127, 0.178, 0.489, -0.126, 0.792],
              [0.243, 0.138, 0.395, -0.076, 0.793],
            ],
            12,
            0.634,
          ),
            sidePanel(
              "#31845a",
              [
                [-0.43, 0.026, 0.144, -0.32, 0.744],
                [-0.311, 0.061, 0.276, -0.254, 0.819],
                [0.071, 0.081, 0.314, -0.204, 0.877],
                [0.143, 0.054, 0.292, -0.176, 0.884],
              ],
              11,
              0.679,
            ),
            shell(
              "#18553c",
              [
                [0.099, 0.048, 0.048, -0.058, s * 0.122],
                [0.125, 0.059, 0.071, -0.073, s * 0.148],
                [0.153, 0.064, 0.064, -0.069, s * 0.182],
                [0.179, 0.047, 0.048, -0.058, s * 0.222],
                [0.218, 0.025, 0.034, -0.032, s * 0.252],
                [0.247, 0.018, 0.021, -0.014, s * 0.258],
              ],
              11,
            ),
            tube2(
              "#176a46",
              [
                [s * 0.253, 0.215, -0.036],
                [s * 0.26, 0.278, 1e-3],
                [s * 0.269, 0.354, 0.019],
                [s * 0.293, 0.405, 9e-3],
              ],
              0.014,
              8,
            ),
            orb2("#319552", s * 0.327, 0.409, 6e-3, 0.086, 0.032, 0.046, [-0.12, 0, s * 0.23], 14),
            tube2(
              "#9ccc68",
              [
                [s * 0.274, 0.4, -0.024],
                [s * 0.33, 0.407, -0.04],
                [s * 0.38, 0.42, -0.024],
              ],
              48e-4,
              5,
            ));
        else if (C) {
          sidePanel(
            "#765638",
            [
              [-0.532, 0.061, 0.199, -0.334, 0.835],
              [-0.352, 0.114, 0.439, -0.159, 0.874],
              [0.304, 0.118, 0.48, 0.012, 0.905],
              [0.55, 0.059, 0.334, 0.05, 0.87],
            ],
            11,
            0.622,
          );
          for (let j = 0; j < 3; j++) {
            const x = s * (0.181 + j * 0.012),
              y = 0.091 - j * 0.03,
              p = 6e-3 + j * 0.026;
            shell(
              j === 1 ? "#ac7d3f" : "#d2a55e",
              [
                [y - 0.156, 9e-3, 0.048, p - 0.025, x],
                [y - 0.135, 0.016, 0.075, p - 0.017, x],
                [y - 0.043, 0.016, 0.079, p + 4e-3, x],
                [y, 0.014, 0.082, p + 0.02, x],
                [y + 8e-3, 9e-3, 0.079, p + 0.023, x],
              ],
              10,
              0.6,
            );
          }
          (orb2("#645443", s * 0.219, -0.047, -6e-3, 0.013, 0.042, 0.042, null, 13),
            orb2("#bdb59e", s * 0.226, -0.047, -6e-3, 0.012, 0.03, 0.03, null, 12),
            shell(
              "#372d32",
              [
                [0.089, 0.044, 0.048, 0.041, s * 0.133],
                [0.157, 0.039, 0.043, 0.033, s * 0.169],
                [0.216, 0.031, 0.034, 8e-3, s * 0.182],
                [0.294, 0.023, 0.025, -0.015, s * 0.193],
                [0.366, 0.011, 0.014, -0.069, s * 0.201],
                [0.381, 4e-3, 7e-3, -0.09, s * 0.21],
              ],
              11,
            ),
            orb2("#926234", s * 0.16, 0.14, 0.036, 0.044, 0.015, 0.048, [0.21, 0, -s * 0.337], 11));
        } else
          (sidePanel(
            "#93a38c",
            [
              [-0.511, 0.056, 0.126, -0.349, 0.743],
              [-0.382, 0.107, 0.288, -0.268, 0.852],
              [-0.177, 0.133, 0.384, -0.161, 0.903],
              [0.234, 0.123, 0.467, -0.061, 0.928],
              [0.495, 0.082, 0.279, -0.039, 0.88],
            ],
            12,
            0.671,
          ),
            orb2(edge, s * 0.18, -0.017, -3e-3, 0.021, 0.072, 0.072, null, 14),
            orb2("#d4d8bb", s * 0.192, -0.017, -3e-3, 0.016, 0.061, 0.062, null, 14),
            orb2("#97a896", s * 0.201, -0.017, -3e-3, 0.011, 0.042, 0.043, null, 12),
            orb2(edge, s * 0.21, -0.017, -3e-3, 5e-3, 0.015, 0.015, null, 9),
            shell(
              "#314c48",
              [
                [0.081, 0.037, 0.039, 9e-3, s * 0.128],
                [0.144, 0.039, 0.041, 3e-3, s * 0.159],
                [0.202, 0.031, 0.035, -0.019, s * 0.173],
                [0.264, 0.018, 0.024, -0.041, s * 0.163],
                [0.296, 6e-3, 8e-3, -0.061, s * 0.148],
              ],
              10,
            ),
            orb2("#719184", s * 0.149, 0.122, 5e-3, 0.042, 0.012, 0.041, [0.26, 0, -s * 0.28], 10));
      }
      finish2();
    }
    if (E || F) {
      const { shell, orb: orb2, finish: finish2 } = pen(root, "Boots_" + id);
      for (const s of [-1, 1]) {
        const k = s * leg,
          foot = k * (E ? 1.167 : 1.407),
          ank = k * (E ? 1.118 : 1.25),
          part = (c, rows, n = 15, e = 0.9) =>
            shell(
              c,
              rows.map(([y, x, z, d = 0, a = foot, l = 0]) => [y, E ? x : x * 0.94, z, d, a, l]),
              n,
              e,
            );
        E
          ? (part("#985f3b", [
              [0.186, 0.079, 0.084, 0.018, foot],
              [0.386, 0.081, 0.092, 4e-3, ank],
              [0.499, 0.089, 0.105, 3e-3, ank],
              [0.623, 0.112, 0.125, 4e-3, k],
              [0.708, 0.126, 0.132, 9e-3, k * 0.92],
              [0.766, 0.112, 0.111, 0.015, k * 0.825],
            ]),
            part(
              "#28303f",
              [
                [0, 0.136, 0.184, -0.061],
                [0.014, 0.14, 0.189, -0.061],
                [0.049, 0.141, 0.188, -0.062],
              ],
              17,
              0.726,
            ),
            part(
              "#536678",
              [
                [0.04, 0.141, 0.188, -0.062],
                [0.074, 0.14, 0.185, -0.062],
                [0.109, 0.13, 0.169, -0.06],
                [0.146, 0.116, 0.132, -0.031],
                [0.178, 0.11, 0.106, -1e-3],
              ],
              17,
              0.78,
            ),
            part(
              shade,
              [
                [0.119, 0.11, 0.112, -0.014],
                [0.174, 0.116, 0.127, 4e-3],
                [0.203, 0.117, 0.132, 5e-3],
              ],
              16,
            ),
            part(
              coat,
              [
                [0.168, 0.117, 0.126, 2e-3],
                [0.196, 0.125, 0.137, 0],
                [0.282, 0.107, 0.126, 0, ank],
                [0.39, 0.106, 0.118, 0, ank, 0.018],
                [0.458, 0.116, 0.129, 0, ank, 0.025],
              ],
              15,
              0.883,
            ),
            part(
              "#566978",
              [
                [0.424, 0.113, 0.132, 0, ank, 0.023],
                [0.443, 0.12, 0.137, 0, ank, 0.023],
                [0.458, 0.118, 0.131, 1e-3, ank, 0.025],
              ],
              15,
              0.869,
            ),
            part(
              "#bbc7cc",
              [
                [0.444, 0.12, 0.137, 1e-3, ank, 0.024],
                [0.466, 0.12, 0.133, 1e-3, ank, 0.022],
                [0.478, 0.114, 0.129, 0, ank, 0.023],
              ],
              15,
              0.877,
            ),
            orb2("#65798a", ank, 0.368, -0.112, 0.063, 0.074, 0.018, [0.11, 0, s * 0.09], 12))
          : (part("#603335", [
              [0.361, 0.046, 0.053, 6e-3, ank],
              [0.564, 0.051, 0.056, 0, ank],
              [0.681, 0.058, 0.063, 3e-3, k],
              [0.787, 0.053, 0.063, 2e-3, k * 0.926],
            ]),
            part(
              "#953d32",
              [
                [0, 0.099, 0.142, -0.049],
                [0.014, 0.103, 0.144, -0.049],
                [0.031, 0.104, 0.143, -0.049],
              ],
              16,
              0.77,
            ),
            part(
              "#f65b40",
              [
                [0.03, 0.104, 0.143, -0.049],
                [0.065, 0.107, 0.143, -0.046],
                [0.092, 0.092, 0.128, -0.041],
                [0.11, 0.081, 0.096, -0.014],
                [0.133, 0.079, 0.083, -2e-3],
              ],
              16,
              0.841,
            ),
            part(
              "#facdb0",
              [
                [0.029, 0.105, 0.145, -0.048],
                [0.04, 0.106, 0.146, -0.047],
                [0.046, 0.106, 0.145, -0.047],
              ],
              15,
              0.77,
            ),
            part(
              "#fff5e1",
              [
                [0.108, 0.08, 0.088, -5e-3],
                [0.127, 0.096, 0.104, -2e-3],
                [0.163, 0.099, 0.106, 5e-3],
                [0.234, 0.085, 0.091, 6e-3, ank],
                [0.403, 0.068, 0.074, 2e-3, ank],
                [0.503, 0.057, 0.066, 1e-3, ank, 0.016],
                [0.528, 0.058, 0.068, 0, ank, 0.022],
              ],
              16,
              0.874,
            ),
            part(
              "#e2bea0",
              [
                [0.104, 0.085, 0.094, -5e-3],
                [0.123, 0.098, 0.107, -2e-3],
                [0.136, 0.099, 0.108, -2e-3],
              ],
              15,
            ),
            part(
              "#ef6843",
              [
                [0.494, 0.061, 0.069, 0, ank, 0.017],
                [0.51, 0.065, 0.073, 0, ank, 0.017],
                [0.53, 0.061, 0.072, 0, ank, 0.024],
              ],
              15,
            ),
            orb2("#ffbd52", foot, 0.131, -0.109, 0.021, 0.021, 8e-3, null, 9));
      }
      finish2();
    } else {
      const { orb: orb2, shell, finish: finish2 } = pen(root, "Boots_" + id);
      for (const s of [-1, 1]) {
        const fx2 = s * leg * (A2 ? 1.14 : B2 ? 1.244 : 1.304),
          kx = s * leg * (A2 ? 1.061 : 1.114),
          ank = A2 ? 0.112 : B2 ? 0.062 : C ? 0.059 : 0.054,
          w = A2 ? 0.165 : B2 ? 0.094 : C ? 0.089 : 0.082,
          d = A2 ? 0.212 : B2 ? 0.151 : C ? 0.14 : 0.137,
          shoe = A2 ? "#171d2b" : B2 ? "#14292c" : C ? "#3b3030" : "#a1ad93",
          upper = A2 ? 0.295 : B2 ? 0.502 : C ? 0.499 : 0.468;
        shell(
          suit,
          [
            [0.115, ank * 0.74, ank * 0.9, 0.018, fx2],
            [upper - 0.104, ank * 0.863, ank * 0.912, 0.01, kx],
            [upper + 0.044, ank * 0.958, ank * 1.036, -4e-3, kx],
            [hip - 0.109, ank * 1.278, ank * 1.371, 5e-3, s * leg * 0.858],
            [hip - 5e-3, ank * 1.189, ank * 1.299, 6e-3, s * leg * 0.789],
            [hip + 0.035, ank * 0.761, ank * 0.778, 0.013, s * leg * 0.76],
          ],
          15,
        );
        const sole = A2 ? 0.039 : 0.024;
        shell(
          "#141923",
          [
            [0, w * 0.964, d * 0.96, -d * 0.347, fx2],
            [9e-3, w * 1.024, d * 1.03, -d * 0.347, fx2],
            [sole, w * 1.024, d * 1.024, -d * 0.347, fx2],
          ],
          16,
          0.756,
        );
        const hh = A2 ? 0.167 : B2 ? 0.123 : C ? 0.127 : 0.113;
        if (
          (shell(
            shoe,
            [
              [sole * 0.809, w, d, -d * 0.347, fx2],
              [hh * 0.46, w * 1.01, d, -d * 0.347, fx2],
              [hh * 0.73, w * 0.894, d * 0.901, -d * 0.334, fx2],
              [hh * 0.901, w * 0.735, d * 0.711, -d * 0.157, fx2],
              [hh, w * 0.64, d * 0.576, -1e-3, fx2],
            ],
            16,
            0.824,
          ),
          A2)
        )
          (shell(
            shade,
            [
              [0.101, 0.112, 0.134, 0, fx2],
              [0.127, 0.117, 0.136, 2e-3, fx2],
              [0.151, 0.122, 0.137, 4e-3, fx2],
            ],
            14,
            0.86,
          ),
            shell(
              coat,
              [
                [0.137, 0.117, 0.14, 2e-3, fx2],
                [0.181, 0.125, 0.145, 4e-3, fx2],
                [0.227, 0.116, 0.132, 5e-3, kx],
                [0.295, 0.133, 0.159, 6e-3, kx, 0.014],
                [0.318, 0.136, 0.162, 2e-3, kx, 0.014],
              ],
              15,
              0.884,
            ),
            shell(
              "#d9d9d0",
              [
                [0.283, 0.134, 0.159, 4e-3, kx, 0.019],
                [0.299, 0.141, 0.166, 4e-3, kx, 0.017],
                [0.311, 0.141, 0.164, 4e-3, kx, 0.014],
              ],
              15,
            ));
        else if (B2)
          (shell(
            trim,
            [
              [0.071, 0.062, 0.073, 2e-3, fx2],
              [0.119, 0.078, 0.088, 2e-3, fx2],
              [0.165, 0.073, 0.084, 2e-3, fx2],
            ],
            13,
          ),
            shell(
              shade,
              [
                [0.139, 0.098, 0.111, 2e-3, fx2],
                [0.166, 0.114, 0.132, 3e-3, fx2],
                [0.2, 0.112, 0.13, 6e-3, fx2],
              ],
              14,
            ),
            shell(
              coat,
              [
                [0.17, 0.116, 0.134, 5e-3, fx2],
                [0.22, 0.118, 0.131, 6e-3, fx2],
                [0.322, 0.103, 0.12, 4e-3, fx2 * 0.97],
                [0.449, 0.083, 0.101, 3e-3, kx],
                [upper - 0.012, 0.072, 0.084, 0, kx],
                [upper, 0.065, 0.081, 0, kx],
              ],
              14,
              0.875,
            ),
            shell(
              "#eab646",
              [
                [upper - 4e-3, 0.07, 0.081, 3e-3, kx],
                [upper + 0.014, 0.072, 0.082, 3e-3, kx],
                [upper + 0.024, 0.067, 0.078, 3e-3, kx],
              ],
              13,
            ));
        else {
          const rim2 = C ? "#ead39c" : "#d6dabc";
          (shell(
            edge,
            [
              [0.087, 0.054, 0.067, 6e-3, fx2],
              [0.145, 0.055, 0.063, 7e-3, fx2],
              [0.248, 0.049, 0.059, 6e-3, fx2],
            ],
            13,
          ),
            shell(
              coat,
              [
                [0.144, 0.057, 0.076, 9e-3, fx2],
                [0.175, 0.064, 0.079, 9e-3, fx2],
                [0.322, 0.087, 0.098, 8e-3, kx + s * 0.01],
                [upper - 0.071, 0.099, 0.111, 3e-3, kx],
                [upper - 0.025, 0.099, 0.112, 2e-3, kx, C ? -0.027 : -0.012],
                [upper, 0.094, 0.104, 1e-3, kx, C ? -0.039 : -0.018],
              ],
              13,
              0.865,
            ),
            shell(
              rim2,
              [
                [upper - 0.038, 0.099, 0.113, 2e-3, kx, C ? -0.029 : -0.015],
                [upper - 0.02, 0.103, 0.115, 2e-3, kx, C ? -0.034 : -0.017],
                [upper + 2e-3, 0.097, 0.109, 1e-3, kx, C ? -0.039 : -0.019],
              ],
              13,
              0.862,
            ),
            D && orb2("#d8dcb5", fx2, 0.061, -0.125, 0.072, 0.039, 0.053, [-0.13, 0, 0], 11));
        }
      }
      finish2();
    }
    if (E || F) {
      const { orb: orb2, tube: tube2, shell, finish: finish2, put } = pen(spine, "Carapace_" + id),
        H2 = sh - hip,
        chest = (y) =>
          E || y <= 0.108 ? y : y >= 0.382 ? y - 0.382 + H2 : 0.108 + ((y - 0.108) * (H2 - 0.108)) / 0.274,
        core = (c, rows, n = 19, e = 0.9) =>
          shell(
            c,
            rows.map(([y, w, d, z = 0, l = 0, v = 0]) => [
              chest(y),
              E ? w : w * 0.923,
              E ? d : d * 0.952,
              z,
              0,
              l,
              E ? v : v * 0.71,
            ]),
            n,
            e,
          );
      if (E) {
        core("#303a47", [
          [-0.092, 0.132, 0.142],
          [-0.051, 0.224, 0.184],
          [0.026, 0.218, 0.181],
          [0.113, 0.179, 0.163],
          [0.239, 0.191, 0.176],
          [H2 - 0.061, 0.304, 0.214],
          [H2 + 0.018, 0.268, 0.186],
        ]);
        for (const s of [-1, 1])
          orb2("#293443", s * 0.148, 0.36, 0.193, 0.183, 0.343, 0.172, [0.238, -s * 0.29, -s * 0.144], 21);
        (core(
          shade,
          [
            [-0.086, 0.14, 0.145, -0.024, 0.04],
            [-0.047, 0.254, 0.196, -0.016, 0.035],
            [0.012, 0.286, 0.201, -0.017, 0.028],
            [0.078, 0.258, 0.192, -7e-3, 0.018],
            [0.097, 0.237, 0.187, -8e-3, 0.02],
          ],
          20,
          0.804,
        ),
          core(
            "#2f4051",
            [
              [0.097, 0.237, 0.187, -8e-3, 0.02],
              [0.105, 0.239, 0.191, -9e-3, 0.016],
              [0.13, 0.23, 0.19, -0.01, 9e-3],
            ],
            20,
            0.804,
          ),
          core(
            "#586e81",
            [
              [0.13, 0.23, 0.19, -0.01, 9e-3],
              [0.144, 0.221, 0.189, -9e-3, 8e-3],
              [0.182, 0.215, 0.184, -0.01, 9e-3],
              [0.242, 0.219, 0.187, -9e-3, 0.01],
              [0.317, 0.23, 0.196, -0.01, 0.01],
              [0.38, 0.247, 0.207, -0.01, 9e-3],
            ],
            24,
            0.931,
          ));
        const breast = [
            [0.348, 0.198, 0.174, -7e-3, 9e-3, 9e-3, 0, "#304050"],
            [0.344, 0.226, 0.197, -8e-3, 0.01, 9e-3, 1e-3, "#3c5062"],
            [0.348, 0.245, 0.21, -0.011, 0.011, 9e-3, 2e-3, "#405669"],
            [0.354, 0.253, 0.217, -0.012, 0.012, 9e-3, 3e-3, "#95abb9"],
            [0.359, 0.261, 0.221, -0.013, 0.012, 9e-3, 4e-3, "#b7c6d1"],
            [0.366, 0.274, 0.226, -0.014, 0.013, 0.01, 5e-3, "#8096a5"],
            [0.391, 0.302, 0.237, -0.016, 0.015, 0.013, 9e-3, "#74899c"],
            [0.442, 0.344, 0.251, -0.017, 0.014, 0.019, 0.013, "#8097ac"],
            [0.496, 0.371, 0.262, -0.017, 0.013, 0.026, 0.012, "#899fb3"],
            [0.551, 0.387, 0.263, -0.016, 9e-3, 0.04, 0.01, "#8ea5b7"],
            [0.59, 0.392, 0.255, -0.012, 6e-3, 0.053, 8e-3, "#95aebe"],
            [0.599, 0.39, 0.25, -0.012, 4e-3, 0.053, 7e-3, "#afc4d0"],
            [0.612, 0.382, 0.239, -0.013, 4e-3, 0.055, 6e-3, "#a8becb"],
            [0.645, 0.331, 0.208, -0.012, 5e-3, 0.053, 4e-3, "#a0b8c7"],
            [0.671, 0.251, 0.18, -0.011, 5e-3, 0.05, 3e-3, "#98b0bf"],
            [0.684, 0.163, 0.151, -0.015, 2e-3, 0.042, 2e-3, "#a7bbc7"],
            [0.682, 0.137, 0.128, -0.016, 1e-3, 0.037, 1e-3, "#475969"],
          ],
          a = seg(16),
          arc = [0, 0.012, 0.026, ...Array.from({ length: a }, (_, i) => (PI2 * (i + 1)) / a)],
          angles = [
            ...arc,
            ...arc
              .slice(1, -1)
              .reverse()
              .map((t) => -t),
          ],
          N2 = angles.length,
          points = [],
          indices = [],
          tints = [];
        for (const [j, [y, w, d, z, l, v, r, c]] of breast.entries())
          for (const [i, t] of angles.entries()) {
            const u = sin2(t),
              q = cos2(t),
              f = max2(q, 0),
              ridge = pow2(f, 6) * max2(0, 1 - abs2(u) * 1.9),
              x = w * u,
              drop = l * q + v * f * max2(0, 1 - abs2(u) * 1.26);
            points.push(x, y - drop, z - d * q - r * ridge);
            const shine = i === 0 ? 1.17 : i === 1 || i === N2 - 1 ? 1.055 : 1,
              tint = rgb(c),
              lit = shine * (0.932 + 0.068 * f);
            if ((tints.push(tint.r * lit, tint.g * lit, tint.b * lit), j)) {
              const p = (j - 1) * N2 + i,
                b = (j - 1) * N2 + ((i + 1) % N2);
              indices.push(p, p + N2, b, b, p + N2, b + N2);
            }
          }
        const last2 = (breast.length - 1) * N2;
        for (let i = 0; i < N2; i++) {
          const q = (i + 1) % N2;
          indices.push(last2 + i, i, last2 + q, last2 + q, i, q);
        }
        const g = new T2.BufferGeometry();
        (g.setAttribute("position", new T2.Float32BufferAttribute(points, 3)),
          g.setIndex(indices),
          g.computeVertexNormals(),
          put("#ffffff", g, 0, 0, 0, null, unit, tints),
          core(
            "#2a3949",
            [
              [0.646, 0.176, 0.148, -0.017, 0, 0.048],
              [0.68, 0.176, 0.148, -0.017, 0, 0.041],
              [0.694, 0.132, 0.124, -0.021, 0, 0.029],
            ],
            24,
          ),
          core(
            skin,
            [
              [H2 - 0.043, 0.12, 0.108, -0.014],
              [H2 + 0.079, 0.104, 0.102, -0.026],
              [hd - hip - 0.161, 0.099, 0.099, -0.042],
              [hd - hip - 0.101, 0.111, 0.118, -0.039],
            ],
            16,
          ));
      } else {
        core("#622d33", [
          [-0.099, 0.078, 0.075],
          [-0.054, 0.134, 0.111],
          [0.04, 0.109, 0.096],
          [0.159, 0.106, 0.098],
          [H2 - 0.022, 0.151, 0.107],
          [H2 + 0.018, 0.123, 0.095],
        ]);
        for (const s of [-1, 1])
          (orb2("#f15133", s * 0.071, 0.177, 0.103, 0.092, 0.145, 0.084, [0.22, -s * 0.139, -s * 0.122], 18),
            orb2("#ffbb65", s * 0.077, 0.187, 0.182, 0.027, 0.033, 9e-3, [0.17, -s * 0.12, 0], 11));
        (core(
          "#bd6325",
          [
            [-0.108, 0.186, 0.147, -1e-3, 8e-3],
            [-0.085, 0.191, 0.15, -1e-3, 6e-3],
            [0.013, 0.159, 0.125, 0],
          ],
          20,
        ),
          core(
            "#ffd445",
            [
              [-0.088, 0.195, 0.153, -4e-3, 9e-3],
              [-0.063, 0.192, 0.15, -3e-3, 0.011],
              [0.029, 0.161, 0.134, -1e-3, 8e-3],
              [0.089, 0.13, 0.115, -4e-3, 6e-3],
            ],
            24,
            0.902,
          ),
          core(
            "#ffeb80",
            [
              [-0.086, 0.195, 0.154, -4e-3, 8e-3],
              [-0.07, 0.195, 0.154, -4e-3, 9e-3],
              [-0.065, 0.193, 0.152, -4e-3, 8e-3],
            ],
            24,
          ),
          core(
            "#843a30",
            [
              [0.063, 0.14, 0.121, -6e-3],
              [0.078, 0.143, 0.122, -5e-3],
              [0.118, 0.126, 0.112, -8e-3],
              [0.143, 0.124, 0.113, -0.011],
            ],
            20,
          ),
          core(
            "#fff4d9",
            [
              [0.113, 0.129, 0.115, -0.012],
              [0.165, 0.128, 0.121, -9e-3],
              [0.246, 0.15, 0.141, -8e-3],
              [0.31, 0.165, 0.149, -0.014],
              [0.371, 0.163, 0.134, -0.016, 4e-3, 0.049],
            ],
            24,
          ),
          core(
            "#e34b35",
            [
              [0.371, 0.163, 0.134, -0.016, 4e-3, 0.049],
              [0.382, 0.167, 0.136, -0.017, 4e-3, 0.052],
              [0.415, 0.129, 0.116, -0.022, 2e-3, 0.036],
              [0.434, 0.084, 0.082, -0.026, 2e-3, 0.019],
            ],
            24,
          ),
          core(
            skin,
            [
              [0.381, 0.067, 0.066, -0.014],
              [0.436, 0.051, 0.053, -0.026],
              [hd - sh + 0.382 - 0.125, 0.055, 0.059, -0.037],
              [hd - sh + 0.382 - 0.091, 0.071, 0.066, -0.04],
            ],
            15,
          ),
          orb2("#cf4b2b", 0, 0.098, -0.124, 0.039, 0.033, 0.011, null, 12),
          orb2("#ffd776", 0, 0.1, -0.135, 0.025, 0.023, 8e-3, null, 11));
      }
      finish2();
    } else {
      const { orb: orb2, tube: tube2, shell, panel: panel2, finish: finish2 } = pen(spine, "Carapace_" + id),
        H2 = sh - hip,
        body = A2 ? 0.413 : B2 ? 0.187 : C ? 0.176 : 0.16,
        depth = A2 ? 0.327 : B2 ? 0.141 : C ? 0.135 : 0.124,
        loft2 = (c, lines, n = 16, e = 0.934) =>
          shell(
            c,
            lines.map(([y, w, d, z = 0, l = 0, v = 0]) => [y, body * w, depth * d, z, 0, l, v]),
            n,
            e,
          );
      loft2(
        suit,
        [
          [A2 ? -0.114 : -0.091, 0.447, 0.533],
          [-0.055, 0.806, 0.885],
          [-8e-3, 0.911, 0.969],
          [0.057, 0.783, 0.921],
          [0.119, 0.641, 0.737],
          [H2 - 0.068, 0.808, 0.842],
          [H2 + 0.018, 0.658, 0.757],
        ],
        17,
      );
      for (const s of [-1, 1]) {
        const ex2 = s * body * 0.438,
          bh = A2 ? 0.344 : H2 * 0.602,
          zBack = A2 ? 0.164 : depth * 0.809,
          y = H2 * 0.516;
        (orb2(suit, ex2, y, zBack, body * 0.595, bh * 1.084, depth * 0.748, [0.055, -s * 0.19, -s * 0.127], 16),
          orb2(
            A2 ? "#495e73" : B2 ? "#115840" : C ? "#85522e" : "#547a70",
            ex2,
            y,
            zBack + 0.029,
            body * 0.583,
            bh * 1.043,
            depth * 0.782,
            [0.046, -s * 0.188, -s * 0.127],
            18,
          ),
          A2 &&
            tube2(
              "#adc2c0",
              [
                [ex2 * 0.698, y - bh * 0.677, zBack + depth * 0.721],
                [ex2 * 1.048, y - bh * 0.11, zBack + depth * 0.914],
                [ex2 * 1.071, y + bh * 0.298, zBack + depth * 0.898],
                [ex2 * 0.964, y + bh * 0.759, zBack + depth * 0.65],
              ],
              8e-3,
              12,
            ));
      }
      const nr = A2 ? 0.124 : B2 ? 0.06 : C ? 0.063 : 0.06;
      if (
        (shell(
          skin,
          [
            [H2 - 0.047, nr * 1.32, nr * 1.36, -0.024],
            [H2 + 0.051, nr * 1.217, nr * 1.249, -0.022],
            [hd - hip - 0.208, nr, nr * 1.137, -0.032],
            [hd - hip - 0.084, nr * 1.08, nr * 1.21, -0.044],
          ],
          16,
        ),
        A2)
      )
        (loft2(
          "#e0dfcf",
          [
            [-0.077, 0.42, 0.541, -0.058, 0.045],
            [8e-3, 0.923, 0.966, -0.035, 0.041],
            [0.094, 1.008, 0.995, -0.043, 0.058],
          ],
          18,
        ),
          loft2(
            edge,
            [
              [0.051, 1.029, 1.052, -0.047, 0.039],
              [0.073, 1.072, 1.104, -0.041, 0.04],
              [0.106, 1.071, 1.088, -0.041, 0.026],
            ],
            21,
          ),
          loft2(
            coat,
            [
              [0.094, 1.036, 1.089, -0.043, 0.025],
              [0.152, 1.111, 1.17, -0.045, 0.034],
              [0.238, 1.135, 1.193, -0.053, 0.02],
              [0.347, 1.081, 1.15, -0.052],
              [0.431, 0.962, 1.044, -0.047],
            ],
            24,
          ),
          loft2(
            "#b3ada0",
            [
              [0.34, 1.082, 1.197, -0.048, 0.029],
              [0.361, 1.144, 1.239, -0.051, 0.027],
              [0.385, 1.137, 1.226, -0.054, 0.028],
            ],
            22,
          ),
          loft2(
            coat,
            [
              [0.366, 1.146, 1.242, -0.05, 0.026],
              [0.39, 1.153, 1.249, -0.05, 0.02],
              [0.47, 1.069, 1.167, -0.033, 6e-3],
              [0.569, 1.01, 1.054, -0.023, 3e-3, 0.06],
              [0.637, 0.877, 0.894, -0.021, 0, 0.117],
              [0.68, 0.7, 0.759, -0.023, 0, 0.092],
            ],
            28,
            0.917,
          ),
          loft2(
            "#283041",
            [
              [0.68, 0.7, 0.759, -0.023, 0, 0.092],
              [0.687, 0.677, 0.753, -0.024, 0, 0.091],
              [0.713, 0.496, 0.57, -0.025, 0, 0.028],
              [0.723, 0.409, 0.476, -0.028, 0, 0.01],
            ],
            28,
            0.917,
          ));
      else if (B2)
        (loft2(
          shade,
          [
            [-0.091, 0.362, 0.454, -0.026, 0.02],
            [-0.046, 0.839, 0.926, -0.013, 0.026],
            [0.013, 0.936, 1.036, -8e-3, 0.023],
            [0.06, 0.861, 0.923, -3e-3],
            [0.109, 0.614, 0.813],
          ],
          16,
        ),
          loft2(
            "#095336",
            [
              [0.065, 0.624, 0.811],
              [0.117, 0.622, 0.797],
              [0.201, 0.692, 0.854],
            ],
            16,
          ),
          loft2(
            coat,
            [
              [0.109, 0.587, 0.795, -0.01, 0.015],
              [0.161, 0.754, 0.996, -0.012, 0.026],
              [0.221, 0.933, 1.161, -0.02, 0.021],
              [0.276, 1.059, 1.271, -0.019, 0.014],
              [0.333, 1.083, 1.306, -0.016],
              [0.4, 1.02, 1.195, -0.013],
              [H2 + 0.039, 0.823, 1.009, -7e-3],
              [H2 + 0.066, 0.514, 0.723, -0.017],
            ],
            20,
          ),
          loft2(
            "#104836",
            [
              [H2 + 0.034, 0.546, 0.701, -0.019],
              [H2 + 0.067, 0.552, 0.734, -0.018],
              [H2 + 0.075, 0.477, 0.628, -0.023],
            ],
            16,
          ));
      else {
        loft2(
          C ? "#e0b56b" : "#cacfaa",
          [
            [-0.069, 0.45, 0.702, -0.016, 0.035],
            [-0.013, 0.941, 0.957, -0.013, 0.031],
            [0.04, 0.953, 1.044, -7e-3, 0.019],
            [0.059, 0.84, 0.92, -2e-3, 0.015],
          ],
          16,
          0.808,
        );
        const low = C ? 0.145 : 0.113;
        loft2(
          edge,
          [
            [low - 0.014, 0.677, 0.81, -0.011, 0.017],
            [low + 0.055, 0.722, 0.893, -0.014],
            [H2, 0.871, 0.919, -6e-3],
          ],
          16,
        );
        const count = C ? 1 : 2;
        for (let j = 0; j < count; j++) {
          const y = low + j * 0.071,
            r = (C ? 0.863 : 0.796) + j * 0.083;
          loft2(
            j === 0 && !C ? "#b9c5a3" : coat,
            [
              [y, r * 0.948, 0.937, -0.012, 0.018],
              [y + 0.014, r, 1.016, -0.014, 0.021],
              [y + 0.073, r * 1.031, 1.03, -0.01, 0.016],
              [y + 0.095, r * 1.026, 1.035, -9e-3, 0.017],
            ],
            16,
            0.873,
          );
        }
        const base = C ? 0.218 : 0.255;
        (loft2(
          shade,
          [
            [base - 7e-3, 0.934, 1.04, -0.012, 0.029],
            [base + 0.023, 0.972, 1.123, -0.012, 0.028],
          ],
          16,
        ),
          loft2(
            coat,
            [
              [base + 0.01, 0.957, 1.093, -0.013, 0.027],
              [base + 0.048, 1.016, 1.177, -0.02, 0.025],
              [H2 - 0.056, 1.147, 1.162, -0.021, 0.01],
              [H2 + 9e-3, 1.126, 1.022, -7e-3],
              [H2 + 0.035, 0.787, 0.936, -0.01],
              [H2 + 0.052, 0.547, 0.765, -0.019],
            ],
            18,
            0.817,
          ),
          loft2(
            C ? "#aa7e42" : "#8ba392",
            [
              [H2 + 6e-3, 0.584, 0.77, -0.02, 0.015],
              [H2 + 0.062, 0.612, 0.762, -0.02, 0.027],
              [H2 + 0.076, 0.549, 0.716, -0.022, 0.028],
            ],
            15,
          ));
        for (const s of [-1, 1])
          C
            ? tube2(
                "#f6cb78",
                [
                  [s * 0.19, H2 + 2e-3, -0.061],
                  [s * 0.148, H2 + 0.026, -0.106],
                  [s * 0.096, H2 + 0.043, -0.095],
                ],
                7e-3,
                6,
              )
            : orb2("#90a68e", s * 0.099, H2 + 0.041, -0.081, 0.036, 0.065, 0.037, [0.31, 0, s * 0.176], 11);
      }
      finish2();
    }
    for (const s of [-1, 1]) {
      const side2 = s > 0 ? "L" : "R",
        u = group2("Shoulder_" + side2, spine, s * sx, sh - hip, 0),
        f = group2("Elbow_" + side2, spine);
      if (E || F) {
        const r2 = E ? 0.085 : 0.045,
          glove = E ? "#6f422e" : "#fff4e2";
        {
          const { orb: orb2, shell, finish: finish2 } = pen(u, "UpperArm_" + side2);
          (shell(
            E ? "#ac7047" : "#e94c30",
            [
              [-upLen - 0.014, 0.82 * r2, 0.86 * r2],
              [-upLen + 0.043, 0.918 * r2, 0.933 * r2],
              [-upLen * 0.5, 1.125 * r2, 1.138 * r2],
              [-0.071, 1.11 * r2, 1.174 * r2],
              [0.026, 0.92 * r2, 0.915 * r2],
            ],
            14,
          ),
            orb2(E ? "#b77d4e" : "#bd3621", 0, -upLen, 0, 0.952 * r2, 0.963 * r2, 0.967 * r2, null, 10),
            orb2(E ? "#4f616d" : "#df432a", 0, -8e-3, 0, r2 * 1.32, r2 * 1.124, r2 * 1.308, null, 13),
            shell(
              E ? "#acbbc2" : "#ff6945",
              [
                [-0.94 * r2, 1.314 * r2, 1.364 * r2],
                [-0.7 * r2, 1.458 * r2, 1.51 * r2],
                [0.16 * r2, 1.442 * r2, 1.494 * r2],
                [0.815 * r2, 1.168 * r2, 1.241 * r2],
                [1.13 * r2, 0.768 * r2, 0.857 * r2],
                [1.208 * r2, 0.369 * r2, 0.547 * r2],
              ],
              14,
            ),
            shell(
              E ? "#526774" : "#fff0ce",
              [
                [-1.142 * r2, 1.262 * r2, 1.379 * r2],
                [-0.968 * r2, 1.41 * r2, 1.45 * r2],
                [-0.868 * r2, 1.419 * r2, 1.46 * r2],
              ],
              14,
            ),
            finish2());
        }
        {
          const { orb: orb2, shell, finish: finish2 } = pen(f, "Gauntlet_" + side2),
            y = -loLen,
            w = E ? 0.09 : 0.054;
          if (
            (shell(
              E ? "#688090" : "#ff5734",
              [
                [y + 0.026, w * 0.786, w * 0.84],
                [y + 0.054, w * 1.045, w * 1.08],
                [-0.132, w * 1.184, w * 1.223],
                [-0.075, w * 1.22, w * 1.238],
                [-0.036, w * 1.144, w * 1.136],
                [-0.012, w * 0.886, w * 0.929],
              ],
              14,
              0.826,
            ),
            shell(
              E ? "#b5c6cc" : "#ffaf5c",
              [
                [y + 0.022, w * 0.833, w * 0.88],
                [y + 0.031, w * 1.047, w * 1.055],
                [y + 0.052, w * 1.08, w * 1.102],
              ],
              14,
              0.861,
            ),
            shell(
              E ? "#475e6a" : "#ef4330",
              [
                [-0.088, w * 1.221, w * 1.255],
                [-0.066, w * 1.243, w * 1.259],
                [-0.052, w * 1.204, w * 1.233],
              ],
              14,
              0.841,
            ),
            orb2(glove, 0, y - 0.019, 0, w * 0.907, w * 1.11, w * 0.842, null, 12),
            E)
          )
            for (let j = -1; j <= 1; j++)
              orb2(
                "#76452e",
                w * j * 0.49,
                y - 0.091 + 0.011 * abs2(j),
                -0.019,
                w * 0.313,
                w * (1.04 - 0.12 * abs2(j)),
                w * 0.428,
                [0.18, 0, -j * 0.082],
                9,
              );
          else orb2("#fff7e2", 0, y - 0.053, -0.01, 0.047, 0.034, 0.038, [0.14, 0, s * 0.1], 10);
          (orb2(glove, s * w * 0.632, y - 0.045, -w * 0.458, w * 0.475, w * 0.78, w * 0.462, [0.14, 0, -s * 0.453], 10),
            finish2());
        }
        arms.push({ u, f, s });
        continue;
      }
      const r = A2 ? 0.088 : B2 ? 0.05 : C ? 0.049 : 0.047;
      {
        const { orb: orb2, shell, finish: finish2 } = pen(u, "UpperArm_" + side2);
        (shell(
          suit,
          [
            [-upLen - 0.018, r * 0.799, r * 0.798],
            [-upLen + 0.014, r * 0.902, r * 0.912],
            [-0.119, r * 1.028, r * 1.036],
            [-0.056, r * 1.054, r * 1.049],
            [0.018, r * 0.834, r * 0.841],
          ],
          11,
        ),
          orb2(edge, 0, -upLen, 0, r * 0.958, r * 0.955, r * 0.968, null, 10),
          orb2(A2 ? coat : suit, 0, -5e-3, 0, r * 1.26, r * 1.163, r * 1.25, null, 13),
          shell(
            A2 ? coat : B2 ? shade : C ? "#e0b867" : "#afbd9c",
            [
              [-r * 1.234, r * 1.218, r * 1.214],
              [-r * 1.112, r * 1.333, r * 1.342],
              [-r * 0.458, r * 1.382, r * 1.388],
              [r * 0.209, r * 1.304, r * 1.323],
              [r * 0.835, r * 0.998, r * 0.981],
              [r * 1.04, r * 0.704, r * 0.766],
            ],
            12,
          ),
          shell(
            A2 ? shade : B2 ? "#e4b752" : C ? "#775731" : edge,
            [
              [-r * 1.339, r * 1.232, r * 1.225],
              [-r * 1.19, r * 1.299, r * 1.302],
              [-r * 1.115, r * 1.323, r * 1.333],
            ],
            12,
          ),
          finish2());
      }
      {
        const { orb: orb2, shell, finish: finish2 } = pen(f, "Gauntlet_" + side2),
          y = -loLen,
          rw = r * (A2 ? 1.064 : B2 ? 1.298 : 1.254);
        (shell(
          coat,
          [
            [y + 0.038, rw * 0.851, rw * 0.896],
            [y + 0.059, rw * 1.041, rw * 1.066],
            [-0.127, rw * 1.21, rw * 1.223],
            [-0.063, rw * 1.254, rw * 1.251],
            [-0.036, rw * 1.191, rw * 1.161],
            [-0.013, rw * 0.827, rw * 0.806],
          ],
          13,
          0.881,
        ),
          shell(
            A2 ? shade : B2 ? trim : C ? "#976536" : "#91a78e",
            [
              [y + 0.011, rw * 0.95, rw * 0.967],
              [y + 0.026, rw * 1.028, rw * 1.036],
              [y + 0.058, rw * 1.079, rw * 1.107],
            ],
            13,
            0.881,
          ),
          orb2(suit, 0, y + 7e-3, 0, rw * 0.805, rw * 0.821, rw * 0.814, null, 9));
        const palm = A2 ? "#e29a3e" : B2 ? "#dcaa4a" : C ? "#51373a" : "#50413a";
        if ((orb2(palm, 0, y - rw * 0.498, 0, rw * 1.013, rw * 0.982, rw * 0.877, null, 12), detail > 0))
          for (let j = -1; j <= 1; j++)
            orb2(palm, j * rw * 0.521, y - rw * 0.88, -rw * 0.351, rw * 0.436, rw * 0.534, rw * 0.591, null, 8);
        (orb2(
          A2 ? "#f6b555" : palm,
          s * rw * 0.718,
          y - rw * 0.28,
          -rw * 0.474,
          rw * 0.508,
          rw * 0.689,
          rw * 0.467,
          [0.21, 0, -s * 0.34],
          9,
        ),
          finish2());
      }
      arms.push({ u, f, s });
    }
    const pole = V2(),
      target = V2(),
      elbow = V2();
    function reach({ u, f, s }, x, y, z) {
      target.set(s * x, y, z);
      const len = min2(upLen + loLen - 2e-3, max2(abs2(upLen - loLen) + 6e-3, target.length()));
      target.normalize();
      const a = (upLen * upLen - loLen * loLen + len * len) / (2 * len);
      (pole.set(s * (E ? 0.86 : 0.65), E ? -0.601 : -0.72, -0.14),
        pole.addScaledVector(target, -pole.dot(target)).normalize(),
        elbow
          .copy(target)
          .multiplyScalar(a)
          .addScaledVector(pole, sqrt2(max2(0, upLen * upLen - a * a))),
        f.position.copy(u.position).add(elbow),
        u.quaternion.setFromUnitVectors(down2, delta.copy(elbow).normalize()),
        f.quaternion.setFromUnitVectors(down2, delta.copy(target).multiplyScalar(len).sub(elbow).normalize()));
    }
    function pose(time = 0, motion = "rest", phase = 0, mirror2 = 1, power = 1, expression = null) {
      const t = time * (6.53 + 1.07 * cos2(phase * 7)) + phase,
        wave2 = sin2(t),
        peak = 0.5 - 0.5 * cos2(t),
        call = motion === "call",
        rest = motion === "rest",
        lean = (rest ? 0.023 : call ? 0.157 : 0.069) + power * (rest ? 0.012 : 0.045) * sin2(t + 0.6);
      if (
        (spine.rotation.set(
          -lean,
          0.04 * sin2(t * 0.58),
          power * (rest ? 0.024 : 0.05) * sin2(t * 0.64 + phase),
          "YXZ",
        ),
        neck.rotation.set(
          lean + 0.043 + (rest ? 0.03 : 0.072) * sin2(t + 0.38),
          0.183 * sin2(t * 0.43 + phase),
          -0.079 * sin2(t * 0.59),
          "YXZ",
        ),
        E || F)
      ) {
        const rhythm = 0.5 - 0.5 * cos2(t + (E ? 0.23 : -0.43)),
          tilt = rest ? 0.018 : E ? 0.118 + 0.052 * rhythm : 0.035 + 0.041 * wave2;
        (spine.rotation.set(
          -tilt,
          0.047 * sin2(0.61 * t),
          power * (rest ? 0.012 : E ? 0.035 : 0.073) * sin2(t * 0.69 + phase),
          "YXZ",
        ),
          neck.rotation.set(
            tilt + 0.034 + (rest ? 0.016 : E ? 0.027 : 0.061) * sin2(t + 0.57),
            0.13 * sin2(t * 0.45 + phase),
            E ? -0.041 * sin2(0.48 * t) : 0.102 * sin2(0.65 * t + 0.68),
            "YXZ",
          ));
      }
      const clamp2 = (v) => max2(0, min2(1, v)),
        breath = 0.5 - 0.5 * cos2(t + (E ? 0.321 : F ? -0.353 : A2 ? 0.49 : B2 ? 0.28 : C ? -0.45 : -0.17)),
        excitement = power * (0.83 + 0.17 * sin2(phase * 3.15 + 0.6)),
        voice = rest
          ? 0.055 + 0.044 * sin2(0.72 * t + phase)
          : clamp2(
              E
                ? 0.173 + 0.813 * breath * power
                : F
                  ? 0.22 + 0.797 * pow2(breath, 0.789) * power
                  : A2
                    ? 0.14 + 0.79 * breath * excitement
                    : B2
                      ? 0.217 + 0.904 * breath * excitement
                      : C
                        ? 0.112 + 0.866 * pow2(breath, 1.43) * excitement
                        : call
                          ? 0.436 + 0.552 * breath
                          : 0.136 + 0.782 * breath * excitement,
            ),
        expressionLevel = rest
          ? 0.067 + 0.051 * sin2(0.9 * t)
          : clamp2(0.13 + 0.86 * excitement * (0.5 - 0.5 * cos2(t + (C ? 0.65 : 0.21)))),
        twitch = cos2(time * (E ? 2.75 : F ? 3.61 : A2 ? 2.89 : B2 ? 3.37 : C ? 2.38 : 3.18) + phase * 4.24),
        laugh = !rest && ((B2 && sin2(phase * 4.75 + 0.28) > -0.36) || (F && sin2(phase * 4.75 + 0.28) > 0.173)),
        blink = max2(clamp2((twitch - 0.955) * 32), laugh ? clamp2((peak - 0.705) * 6.33) : 0),
        gaze = 0.45 * sin2(0.57 * t + phase) + 0.19 * sin2(t * 0.25),
        [jaw, raise, lids, shut, shift] = expression || [
          voice,
          expressionLevel,
          clamp2(voice * 0.74 + expressionLevel * 0.26),
          blink,
          gaze,
        ],
        weights = face.morphTargetInfluences;
      ((weights[0] = jaw),
        (weights[1] = raise),
        (weights[2] = lids * (1 - shut)),
        (weights[3] = shut),
        (weights[4] = shift * (1 - shut)));
      for (const arm of arms) {
        const s = arm.s,
          raised = motion === "both" || motion === "wave" || (motion === "punch" && s === mirror2);
        if (E && motion === "rally") {
          const near = 0.212 - 0.038 * peak;
          reach(arm, near - sx, 0.173 + 0.049 * peak + 0.017 * sin2(t + s * 0.31), -0.475 + 0.042 * peak);
        } else if (F && motion === "hop") {
          const pulse = 0.5 - 0.5 * cos2(t + 0.481 * s * mirror2);
          reach(arm, 0.084 + 0.064 * pulse, 0.216 + 0.22 * power * pulse, -0.233 + 0.128 * pulse);
        } else if (call)
          reach(
            arm,
            (A2 ? 0.2 : B2 ? 0.11 : C ? 0.134 : 0.116) - sx + 0.012 * sin2(t + s * 0.5),
            hd - sh - hy * 0.679 + 0.013 * wave2,
            A2 ? -0.445 : B2 ? -0.341 : -0.3,
          );
        else if (raised) {
          const hi = motion === "punch",
            amplitude = (A2 ? 0.404 : hi ? 0.315 : 0.252) * power,
            x =
              (E ? 0.052 : F ? 0.071 : A2 ? 0.083 : 0.125) +
              (motion === "wave" ? 0.128 : hi ? 0.046 : 0.073) * sin2(t * 0.82 + s * 0.7) * s,
            forward = E
              ? -0.268
              : F
                ? -0.217
                : B2
                  ? -0.302 + 0.015 * peak
                  : -0.132 - 0.17 * (1 - peak) - 0.027 * s * wave2;
          reach(arm, x, (hi ? 0.319 : 0.302) + amplitude * peak + 0.052 * sin2(t + s * 0.7), forward);
        } else
          !rest && motion === "clap"
            ? reach(arm, -sx + 0.113 + 0.167 * peak, 0.024 + 0.077 * wave2, -0.405 + 0.074 * peak)
            : reach(
                arm,
                A2 ? 0.082 : 0.062,
                -(upLen + loLen) * (0.893 + 0.029 * wave2),
                -0.112 - 0.042 * sin2(t + s * 0.5),
              );
      }
      root.updateMatrixWorld(!0);
    }
    return (pose(0, "rest", 0.55), { id, root, spine, neck, arms, pose, face });
  }
  const fract = (x) => x - Math.floor(x);
  function plan(rise = 1.26) {
    const seats = [];
    return (
      tiers.forEach((line, j) => {
        const scale = 21.2 / [...line].reduce((n, id) => n + widths[id], 0);
        let x = 10.6;
        [...line].forEach((id, i) => {
          const w = widths[id] * scale,
            v = seats.length,
            p = fract(sin2(136.081 * v + 8.02) * 8537),
            h = fract(sin2(4.735 * v + 0.105) * 8488),
            modes = {
              A: ["punch", "punch", "rest", "punch", "clap"],
              B: ["both", "wave", "both", "punch", "rest"],
              C: ["clap", "punch", "both", "rest", "wave"],
              D: ["call", "both", "call", "wave", "clap"],
              E: ["rally", "rally", "clap", "punch", "rest"],
              F: ["hop", "punch", "hop", "both", "clap"],
            },
            highlight =
              j === 0
                ? {
                    4: "clap",
                    5: "punch",
                    6: "wave",
                    7: "rally",
                    8: "hop",
                    9: "call",
                    10: "both",
                    11: "punch",
                    12: "both",
                    13: "hop",
                    14: "rally",
                  }[i]
                : j === 1 && i === 14
                  ? "hop"
                  : j === 1 && i === 15
                    ? "punch"
                    : null,
            px = x - w * 0.5,
            phase = TAU2 * p + 0.29 * j;
          (seats.push({
            id,
            row: j,
            column: i,
            x: px,
            y: j * rise,
            z: j * 1.23 + stagger[j][i] * 0.01,
            yaw: px * 0.028 + (h - 0.5) * 0.27,
            scale: (0.958 + 0.08 * h) * (1 - 0.016 * max2(0, j - 1)),
            phase,
            gesture: highlight || modes[id][Math.floor(h * 5)],
            mirror: (i + j) % 2 ? 1 : -1,
            power: 0.756 + 0.248 * p,
            bright: 0.93 + 0.133 * h,
          }),
            (x -= w));
        });
      }),
      seats
    );
  }
  function platform(seats, rise) {
    const root = group2("FiveTierPressBox"),
      { block, tube: tube2, finish: finish2 } = pen(root, "Risers", stone);
    for (let j = 0; j < 5; j++) {
      const y = j * rise,
        z = j * 1.23,
        d = z - 0.616;
      (block("#384155", 0, y - rise * 0.5 - 0.092, z, 24, rise, 1.224),
        block("#566379", 0, y - rise * 0.48 - 0.01, d - 7e-3, 23.98, rise * 0.744, 0.019));
      for (let n = -5; n <= 5; n++) {
        const x = n * 2.18;
        (block(n % 2 ? "#444f60" : "#485263", x, y - rise * 0.49 - 0.026, d - 0.018, 2.161, rise * 0.725, 0.012),
          block("#212c3e", x, y - 0.179, d - 0.034, 2.159, 0.059, 0.04));
        for (const side2 of [-1, 1])
          (block("#818994", x + side2 * 1.03, y - 0.29, d - 0.029, 0.028, 0.022, 9e-3),
            n % 2 === 0 &&
              block(j % 2 ? "#ab875c" : "#bda37d", x + side2 * 0.103, y - 0.323, d - 0.035, 0.16, 0.031, 0.01, [
                0,
                0,
                -side2 * 0.52,
              ]));
      }
      (block("#182439", 0, y - rise + 0.039, d - 0.025, 23.94, 0.114, 0.034),
        block("#9c7c59", 0, y - 0.114, z, 24.045, 0.073, 1.302),
        block("#eac38d", 0, y - 0.098, d - 0.049, 24.025, 0.031, 0.034),
        block("#dedbd0", 0, y - 0.044, z, 24.065, 0.088, 1.318),
        block("#fff2ce", 0, y - 0.012, d - 0.04, 24.04, 0.025, 0.032),
        block("#a4907b", 0, y + 1e-3, d + 0.083, 24.01, 2e-3, 0.012));
      for (const s of [-1, 1]) {
        const x = s * 11.41;
        (block("#692037", x, y + 0.013, z, 1.094, 0.024, 1.193),
          block("#e9b060", x - s * 0.488, y + 0.027, z, 0.036, 0.011, 1.19),
          block("#283045", s * 12, y + 0.075, z, 0.125, 0.19, 1.234),
          tube2(
            "#f2ad52",
            [
              [s * 11.9, y + 0.2, z - 0.54],
              [s * 11.9, y + 1.19, z + 0.08],
              [s * 11.9, y + rise + 0.19, z + 0.69],
            ],
            0.041,
          ));
      }
    }
    (block("#263452", 0, 4 * rise + 0.328, 5.664, 24.2, 1.09, 0.17),
      block("#b6814a", 0, 4 * rise + 0.916, 5.662, 24.2, 0.085, 0.22),
      finish2());
    const ps = [],
      cs = [],
      is = [];
    function shade(x, y, z, w, h, alpha) {
      const base = ps.length / 3,
        k = 14;
      for (const [q, a] of [
        [0, alpha],
        [0.48, alpha * 0.59],
        [1, 0],
      ])
        for (let i = 0; i < k; i++) {
          const t = (TAU2 * i) / k;
          (ps.push(x + q * w * cos2(t), y, z + q * h * sin2(t)), cs.push(0.02, 0.017, 0.044, a));
        }
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < k; i++) {
          const b = base + j * k + i,
            c = base + j * k + ((i + 1) % k);
          is.push(b, c, b + k, c, c + k, b + k);
        }
    }
    for (const seat of seats) {
      const { x, y, z, id } = seat,
        r = id === "A" ? 0.48 : id === "E" ? 0.405 : id === "F" ? 0.284 : 0.344;
      shade(x + 0.047, y + 4e-3, z + 0.027, r * 1.49, 0.434, 0.64);
      for (const s of [-1, 1]) shade(x + s * info[id][9] * 1.13, y + 6e-3, z - 0.054, r * 0.57, 0.277, 0.73);
    }
    const g = new T2.BufferGeometry();
    (g.setIndex(is),
      g.setAttribute("position", new T2.Float32BufferAttribute(ps, 3)),
      g.setAttribute("color", new T2.Float32BufferAttribute(cs, 4)));
    const mat = new T2.MeshBasicMaterial({
        vertexColors: !0,
        transparent: !0,
        depthWrite: !1,
        side: T2.DoubleSide,
        forceSinglePass: !0,
      }),
      shadow2 = new T2.Mesh(g, mat);
    return ((shadow2.name = "Boot shadows"), root.add(shadow2), root);
  }
  function stand(rise = 1.26) {
    const seats = plan(rise),
      root = platform(seats, rise),
      families = [];
    for (const id of "ABCDEF") {
      const puppet = model(id),
        rows = seats.filter((x) => x.id === id),
        parts2 = [];
      (puppet.root.traverse((piece) => {
        if (!piece.isMesh) return;
        const batch = new T2.InstancedMesh(piece.geometry, piece.material, rows.length);
        ((batch.name = id + "_" + piece.name),
          batch.instanceMatrix.setUsage(T2.DynamicDrawUsage),
          (batch.boundingSphere = new T2.Sphere(V2(0, 2 * rise + 1, 2.46), 13.7)));
        for (let k = 0; k < rows.length; k++) {
          const t = rows[k].bright;
          batch.setColorAt(k, new T2.Color(t, 1 + (t - 1) * 0.75, 1 + (t - 1) * 0.48));
        }
        (root.add(batch), parts2.push({ batch, piece }));
      }),
        families.push({ rows, parts: parts2, puppet }));
    }
    function update2(t) {
      for (const { puppet, rows, parts: parts2 } of families) {
        for (let i = 0; i < rows.length; i++) {
          const a = rows[i];
          (puppet.root.position.set(a.x, a.y, a.z),
            (puppet.root.rotation.y = a.yaw),
            puppet.root.scale.setScalar(a.scale),
            puppet.pose(t, a.gesture, a.phase, a.mirror, a.power));
          for (const { batch, piece } of parts2)
            (batch.setMatrixAt(i, piece.matrixWorld), piece.morphTargetInfluences && batch.setMorphAt(i, piece));
        }
        for (const { batch } of parts2)
          ((batch.instanceMatrix.needsUpdate = !0), batch.morphTexture && (batch.morphTexture.needsUpdate = !0));
      }
    }
    return (update2(0), { root, update: update2, seats, rise });
  }
  return { model, plan, stand, platform, info };
}
const broadcastBox = (() => {
  const root = group(scene);
  root.visible = !1;
  let beetles = null;
  function prepare() {
    beetles ||
      ((beetles = beetleWorkshop(T, mobileRender ? 0 : 1).stand()),
      (beetles.root.position.y = -0.49),
      root.add(beetles.root));
  }
  function update2(active, t) {
    if (((root.visible = !!active), !active)) return;
    prepare();
    const r = R + (isCrown() ? -3 : isPetal() ? -2.35 : 1.45);
    (root.position.set(0, isPetal() ? 10.75 : isCrown() ? 10.62 : isBowl() ? 5.64 : 2.91, r),
      beetles.update(t - 5.033333333333333));
  }
  function cameraShot(s) {
    const y = root.position.y,
      z = root.position.z;
    return (
      goal.set(mix(-6.35, 2.06, s), y + mix(1.02, 2.36, s), z - mix(8.25, 10.76, s)),
      watch.set(mix(-2.73, 1.92, s), y + 1.47 + 0.52 * s, z + 0.13),
      { fov: 34.6 + 4 * s, ox: 0, oy: 0 }
    );
  }
  return {
    root,
    prepare,
    update: update2,
    cameraShot,
    get beetles() {
      return beetles;
    },
  };
})();
function bayNoise(seed2) {
  return () => ((seed2 = (Math.imul(1664525, seed2) + 1013904223) >>> 0), seed2 / 4294967296);
}
function treadFinish() {
  const rng = bayNoise(2071),
    coat = cv(1024, 512),
    metal = cv(1024, 512),
    normal = cv(1024, 512),
    a = coat.createImageData(1024, 512),
    b = metal.createImageData(1024, 512),
    c = normal.createImageData(1024, 512),
    zmap = new Float32Array(1024 * 512),
    bell = (q) => Math.exp(-q * q);
  for (let j = 0; j < 512; j++) {
    const mm = (1 - (j + 0.5) / 512) * 1.754 * 1.08,
      band2 = bell((mm - 0.93) / 0.245),
      line = rng() - 0.5,
      teeth = pow(0.5 + 0.5 * cos(mm * 119), 6);
    for (let i = 0; i < 1024; i++) {
      const n = j * 1024 + i,
        p = 4 * n,
        section = abs((i % 256) - 127.5) / 128,
        rim2 = smooth(0.861, 0.998, section),
        x = (i / 1024) * 6.0696,
        y = mm,
        wear = band2 * (0.72 + 0.18 * sin(x * 6.21 + y * 2.73) + 0.1 * sin(x * 14.49 - y * 4.5)),
        row = floor(y * 11),
        u = ((x * 6.42 + row * 0.5) % 1) - 0.5,
        v = y * 11 - row - 0.5,
        stamp =
          (1 - smooth(0.12, 0.27, abs(v + u * (row % 2 ? 0.74 : -0.74)) + 0.37 * abs(u))) *
          (1 - 0.83 * band2) *
          smooth(0.036, 0.147, mm) *
          (1 - smooth(0.83, 0.936, section)),
        grain = rng() - 0.5,
        brush = 17 * line + 16 * grain,
        dirt = bell((mm - 0.06) / 0.063) + 0.69 * bell((mm - 1.764) / 0.072),
        light2 =
          208 +
          brush +
          stamp * 32 -
          43 * wear -
          24 * teeth * band2 -
          33 * rim2 -
          24 * dirt +
          6 * cos(x * 5.3 + y * 2.5);
      ((zmap[n] = 0.26 * stamp + 0.044 * grain + 0.029 * line - 0.033 * teeth * band2),
        (a.data[p] = light2 - 5),
        (a.data[p + 1] = light2 - 2),
        (a.data[p + 2] = light2 + 2),
        (a.data[p + 3] = 255),
        (b.data[p] = 255),
        (b.data[p + 1] = 211 + brush * 0.82 - 74 * wear + 14 * teeth + 13 * rim2 + 13 * dirt),
        (b.data[p + 2] = 231 - 39 * rim2 - 23 * dirt),
        (b.data[p + 3] = 255));
    }
  }
  for (let j = 0; j < 512; j++)
    for (let i = 0; i < 1024; i++) {
      const n = j * 1024 + i,
        p = n * 4;
      ((c.data[p] = 128 + (zmap[j * 1024 + ((i + 1024 - 1) % 1024)] - zmap[j * 1024 + ((i + 1) % 1024)]) * 182),
        (c.data[p + 1] = 128 + (zmap[(n + 1024) % zmap.length] - zmap[(n + zmap.length - 1024) % zmap.length]) * 135),
        (c.data[p + 2] = 252),
        (c.data[p + 3] = 255));
    }
  (coat.putImageData(a, 0, 0), metal.putImageData(b, 0, 0), normal.putImageData(c, 0, 0));
  for (let n = 0; n < 1850; n++) {
    const x = rng() * 1024,
      y = rng() * 512;
    ((coat.fillStyle = n % 3 ? "rgba(13,21,33,.15)" : "rgba(255,255,250,.39)"),
      coat.fillRect(x, y, 3 + 83 * pow(rng(), 4), 0.42 + rng() * 0.92));
  }
  const surface = tex(metal, !1);
  return { map: tex(coat), normalMap: tex(normal, !1), roughnessMap: surface, metalnessMap: surface };
}
function finishLiftMetal(rig) {
  const deck2 = treadFinish();
  rig.traverse((o) => {
    if (!o.isMesh || o.material.emissive.getHex()) return;
    const m = o.material,
      plate = m.name === "TreadSteel";
    if (m.name === "RailGlass") return;
    const g = o.geometry,
      { position: p, normal: n } = g.attributes;
    if (!g.attributes.uv) {
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          dx = abs(n.getX(i)),
          dy = abs(n.getY(i)),
          dz = abs(n.getZ(i));
        ((uv[2 * i] = plate ? (x + 4.2105 * 1.08) / 6.0696 : (dx > dy && dx > dz ? z : x) * 0.31),
          (uv[2 * i + 1] = plate ? abs(z) / (1.754 * 1.08) : (dy > dx && dy > dz ? z : y) * 0.38));
      }
      g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    }
    const maps2 = plate ? deck2 : steelMap;
    ((m.map = maps2.map),
      (m.roughnessMap = maps2.roughnessMap),
      (m.normalMap = maps2.normalMap),
      plate && (m.metalnessMap = deck2.metalnessMap),
      m.normalScale.setScalar(plate ? 0.84 : m.name === "DarkSlats" ? 0.71 : 0.43),
      plate || (m.roughness = min(0.77, m.roughness * 1.29 + 0.06)));
  });
}
function liftEnamel(id, kind, reverse = !1) {
  const shaft = kind === "shaft",
    end = kind === "lift",
    back = kind === "bridge",
    w = shaft ? 576 : back ? 1280 : 928,
    h = shaft ? 360 : end ? 352 : 288,
    g = cv(w, h),
    rand = bayNoise(7919 + id * 13 + w),
    accent = id ? "#66e2fc" : "#ffad52",
    ink2 = "#e9ebdf",
    dark = "#101823";
  function rect(x, y, a, b, c) {
    ((g.fillStyle = c), g.fillRect(x, y, a, b));
  }
  function line(x, y, x2, y2, c, weight = 1) {
    ((g.strokeStyle = c), (g.lineWidth = weight), g.beginPath(), g.moveTo(x, y), g.lineTo(x2, y2), g.stroke());
  }
  function word(text2, x, y, font, c = ink2) {
    ((g.fillStyle = c), (g.textAlign = "center"), (g.font = font), g.fillText(text2, x, y));
  }
  const num = "0" + (id + 1),
    wash = g.createLinearGradient(0, 0, 0, h);
  if (
    (wash.addColorStop(0, "#0b1118"),
    wash.addColorStop(0.18, "#364253"),
    wash.addColorStop(0.54, "#1b2735"),
    wash.addColorStop(1, "#101924"),
    rect(0, 0, w, h, dark),
    rect(5, 6, w - 10, h - 12, "#697682"),
    rect(8, 10, w - 16, h - 19, wash),
    rect(21, 22, w - 42, 5, accent),
    shaft)
  )
    (word(num, w * 0.49, 237, "italic 900 251px Arial"),
      rect(63, 257, w - 126, 3, "#98a7ab"),
      word("升 降 井     /     S H A F T", w * 0.5, 310, '900 37px "Microsoft YaHei",sans-serif', accent));
  else {
    const edge = end ? 327 : back ? 297 : 256;
    (rect(38, 40, edge - 38, h - 80, id ? "#085275" : "#9e3119"),
      rect(38, 40, 9, h - 80, accent),
      word(num, (38 + edge) * 0.5, h * 0.728, "italic 900 " + (end ? 222 : back ? 190 : 161) + "px Arial"),
      rect(edge + 20, 45, 3, h - 90, "#889096"));
    const center = end ? 569 : back ? 675 : 506;
    (word(
      end ? "升 降 台" : "发 车 通 道",
      center,
      end ? 186 : 158,
      "900 " + (end ? 103 : back ? 108 : 83) + 'px "Microsoft YaHei",sans-serif',
    ),
      word(
        end ? "L I F T    /    B 0 1" : "L A U N C H    L A N E",
        center,
        end ? 259 : 211,
        "bold " + (end ? 34 : back ? 36 : 28) + "px Arial",
        accent,
      ));
    const bx = w - (end ? 101 : back ? 159 : 104),
      by = h * 0.475;
    (g.save(), g.translate(bx, by), end || back ? g.rotate(end ? -PI / 2 : PI / 2) : reverse && g.rotate(PI));
    for (const x of [-63, 3]) {
      ((g.fillStyle = accent), g.beginPath());
      for (const [a, b] of [
        [0, -60],
        [34, -60],
        [78, 0],
        [34, 60],
        [0, 60],
        [42, 0],
      ])
        g.lineTo(x + a, b);
      (g.closePath(), g.fill());
    }
    (g.restore(), rect(edge + 41, h - 42, w - edge - 97, 3, "#82919c"));
  }
  for (let i = 0; i < 3600; i++) {
    const x = rand() * w,
      y = rand() * h;
    rect(x, y, 0.5 + rand() * 22, 0.35 + rand() * 0.8, i % 4 ? "rgba(3,8,11,.077)" : "rgba(234,247,255,.081)");
  }
  for (let i = 0; i < 86; i++) {
    const x = rand() * w,
      y = i % 2 ? 14 + rand() * 14 : h - 24 + rand() * 13;
    rect(x, y, 1 + rand() * 8, 1 + rand() * 4, i % 3 ? "#7c8586" : dark);
  }
  for (const x of [23, w - 23])
    for (const y of [23, h - 23]) {
      for (const [d, r, c] of [
        [2, 12, "#0b1218"],
        [0, 8, "#a3a8aa"],
        [-2, 6, "#586672"],
      ])
        (g.beginPath(), g.arc(x, y + d, r, 0, TAU), (g.fillStyle = c), g.fill());
      line(x - 5, y - 4, x + 5, y + 4, dark, 3);
    }
  const map = tex(g);
  return std(11252668, 0.29, 0.67, {
    map,
    emissive: 16777215,
    emissiveMap: map,
    emissiveIntensity: shaft ? 0.42 : 0.55,
  });
}
function fitBayPanels(node, id) {
  const sides = new T.PlaneGeometry(2.119, 0.718);
  for (const s of [-1, 1]) {
    const material = liftEnamel(id, "side", s > 0);
    for (const k of [1, 3, 5, 7]) {
      const sign = mesh(node, sides, material, -3.82 - 2.79 * k, 2.34, s * 3.104);
      s > 0 && (sign.rotation.y = PI);
    }
  }
  const bridge = mesh(node, new T.PlaneGeometry(3.746, 0.864), liftEnamel(id, "bridge"), -20.767, 3.887, 0);
  bridge.rotation.y = PI / 2;
  const gate = mesh(node, new T.PlaneGeometry(3.088, 1.257), liftEnamel(id, "lift"), 5.904, 2.935, 0);
  ((gate.rotation.y = -PI / 2),
    merge(node),
    node.traverse((o) => {
      o.castShadow = o.receiveShadow = !1;
    }));
}
function wheelFire(actor, id, motion) {
  const { start, runTime, turnAt, turnEnd } = motion,
    capacity = 192,
    material = new T.ShaderMaterial({
      ...blend,
      vertexShader: `
      varying vec2 shape; varying vec3 heat;
      void main(){
        vec3 origin=instanceMatrix[3].xyz;
        vec3 tail=instanceMatrix[0].xyz;
        vec4 data=instanceMatrix[1];
        vec4 p=modelViewMatrix*vec4(origin,1.);
        vec3 velocity=mat3(modelViewMatrix)*tail;
        vec2 d=velocity.xy-velocity.z*p.xy/min(p.z,-.12);
        vec2 side=vec2(-d.y,d.x)/max(.00001,length(d));
        shape=uv*2.-1.;heat=data.yzw;
        if(data.w>.5){
          // 金属面上的接触光是顺着轨道的扁椭圆，受深度遮挡。
          p+=modelViewMatrix*vec4(shape.x*data.x,0.,shape.y*data.x*.69,0.);
        }else{
          p.xyz+=velocity*(uv.x-1.);
          p.xy+=side*data.x*shape.y*(.33+.67*uv.x);
        }
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 shape; varying vec3 heat;
      void main(){
        float v=abs(shape.y);
        float r=dot(shape,shape);
        float edge=1.-smoothstep(.68,1.,abs(shape.x));
        float t=clamp(heat.y,0.,1.);
        vec3 colour=mix(vec3(1.,.105,.008),vec3(1.,.49,.116),t);
        float k=(.24+.76*(shape.x*.5+.5))*edge;
        vec3 streak=colour*pow(1.-v,2.)*1.5+vec3(1.,.77,.38)*t*t*(1.-smoothstep(.0,.32,v))*2.5;
        vec3 outCol=heat.z>.5 ? colour*3.2*exp(-4.8*r)*max(0.,1.-r) : streak*k;
        gl_FragColor=vec4(outCol*heat.x,1.);
      }`,
    }),
    group2 = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, capacity);
  ((group2.name = "WheelContact"),
    actor.add(group2),
    (group2.count = 0),
    (group2.visible = !1),
    (group2.castShadow = group2.receiveShadow = group2.frustumCulled = !1),
    group2.instanceMatrix.setUsage(T.DynamicDrawUsage),
    (group2.renderOrder = 4));
  const events = [],
    matrix = group2.instanceMatrix.array,
    sample = liftFilm.path[0].slice(),
    travel = (t) => -start * pow(max(0, 1 - t / runTime), 1.53);
  let source = null;
  function schedule(wheels) {
    ((events.length = 0), (source = wheels));
    const noise = bayNoise(6823 + id * 331);
    function hit(w, t, weight, moving) {
      const side2 = Math.sign(w.x),
        count = Math.round(10 + 14 * weight),
        bits = [];
      for (let j = 0; j < count; j++) {
        const time = t + noise() * (moving ? 0.069 : 0.114);
        readLift(time, sample);
        const angle2 = PI * 0.5 * (1 - smooth(turnAt, turnEnd, time)) + sample[10 + 2 * id],
          c = cos(angle2),
          s = sin(angle2),
          edge = w.x + side2 * (0.14 + noise() * 0.105),
          x = travel(time) + c * edge + s * w.z,
          z = -s * edge + c * w.z,
          out = side2 * (2.64 + noise() * 6.73),
          along = (moving ? -1 : noise() < 0.37 ? 1 : -1) * (2.46 + noise() * 6.25),
          vx = out * c + along * s,
          vz = -out * s + along * c;
        bits.push({
          time,
          x,
          z,
          vx,
          vz,
          vy: 0.94 + noise() * 3.04,
          life: 0.172 + noise() * 0.184,
          shutter: 0.027 + noise() * 0.047,
          width: 0.012 + 0.017 * noise(),
          strength: weight * (0.77 + 1.17 * noise()),
        });
      }
      events.push({ t, bits, weight });
    }
    for (const w of wheels) {
      for (let j = 0; j < 12; j++) {
        const contact2 = (-4.2105 - 1.405 * j) * 1.08 - w.z;
        if (contact2 < -start || contact2 >= 0) continue;
        const t = runTime * (1 - pow(-contact2 / start, 1 / 1.53));
        t < 0.04 || hit(w, t, (j % 3 === 0 ? 0.66 : 0.32) * (w.z > 0 ? 1 : 0.91), !0);
      }
      const front2 = w.z > 0;
      for (const [time, power] of [
        [front2 ? 2.53 : 2.76, 0.51],
        [3.107, 0.78],
        [front2 ? 3.72 : 4.29, 0.51],
        [4.82, 0.67],
      ])
        hit(w, time + (w.x > 0 ? 0.042 : 0), power, time < 3);
      for (const [time, weight] of [
        [8.29, 0.58],
        [8.98, 0.39],
        [9.58, 0.68],
        [10.245, 0.57],
        [liftFilm.end - 0.037, 0.81],
      ])
        hit(w, time + id * liftFilm.delay + (front2 ? 0.035 : 0) + (w.x > 0 ? 0.039 : 0), weight, !1);
    }
    events.sort((a, b) => a.t - b.t);
  }
  function add(x, y, z, dx, dy, dz, width, glow2, temp2, reflect) {
    if (group2.count >= capacity) return;
    const n = group2.count++ * 16;
    ((matrix[n] = dx),
      (matrix[n + 1] = dy),
      (matrix[n + 2] = dz),
      (matrix[n + 4] = width),
      (matrix[n + 5] = glow2),
      (matrix[n + 6] = temp2),
      (matrix[n + 7] = reflect),
      (matrix[n + 12] = x),
      (matrix[n + 13] = y),
      (matrix[n + 14] = z));
  }
  function step(t, h, visible, vehicle = id) {
    if (((group2.count = 0), (group2.visible = !1), !visible || !models[vehicle])) return 0;
    const wheels = models[vehicle].wheels;
    wheels !== source && schedule(wheels);
    const light2 = config.flash ? 1 : 0.46;
    let pressure2 = 0;
    for (const event of events) {
      const age = t - event.t;
      if (age < 0) break;
      if (age > 0.49) continue;
      const hot = (1 - smooth(0.018, 0.18, age)) * event.weight;
      if (hot > 5e-3) {
        const born = event.bits[0];
        (add(born.x, h + 0.028, born.z, 0, 0, 0, 0.36 + hot * 0.33, hot * 0.76 * light2, 0.27, 1),
          (pressure2 = max(pressure2, hot)));
      }
      for (let i = 0; i < event.bits.length; i++) {
        if (quality < 2 && i % 3 === 2) continue;
        const b = event.bits[i],
          u = t - b.time;
        if (u < 0 || u > b.life) continue;
        const k = 1 - u / b.life,
          travelTime = u / (1 + u * 1.84);
        let py = 0.029 + b.vy * u - 11 * u * u,
          vy = b.vy - 22 * u;
        if (py < 0) {
          const after = u - (b.vy + sqrt(b.vy * b.vy + 1.276)) / 22;
          if (((py = 0.011 + b.vy * 0.34 * after - 11 * after * after), (vy = 0.34 * b.vy - 22 * after), py < 0))
            continue;
        }
        const s = min(u, b.shutter * (0.38 + 0.62 * k)) / (1 + u * 2.3);
        add(
          b.x + b.vx * travelTime,
          h + 0.023 + py,
          b.z + b.vz * travelTime,
          b.vx * s,
          min(py, vy * s),
          b.vz * s,
          b.width * (0.57 + 0.43 * k),
          b.strength * 5.35 * k * light2,
          k * k,
          0,
        );
      }
    }
    return (
      group2.count && ((group2.visible = !0), (group2.instanceMatrix.needsUpdate = !0)),
      config.flash ? pressure2 : 0
    );
  }
  return { group: group2, step };
}
function shaftStudio(layer) {
  const make = (colour, r) => {
      const p = new T.PointLight(colour, 0, r);
      return (p.layers.set(layer), scene.add(p), p);
    },
    strip = make(16773598, 11.6),
    bounce = make(16738332, 11.2),
    top = make(12311551, 12.4);
  return (t, id, x, h, angle2, shot, pressure2) => {
    const a = shot < 2,
      spin = shot >= 6,
      view = id ? -1 : 1,
      level = spin ? clamp((h + liftFilm.depth) / liftFilm.depth) : 0,
      crossing = a ? (x / 1.08 + 3.71) / 2.79 : spin ? (h + liftFilm.depth) / 3.19 : t - 3.33,
      beam = pow(0.5 + 0.5 * cos(TAU * crossing), 2),
      lightAngle = spin ? 1.38 + 0.7 * (t - 8.15) - 0.22 * angle2 : 1.72 * t,
      aperture = smooth(7.13, 8.46, t),
      shutter = 1 - 0.47 * smooth(3.16, 3.48, t) * (1 - smooth(3.54, 4.69, t)),
      daylight = spin ? 0.78 + 0.37 * level : 1,
      relay = relayDip(t, id),
      exposure = shutter * daylight * (1 - 0.13 * relay),
      trace = config.flash ? pow(0.5 + 0.5 * cos(TAU * (crossing + 0.28)), 6) : 0,
      set = (p, px, py, pz, v) => {
        (p.position.set(view * (x + px), h + py, view * (pz - GRID)), (p.intensity = v * exposure));
      };
    (strip.color.set(id ? 13822719 : 16772045),
      bounce.color.set(id ? 1756671 : 16737310),
      top.color.set(id ? 14805503 : 10473215),
      a
        ? (set(strip, 0.73 - 0.93 * sin(TAU * crossing), 4.34, 1.87, (18 + 49 * beam) * (1 - 0.47 * relay)),
          set(bounce, -1.42, 1.86, -2.92, (id ? 15 : 20) + 9 * (1 - beam) + 9 * pressure2),
          set(top, -3.17, 3.74, 0.09, 38 + 17 * trace))
        : (set(
            strip,
            4.16 * cos(lightAngle),
            3.17 + 1.04 * beam,
            4.16 * sin(lightAngle),
            (51 + 55 * beam) * (1 - 0.36 * relay),
          ),
          set(
            bounce,
            -4.38 * sin(lightAngle + 0.51),
            1.34 + level * 1.66,
            4.38 * cos(lightAngle + 0.51),
            49 + 37 * (1 - beam) + 12 * trace + 11 * pressure2,
          ),
          set(top, 0.82, 5.96 - 0.48 * level, -2.65, (47 + 58 * aperture + 27 * level) * (1 - 0.27 * relay))),
      (key.intensity = (1.14 + 0.4 * aperture + 0.16 * beam) * exposure),
      (fill.intensity = 0.43 + 0.19 * level),
      (rim.intensity = 1.33 + beam * 0.86 + 1.25 * level + 0.45 * trace),
      rim.color.set(id ? 8511487 : 16756837),
      (scene.environmentIntensity = (0.51 + 0.23 * level + 0.096 * beam) * (0.42 + 0.58 * exposure)));
  };
}
function shaftDaylight(parent, layer) {
  const root = group(parent),
    uniforms = { aperture: { value: 0 } },
    cap = mesh(
      root,
      new T.CircleGeometry(4.42, 64),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;void main(){
      float r=length(q);vec3 sky=mix(vec3(.32,.51,.98),vec3(1.18,1.29,1.44),1.-smoothstep(.06,.97,r));
      gl_FragColor=vec4(sky*(1.+2.31*exp(-8.*dot(q-vec2(.33,.25),q-vec2(.33,.25)))),1.);
    }`,
      }),
      0,
      0.79,
      0,
    );
  cap.rotation.x = PI / 2;
  const mist = mesh(
    root,
    new T.CylinderGeometry(4.19, 3.09, 12.1, 64, 1, !0),
    new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `varying vec3 pos;void main(){
      pos=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `uniform float aperture;varying vec3 pos;
    void main(){
      float top=smoothstep(-6.05,6.05,pos.y);
      float slit=1.-smoothstep(aperture*4.,aperture*4.+.68,abs(pos.x));
      float ray=pow(.5+.5*cos(8.*atan(pos.z,pos.x)+.06*pos.y),6.);
      gl_FragColor=vec4(vec3(.38,.68,1.)*(.035+.118*ray)*top*slit*aperture,1.);
    }`,
    }),
    0,
    -6.16,
    0,
  );
  for (const o of [cap, mist]) (o.layers.set(layer), (o.receiveShadow = o.castShadow = !1));
  return (
    (root.visible = !1),
    (visible, opening) => {
      ((root.visible = visible), (uniforms.aperture.value = opening));
    }
  );
}
function makeShaftBeacons(actor, id) {
  const root = group(actor),
    v = [],
    uv = [],
    tri = [],
    uniforms = {
      clock: { value: 0 },
      platform: { value: 0 },
      phase: { value: 0 },
      surge: { value: 0 },
      tone: { value: new T.Color(id ? 2284031 : 16739104) },
    };
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10 + 0.126,
      y0 = cos(a) < -0.72 ? -8.285 : -12.84,
      base = v.length / 3;
    for (const height of [y0, -1.38])
      for (const side2 of [-1, 1]) {
        const b = a + 0.064 * side2;
        (v.push(6.72 * cos(b), height, -6.72 * sin(b)), uv.push(side2, j));
      }
    tri.push(base, base + 2, base + 3, base, base + 3, base + 1);
  }
  const shader = new T.ShaderMaterial({
    ...blend,
    uniforms,
    vertexShader: `varying vec3 coord;
      void main(){coord=vec3(uv.x,position.y,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clock,platform,phase,surge;uniform vec3 tone;
      varying vec3 coord;
      void main(){
        float lens=abs(coord.x),cell=abs(fract(-coord.y*1.063)-.5);
        float arc=.5+.5*cos(phase*1.21+coord.z*1.256637-clock*2.52);
        float y=coord.y-platform-1.45;
        float wake=smoothstep(3.32,4.58,clock-.032*coord.z);
        float ripple=exp(-1.35*pow(abs(coord.y+13.0-9.2*fract((clock-3.33)*.55)),2.))*wake;
        float level=exp(-.24*y*y);
        float gear=pow(arc,4.)*level;
        level=level*(.2+.8*wake)+.49*ripple;
        float flash=surge*smoothstep(.38,.99,cos(coord.z*2.513+clock*3.5));
        level*=1.+flash*1.91;
        float frame=1.-smoothstep(.351,.445,cell);
        float line=(1.-smoothstep(.054,.115,lens))*frame;
        float halo=pow(1.-min(1.,lens),3.)*(.085+level*.53+.59*gear);
        vec3 hue=mix(tone,vec3(1.,.92,.81),gear*.52);
        gl_FragColor=vec4(hue*(halo+line*(.13+level*1.64+gear*3.9)),1.);
      }`,
  });
  mesh(root, geo(v, uv, tri), shader);
  const sign = liftEnamel(id, "shaft"),
    signs = group(root);
  for (let j = 0; j < 3; j++) {
    const a = ((j * 7 + 1) * TAU) / 20,
      o = mesh(signs, new T.PlaneGeometry(1.563, 0.973), sign, 6.637 * cos(a), -6.712, -6.637 * sin(a));
    o.rotation.y = a - PI / 2;
  }
  return (
    merge(signs),
    signs.traverse((o) => {
      o.castShadow = o.receiveShadow = !1;
    }),
    {
      root,
      step(t, h, spin) {
        ((uniforms.surge.value = relayDip(t - 0.1, id)),
          (uniforms.clock.value = t),
          (uniforms.platform.value = h),
          (uniforms.phase.value = spin));
      },
    }
  );
}
function relayDip(t, id) {
  if (!config.flash) return 0;
  const pulse = (at, w) => {
      const s = (t - at) / w;
      return Math.exp(-s * s);
    },
    a = t - id * liftFilm.delay,
    pass = (at, w) => {
      const s = (a - at) / w;
      return Math.exp(-s * s);
    };
  return min(
    1,
    pulse(0.49, 0.057) +
      pulse(0.683, 0.084) * 0.64 +
      pulse(1.93, 0.09) +
      pulse(2.112, 0.054) * 0.61 +
      pulse(3.235, 0.09) +
      pulse(3.61, 0.074) * 0.65 +
      pulse(4.791, 0.106) +
      pass(8.39, 0.113) +
      0.69 * pass(8.62, 0.067) +
      pass(9.51, 0.096) +
      pass(10.283, 0.073),
  );
}
function laneLight(actor, id, depth) {
  const root = group(actor),
    v = [],
    uv = [],
    tri = [];
  for (const side2 of [-1, 1]) {
    const n = v.length / 3;
    for (const x of [-26.59, -4.2])
      for (const d of [-1, 1]) (v.push(x * 1.08, 0.023 - depth, side2 * (1.807 + d * 0.38) * 1.08), uv.push(x, d));
    tri.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const uniforms = { head: { value: 0 }, run: { value: 0 }, tone: { value: new T.Color(id ? 2611199 : 16740391) } },
    shader = new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `varying vec2 track;
      void main(){track=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 tone;uniform float head,run; varying vec2 track;
      void main(){
        float slot=abs(fract((track.x+4.2105)/1.405)-.5);
        float x=track.x-head;
        float on=exp(-x*x*.41)*run;
        float d=abs(track.y);
        float strip=(1.-smoothstep(.374,.444,slot))*(1.-smoothstep(.025,.078,d));
        float leak=pow(1.-min(1.,d),3.5)*(.09+.50*on);
        gl_FragColor=vec4(tone*(leak+strip*(.11+1.67*on)),1.);
      }`,
    }),
    rail = mesh(root, geo(v, uv, tri), shader);
  return (
    (rail.name = "Lane_guide"),
    (rail.renderOrder = 2),
    {
      root,
      step(t, x, tubes) {
        uniforms.head.value = (x + 2.27) / 1.08;
        const phase = (x / 1.08 + 3.71) / 2.79,
          dip = relayDip(t, id),
          dim = 1 - 0.67 * smooth(2.82, 3.51, t),
          cycle = config.flash ? 0.5 + 0.5 * cos(PI * phase) : 0.5;
        uniforms.run.value = dim * (config.flash ? 1 : 0.55);
        for (const [lamp, power] of tubes) {
          const west = lamp.name === "LampWest",
            strength =
              lamp.name === "LampRail"
                ? (0.72 + 0.43 * cycle) * (1 - 0.46 * dip)
                : (0.34 + 0.92 * (west ? cycle : 1 - cycle)) * (1 - (west ? 0.83 : 0.42) * dip);
          lamp.emissiveIntensity = power * dim * strength;
        }
      },
    }
  );
}
function liftShot(t) {
  const f = t * liftFilm.fps + 1e-7;
  let i = 0;
  for (; i < liftFilm.cuts.length - 2 && liftFilm.cuts[i + 1] <= f;) i++;
  return i;
}
function readLift(t, track) {
  const f = clamp(t * liftFilm.fps + 1e-7, 0, liftFilm.path.length - 1),
    n = floor(f),
    p = liftFilm.path[n],
    q = liftFilm.path[n + 1] || p,
    x = f - n,
    cut = liftFilm.cuts.includes(n + 1);
  for (let k = 0; k < p.length; k++) track[k] = k === 0 || (cut && k < 9) ? p[k] : mix(p[k], q[k], x);
}
const gantry = (() => {
  const depth = liftFilm.depth,
    start = 17.2,
    runTime = 3.11,
    turnAt = 3.22,
    turnEnd = 4.996,
    subLayer = 9,
    root = group(scene),
    ports = [],
    tag = (o, name) => {
      const n = o.getObjectByName(name);
      if (!n) throw Error("井道模型缺少组件 " + name);
      return n;
    },
    grade = () => (isBanked() ? 0.061 : 0);
  let t = liftFilm.duration,
    prev = t,
    playing = !1,
    online = !1,
    lastOwner = null,
    inside = !1,
    stand = !1,
    dark,
    oldColor,
    road = 0,
    roadSpeed = 0,
    yaw = 0,
    open = 1;
  const high = [0, 0],
    angles = [0, 0],
    track = liftFilm.path[liftFilm.path.length - 1].slice();
  let activeShot = -1;
  root.visible = !1;
  function addPort(base, id) {
    const actor = group(root, 0, 0, id ? pitGrid() : -pitGrid());
    ((actor.rotation.y = id * PI), (actor.name = id ? "Blue_port" : "Red_port"));
    const rig = base.clone(!0);
    actor.add(rig);
    const gate = tag(rig, "Gate"),
      table = tag(rig, "Turntable"),
      hatches = [tag(rig, "Hatch_L"), tag(rig, "Hatch_R")],
      shaft = tag(rig, "Shaft"),
      passage = tag(rig, "Runway"),
      rim2 = tag(rig, "Socket"),
      mats = /* @__PURE__ */ new Map(),
      status = [],
      bay = [],
      tubes = [];
    rig.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.material;
      if (!mats.has(src)) {
        const m = src.clone();
        (m.name === "LampRail" && id && (m.color.set(2151163), m.emissive.set(2151163)),
          m.name === "Pilot_A" &&
            (id && (m.color.set(2155263), m.emissive.set(2023932)), status.push(m), (m.emissiveIntensity = 1.24)),
          m.emissive.getHex() && (m.emissiveIntensity *= 0.39),
          m.metalness > 0.62 && (m.roughness = min(0.56, m.roughness + 0.052)),
          m.name.startsWith("Lamp") && tubes.push([m, m.emissiveIntensity]),
          mats.set(src, m));
      }
      if (((o.material = mats.get(src)), o.parent === shaft && src.emissive.getHex())) {
        const lamp = o.material.clone();
        (bay.push([lamp, lamp.emissiveIntensity]), (o.material = lamp));
      }
      ((o.castShadow = !1), (o.receiveShadow = o.parent === table || o.parent === rim2));
    });
    const crown = tag(rig, "Crown"),
      bogie = tag(rig, "Bogie"),
      beacons = makeShaftBeacons(actor, id),
      daylight = shaftDaylight(actor, subLayer),
      decor = group(actor);
    (fitBayPanels(decor, id), decor.scale.set(1.08, 1, 1.08), (decor.position.y = -depth));
    const sparks = wheelFire(actor, id, { start, runTime, turnAt, turnEnd }),
      guiding = laneLight(actor, id, depth),
      glowRing = mesh(
        actor,
        new T.RingGeometry(4.14 * 1.08, 4.19 * 1.08, 112),
        basic(id ? 4123386 : 16744751, { ...blend }),
        0,
        0.034,
        0,
      );
    glowRing.rotation.x = -PI / 2;
    const baseDisc = mesh(actor, new T.CircleGeometry(4.26 * 1.08, 96), basic(527896), 0, -depth - 1.05, 0);
    baseDisc.rotation.x = -PI / 2;
    const wing = group(actor);
    for (let k = 0; k < 16; k++) {
      const a = (k * TAU) / 16,
        b = box(wing, glow(id ? 6942719 : 16754770, 2), 0.057, 0.016, 0.236, 4.349 * sin(a), 0.031, 4.349 * cos(a));
      b.rotation.y = a + PI / 2;
    }
    (merge(wing),
      wing.scale.set(1.08, 1, 1.08),
      ports.push({
        actor,
        beacons,
        daylight,
        crown,
        bogie,
        gate,
        table,
        hatches,
        shaft,
        passage,
        decor,
        glowRing,
        wing,
        status,
        bay,
        baseDisc,
        tubes,
        sparks,
        guiding,
        pressure: 0,
      }));
  }
  async function load() {
    const buf = phoneApp ? (await phoneApp.bytes(gantryData)).buffer : (await Engine.modelBytes(gantryData)).buffer;
    gantryData = "";
    const { scene: rig } = await new Engine.GLTFLoader().parseAsync(buf, "");
    (finishLiftMetal(rig), addPort(rig, 0), addPort(rig, 1), root.traverse((o) => o.layers.enable(subLayer)));
    for (const lamp of [key, rim, fill]) lamp.layers.enable(subLayer);
    ((dark = new T.Color(659740)), (oldColor = scene.background));
  }
  function setSubLayer(next) {
    if (next !== inside)
      if (((inside = next), (shadowAge = 1 / 0), next)) {
        for (const m of models) m.root.traverse((o) => o.layers.enable(subLayer));
        (camera.layers.set(subLayer), (scene.background = dark));
      } else (camera.layers.set(0), (scene.background = oldColor));
  }
  function update2(dt) {
    if (!ports.length) return;
    const paired = arrival?.team && isPetal() ? twinEntry.frame(arrival.t) : null,
      owner = arrival?.team && !paired ? null : arrival,
      fresh = lastOwner !== owner;
    ((lastOwner = owner),
      (online = !!owner && !1),
      (prev = fresh ? 0 : t),
      (t = paired ? paired.phase[paired.seat] : owner ? owner.t : entranceSeconds),
      (playing = !!paired || (!!owner && t < entranceSeconds)),
      paired ? (track[0] = paired.seat) : (playing || fresh) && readLift(t, track),
      (activeShot = paired ? paired.shot : playing ? liftShot(t) : -1),
      setSubLayer(activeShot >= 0 && (activeShot < 4 || activeShot === 6 || activeShot === 7)),
      (stand = activeShot === 4));
    const crowdShot = arrival?.team && squadView.cheering(arrival.t),
      midStand = paired && twinEntry.crowd(arrival.t);
    (broadcastBox.update(
      stand || crowdShot || midStand,
      midStand ? 6.73 + arrival.t - twinEntry.crowdAt : crowdShot ? 5.033 + arrival.t + squadView.crowdLead : t,
    ),
      (root.visible = racing() && !demo),
      (dunes.covers.visible = !root.visible),
      (pitMask.value = playing || (arrival?.team && isPetal()) ? 4.134 * 1.08 : 0),
      (mirror.visible = quality === 2 && !isBanked() && !isFalls() && !playing));
    const progress = max(0, 1 - t / runTime);
    ((road = -start * progress ** 1.53), (roadSpeed = ((start * 1.53) / runTime) * progress ** 0.53));
    const turn = smooth(turnAt, turnEnd, t),
      heading = (PI / 2) * (1 - turn);
    ((open = paired ? paired.open : smooth(7.12, 8.28, t)),
      paired && (paired.pass < 0 || paired.returning || midStand) && (roadSpeed = 0));
    for (let i = 0; i < 2; i++) {
      const p = ports[i],
        seat = i,
        end = liftFilm.end + seat * liftFilm.delay,
        local = paired ? paired.phase[i] : t;
      high[i] = paired ? paired.height[i] : track[9 + 2 * seat];
      const spin = paired ? paired.yaw[i] - heading : track[10 + 2 * seat];
      ((angles[i] = paired ? paired.yaw[i] : heading + (t >= end ? 0 : spin)),
        p.actor.position.set(0, grade(), i ? pitGrid() : -pitGrid()),
        (p.actor.visible = !inside || track[0] === i),
        (p.gate.position.y = 4.414 - depth),
        (p.gate.scale.y = max(1e-4, smooth(3.22, 4.16, t))),
        (p.gate.visible = playing && local > 3.22 && local < end),
        (p.table.position.y = high[i]),
        (p.table.rotation.y = angles[i] - PI / 2));
      const moving = playing && local < end + 0.04;
      ((p.shaft.visible = p.baseDisc.visible = p.crown.visible = p.bogie.visible = moving),
        (p.crown.position.y = -4.31),
        (p.crown.rotation.y = -0.37 * t - spin * 0.43),
        (p.bogie.position.y = high[i]),
        (p.bogie.rotation.y = -(heading - PI / 2 + spin) * 0.44),
        (p.passage.visible = p.decor.visible = inside && activeShot < 4));
      const featured = playing && p.actor.visible && track[0] === i;
      ((p.pressure = p.sparks.step(
        local,
        high[i],
        featured && (inside || activeShot === 8 || activeShot === 9),
        paired?.first ? i + 2 : i,
      )),
        (p.guiding.root.visible = p.passage.visible && p.actor.visible),
        p.guiding.root.visible && p.guiding.step(t, road, p.tubes),
        (p.beacons.root.visible = inside && p.actor.visible),
        p.daylight(!!paired && p.beacons.root.visible && open > 1e-3, open),
        p.beacons.root.visible && p.beacons.step(t, high[i], spin, road));
      for (let j = 0; j < 2; j++) {
        const hatch = p.hatches[j];
        ((hatch.visible = playing && open < 0.9999), (hatch.position.x = (j ? 1 : -1) * 4.45 * 1.08 * open));
      }
      const lock = smooth(end - 0.1, end + 0.06, local) * (1 - smooth(end + 0.06, end + 0.64, local)),
        k = paired ? 1 - smooth(9.68, 10.39, paired.pass) : playing ? 1 : 0;
      if (
        ((p.wing.visible = p.glowRing.visible = playing && local >= 6.75 && k > 0),
        (p.glowRing.material.opacity = (0.31 + 0.32 * sin(8 * t + i) + lock * 0.91) * k),
        (p.wing.rotation.y = 0.14 * sin(t * 3) * (1 - smooth(end - 0.75, end, t))),
        playing && inside && p.actor.visible)
      ) {
        const precharge = 1 - 0.66 * smooth(3.05, 3.48, t) + 0.49 * smooth(3.69, 4.78, t),
          startup =
            (activeShot < 4 ? precharge : 0.29 + 0.49 * smooth(-12.14, -4.02, high[i])) * (1 - 0.31 * relayDip(t, i));
        for (const [lamp, power] of p.bay) lamp.emissiveIntensity = power * startup;
      } else if (playing || fresh) for (const [lamp, power] of p.bay) lamp.emissiveIntensity = power;
      if (playing || fresh)
        for (const m of p.status)
          m.emissiveIntensity = 0.83 + 1.26 * (1 - smooth(end + 0.04, end + 0.69, t)) + 1.87 * lock;
    }
    if (((yaw = angles[0]), (fresh || (playing && !phoneApp)) && (shadowAge = 1 / 0), !playing || paired)) return;
    const mark = (at) => t >= at && prev < at && t - at < 0.33;
    if (
      (mark(2.59) && (sound.sample("slide", 0.192, 0.88), sound.note(142, 48, 0.33, 0.11, "triangle")),
      mark(3.17) && (sound.sample("clink", 0.34, 0.72), sound.note(62, 42, 0.41, 0.29, "sine")),
      mark(3.36) && (sound.note(49, 145, 1.3, 0.115, "triangle"), sound.sample("slide", 0.122, 0.62)),
      mark(4.96) && (sound.sample("toll", 0.24, 1.13), sound.sample("clink", 0.17, 0.67)),
      mark(7.22) && (sound.sample("clink", 0.28, 0.67), sound.sample("slide", 0.19, 0.76)),
      mark(7.81) && (sound.note(64, 142, 2.32, 0.078, "triangle"), sound.note(81, 166, 2.23, 0.047, "sine")),
      mark(8.18) || mark(9.98))
    ) {
      const blue = t > 9.9;
      (sound.note(56, 118, 1.92, 0.081, "triangle"),
        sound.sample("slide", 0.14, blue ? 0.57 : 0.66, blue ? 0.38 : -0.38));
    }
    (isCrown() && mark(14.93) && sound.sample("rev", 0.24, 0.81),
      (mark(9.64) || mark(11.24)) && sound.sample("clink", 0.13, 0.78));
    for (const hit of [liftFilm.end, liftFilm.end + liftFilm.delay])
      mark(hit) &&
        (sound.sample("toll", 0.22, 0.83),
        sound.sample("clink", 0.3, 0.91),
        sound.note(87, 31, 0.37, 0.33, "triangle"),
        sound.note(77, 36, 0.28, 0.26, "sine"));
  }
  function pose(c, m) {
    if (!root.visible) return;
    if (arrival?.team) {
      isPetal() ? twinEntry.pose(c, m, arrival.t, road) : ((m.root.visible = !0), bankPose(c, m, 1));
      return;
    }
    if (!playing) {
      if (!isBanked() && !c.vault && !c.falling) {
        const p = m.root.position;
        p.y += 0.014 * smooth(4.42 * 1.08, 3.41 * 1.08, hypot(p.x, abs(p.z) - pitGrid()));
      }
      return;
    }
    const sign = c.id ? -1 : 1,
      retreat = (GRID - pitGrid()) * smooth(14.91, 16.32, t);
    (m.root.position.set(
      sign * road,
      high[c.id] + (grade() + 0.014) * (1 - smooth(3.18, 4.69, retreat)),
      -sign * (pitGrid() + retreat),
    ),
      m.root.rotation.set(0, angles[c.id] + c.id * PI, 0, "YXZ"));
    const z = max(0, t - (liftFilm.end + liftFilm.delay * c.id));
    ((m.chassis.position.y -= 0.089 * sin(26 * z) * Math.exp(-6 * z)),
      (m.chassis.rotation.x += 0.045 * sin(PI * clamp((t - 2.48) / 0.69))));
    for (const w of m.wheels) w.w.rotation.x = (road - retreat) / w.radius;
  }
  const studio = shaftStudio(subLayer);
  function light2() {
    if (inside) {
      const seat = track[0];
      studio(t, seat, road, high[seat] + grade(), angles[seat], activeShot, ports[seat].pressure);
    } else if (playing && activeShot >= 8 && activeShot <= 9) {
      const hit = liftFilm.end + liftFilm.delay * track[0],
        flash = smooth(hit - 0.58, hit - 0.06, t) * (1 - smooth(hit - 0.06, hit + 0.3, t));
      if ((rim.color.set(track[0] ? 11923199 : 16768436), venueId === 1 && track[0] === 1)) {
        const glare = smooth(13.84, 14.3, t) * (1 - smooth(14.55, 14.9, t));
        ((key.intensity *= 1 - 0.56 * glare), (rim.intensity *= 1 - 0.53 * glare), (fill.intensity += 0.31 * glare));
      }
      ((rim.intensity += 1.22 * flash), (scene.environmentIntensity += 0.18 * flash));
    }
  }
  return {
    load,
    update: update2,
    pose,
    light: light2,
    root,
    ports,
    track,
    angles,
    get t() {
      return t;
    },
    get road() {
      return road;
    },
    get roadSpeed() {
      return roadSpeed;
    },
    get yaw() {
      return yaw;
    },
    get heights() {
      return high;
    },
    get open() {
      return open;
    },
    get presenting() {
      return playing;
    },
    get inTunnel() {
      return inside;
    },
    get online() {
      return online;
    },
  };
})();
function nozzleFlame(hot, moon) {
  return new T.ShaderMaterial({
    ...blend,
    uniforms: {
      phase: { value: 0 },
      tint: { value: new T.Color(hot) },
      core: { value: new T.Color(moon ? 11788799 : 16772269) },
    },
    vertexShader: `varying vec2 st;uniform float phase;
    void main(){st=uv;vec3 p=position;
      float t=uv.y;
      p.xz*=1.+(.18*sin(26.*t-phase*22.+uv.x*12.566)+.24*sin(8.*t+phase*29.))*t;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying vec2 st;uniform vec3 tint,core;uniform float phase;
    void main(){
      float t=clamp(st.y,0.,1.),a=st.x*6.283185;
      float cell=.5+.5*cos(34.*t-phase*12.);
      float lick=.67+.33*sin(5.*a+7.*t+3.*sin(23.*t-phase*26.));
      float fall=pow(1.-t,1.28);
      vec3 light=core*(2.85*exp(-8.*t)+.61*pow(cell,3.)) +tint*(.26+2.2*lick);
      gl_FragColor=vec4(light*fall,.62);
    }`,
  });
}
const steelContact = (() => {
  const group3 = group(scene),
    uniforms = { surfaceRadius: { value: R }, life: { value: 0 }, power: { value: 0 }, at: { value: V() } },
    flare = mesh(
      group3,
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        ...blend,
        uniforms,
        vertexShader: `varying vec2 local;varying float lens;uniform float life,power;
    void main(){
      local=uv*2.-1.;
      vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);
      // 另一组交战可能从跟拍镜头前掠过。近处限制投影尺寸，光斑穿过镜头前先淡出。
      float depth=-pos.z;
      lens=smoothstep(.48,2.30,depth);
      pos.xy+=local*vec2(2.26,1.41)*(.47+.62*power)*(1.+life*.24)*clamp((depth-.12)/2.18,0.,1.);
      pos.z+=.12;
      gl_Position=projectionMatrix*pos;
    }`,
        fragmentShader: `varying vec2 local;varying float lens;uniform float life,power;
    void main(){
      vec2 q=local;float d=length(q*vec2(1.54,1.));float a=atan(q.y,q.x);
      float hot=exp(-d*17.);
      float slash=exp(-abs(q.y+.061*q.x)*87.)*pow(max(0.,1.-abs(q.x)),2.);
      float line=pow(max(0.,sin(a*11.+.9*sin(a*24.))),15.);
      float rays=exp(-5.*d)*line;
      vec3 v=vec3(1.,.27,.013)*exp(-4.8*d)+vec3(1.,.67,.22)*(4.4*rays+2.6*slash)
          +vec3(1.,.93,.75)*hot*9.;
      gl_FragColor=vec4(v*power*lens*lens*(1.-smoothstep(.55,1.,length(q)))*pow(1.-life,2.),1.);
    }`,
      }),
    );
  flare.frustumCulled = !1;
  const patch = mesh(
    group3,
    new T.PlaneGeometry(6.9, 5.4),
    new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `varying vec2 st;varying vec2 arena;
    void main(){st=uv*2.-1.;vec4 p=modelMatrix*vec4(position,1.);arena=p.xz;
      gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec2 st,arena;uniform float life,power,surfaceRadius;
    void main(){
      if(length(arena)>surfaceRadius-.02)discard;
      float d=length(st),crossing=sin(st.y*46.+st.x*3.);
      float pulse=exp(-3.75*d)*(1.-smoothstep(.6,1.,d));
      gl_FragColor=vec4(vec3(1.,.34,.045)*pulse*(1.-life)*power*(1.15+.17*crossing),1.);
    }`,
    }),
  );
  ((patch.rotation.x = -PI / 2), (group3.visible = !1));
  let age = 1,
    span = 0.2;
  function strike(p, n, k, amount) {
    !n ||
      amount < 6 ||
      !racing() ||
      ((age = 0),
      (span = amount >= 90 ? 0.29 : amount >= 35 ? 0.19 : 0.102),
      (uniforms.power.value =
        clamp(k * (amount >= 90 ? 1.11 : amount >= 35 ? 1 : 0.49), 0.12, 1.3) * (config.flash ? 1 : 0.32)),
      group3.position.copy(p),
      (group3.rotation.y = atan2(n.x, n.z)));
  }
  function step(dt) {
    ((age += dt),
      (group3.visible = age < span && racing()),
      group3.visible &&
        ((exchange || contactView.braced) && group3.position.copy(contactView.point),
        (patch.position.y = 0.035 - group3.position.y),
        (uniforms.life.value = clamp(age / span)),
        (uniforms.surfaceRadius.value = R)));
  }
  return {
    strike,
    step,
    clear() {
      ((group3.visible = !1), (age = 1));
    },
  };
})();
function wakeReflection(parent, id) {
  const uniforms = {
      surfaceRadius: { value: R },
      age: { value: 0 },
      power: { value: 0 },
      tint: { value: new T.Color(id ? 9895960 : 16729359) },
      edge: { value: new T.Color(id ? 16737588 : 16759363) },
    },
    m = mesh(
      parent,
      new T.PlaneGeometry(11.8, 16.3),
      new T.ShaderMaterial({
        ...blend,
        uniforms,
        vertexShader: `varying vec2 st,ground;
      void main(){
        st=uv;vec4 q=modelMatrix*vec4(position,1.);
        ground=q.xz;
        gl_Position=projectionMatrix*viewMatrix*q;
      }`,
        fragmentShader: `varying vec2 st,ground;uniform float age,power,surfaceRadius;uniform vec3 tint,edge;
      void main(){
        if(length(ground)>surfaceRadius-.06)discard;
        float s=clamp(1.-st.y,0.,1.),x=st.x*2.-1.;
        float wave=sin(x*42.+s*19.-age*27.)+.4*cos(x*133.+s*8.-age*39.);
        float width=.04+pow(s,.74)*.97;
        float r=abs(x)/width;
        float contour=abs(r-.81-.018*wave);
        float pulse=.46+.54*smoothstep(-.64,.64,sin(s*24.-age*18.+4.*x)+.2*wave);
        float line=exp(-18.*contour)*pulse;
        float soft=exp(-2.3*r*r);
        float fade=power*smoothstep(0.,.18,s)*(1.-smoothstep(.23,1.,s));
        gl_FragColor=vec4((tint*(soft*(.43+.052*wave)+.38*line)+edge*(.7*line+.08*soft*pulse))*fade,1.);
      }`,
      }),
      0,
      0.042,
      -3.86,
    );
  return (
    (m.rotation.x = -PI / 2),
    (t, power) => {
      ((m.visible = power > 5e-3),
        (uniforms.age.value = t),
        (uniforms.power.value = power),
        (uniforms.surfaceRadius.value = R));
    }
  );
}
function eclipseCorona(parent) {
  const uniforms = { age: { value: 0 }, castT: { value: 0 } },
    m = mesh(
      parent,
      new T.PlaneGeometry(9.1, 5.95),
      new T.ShaderMaterial({
        ...blend,
        blending: T.NormalBlending,
        uniforms,
        vertexShader: `varying vec2 st;void main(){
      st=(uv*2.-1.)*vec2(1.54,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
        fragmentShader: `varying vec2 st;uniform float age,castT;
      float glint(vec2 q,float k){return exp(-k*dot(q,q));}
      void main(){
        float t=castT,r=length(st),a=atan(st.y,st.x+.00001);
        float lockOn=smoothstep(.673,.785,t),focus=smoothstep(1.035,1.154,t);
        float swell=smoothstep(1.12,1.56,t),fold=smoothstep(1.49,1.754,t);
        float openEye=.033+.97*smoothstep(.46,.70,t)-.088*focus-.87*fold;
        float swirl=5.*a-13.*r+6.*age+.45*sin(3.*a+age*5.+9.*r);
        float wisp=pow(.5+.5*cos(swirl),6.)+.31*pow(.5+.5*cos(2.4*swirl-r),15.);
        float fade=1.-smoothstep(.58,1.27,length(st*vec2(.91,1.35)));
        float u=clamp((abs(st.x)-.10)/1.11,0.,1.);
        float mask=smoothstep(.0,.022,u)*(1.-smoothstep(.976,1.,u));
        float arch=max(0.,sin(3.14159*u));
        float y=st.y-(.43*u-.126-.033*arch);
        float edge=pow(arch,.805)*(.191-.04*u)*openEye;
        float d=abs(y)-edge;
        float lid=mask*(1.-smoothstep(-.008,.009,d));
        float line=exp(-152.*abs(d))*mask;
        float endFlame=exp(-49.*abs(d-.054-.012*sin(29.*u+age*9.)))*mask*smoothstep(.49,.96,u);
        vec3 c=vec3(.005,.001,.007)+vec3(.55,.001,.013)*(.065+.78*wisp)*(.35+.81*swell);
        c+=vec3(.96,.012,.008)*(endFlame*(.6+swell)+.43*exp(-22.*abs(d))*mask);
        if(lid>.001){
          float x=.557-.119*lockOn+.031*smoothstep(.794,.884,t)-.036*focus;
          float width=.063-.034*lockOn+.010*smoothstep(.80,.965,t)-.016*focus;
          vec2 p=vec2((u-x)*1.11,st.y-(.43*x-.148));
          float rad=length(p),angle=atan(p.y,p.x+.00001);
          float fiber=.53+.27*sin(51.*angle+2.*sin(rad*42.+angle*5.))+.20*cos(89.*angle-rad*32.);
          float slit=pow(abs(p.x)/width,1.17)+p.y*p.y*67.;
          float ring=exp(-118.*abs(rad-.129));
          float pupilEdge=exp(-2.5*abs(slit-1.12));
          vec3 iris=vec3(1.61,.35,.039)*(.27+fiber*1.2)*(.81+.74*swell);
          iris+=vec3(1.96,.79,.18)*(ring*.68+1.19*pupilEdge);
          iris*=smoothstep(.83,1.045,slit);
          vec3 sclera=vec3(.053,.0005,.006)+vec3(.153,.002,.001)*fiber;
          vec3 wet=mix(sclera,iris,1.-smoothstep(.132,.155,rad));
          vec2 q=p-vec2(-.062+.027*lockOn,.061-.009*swell);
          wet+=vec3(3.,2.75,2.29)*(glint(q,4800.)+.87*glint(q-vec2(.033,.019),15200.));
          wet+=vec3(1.7,.54,.11)*glint(p-vec2(.078,-.053),9400.);
          c=mix(c,wet,lid);
        }
        c+=vec3(1.41,.104,.012)*line*(.73+.64*swell);
        gl_FragColor=vec4(c,max(max(lid,line),fade*.93));
      }`,
      }),
      0,
      0,
      -0.115,
    );
  return (
    (m.renderOrder = 3),
    (t) => {
      ((uniforms.age.value = t), (uniforms.castT.value = cin?.t || 0));
    }
  );
}
function carExchange(c) {
  return inSquad() ? teams.pairs.find((q) => q.beat && (q.a === c.seat || q.b === c.seat))?.beat || null : exchange;
}
function strikerIndex(c) {
  return inSquad() ? c.seat & 1 : c.id;
}
function pressurePoint(c) {
  const s = carExchange(c);
  return !s || s === exchange ? contactView.point : s.e.point;
}
function striking(c) {
  const s = carExchange(c);
  return s?.kind === "duel" || (s?.kind === "brace" && s.striker === strikerIndex(c));
}
function mantleRig(id, chassis, height, s) {
  const rig = group(chassis);
  ((rig.name = id ? "SoulMantle" : "DragonMantle"), (rig.visible = !1));
  const u = {
      age: { value: 0 },
      power: { value: 0 },
      moon: { value: id },
      pin: { value: 0 },
      drive: { value: 0 },
      hub: { value: new T.Vector3(s.hub, height, s.blade) },
    },
    batches = chassis.getObjectByName("ShellBatches");
  if (batches) {
    const pieces = [];
    for (const o of batches.children) {
      const name = o.material.name,
        type = ["eye", "green", "garnet", "lemon", "tail"].includes(name)
          ? 2
          : ["black", "plum", "wine", "onyx", "ruby", "red", "claret", "gold", "bronze"].includes(name)
            ? 1
            : 0;
      if (!type && !["silver", "ice", "tin", "gun"].includes(name)) continue;
      const g = new T.BufferGeometry(),
        a = o.geometry.attributes;
      (g.setAttribute("position", a.position),
        g.setAttribute("normal", a.normal),
        g.setAttribute("trim", new T.Uint8BufferAttribute(new Uint8Array(a.position.count).fill(type), 1)),
        g.setIndex(o.geometry.index),
        pieces.push(g));
    }
    if (pieces.length) {
      const shell = mesh(
        rig,
        mergeGeometries(pieces),
        new T.ShaderMaterial({
          uniforms: u,
          transparent: !0,
          depthWrite: !1,
          polygonOffset: !0,
          polygonOffsetUnits: -1,
          polygonOffsetFactor: -1,
          vertexShader: `
          attribute float trim;
          varying float band;
          varying vec3 pos,norm,viewDir;
          void main(){
            band=trim;pos=position;
            vec4 p=modelViewMatrix*vec4(position,1.);
            viewDir=-p.xyz;norm=normalMatrix*normal;
            gl_Position=projectionMatrix*p;
          }`,
          fragmentShader: `
          uniform float age,moon,power,pin,drive;
          varying float band;
          varying vec3 pos,norm,viewDir;
          void main(){
            float rim=1.-clamp(dot(normalize(norm),normalize(viewDir)),0.,1.);
            float nose=pos.z, side=abs(pos.x), h=pos.y;
            float fac=smoothstep(.42,1.51,h);
            float flash=sin(3.6*nose+age*17.+side*2.-h*4.);
            float sweep=pow(.5+.5*flash,6.);
            float paint=step(.5,band),lamp=step(1.5,band);
            float edge=pow(rim,2.45)*(.32+.68*paint);
            float line=pow(max(0.,1.-abs(h-1.68+.18*side+.063*nose+.052*flash)*7.),2.);
            float ember=(edge*(1.9+1.5*sweep)+.19*paint+.8*line+.65*sweep*paint)*fac;
            vec3 shade=mix(vec3(.32,.008,.001),vec3(.027,.002,.022),moon);
            vec3 hot=mix(vec3(1.38,.074,.003),vec3(1.59,.004,.032),moon);
            vec3 rimCol=mix(vec3(1.95,.73,.145),vec3(1.65,.105,.038),moon);
            vec3 color=shade+hot*ember+rimCol*(edge*edge*(1.24+drive)+line*sweep);
            // 暗甲上两道橙红的目光沿现有眉灯收拢，车翼和背鳍只留下血红棱边。
            vec3 lampCol=mix(vec3(4.1,1.8,.12),vec3(4.35,.12,.018)+vec3(1.6,.96,.10)*smoothstep(1.6,2.8,nose),moon);
            color=mix(color,lampCol*(.83+.25*flash+.36*pin),lamp);
            float a=max(lamp,fac*(.026+paint*(.10+.24*moon)+.68*edge+.17*sweep+.14*line));
            gl_FragColor=vec4(color,min(1.,power*a));
          }`,
        }),
      );
      ((shell.name = "ArmourGlints"), (shell.renderOrder = 3));
    }
  }
  const xyz = [],
    st = [],
    idx = [],
    lanes = 4,
    N2 = 64;
  for (let d of [-1, 1])
    for (let k = 0; k < lanes; k++) {
      let off = xyz.length / 3;
      for (let j = 0; j <= N2; j++) {
        for (const e of [-1, 1]) (xyz.push(d, k, 0), st.push(j / N2, e));
        let q = off + 2 * j;
        j < N2 && idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  const plume = mesh(
    rig,
    geo(xyz, st, idx),
    new T.ShaderMaterial({
      ...blend,
      blending: T.NormalBlending,
      uniforms: u,
      vertexShader: `
      uniform vec3 hub;
      uniform float age,moon,power,pin,drive;
      varying vec2 st;varying float seed,layer;
      void main(){
        float s=uv.x,e=uv.y,d=position.x,k=position.y;
        seed=1.84*k+.67*d;layer=k;
        float low=step(.5,k)*(1.-step(1.5,k)), fin=step(1.5,k)*(1.-step(2.5,k));
        float up=step(2.5,k);
        float a=1.02+.95*s+.18*k;
        float z0=hub.x+hub.z*cos(a);
        float z=mix(mix(z0,-.85,up),-2.85,fin)-s*(9.7-3.74*fin-1.87*up-2.65*pin)*(.74+.26*drive);
        float wave=sin((8.+k*1.4)*s-(11.+k)*age+seed)+.37*sin(18.*s-16.*age-2.*seed);
        float bend=smoothstep(0.,.65,s);
        float flare=s*s*(1.-pin*.53);
        float x0=mix(mix(hub.z*sin(a),.71,up),1.23+.10*moon,fin);
        float x=x0-.39*sin(3.14*s)+flare*(1.10+moon*1.28+.33*k);
        x=mix(x,x0+.85*s+flare*.8,fin)+.18*wave*s;
        float h0=mix(mix(hub.y+.09,2.21,up),2.03+.41*moon,fin);
        float rise=(1.-low)*(.35+.20*up)*smoothstep(0.,.77,s);
        float h=h0+rise*(1.-fin)-low*.55*bend+fin*s*.12+
          flare*(.51+.54*moon+fin*.82-.74*low)+(.16+.019*k)*s*wave;
        h=mix(h,h+.31*sin(5.4*s+seed*.6)*sin(s*3.14),1.-moon);
        float width=(.12+.24*fin+.21*(1.-low)+.16*moon)*(.27+1.51*sin(3.14159*s))*(1.-s*.61);
        vec3 p=vec3(d*(x+e*width*(.56+.22*low)),h+e*width*(1.-1.37*low),z+.18*e);
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform float age,moon,power,pin,drive;
      varying vec2 st;varying float seed,layer;
      void main(){
        float s=st.x;
        float a=s*17.-age*22.+seed;
        float ripple=.067*sin(a)+.025*cos(2.7*a+s*11.+seed)+.017*sin(a*4.6);
        float drift=st.y-ripple*(.43+1.66*s);
        float w=abs(drift);
        float wisp=sin(a+.8*sin(a*.63)+st.y*4.);
        float veil=.5+.5*sin(12.*s-age*17.+seed+8.*st.y+.77*sin(11.*st.y+seed+age*6.-s*13.));
        float edge=exp(-12.*abs(drift-.49-.16*wisp));
        float silk=exp(-24.*abs(drift+.42+.1*sin(a*1.5)));
        float pulse=.62+.38*smoothstep(-.93,.7,wisp);
        float body=exp(-w*3.4);
        float core=exp(-w*29.);
        float fall=smoothstep(.0,.15,s)*(1.-smoothstep(.39,1.,s+.076*wisp))*(1.-smoothstep(.57,1.,abs(st.y)));
        float heat=power*fall*drive*(.22+.78*smoothstep(.15,.9,veil+.21*wisp));
        heat*=mix(.43,.73,moon)+.16*step(1.5,layer);
        vec3 tint=mix(vec3(1.16,.027,.003),vec3(.037,.001,.015),moon);
        vec3 light=mix(vec3(1.91,.23,.015),vec3(2.42,.009,.037),moon);
        vec3 coreCol=mix(vec3(2.46,.95,.154),vec3(2.8,.25,.061),moon);
        vec3 col=tint+light*((1.31*edge+.63*silk+body*(.70-.53*moon))*pulse)+coreCol*(.77*core*pulse);
        float alpha=(.19+.56*moon+body*.35+.48*edge+.4*silk+core*.89)*heat;
        gl_FragColor=vec4(col,clamp(alpha,0.,.95));
      }`,
    }),
  );
  ((plume.frustumCulled = !1), (plume.renderOrder = 5), (plume.name = id ? "SplitCinders" : "CurlingFlame"));
  const flecks = [],
    uvs = [],
    faces = [];
  for (let j = 0; j < 116; j++) {
    const base = flecks.length / 3;
    for (const k of [0, 1, 2, 3])
      (flecks.push((j * 0.61803399) % 1, (j * 0.41421356) % 1, (j * 0.75487767) % 1), uvs.push(k % 2, k > 1 ? 1 : -1));
    faces.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const ash = mesh(
    rig,
    geo(flecks, uvs, faces),
    new T.ShaderMaterial({
      ...blend,
      uniforms: u,
      vertexShader: `
      uniform vec3 hub;uniform float age,drive,power,moon,pin;
      varying vec2 st;varying float intensity,heat;
      void main(){
        vec3 seed=position;
        float a=fract(age*(1.96+seed.y*.9)+seed.x);
        float side=step(.5,seed.z)*2.-1.;
        float tilt=fract(seed.z*9.718);
        float spread=fract(seed.x*16.393);
        float f=a+uv.x*(.016+.058*pow(spread,3.));
        float turn=.48+1.07*seed.y+f*2.2;
        float r=hub.z+f*(.62+tilt*.8);
        float h=hub.y+.12+f*(tilt*3.85-.7)-f*f*.59;
        vec3 p=vec3(side*(r*sin(turn)+f*f*(1.19+seed.y)),max(.11,h),hub.x+r*cos(turn)-f*(3.6+4.8*spread-1.7*pin));
        vec4 v=modelViewMatrix*vec4(p,1.);
        float width=(.008+.012*spread)*(.3+.7*sin(3.14159*a))*(1.-uv.x*.85);
        v.xy+=uv.y*width*vec2(.47,1.);
        gl_Position=projectionMatrix*v;
        st=uv;heat=tilt;
        intensity=power*drive*smoothstep(.0,.09,a)*(1.-smoothstep(.19,1.,a))*(.46+spread);
      }`,
      fragmentShader: `
      uniform float moon;varying vec2 st;varying float intensity,heat;
      void main(){
        vec3 tip=mix(vec3(3.7,1.64,.23),vec3(3.6,.24,.05),moon);
        vec3 tail=mix(vec3(1.75,.106,.004),vec3(1.35,.005,.032),moon);
        float mask=(1.-abs(st.y))*(1.-st.x*.87);
        gl_FragColor=vec4(mix(tail,tip,heat*(1.-st.x))*mask*intensity,1.);
      }`,
    }),
  );
  return (
    (ash.name = "BladeCinders"),
    (ash.renderOrder = 6),
    (ash.frustumCulled = !1),
    {
      get power() {
        return u.power.value;
      },
      update(c, dt) {
        const active =
            state === "fight" &&
            !c.dead &&
            !c.falling &&
            !c.rim &&
            (c.casts > 0 || c.ult > 0 || cin?.list.includes(c) || striking(c)),
          casting = cin?.list.includes(c),
          lock = striking(c),
          rush2 = c.ult > 0 || lock,
          age = casting ? cin.t : 0;
        let charge = smooth(id ? 1.64 : 1.58, id ? 2.19 : 2.08, age),
          drive2 = rush2 ? 1 : smooth(2.02, config.cinema + config.wind - 0.08, age),
          intensity = active ? (rush2 ? 1 : charge) : 0;
        (active && !casting && !rush2 && (intensity = max(0, u.power.value - dt * 5.55)),
          (rig.visible = intensity > 1e-3),
          (u.age.value = filmTime),
          (u.power.value = intensity),
          (u.pin.value = lock ? 1 : 0),
          (u.drive.value = drive2),
          (ash.visible = plume.visible = drive2 > 5e-3));
      },
    }
  );
}
function finishTigerRotor(carrier, trimKit) {
  const coats = /* @__PURE__ */ new Map();
  carrier.traverse((o) => {
    if (
      !o.isMesh ||
      !(trimKit?.rotor || ["sapphire", "cobalt", "edgeBlue", "lazuli", "racer", "flare", "oxblood", "frost"]).includes(
        o.material.name,
      )
    )
      return;
    const m = o.material;
    if (!coats.has(m)) {
      const coat = m.clone();
      ((coat.roughness = trimKit ? 0.433 : 0.54),
        (coat.metalness = trimKit ? 0.61 : 0.32),
        (coat.envMapIntensity = trimKit ? 0.84 : 0.6),
        coat.emissive.copy(coat.color),
        (coat.emissiveIntensity = 0.076),
        (coat.customProgramCacheKey = () => (trimKit ? "duo-rotor" : "silver-tiger-rotor")),
        (coat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          outgoingLight *= .21+.79*sqrt(diffuseColor.rgb);
          float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          outgoingLight/=1.+.83*max(0.,peak-.7);
          #include <opaque_fragment>`,
          );
        }),
        coats.set(m, coat));
    }
    o.material = coats.get(m);
  });
}
function specialMantle(id, chassis) {
  const mantle = { power: 0 };
  if (id === 5) {
    const stream2 = group(chassis),
      pulse = { value: 0 },
      age = { value: 0 },
      reach = { value: 0 };
    ((stream2.name = "TidalWake"), (stream2.visible = !1));
    const num = 72,
      verts = [],
      tex3 = [],
      faces = [];
    for (let k = 0; k <= num; k++) {
      const u = k / num,
        n = k * 2;
      (verts.push(0, 0, 0, 0, 0, 0), tex3.push(u, -1, u, 1), k && faces.push(n - 2, n - 1, n, n, n - 1, n + 1));
    }
    const lattice = new T.BufferGeometry();
    (lattice.setIndex(faces),
      lattice.setAttribute("position", new T.Float32BufferAttribute(verts, 3)),
      lattice.setAttribute("uv", new T.Float32BufferAttribute(tex3, 2)));
    for (let i = 0; i < 10; i++) {
      const mat = new T.ShaderMaterial({
          uniforms: { pulse, age, reach, rank: { value: i } },
          side: T.DoubleSide,
          depthWrite: !1,
          transparent: !0,
          blending: T.AdditiveBlending,
          forceSinglePass: !0,
          vertexShader: `
        varying vec2 fuv;uniform float rank,age,reach;
        void main(){
          float u=uv.x,r=rank;fuv=uv;
          float h=sin(u*3.1415926);
          vec3 p;
          if(r<2.){
            float a=age*7.+r*3.141593-u*4.3;
            float radius=1.81+h*(.41+.28*reach)+.174*uv.y;
            p=vec3(sin(a)*radius,1.36+.28*sin(a+age*3.)+.24*u+.12*uv.y,1.422+cos(a)*radius);
          }else{
            float side=mod(r,2.)*2.-1.;
            float phase=age*9.-u*7.+floor(r*.5)*1.42;
            p=vec3(side*(.98+.84*h+.27*cos(phase)+.14*uv.y),
              1.16+r*.126+.242*sin(phase)+(.127+.186*h)*uv.y+.52*u,
              3.-u*(6.541+11.67*reach));
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
          fragmentShader: `
        varying vec2 fuv;uniform float pulse,age,reach;
        void main(){
          float u=fuv.x,y=abs(fuv.y);
          float body=max(0.,1.-y);
          float v=(.57*body*body+1.41*pow(body,12.))*smoothstep(0.,.16,u)*(1.-smoothstep(.24,1.,u));
          vec3 c=mix(vec3(.068,.312,1.),vec3(.367,1.61,2.3),body*body);
          gl_FragColor=vec4(v*c*pulse*(.867+.126*cos(age*22.-27.*u)),1.);
        }`,
        }),
        layer = new T.Mesh(lattice, mat);
      ((layer.frustumCulled = !1), stream2.add(layer));
    }
    return (
      (mantle.update = function (c, dt) {
        const loading = cin && cin.list.includes(c),
          dashing = c.ult > 0,
          liveCast = state === "fight" && !c.dead && !c.falling,
          desired = liveCast ? (loading ? smooth(0.014, 0.45, cin.t) : dashing ? 1 : 0) : 0;
        ((this.power = desired || Math.max(0, this.power - 4.7 * dt)),
          (pulse.value = this.power),
          (reach.value = dashing ? 1 : loading ? 0.12 + 0.32 * smooth(1.75, 2.57, cin.t) : this.power * 0.44),
          (age.value = filmTime),
          (stream2.visible = liveCast && this.power > 4e-3));
      }),
      mantle
    );
  }
  function signature(T2, host, u, live2 = !1) {
    const root = new T2.Group();
    (host.add(root), (root.name = "BastionRam"));
    const { sin: sin2, cos: cos2, pow: pow2, PI: PI2, min: min2, max: max2, sqrt: sqrt2 } = Math,
      smooth2 = (a, b, t) => {
        const x = min2(1, max2(0, (t - a) / (b - a)));
        return x * x * (3 - 2 * x);
      },
      power = { value: 0 },
      wing = { value: 0 },
      push = { value: 0 },
      U2 = { ...u, power, wing, push },
      vf = `uniform float age,heat,flash,power,wing,push,speed;uniform sampler2D noiseMap;
 varying vec2 v;varying vec3 world;
 float tex(vec2 p){return texture2D(noiseMap,p).r;}
 float sat(float a){return clamp(a,0.,1.);}
 float ridge(float x,float w){return exp(-abs(x)*w);}
 `,
      add = (geometry, vertex, fragment, other = {}, parent = root, sort = 10) => {
        const mat = new T2.ShaderMaterial({
            uniforms: { ...U2, ...other },
            vertexShader: vf + vertex,
            fragmentShader: vf + fragment,
            side: T2.DoubleSide,
            depthWrite: !1,
            blending: T2.AdditiveBlending,
            transparent: !0,
            forceSinglePass: !0,
          }),
          m = new T2.Mesh(geometry, mat);
        return ((m.frustumCulled = !1), (m.renderOrder = sort), parent.add(m), m);
      };
    {
      const lock = [];
      for (const side2 of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const part = new T2.Group();
          root.add(part);
          const plate = add(
            new T2.PlaneGeometry(1, 1, 24, 10),
            `
     uniform float side,rank;
     void main(){
       v=uv;float x=uv.x,t=uv.y;
       float l=mix(.04,.82,rank*.5);
       float stepUp=.084*max(0.,1.-abs(t-.51)*2.);
       float xn=.024+2.211*x+stepUp+.12*(1.-rank*.5)*x;
       float height=.16+rank*.70+(.62-.12*rank)*t;
       float lower=.056+.34*x+.29*smoothstep(.62,.94,x);
       float edge=smoothstep(.79,1.,x);
       float y=.894*(height+lower+edge*.139-.12*(1.-t)*rank+.12*rank*x)+.057*max(.0,1.-abs(x-.67)*9.)+.041;
       float z=4.283-.28*x-1.19*x*x-.113*rank-.14*t;
       if(x>.74)z-=4.02*(x-.74);
       world=vec3(xn*side,y,z);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
     }`,
            `
     uniform float side,rank,lock;
     void main(){
       float x=v.x,y=v.y;
       float edge=min(y,1.-y),ax=min(x,1.-x);
       float split=abs(x-.741);
       float d=tex(vec2(1.18*x-.17*age,.19*y+.28*rank));
       float n=tex(vec2(3.6*x-.58*age,.49*y+.17*d));
       float flow=tex(vec2(5.3*x-1.1*age,1.1*y+n*.17));
       float lip=ridge(edge,33.)+.39*ridge(ax,72.);
       float fold=ridge(split,121.);
       float impact=exp(-pow((x-fract(age*1.13-.13*rank+.23))*9.,2.));
       float broad=(.009+.047*d+.048*pow(n,2.))*smoothstep(.01,.73,x);
       float ridge1=ridge(y-.134,60.)*smoothstep(.1,.32,x)*(1.-smoothstep(.68,.73,x));
       float ramp=smoothstep(.72,.76,x)*(.18+.36*n);
       float pulse=1.35*impact*(.17+.83*lip)+.09*flow*n;
       float chips=smoothstep(.72,.93,flow)*(.13+.87*x);
       float teeth=0.;
       if(x>.752&&x<.97 &&y>.15&&y<.85)teeth=.44*smoothstep(.51,.69,fract((x-.031*y)*22.));
       vec3 ember=vec3(1.68,.092,.004),gold=vec3(2.73,.84,.038),white=vec3(4.,3.17,1.04);
       vec3 col=ember*(broad+ramp+teeth+.21*pulse+.21*chips);
       col+=gold*((.31+.53*d)*lip+.37*fold+.28*ridge1+.14*chips+.12*ramp);
       col+=white*(.21*ridge(edge,122.)+.17*ridge(split,237.)+.29*ridge1)*(.34+impact);
       float window=mix(.089+.052*rank,.85,smoothstep(.21,.79,x));
       gl_FragColor=vec4(col*power*window*(.62+.73*lock+.18*flash)*(.59+.26*n),1.);
     }`,
            { rank: { value: i }, side: { value: side2 }, lock: { value: 0 } },
            part,
          );
          lock.push({ part, side: side2, i, plate });
        }
        for (let j = 0; j < 3; j++)
          add(
            new T2.PlaneGeometry(1, 1, 54, 5),
            `
      uniform float side,rank;
      void main(){
        v=uv;float x=uv.x,y=uv.y;
        float z=1.884-.17*rank-x*(5.4+rank*.41+4.8*push);
        float d=2.28+.36*sqrt(x)+.45*x+.084*x*sin(16.*x-12.*age+rank*2.);
        float h=1.04+.78*rank-.41*x+.52*(y-.5)*(1.+x)+.27*x*sin(x*11.-age*6.67+rank*11.);
        world=vec3(side*d,h,z);gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
      }`,
            `
      uniform float side,rank;
      void main(){
       float x=v.x,y=abs(v.y-.5)*2.;
       vec2 p=vec2(x*1.21-age*1.66,v.y*.43+rank*.26);
       float n=tex(p),f=tex(p*3.+n*.23);
       float plume=(.52*n+f*.48)*(1.-y);
       float line=exp(-y*18.)*.56+plume*plume;
       vec3 c=mix(vec3(1.72,.043,.002),vec3(3.21,1.18,.048),n)+vec3(1.46,1.,.32)*line;
       gl_FragColor=vec4(c*line*power*(.23+.87*push)*smoothstep(.0,.094,x)*(1.-smoothstep(.14,.98,x)),1.);
      }`,
            { side: { value: side2 }, rank: { value: j } },
          );
      }
      return function (lift, drive2, t, visible = 1) {
        if (((root.visible = visible > 4e-3 && lift > 0.01), !!root.visible)) {
          ((power.value = visible * smooth2(0.015, 0.3, lift) * (live2 ? 0.71 : 1)), (push.value = drive2));
          for (const { part, side: side2, i, plate } of lock) {
            const p = smooth2(0 + i * 0.179, 0.62 + i * 0.179, lift),
              impact = Math.exp(-(((p - 0.967) / 0.089) ** 2));
            (part.position.set(side2 * (1 - p) * 2.88, (1 - p) * (0.95 - i * 0.67), -(1 - p) * 4.19 + 0.026 * impact),
              (part.rotation.y = side2 * (p - 1) * 0.68),
              (plate.material.uniforms.lock.value = impact),
              (plate.visible = p > 0.028));
          }
        }
      };
    }
  }
  function discharge(T2, parent, live2 = !1) {
    const V2 = (...a) => new T2.Vector3(...a),
      { sin: sin2, cos: cos2, floor: floor2, min: min2, max: max2, pow: pow2, abs: abs2, sqrt: sqrt2, exp } = Math,
      cap = live2 ? 3500 : 19400,
      g = new T2.BufferGeometry(),
      pos = new Float32Array(cap * 6),
      tangent = new Float32Array(cap * 6),
      lum = new Float32Array(cap * 8),
      idx = new Uint16Array(cap * 6),
      attr = (n, d, size) => g.setAttribute(n, new T2.BufferAttribute(d, size).setUsage(T2.DynamicDrawUsage));
    (attr("position", pos, 3),
      attr("along", tangent, 3),
      attr("amps", lum, 4),
      g.setIndex(new T2.BufferAttribute(idx, 1).setUsage(T2.DynamicDrawUsage)));
    const m = new T2.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        side: T2.DoubleSide,
        forceSinglePass: !0,
        blending: T2.AdditiveBlending,
        uniforms: { invH: { value: 1 / innerHeight }, strength: { value: 1 } },
        vertexShader: `attribute vec3 along;attribute vec4 amps;uniform float invH;
   varying float side,lumen,hue,soft;
   void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vec2 dr=(modelViewMatrix*vec4(along,0.)).xy;
    vec2 orth=normalize(vec2(-dr.y,dr.x)+vec2(.00000001));
    float px=max(.00001,-2.*mv.z*invH/projectionMatrix[1][1]);
    float w=max(amps.y,.68*px);
    mv.xy+=orth*(amps.x*w*11.);
    side=amps.x;lumen=amps.z*min(1.,.15+1.22*amps.y/w);hue=amps.w;
    soft=clamp(px/w,0.,1.5);
    gl_Position=projectionMatrix*mv;
   }`,
        fragmentShader: `uniform float strength;
   varying float side,lumen,hue,soft;
   void main(){
    float q=abs(side)*11.;
    float core=exp(-q*q*(1.38-.42*soft));
    float inner=exp(-1.036*q);
    float halo=exp(-q*.337)*(1.-smoothstep(6.,11.,q));
    vec3 cold=mix(vec3(.019,.147,1.69),vec3(.54,.071,1.31),hue);
    vec3 ion=mix(vec3(.18,1.59,3.74),vec3(1.07,.54,2.26),hue);
    vec3 c=vec3(2.96,3.73,4.84)*core+ion*.64*inner+cold*.405*halo;
    gl_FragColor=vec4(c*lumen*strength,1.);
   }`,
      }),
      mesh2 = new T2.Mesh(g, m);
    ((mesh2.frustumCulled = !1), (mesh2.renderOrder = 8), (mesh2.name = "BranchDischarge"), parent.add(mesh2));
    let used = 0,
      inds = 0,
      clock2 = 0;
    function rng(num) {
      let n = ((num * 2246822519) >>> 0) ^ 903644877;
      return () => ((n ^= n << 13), (n ^= n >>> 17), (n ^= n << 5), (n >>> 0) / 4294967296);
    }
    const forward = V2(),
      prev = V2(),
      dir = V2(),
      up2 = V2(0, 1, 0),
      cross = V2(1, 0, 0);
    function draw2(path, w, power, hue, tip, seed2, head = 1) {
      const nb = path.length - 1;
      if (used + nb + 1 >= cap || power < 0.01 || head <= 0) return;
      const end = min2(nb, Math.ceil(nb * head));
      for (let j = 0; j <= end; j++) {
        let k = used++ * 2,
          a = j / nb,
          p = path[j],
          b = path[max2(0, j - 1)],
          c = path[min2(nb, j + 1)];
        (forward.subVectors(c, p).normalize(),
          prev.subVectors(p, b).normalize(),
          dir.addVectors(forward, prev).normalize());
        let f = sin2(11 * a + seed2 + clock2 * 7),
          bump = 1 + 0.177 * f + 0.119 * cos2(a * 36 + seed2),
          taper = tip + (1 - tip) * pow2(max2(0, 1 - a), 0.69),
          width = w * taper * bump,
          glow2 = power * (0.92 + 0.08 * f + 0.17 * sin2(17 * a - clock2 * 11 + seed2));
        (tip < 0.24 && (glow2 *= 0.95 * (1 - a * a) + 0.034), j === end && head < 1 && (glow2 *= 0.22));
        for (let l = 0; l < 2; l++) {
          const h = k + l;
          ((pos[3 * h] = p.x),
            (pos[3 * h + 1] = p.y),
            (pos[3 * h + 2] = p.z),
            (tangent[3 * h] = dir.x),
            (tangent[3 * h + 1] = dir.y),
            (tangent[3 * h + 2] = dir.z),
            (lum[4 * h] = 2 * l - 1),
            (lum[4 * h + 1] = width),
            (lum[4 * h + 2] = glow2),
            (lum[4 * h + 3] = hue));
        }
        j &&
          ((idx[inds++] = k - 2),
          (idx[inds++] = k - 1),
          (idx[inds++] = k),
          (idx[inds++] = k),
          (idx[inds++] = k - 1),
          (idx[inds++] = k + 1));
      }
    }
    function grow(start, finish2, seed2, w, power, options = {}) {
      const {
        steps = 32,
        rough = 0.127,
        arc = 0,
        hue = 0,
        children = 0,
        tip = 0.72,
        head = 1,
        level = 0,
        reach = 0.25,
      } = options;
      if (power < 0.018 || head <= 0) return;
      let R2 = rng(seed2),
        S = V2().subVectors(finish2, start),
        length = S.length(),
        D = S.normalize(),
        U2 = V2()
          .crossVectors(D, abs2(D.y) > 0.945 ? cross : up2)
          .normalize(),
        W2 = V2().crossVectors(U2, D);
      const arr = Array(steps + 1);
      ((arr[0] = start), (arr[steps] = finish2));
      function division(lo, hi, jitter) {
        const k = (lo + hi) >> 1;
        if (k === lo) return;
        let i = R2() * 2 - 1,
          j = R2() * 2 - 1;
        ((arr[k] = start.clone().lerpVectors(arr[lo], arr[hi], 0.5))
          .addScaledVector(U2, i * jitter)
          .addScaledVector(W2, j * jitter * 0.85),
          division(lo, k, jitter * 0.568),
          division(k, hi, jitter * 0.568));
      }
      division(0, steps, length * rough);
      for (let j = 1; j < steps; j++) {
        const f = j / steps,
          r = sin2(f * Math.PI);
        ((arr[j].y += r * arc), arr[j].addScaledVector(U2, r * length * 56e-4 * sin2(f * 15 + 12 * clock2 + seed2)));
      }
      draw2(arr, w, power, hue, tip, seed2, head);
      for (let j = 0; j < children; j++) {
        const a = 0.08 + (0.81 * (j + 0.72 * R2())) / children,
          i = min2(steps - 1, max2(1, floor2(a * steps))),
          theta = 6.283185 * R2() + i,
          tail = arr[i].clone(),
          h = length * reach * (0.39 + 0.96 * R2()) * (1 - a * 0.41),
          spread = 0.35 + R2() * 0.76,
          childSeed = seed2 * 41 + 13 * j + 52;
        tail
          .addScaledVector(D, h * (0.38 + 0.53 * R2()))
          .addScaledVector(U2, cos2(theta) * h * spread)
          .addScaledVector(W2, sin2(theta) * h * spread);
        const small = level === 1 || h < 1,
          twig = level === 0 && h > 1.23 && R2() < 0.64;
        grow(arr[i], tail, childSeed, w * (0.177 + 0.188 * R2()), power * (0.328 + 0.38 * R2()), {
          steps: small ? 8 : 32,
          rough: 0.103 + R2() * 0.105,
          arc: arc * 0.111,
          hue: 0.63 * hue + R2() * 0.31,
          children: twig ? 2 : 0,
          tip: 0.055,
          head: min2(1, (head - a) * 5),
          level: 1,
          reach: 0.48,
        });
      }
      return arr;
    }
    function crawl(guard, seed2, t0, t1, a, b, w, level, hue = 0.1) {
      if (level < 0.012) return;
      let R2 = rng(seed2),
        steps = live2 ? 24 : 48,
        arr = [],
        angles = [];
      for (let j = 0; j <= steps; j++) {
        const f = j / steps,
          g2 = sin2(f * Math.PI),
          k = (R2() - 0.5) * 0.046,
          travel = t0 + (t1 - t0) * f + g2 * (k * 0.52 + 0.011 * sin2(f * 23 + seed2)),
          q =
            a +
            (b - a) * f +
            (0.106 * sin2(f * 13 + seed2) + 0.054 * sin2(f * 23 + 23 * seed2) + 0.115 * (R2() - 0.5)) * g2;
        (angles.push([travel, q]), arr.push(guard.point(travel, q, 0.017 + 0.049 * R2())));
      }
      draw2(arr, w, level, hue, 0.075, seed2);
      for (let i = 0; i < (live2 ? 2 : 4); i++) {
        const j = floor2((0.12 + 0.64 * R2()) * steps),
          [tt, aa2] = angles[j],
          f = (i % 2 ? 1 : -1) * (0.17 + R2() * 0.34),
          branch = [arr[j]];
        for (let k = 1; k <= 9; k++)
          branch.push(
            guard.point(
              Math.min(0.963, tt + (0.113 * k) / 9 + 0.015 * (R2() - 0.5)),
              aa2 + (f * k) / 9 + 0.067 * (R2() - 0.5),
              0.044,
            ),
          );
        draw2(branch, w * 0.49, level * 0.66, hue, 0.024, seed2 + i);
      }
    }
    function reset(t, power = 1) {
      ((used = inds = 0), (clock2 = t), (m.uniforms.strength.value = power), (m.uniforms.invH.value = 1 / innerHeight));
    }
    function flush() {
      g.setDrawRange(0, inds);
      for (let a of [g.index, ...Object.values(g.attributes)])
        (a.clearUpdateRanges(),
          a.addUpdateRange(0, a === g.index ? inds : used * 2 * a.itemSize),
          (a.needsUpdate = !0));
      return ((mesh2.visible = inds > 0), used);
    }
    return { reset, flush, grow, crawl, draw: draw2, mesh: mesh2 };
  }
  function streamer(T2, host, u, live2 = !1) {
    const { sin: sin2, cos: cos2, exp, max: max2, min: min2, pow: pow2, floor: floor2, abs: abs2, PI: PI2 } = Math,
      V2 = (...v) => new T2.Vector3(...v),
      root = new T2.Group();
    ((root.name = "BladeStorm"), host.add(root));
    const bolt = discharge(T2, root, live2),
      Z = 5.94,
      Y = 1.24,
      tip = { value: Z },
      drive2 = { value: 0 },
      gain = { value: 0 },
      motion = { value: 0 },
      step = (a, b, x) => {
        let q = min2(1, max2(0, (x - a) / (b - a)));
        return q * q * (3 - 2 * q);
      },
      pulse = (x, a, w) => exp(-(((x - a) / w) ** 2)),
      strips = [
        [0.045, 0.65, 13.8, 1.03],
        [-0.508, 0.333, 16.46, 0.45],
        [0.69, 0.269, 12.4, 0.52],
        [1.378, 0.606, 15.29, 0.83],
        [-1.51, 0.532, 16.4, 0.98],
        [-2.151, 0.265, 10.8, 0.54],
        [2.313, 0.363, 12.73, 0.62],
        [3.13, 0.529, 13.65, 0.91],
        [1.845, 0.134, 11.69, 0.66],
        [-1.119, 0.18, 14.38, 0.69],
      ],
      data = [],
      uv = [],
      idx = [],
      traits = [],
      nx = live2 ? 32 : 86,
      ny = live2 ? 5 : 10;
    for (let a = 0; a < strips.length; a++)
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= ny; j++) {
          const n = uv.length / 2;
          (data.push(a, 0, 0),
            uv.push(i / nx, j / ny),
            traits.push(...strips[a]),
            i * j && idx.push(n - ny - 2, n - 1, n, n - ny - 2, n, n - ny - 1));
        }
    const g = new T2.BufferGeometry();
    for (const [key2, arr, n] of [
      ["position", data, 3],
      ["uv", uv, 2],
      ["traits", traits, 4],
    ])
      g.setAttribute(key2, new T2.Float32BufferAttribute(arr, n));
    g.setIndex(idx);
    const matter = new T2.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        side: T2.DoubleSide,
        forceSinglePass: !0,
        blending: T2.AdditiveBlending,
        uniforms: { ...u, tip, drive: drive2, gain, motion },
        vertexShader: `
   varying vec2 v;varying vec4 channel; varying float dist,stripID,depth;
   uniform float tip,age,drive,motion;
   attribute vec4 traits;
   void main(){
    v=uv;channel=traits;stripID=position.x;
    float side=2.*v.y-1., k=stripID*17.314;
    float d=traits.z*v.x*(.76+.24*drive);
    float phase=d*1.16-18.23*motion+k;
    float tail=smoothstep(1.37,9.,d);
    float theta=traits.x+side*traits.y+.046*tail*sin(phase*.55)+.029*sin(phase*1.25)*tail;
    float span=1.+tail*(.048*sin(phase)+.035*cos(phase*1.68+side));
    float w=(.68*d-.238*max(0.,d-3.81))*span;
    float h=(.506*d-.169*max(0.,d-3.92))*span;
    float y=1.24+cos(theta)*h;
    // 下缘切过地面后贴地撕开，避免从地面下穿回战刃。
    if(y<.19)y=.19+max(-.143,(y-.19)*.119)+.054*tail*sin(phase);
    vec3 p=vec3(sin(theta)*w,y+.08*tail,tip-d);
    dist=d;depth=p.y;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
        fragmentShader: `
   varying vec2 v;varying vec4 channel;varying float dist,stripID,depth;
   uniform sampler2D noiseMap;uniform float age,drive,gain,motion,flash;
   float n(vec2 p){return texture2D(noiseMap,p).r;}
   float spike(float d,float b){return exp(-abs(d)*b);}
   void main(){
    float x=v.x,y=2.*v.y-1.,k=stripID*21.167;
    float phase=x-1.37*motion+k*.163;
    float a=n(vec2(phase*.82,k+.346*y+.027*motion));
    float b=n(vec2(phase*2.46+.094*a,1.71*y+.245*a+k-.066*motion));
    float c=n(vec2(phase*3.17+b*.066,3.91*y+.213*a+.21*b+k));
    float s=smoothstep(1.83,9.1,dist);
    float w=y-(.045+.564*s)*(a-.48+.44*(b-.481));
    float outside=1.-smoothstep(.61,1.,abs(y));
    float torn=1.-smoothstep(.41+.32*a,.79+.197*b,x+.31*abs(y)+.12*(c-.52));
    float veil=(.072+.21*b+.27*c*c)*smoothstep(.34,.76,a+.16*c);
    float folds=spike(w,5.1)*(.31+.64*b)+spike(w+(.32+.035*a),29.)*.197;
    float spine=(spike(w,51.)*.61+spike(w,14.)*.36)*(.58+1.17*c);
    float highlight=smoothstep(.0,.73,abs(y))*(1.-smoothstep(.62,.95,abs(y)));
    float lines=spike((w+.14*b)-.38,76.)*smoothstep(.43,.78,b);
    float sparks=smoothstep(.68,.993,c)*smoothstep(.34,.71,a);
    float cut=1.-smoothstep(.82,.982,x);
    float dash=smoothstep(.62,.93,sin(27.*phase+3.2*a));
    vec3 col=vec3(.039,.044,.93)*veil+vec3(.135,.022,.469)*highlight*(.13+.31*b);
    col+=vec3(.01,.39,1.9)*(.41*folds+.37*sparks+.44*lines);
    col+=vec3(.14,1.25,2.59)*spine*(.36+.22*dash+.32*(1.-s));
    col+=vec3(1.57,2.2,3.7)*(1.-s)*.49*spike(w,113.);
    float net=channel.w*gain*(.83+.173*flash)*outside*torn*cut;
    gl_FragColor=vec4(col*net*(.59+.55*drive)*(.58+.42*smoothstep(.13,1.,depth)),1.);
   }`,
      }),
      veil = new T2.Mesh(g, matter);
    ((veil.name = "SplitPressureFront"), (veil.renderOrder = 6), (veil.frustumCulled = !1), root.add(veil));
    const contacts = [
        [0.027, 1.2, 3.143],
        [8e-3, 2.518, 2.646],
        [1.64, 1.942, 1.822],
        [-1.64, 1.942, 1.822],
        [1.757, 0.531, 2.513],
        [-1.757, 0.531, 2.513],
        [1.121, 2.225, 0.387],
        [-1.121, 2.225, 0.387],
        [2.594, 1.299, -1.562],
        [-2.594, 1.299, -1.562],
        [1.026, 2.75, -3.136],
        [-1.026, 2.75, -3.136],
        [8e-3, 3.173, -3.205],
        [1.039, 2.548, -1.914],
        [-1.039, 2.548, -1.914],
        [1.385, 1.235, 1.763],
        [-1.385, 1.235, 1.763],
      ].map((p) => V2(...p)),
      tipPt = V2(0, Y, Z),
      pairs = [
        [4, 8],
        [7, 11],
        [3, 7],
        [8, 10],
        [15, 2],
        [16, 5],
        [13, 12],
        [1, 3],
        [0, 2],
        [6, 10],
        [9, 11],
        [14, 7],
        [5, 9],
        [0, 16],
        [1, 6],
      ],
      vents = [
        [12, 0.139, 1.31, 14.2],
        [10, 0.908, 1.18, 12.57],
        [11, -1.203, 0.69, 13.79],
        [9, -1.19, 0.12, 15.04],
        [8, 1.26, 0.25, 11.8],
        [7, -0.88, 0.983, 10.56],
        [2, 1.14, 0.56, 16.2],
        [5, -1.15, 0.031, 12.4],
        [3, -1.31, 0.6, 12.71],
        [4, 0.872, -0.043, 10.5],
        [13, 0.382, 1.424, 14.75],
        [6, 0.753, 0.74, 12.41],
      ],
      dir = [0.024, -1.42, 1.421, -2.37, 2.46, 3.151, 0.888],
      ray = (a, d) => {
        const x = (0.68 * d - 0.238 * max2(0, d - 3.81)) * sin2(a),
          y = Y + (0.506 * d - 0.169 * max2(0, d - 3.92)) * cos2(a);
        return V2(x, max2(0.09, y), tip.value - d);
      };
    function paint2(seconds, charge, whip, thrust, flash = 0, visible = 1, limit = Z) {
      let t = seconds;
      if (((root.visible = visible > 2e-3 && (charge > 2e-3 || thrust > 2e-3)), !!root.visible)) {
        ((tip.value = max2(3.34, min2(Z, limit))),
          (tipPt.z = tip.value),
          (drive2.value = thrust),
          (motion.value = t),
          (gain.value = visible * thrust * (live2 ? 1.13 : 0.84)),
          (veil.visible = gain.value > 3e-3),
          bolt.reset(t, visible * (live2 ? 1.12 : 1)));
        for (let i = 0; i < (live2 ? 8 : 14); i++) {
          const age = t * (5.55 + 0.22 * i) + i * 0.728,
            k = floor2(age),
            p = age - k,
            [a, b] = pairs[(i * 3 + k) % pairs.length],
            strength =
              charge * (0.11 + 0.83 * pulse(p, 0.27, 0.163) + 0.45 * pulse(p, 0.658, 0.126)) * (0.63 + 0.23 * flash);
          bolt.grow(contacts[a], contacts[b], 14391 + 71 * k + 509 * i, 0.0128 + 34e-4 * (i % 3), strength, {
            steps: live2 ? 16 : 32,
            rough: 0.101 + 0.021 * (i % 3),
            arc: 0.168 + 0.169 * abs2(sin2(i * 71 + k)),
            children: live2 ? 1 : 3,
            hue: 0.18 + 0.38 * (i % 2),
            reach: 0.239,
            tip: 0.43,
            head: step(1e-3, 0.224, p),
          });
        }
        for (let i = 0; i < (live2 ? 9 : vents.length); i++) {
          const [id2, dx, dy, dz] = vents[i],
            a = contacts[id2];
          let age = t * (2.94 + 0.151 * i) + 0.6180339 * i + 0.104,
            k = floor2(age),
            p = age - k;
          const r = sin2(237.23 * k + 43.61 * i + 11),
            h = cos2(389.15 * i + 91.58 * k),
            e = sin2(537 * k - 73.645 * i);
          let life = step(0, 0.054, p) * (1 - step(0.62, 1, p));
          const luma =
              (0.31 + 0.58 * pulse(p, 0.242, 0.18) + 0.39 * pulse(p, 0.58, 0.078)) * (0.92 + 0.14 * flash) * life,
            tail = (0.49 + 0.235 * (1 + r) + 0.24 * thrust) * dz,
            fan = (0.44 + 0.54 * whip) * (1 - 0.44 * thrust),
            b = V2(
              a.x + fan * (dx * (5.01 + 2.074 * e) + 1.32 * h),
              max2(0.091, a.y + fan * (dy * (4.7 + 2.76 * h) + 1.54 * e)),
              a.z - tail,
            ),
            width = ((i % 4 === 0 ? 0.046 : 0.026) + 7e-3 * h) * (1 - 0.23 * thrust),
            energy = luma * (0.41 + 0.76 * whip) * (0.73 + 0.149 * flash);
          whip > 7e-3 &&
            bolt.grow(a, b, 1391 + k * 119 + i * 1741, width, whip * energy, {
              steps: live2 ? 32 : 64,
              rough: 0.086 + 0.021 * e,
              arc: 0.83 * h + 0.33,
              hue: 0.038 + 0.346 * (i % 3) * 0.5,
              children: live2 ? 3 : 7,
              reach: 0.253,
              tip: 0.064,
              head: 0.041 + 0.959 * step(6e-3, 0.401, p),
            });
        }
        if (thrust > 0.015) {
          for (const j of [0, 4, 5, 1]) {
            let age = t * 8.6 + j * 0.342,
              k = floor2(age),
              p = age - k;
            bolt.grow(
              contacts[j],
              tipPt,
              923 + 151 * j + 31 * k,
              j === 0 ? 0.025 : 0.0145,
              thrust * (j === 0 ? 0.913 : 0.407) * (0.5 + 0.7 * sin2(PI2 * p)),
              {
                hue: 0.1,
                tip: 0.31,
                steps: live2 ? 16 : 32,
                children: live2 ? 1 : 3,
                rough: j === 0 ? 0.037 : 0.072,
                reach: 0.16,
              },
            );
          }
          for (let i = 0; i < (live2 ? 5 : dir.length); i++) {
            const age = t * (4.187 + i * 0.17) + 0.6781 * i,
              k = floor2(age),
              p = age - k,
              amp =
                (0.57 + 0.47 * pulse(p, 0.32, 0.16) + 0.19 * pulse(p, 0.71, 0.18)) * (i < 3 ? 0.77 : 0.414) * thrust,
              a = dir[i] + 0.081 * sin2(83 * k + 22 * i),
              d = 9.39 + 3.36 * sin2(k * 23 + i * 61.7),
              end = ray(a, d);
            bolt.grow(tipPt, end, 50192 + k * 239 + i * 751, i < 3 ? 0.0245 : 0.014, amp, {
              steps: live2 ? 32 : 64,
              rough: 0.0137 + 75e-4 * (i % 3),
              arc: 0.079 * sin2(i * 17 + k * 1.76),
              hue: 0.057 + 0.17 * (i % 2),
              children: live2 ? 2 : 4,
              tip: 0.11,
              reach: 0.181,
            });
          }
        }
        return bolt.flush();
      }
    }
    return { paint: paint2, tipPt, contacts, root, veil };
  }
  const stream = group(chassis);
  ((stream.name = id === 4 ? "TempestWake" : "SiegeWake"), (stream.visible = !1));
  const tex2 = (() => {
      const { min: min2, max: max2, floor: floor2, pow: pow2 } = Math,
        cl = (x) => max2(0, min2(x, 1)),
        ease2 = (a, b, x) => ((x = cl((x - a) / (b - a))), x * x * (3 - 2 * x)),
        mix2 = (a, b, u) => a + (b - a) * u;
      let seed2 = 301301;
      function rand() {
        return ((seed2 = (seed2 * 16807) % 2147483647), seed2 / 2147483647);
      }
      function texture() {
        const data = new Uint8Array(65536),
          v = new Float32Array(256 * 256);
        let sum = 0;
        for (let k = 4; k <= 256; k *= 2) {
          const a = Float32Array.from({ length: k * k }, rand),
            at = (x, y) => a[(x & (k - 1)) + (y & (k - 1)) * k],
            amp = pow2(4 / k, 0.632);
          sum += amp;
          for (let i = 0; i < v.length; i++) {
            const x = ((i % 256) * k) / 256,
              y = (floor2(i / 256) * k) / 256,
              X = floor2(x),
              Y = floor2(y),
              dx = ease2(0, 1, x - X),
              dy = ease2(0, 1, y - Y);
            v[i] += amp * mix2(mix2(at(X, Y), at(X + 1, Y), dx), mix2(at(X, Y + 1), at(X + 1, Y + 1), dx), dy);
          }
        }
        for (let i = 0; i < v.length; i++) data[i] = 255 * cl(0.5 + (v[i] / sum - 0.496) * 1.85);
        const t = new T.DataTexture(data, 256, 256, T.RedFormat);
        return (
          (t.wrapS = t.wrapT = T.RepeatWrapping),
          (t.minFilter = T.LinearMipMapLinearFilter),
          (t.magFilter = T.LinearFilter),
          (t.generateMipmaps = !0),
          (t.needsUpdate = !0),
          t
        );
      }
      return texture();
    })(),
    charged = +(id === 4),
    liveVars = {
      age: { value: 0 },
      heat: { value: 1 },
      flash: { value: 0 },
      speed: { value: 0 },
      storm: { value: charged },
      noiseMap: { value: tex2 },
    },
    kit = charged ? streamer(T, stream, liveVars, !0) : signature(T, stream, liveVars, !0);
  return (
    (mantle.update = function (c, dt) {
      const loading = cin && cin.list.includes(c),
        dashing = c.ult > 0,
        active = state === "fight" && !c.dead && !c.falling,
        desired = active ? (loading ? smooth(0.014, 0.45, cin.t) : dashing ? 1 : 0) : 0;
      this.power = desired || Math.max(0, this.power - 5.9 * dt);
      const bright = this.power,
        drive2 = dashing ? 1 : loading ? 0.21 + 0.74 * smooth(1.82, 2.57, cin.t) : 0.81 * bright;
      if (((stream.visible = active && bright > 4e-3), !stream.visible)) return;
      ((liveVars.age.value = filmTime), (liveVars.speed.value = drive2));
      const f = (liveVars.flash.value = Math.max(
        0,
        loading ? 0.69 * smooth(2.31, 2.57, cin.t) : dashing ? 0.86 * smooth(0.2, 0.62, c.ult) : bright * 0.29,
      ));
      if (charged) {
        const gap = c.p.distanceTo(opponentOf(c).p),
          limit = Math.max(3.34, Math.min(5.94, 0.465 * gap)),
          thrust = loading ? smooth(1.59, 2.064, cin.t) : dashing ? 1 : bright * 0.68,
          arc = loading ? 0.24 + 0.61 * smooth(0.19, 1.32, cin.t) : 0.93;
        kit.paint(filmTime, 0.67, arc, thrust, f, bright, limit);
      } else kit(loading ? smooth(1.28, 1.853, cin.t) : 1, drive2, 5.6, bright);
    }),
    mantle
  );
}
const duoFinishes = {
  6: {
    paint: ["marine", "ocean", "keel", "upper", "scarlet", "oxideRed"],
    silver: ["fin", "spine", "edge", "pearl"],
    rotor: ["alloy", "copper", "copperFace", "buff", "rolled", "oxide"],
    rim: "copper",
    tone: 4369919,
    hot: 14221311,
  },
  7: {
    paint: [
      "amethyst",
      "iris",
      "ultra",
      "deep",
      "heather",
      "eggplant",
      "midnight",
      "raspberry",
      "sangria",
      "violet",
      "irisEdge",
      "blackViolet",
      "ribPurple",
      "burnished",
      "citrine",
      "honey",
      "amber",
      "tangerine",
    ],
    silver: ["mail", "frost", "chrome", "whet", "pauldrons", "cutSilver", "lip", "milled"],
    rotor: ["gunmetal", "tungsten", "whet", "shard", "graphite", "inlay", "lacquer"],
    rim: "tungsten",
    tone: 11150847,
    hot: 16764671,
  },
  8: {
    paint: [
      "feather",
      "orange",
      "rust",
      "copper",
      "brick",
      "flame",
      "cherry",
      "berry",
      "glaze",
      "deep",
      "saffron",
      "citron",
      "or",
      "mustard",
      "ivory",
      "rimPaint",
      "fireEye",
      "irisCore",
      "raven",
      "carbon",
    ],
    silver: ["mail", "frost", "chrome", "whet", "silverline", "foil", "graphite"],
    rotor: ["cherry", "flame", "ivory", "berry", "copper"],
    rim: "cherry",
    hot: 16768888,
    tone: 16729374,
  },
  9: {
    paint: [
      "shell",
      "plating",
      "obsidian",
      "orchid",
      "hyacinth",
      "lilac",
      "coral",
      "bronzelip",
      "nectar",
      "berry",
      "merlot",
      "lens",
      "spinel",
      "petal",
      "amethyst",
      "deep",
      "midnight",
      "hotglass",
      "raven",
      "carbon",
    ],
    silver: ["mail", "frost", "chrome", "whet", "silverline", "foil", "graphite"],
    rotor: ["lilac", "orchid", "hyacinth", "petal", "silverline", "foil", "deep"],
    rim: "silverline",
    hot: 16762100,
    tone: 11679743,
  },
};
function duoMantle(id, chassis, body, light2) {
  const mantle = { power: 0 },
    actor = { root: body, chassis, mantle, light: light2 },
    field = id >= 8 ? wingSilk(id, actor) : id === 6 ? iceField(actor) : lanceField(actor);
  return (
    (mantle.reset = () => {
      (field.reset(), (mantle.power = 0));
    }),
    mantle
  );
}
function impactPulse(root, c, wasActive, key2, volume2) {
  const fx2 = impactFX;
  return !fx2 || fx2.source !== (c.seat ?? c.id) || fx2.id !== vehicleId(c) || fx2.dual || fx2.t >= 0.84
    ? 99
    : (wasActive ||
        (root.position.copy(fx2.p),
        (root.position.y = groundY(root.position) + 0.046),
        (root.rotation.y = atan2(fx2.axis.x, fx2.axis.z)),
        fx2.t < 0.34 && sound.sample(key2, volume2, 1, c.id & 1 ? 0.085 : -0.085)),
      fx2.t);
}
function iceField(seaKing) {
  function makeRime() {
    const root = group(scene);
    ((root.name = "FrostImpact"), (root.visible = !1));
    const heat = { value: 0 },
      elapsed = { value: 0 },
      turn = { value: 0 },
      hit = { value: 0 },
      uniforms = { heat, elapsed, turn, hit },
      sheet = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms,
          transparent: !0,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
          depthWrite: !1,
          forceSinglePass: !0,
          vertexShader: `varying vec2 tex;
        void main(){tex=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 tex;uniform float heat,elapsed,turn,hit;
        float gauss(float d){return exp(-d*d);}
        void main(){
          float r=length(tex);
          if(r>.997)discard;
          float phi=atan(tex.x,tex.y);
          float u=2.*phi+14.*r+1.21*sin(r*5.)-turn*5.9;
          float turbulence=.5+.5*cos(32.*phi+turn*11.+16.*r+sin(45.*r));
          float arm=pow(.5+.5*sin(u+.079*turbulence),5.);
          float rim=gauss((r-.83)*32.);
          float flow=gauss((r-.63)*3.95);
          float fil=gauss(sin(12.*phi+7.83*r+sin(r*9.3)) * 15.);
          float tip=pow(.5+.5*sin(phi*17.-19.*r+turn*11.),9.);
          vec3 shade=vec3(.012,.27,.71)*(.19+.54*arm+.21*turbulence)*flow+
               vec3(.21,.81,1.37)*(rim*(.57+.67*tip)+.42*arm*arm*flow+.35*fil*flow);
          shade+=vec3(.27,.77,1.21)*gauss((r-.52-.22*elapsed)*11.)*hit;
          gl_FragColor=vec4(shade*heat*(1.-.47*hit)*(1.-smoothstep(.887,.996,r)),1.);
        }`,
        }),
      );
    ((sheet.rotation.x = -Math.PI / 2), (sheet.position.y = 0.052), root.add(sheet));
    const lattice2 = new T.InstancedBufferGeometry(),
      base = new T.OctahedronGeometry(1, 0);
    lattice2.setAttribute("position", base.attributes.position);
    const numbers = [];
    for (let i = 0; i < 218; i++)
      numbers.push((i * 0.618033989) % 1, (i * 0.341285) % 1, (i * 0.1845637) % 1, (i * 0.77461) % 1);
    (lattice2.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(numbers), 4)),
      (lattice2.instanceCount = 218));
    const shards = new T.Mesh(
      lattice2,
      new T.ShaderMaterial({
        uniforms,
        transparent: !0,
        depthWrite: !1,
        side: T.DoubleSide,
        forceSinglePass: !0,
        blending: T.AdditiveBlending,
        vertexShader: `attribute vec4 a;uniform float heat,elapsed,turn,hit;varying vec3 v;varying float g;
       void main(){
         float age=mix(fract(turn*1.12+a.y),clamp(elapsed*(.95+.32*a.z)-.074*a.y,0.,1.),hit);
         float phi=a.x*6.283185+turn*(1.-hit)*3.45+age*1.45;
         float r=mix(2.42+a.z*2.12,1.73+age*(4.01+7.49*a.z),hit);
         float y=age*(1.-age)*mix(2.82+6.*a.w,6.58+a.w*13.32,hit);
         vec3 p=vec3(sin(phi)*r,.075+y,cos(phi)*r);
         float f=sin(3.1415926*age);
         vec3 b=position*vec3(.53,1.94,.29)*(.023+.16*a.w*a.w)*f*(.6+hit*.99);
         float c=cos(6.28*a.y+age*8.3),s=sin(6.28*a.y+age*8.3);
         b.xy=mat2(c,-s,s,c)*b.xy;b.xz=mat2(c,-s,s,c)*b.xz;
         v=p+b;g=heat*f*(.42+.58*a.y);
         gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
       }`,
        fragmentShader: `varying vec3 v;varying float g;
       void main(){vec3 n=normalize(cross(dFdx(v),dFdy(v))+vec3(.00001));
         float lit=abs(dot(n,vec3(.483,.666,.56)));
         gl_FragColor=vec4(g*(vec3(.033,.576,1.29)+vec3(.981,1.63,2.149)*lit*lit),1.);
       }`,
      }),
    );
    ((shards.frustumCulled = !1), root.add(shards));
    const stain = new T.Mesh(
      sheet.geometry,
      new T.ShaderMaterial({
        uniforms,
        transparent: !0,
        depthWrite: !1,
        side: T.DoubleSide,
        forceSinglePass: !0,
        vertexShader: sheet.material.vertexShader,
        fragmentShader: `varying vec2 tex;uniform float elapsed,hit,heat,turn;
       void main(){
         float r=length(tex),a=atan(tex.x,tex.y);
         float spiral=2.*a+14.*r+1.21*sin(r*5.)-turn*5.9;
         float wave=pow(.5+.5*sin(spiral),5.);
         float broken=sin(51.*r+3.67*sin(a*6.+9.*r-turn*8.)-elapsed*9.);
         float h=pow(.5+.5*sin(spiral*3.+broken*.7),9.);
         float edge=1.-smoothstep(.53,.957,r);
         vec3 water=mix(vec3(.002,.025,.112),vec3(.013,.476,.764),.58*wave+.196*h+.082*broken);
         gl_FragColor=vec4(water,hit*heat*edge*.893*smoothstep(0.,.081,elapsed));
       }`,
      }),
    );
    ((stain.rotation.x = -Math.PI / 2), (stain.position.y = 0.042), (stain.renderOrder = -3), root.add(stain));
    const lipG = new T.PlaneGeometry(1, 1, 208, 8),
      lip = new T.Mesh(
        lipG,
        new T.ShaderMaterial({
          uniforms,
          transparent: !0,
          depthWrite: !1,
          side: T.DoubleSide,
          forceSinglePass: !0,
          vertexShader: `varying vec4 along; uniform float elapsed,turn,hit;
        void main(){
          float a=uv.x*6.283185+turn*1.32,v=uv.y;
          float k=sin(4.*a+8.3*elapsed);
          float chop=.5+.19*sin(13.*a-6.81*elapsed)+.137*sin(42.*a+21.*elapsed)+.146*sin(37.*a-32.*elapsed);
          float life=smoothstep(0.,.133,elapsed)*(1.-smoothstep(.341,.953,elapsed));
          float phi=a-.227*v;
          float r=(.575+.123*sin(v*2.6)+.066*v+.039*k+.038*chop);
          float high=life*v*(.314+.594*chop+.245*k+.436*pow(chop,3.));
          vec3 p=vec3(cos(phi)*r,high-.024,sin(phi)*r);
          along=vec4(uv,life*hit,chop);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
          fragmentShader: `varying vec4 along;uniform float elapsed;
        void main(){
          float f=along.x*6.283185,v=along.y;
          float n=.5+.189*sin(43.*f+v*7.)+.154*sin(117.*f+23.*v-31.*elapsed)+.126*sin(14.*f+4.*v);
          float crest=exp(-93.*pow(abs(v-.831+.16*(n-.49)),2.));
          float edge=smoothstep(0.,.235,v)*(1.-smoothstep(.72,1.,v-.087*n));
          vec3 c=mix(vec3(.004,.057,.221),vec3(.051,.659,1.51),v*(n+.33));
          c+=vec3(.85,1.265,1.66)*crest*(.33+n*1.35);
          gl_FragColor=vec4(c,edge*along.z*(.53+.25*along.w));
        }`,
        }),
      );
    ((lip.frustumCulled = !1), (lip.renderOrder = 1), root.add(lip));
    let clock2 = 99;
    function reset() {
      ((root.visible = !1), (clock2 = 99), (hit.value = 0));
    }
    function update2(c, dt, power) {
      if (state !== "fight" || c.out || c.falling || c.dead) {
        reset();
        return;
      }
      clock2 = impactPulse(root, c, clock2 < 0.86, "seaKingBreak", 0.581);
      const broke = clock2 < 0.86;
      (broke || root.position.copy(seaKing.root.position),
        (heat.value = broke ? 1 - smooth(0.15, 0.86, clock2) : power * 0.924),
        (hit.value = +broke),
        (elapsed.value = broke ? clock2 / 0.86 : 0));
      const r = broke ? 3.54 + 7.16 * (1 - Math.exp(-clock2 * 6.4)) : 3.45 + power * 1.629;
      ((stain.visible = lip.visible = broke),
        broke && (stain.scale.set(r, r, 1), lip.scale.set(r, 1.17, r)),
        sheet.scale.set(r, r, 1),
        (root.visible = heat.value > 3e-3),
        (turn.value = filmTime));
    }
    return { reset, update: update2 };
  }
  const rime = makeRime(),
    stream = group(seaKing.chassis),
    pulse = { value: 0 },
    age = { value: 0 },
    reach = { value: 0 };
  ((stream.name = "IceWake"), (stream.visible = !1));
  const num = 72,
    verts = [],
    tex2 = [],
    faces = [];
  for (let k = 0; k <= num; k++) {
    const u = k / num,
      n = k * 2;
    (verts.push(0, 0, 0, 0, 0, 0), tex2.push(u, -1, u, 1), k && faces.push(n - 2, n - 1, n, n, n - 1, n + 1));
  }
  const lattice = new T.BufferGeometry();
  (lattice.setIndex(faces),
    lattice.setAttribute("position", new T.Float32BufferAttribute(verts, 3)),
    lattice.setAttribute("uv", new T.Float32BufferAttribute(tex2, 2)));
  for (let i = 0; i < 10; i++) {
    const mat = new T.ShaderMaterial({
        uniforms: { pulse, age, reach, rank: { value: i } },
        side: T.DoubleSide,
        depthWrite: !1,
        transparent: !0,
        blending: T.AdditiveBlending,
        forceSinglePass: !0,
        vertexShader: `
        varying vec2 fuv;uniform float rank,age,reach;
        void main(){
          float u=uv.x,r=rank;fuv=uv;
          float h=sin(u*3.1415926);
          vec3 p;
          if(r<2.){
            float a=age*7.+r*3.141593-u*4.3;
            float radius=1.95+h*(.44+.38*reach)+.174*uv.y;
            p=vec3(sin(a)*radius,1.415+.215*sin(a+age*3.)+.24*u+.12*uv.y,1.37+cos(a)*radius);
          }else{
            float side=mod(r,2.)*2.-1.;
            float phase=age*9.-u*7.+floor(r*.5)*1.42;
            p=vec3(side*(1.271+1.02*h+.338*cos(phase)+.19*uv.y),
              1.08+r*.121+.326*sin(phase)+(.127+.186*h)*uv.y+.52*u,
              3.-u*(6.541+11.67*reach));
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
        fragmentShader: `
        varying vec2 fuv;uniform float pulse,age,reach;
        void main(){
          float u=fuv.x,y=abs(fuv.y);
          float body=max(0.,1.-y);
          float v=(.57*body*body+1.41*pow(body,12.))*smoothstep(0.,.16,u)*(1.-smoothstep(.24,1.,u));
          vec3 c=mix(vec3(.068,.312,1.),vec3(.367,1.61,2.3),body*body);
          gl_FragColor=vec4(v*c*pulse*(.867+.126*cos(age*22.-27.*u)),1.);
        }`,
      }),
      layer = new T.Mesh(lattice, mat);
    ((layer.frustumCulled = !1), stream.add(layer));
  }
  return (
    (seaKing.mantle.update = function (c, dt) {
      const loading = cin && cin.list.includes(c),
        dashing = c.ult > 0,
        liveCast = state === "fight" && !c.out && !c.dead && !c.falling,
        desired = liveCast ? (loading ? smooth(0.014, 0.45, cin.t) : dashing ? 1 : 0) : 0;
      ((this.power = desired || Math.max(0, this.power - 4.7 * dt)),
        (pulse.value = this.power),
        (reach.value = dashing ? 1 : loading ? 0.12 + 0.32 * smooth(1.75, 2.57, cin.t) : this.power * 0.44),
        (age.value = filmTime),
        rime.update(c, dt, this.power),
        (stream.visible = liveCast && this.power > 4e-3));
    }),
    rime
  );
}
function lanceField(bloodRider) {
  function makeUmbraImpact() {
    const root = group(scene);
    ((root.name = "UmbraImpact"), (root.visible = !1));
    const heat = { value: 0 },
      elapsed = { value: 0 },
      turn = { value: 0 },
      hit = { value: 0 },
      fly = { value: 0 },
      uniforms = { heat, elapsed, turn, hit, fly },
      mat = (vertexShader, fragmentShader) =>
        new T.ShaderMaterial({
          uniforms,
          transparent: !0,
          blending: T.AdditiveBlending,
          depthWrite: !1,
          side: T.DoubleSide,
          forceSinglePass: !0,
          vertexShader,
          fragmentShader,
        }),
      flash = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        mat(
          `
      varying vec2 st;
      void main(){st=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `
      uniform float heat,elapsed,turn,hit;varying vec2 st;
      float g(float r,float k){return exp(-k*r*r);}
      void main(){
        vec2 p=st;float r=length(st);float a=atan(st.x,st.y);
        float e=.5+.5*sin(19.*a+turn*.8);
        float v=pow(e,10.)*g(r-.46,13.);
        vec3 c=vec3(.454,.018,.834)*g(r-.615,16.)*(.51+.31*cos(6.*a+turn*5.1));
        c+=vec3(.713,.123,1.21)*v*.47;
        float j=g(p.x-.304*p.y,1386.)+g(p.x+.304*p.y,1386.);
        vec3 ic=vec3(.315,.734,1.247)*j+vec3(.462,.029,.914)*(.37*g(r-.473,9.)+2.42*v);
        ic+=vec3(1.04,.168,.629)*pow(.5+.5*cos(53.*a+12.*r),21.)*1.2;
        gl_FragColor=vec4(mix(c,ic,hit)*heat*(1.-smoothstep(.54,1.,r)),1.);
      }`,
        ),
      );
    ((flash.rotation.x = -Math.PI * 0.5), (flash.position.y = 0.061), root.add(flash));
    const lattice = new T.InstancedBufferGeometry(),
      base = new T.OctahedronGeometry(1, 0);
    lattice.setAttribute("position", base.attributes.position);
    const ns = [];
    for (let i = 0; i < 184; i++)
      ns.push((i * 0.618033989) % 1, (i * 0.341285) % 1, (i * 0.1845637) % 1, (i * 0.77461) % 1);
    (lattice.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(ns), 4)), (lattice.instanceCount = 184));
    const crystal = new T.Mesh(
      lattice,
      mat(
        `
       attribute vec4 a;uniform float heat,elapsed,turn,hit,fly;
       varying vec3 v;varying float f,tint;
       void main(){
         float age=clamp(elapsed*(.937+.64*a.z)-.066*a.y,0.,1.);
         float phi=a.x*6.283185;
         float speed=5.+7.29*a.z;
         float r=.185+speed*age*(1.67-.714*age);
         vec3 dir=vec3(sin(phi),0.,cos(phi));
         float vy=(4.31+13.51*a.w);
         float h=1.37+age*(vy*(1.-age)-1.37);
         vec3 c=dir*r;c.y=h;
         vec3 tangent=normalize(dir*speed*(1.68-1.38*age)+vec3(0.,vy*(1.-2.*age)-1.37,0.));
         vec3 right=vec3(dir.z,0.,-dir.x),up=cross(tangent,right);
         float span=(.029+.127*a.w*a.w)*(1.-age);
         float len=(.217+1.18*a.y*a.y)*(1.-age);
         float wind=turn*13.+a.w*23.;
         vec3 b=tangent*len*position.z+span*(right*position.x+up*position.y);
         if(a.z<.41){
            b=tangent*len*.57*position.z+(right*(cos(wind)*position.x-sin(wind)*position.y)+up*(sin(wind)*position.x+cos(wind)*position.y))*span*1.29;
         }
         // 回场时小棱沿车身两侧掠行，命中后部分棱矛沿入射方向穿出。
         vec3 ring=vec3(4.16*sin(phi+turn),1.37+sin(turn*2.16+phi)+1.51*a.w,3.71*cos(phi+turn)-1.21);
         vec3 stream=vec3(sign(sin(phi))*(2.861+a.y*1.627),.39+a.w*3.943,2.421-10.39*a.x+.346*cos(turn*6.72+phi));
         vec3 idle=mix(ring+position*vec3(.123,.661,.123),stream+vec3(.127*position.x,.119*position.y,position.z*(.726+.916*a.w)),fly);
         if(a.y>.68){
           c.x*=.53;c.z=.23+age*(14.+9.*a.z);c.y=1.387+age*(1.-age)*(.817+12.71*a.w);
           b=position*vec3(span*.531,span*.531,len*1.87);
         }
         v=mix(idle,c+b,hit);
         f=heat*(.36+.83*a.w)*mix((1.-step(.084,a.z))*.533,smoothstep(.004,.064,age)*(1.-smoothstep(.544,.994,age)),hit);
         tint=fract(a.x*37.836+a.w*.273)+hit*step(.76,a.z);
         gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
       }`,
        `
       varying vec3 v;varying float f,tint;
       void main(){
         vec3 n=normalize(cross(dFdx(v),dFdy(v))+vec3(.000001));
         float k=abs(dot(n,vec3(.514,.721,.471)));
         vec3 c=mix(vec3(.814,.022,1.52),vec3(.027,.783,1.71),step(.59,tint));
         if(tint>=1.)c=vec3(2.77,1.064,.173);
         gl_FragColor=vec4(c*(.51+1.47*k*k)*f,1.);
       }`,
      ),
    );
    ((crystal.frustumCulled = !1), root.add(crystal));
    const cut = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      mat(
        `
      varying vec2 st;
      void main(){
        st=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(0.,1.476,0.,1.);
        p.xy+=position.xy*vec2(6.06,2.69);
        gl_Position=projectionMatrix*p;
      }`,
        `
      uniform float elapsed;varying vec2 st;
      void main(){
        float u=st.x,y=st.y-.397*u,fade=1.-smoothstep(.023,.217,elapsed);
        vec3 c=vec3(.314,.875,1.74)*exp(-671.*y*y)+vec3(1.13,.04,1.72)*exp(-224.*y*y);
        c+=vec3(.632,.123,1.243)*exp(-1412.*pow(abs(st.y+.196*u),2.));
        c+=vec3(1.04,.277,1.14)*exp(-11.22*length(st));
        gl_FragColor=vec4(c*.79*fade*(1.-smoothstep(.04,.973,abs(u))),1.);
      }`,
      ),
    );
    ((cut.frustumCulled = !1), (cut.visible = !1), root.add(cut));
    let age = 99;
    function reset() {
      ((age = 99), (hit.value = 0), (root.visible = cut.visible = !1));
    }
    function update2(c, dt, power) {
      if (state !== "fight" || c.out || c.falling || c.dead) {
        reset();
        return;
      }
      age = impactPulse(root, c, age < 0.83, "bloodRiderBreak", 0.94);
      const broken = age < 0.83;
      (broken || (root.position.copy(bloodRider.root.position), (root.rotation.y = c.a)),
        (fly.value = driveUniforms.reach.value),
        (hit.value = +broken),
        (elapsed.value = broken ? age / 0.83 : 0),
        (turn.value = filmTime),
        (heat.value = broken ? 0.842 * (1 - smooth(0.102, 0.732, age)) : power * 0.84));
      const size = broken ? 1.55 + 7.23 * (1 - Math.exp(-age * 8.34)) : 3.21 + 1.78 * power;
      (flash.scale.set(size, size, 1), (root.visible = heat.value > 2e-3), (cut.visible = broken && age < 0.303));
    }
    return { reset, update: update2 };
  }
  const umbra = makeUmbraImpact(),
    wake = group(bloodRider.chassis);
  wake.name = "ShadowLance";
  const driveUniforms = { amount: { value: 0 }, reach: { value: 0 }, clock: { value: 0 }, tip: { value: 3.42 } },
    flag = new T.PlaneGeometry(1, 1, 52, 4);
  for (let j = 0; j < 21; j++) {
    const lance = new T.Mesh(
      flag,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        forceSinglePass: !0,
        transparent: !0,
        depthWrite: !1,
        blending: T.AdditiveBlending,
        uniforms: { ...driveUniforms, id: { value: j } },
        vertexShader: `
        varying vec2 st;varying float tone,scaleFX;
        uniform float amount,reach,clock,tip,id;
        void main(){
          float u=uv.x,w=uv.y;st=uv;
          vec3 p;float side=mod(id,2.)*2.-1.;
          float y=1.456+.191*reach;
          // 接续演出中的冷色锋芯，翼刃先缩后张，命中前仍跟随真实车距。
          float strain=1.-smoothstep(4.71,10.20,tip);
          if(id<2.){
             float a=id*3.14159+clock*9.4-4.2*u;
             float r=2.01+.42*sin(u*3.14159)+.274*w;
             p=vec3(r*sin(a),1.396+.384*cos(a+clock*2.)+.242*w,1.37+r*cos(a));
             scaleFX=(1.-.48*reach)*sin(u*3.14159);tone=1.;
          }else if(id<4.){
             p=vec3(0.,y,tip-u*(tip-2.461));
             if(id<3.)p.y+=(w-.5)*(.096+u*.73);
             else p.x+=(w-.5)*(.096+u*.73);
             scaleFX=reach*1.4;tone=0.;
          }else if(id<12.){
             float j=floor(id*.5)-2.;
             float k=sin(u*3.14159);
             float width=j==0.?1.35:j==1.?3.84:j==2.?4.26:2.69;
             float h=j==0.?6.19:j==1.?.148:j==2.?3.717:.947;
             p=mix(vec3(0.,y,tip),vec3(side*width*(1.-strain*.23),mix(h,y,strain*.47),-3.885-2.81*j),u);
             p+=vec3(-side*.717,.37*sin(id),-3.97)*k*w;
             p.y+=.128*k*sin(clock*12.7+id*1.7);
             scaleFX=reach*(.976-.29*strain);tone=smoothstep(.142,.553,u);
          }else{
             float j=floor(id*.5)-6.;
             float k=sin(u*3.14159);
             float a=clock*7.429+id*2.4-5.63*u;
             float radius=1.558+.251*j+.533*sin(a)*k+.41*reach;
             p=vec3(radius*side,1.411+.322*j+.612*cos(a)*k+(.18+.431*k)*(w-.5),2.19-u*(7.53+11.61*reach));
             scaleFX=k*(.46+.43*reach);tone=.76+.239*sin(id*13.217);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
        fragmentShader: `
        varying vec2 st;varying float tone,scaleFX;
        uniform float amount,reach,clock,tip,id;
        void main(){
          float u=st.x, d=abs(st.y-.5);
          vec3 c=mix(vec3(.021,.736,1.581),vec3(.667,.024,1.117),tone);
          float b=exp(-18.*d*d)*.53+.84*exp(-147.*d*d);
          if(id>=4.&&id<12.){
             b=.081+.239*exp(-5.*st.y)+1.71*exp(-164.*st.y*st.y)+.414*exp(-229.*(st.y-.87)*(st.y-.87));
             b*=.76+.233*cos(7.*u+id*3.14159+clock*16.);
          }
          if(id>=2.&&id<4.)c+=vec3(.079,.342,.452);
          gl_FragColor=vec4(c*amount*scaleFX*b*(1.-smoothstep(.388,1.,u)),1.);
        }`,
      }),
    );
    ((lance.frustumCulled = !1), wake.add(lance));
  }
  return (
    (bloodRider.mantle.update = function (c, dt) {
      const casting = cin && cin.list.includes(c),
        dash = c.ult > 0,
        live2 = state === "fight" && !c.out && !c.dead && !c.falling,
        power = live2 ? (casting ? smooth(0.041, 0.381, cin.t) : dash ? 1 : 0) : 0;
      this.power = power || Math.max(0, (this.power || 0) - 4.816 * dt);
      const k = dash ? 1 : casting ? smooth(1.18, 2.16, cin.t) : Math.max(0, driveUniforms.reach.value - dt * 9);
      ((driveUniforms.amount.value = this.power),
        (driveUniforms.reach.value = k),
        (driveUniforms.clock.value = filmTime));
      const enemy = opponentOf(c),
        limit = enemy ? Math.max(3.315, c.p.distanceTo(enemy.p) - 3.59) : 3.315;
      ((driveUniforms.tip.value = Math.min(3.32 + 7.638 * k, limit)),
        (wake.visible = live2 && this.power > 4e-3),
        umbra.update(c, dt, this.power));
    }),
    umbra
  );
}
function makePierceLens() {
  const base = camera.position.clone(),
    target = look.clone(),
    axis = front(0),
    right = side(0),
    anchor = base.clone(),
    eye = base.clone(),
    aim = base.clone(),
    to = base.clone();
  let decorated = !1,
    focal = 0,
    driving = !1,
    dashAt = 0,
    released = -1;
  const lastAim = aim.clone(),
    lastEye = eye.clone();
  let lastFov = 49;
  function restore() {
    decorated && (camera.position.copy(base), look.copy(target), (camera.fov = focal), (decorated = !1));
  }
  function clear() {
    (restore(), (driving = !1), (released = -1));
  }
  function frame2() {
    const A2 = cars[localSeat()],
      B2 = A2 && opponentOf(A2),
      ratio = W / H;
    if (
      state !== "fight" ||
      !A2 ||
      !B2 ||
      vehicleId(A2) < 7 ||
      finish ||
      A2.falling ||
      B2.falling ||
      A2.out ||
      B2.out ||
      A2.dead ||
      B2.dead ||
      dualView ||
      config.short ||
      exchange ||
      peril ||
      A2.rim ||
      B2.rim ||
      (cin && (cin.list.length !== 1 || cin.list[0] !== A2))
    ) {
      ((driving = !1), (released = -1));
      return;
    }
    const warm = cin && cin.list.length === 1 && cin.list[0] === A2,
      clash2 = impactFX?.pierced && impactFX.source === (A2.seat ?? A2.id) && !cin ? impactFX : null,
      age = clash2 ? clash2.t : -1,
      dash = A2.ult > 0;
    (warm && ((driving = !1), (released = -1)),
      dash && !driving && (axis.copy(front(A2.a)), right.copy(side(A2.a)), (driving = !0), (dashAt = filmTime)),
      clash2 && (driving = !1),
      !dash && !warm && !clash2 && driving && ((released = filmTime), (driving = !1)));
    const miss = released >= 0 ? filmTime - released : -1;
    if ((!warm && !dash && !clash2 && (miss < 0 || miss >= 0.49)) || age >= 0.616) return;
    const start = warm ? (vehicleId(A2) >= 8 ? smooth(1.748, 1.955, cin.t) : smooth(2.069, 2.407, cin.t)) : 1;
    if (start <= 0) return;
    (warm && (axis.copy(front(A2.a)), right.copy(side(A2.a))),
      base.copy(camera.position),
      target.copy(look),
      (focal = camera.fov));
    const gap = A2.p.distanceTo(B2.p),
      rush2 = clash2 ? 1 : dash ? smooth(0, 0.288, filmTime - dashAt) : 0,
      arrive = clash2 ? 1 : 1 - smooth(7.52, 21.64, gap),
      push = 0.33 * rush2 + 0.67 * arrive,
      ratioFit = Math.max(1, 1.74 / ratio),
      recoil = clash2 ? Math.sin(Math.min(1, age / 0.144) * Math.PI) : 0,
      handoff = clash2 ? smooth(0.067, 0.574, age) : 0;
    let strength = start,
      lens2 = mix(47.81, 43.72, push) + 0.73 * recoil;
    if (!warm && !dash && !clash2)
      (eye.copy(lastEye), aim.copy(lastAim), (lens2 = lastFov), (strength = 1 - smooth(0, 0.49, miss)));
    else {
      const span = clash2 ? Math.min(15.65, gap) : gap,
        setback = mix(0.066, 0.148, push) + 0.029 * recoil,
        distance =
          (10.83 + span * 0.492 + 0.42 * recoil + 2.93 * (1 - arrive) + 0.57 * smooth(0, 0.14, age)) * ratioFit;
      if (
        (aim.copy(A2.p).lerp(B2.p, clash2 ? 0.488 - 0.126 * smooth(0.044, 0.3, age) : mix(0.496, 0.488, push)),
        (aim.y += 1.325 + 0.095 * push + mix(bankAbove(A2), bankAbove(B2), 0.49)),
        eye
          .copy(aim)
          .addScaledVector(right, distance * Math.cos(setback))
          .addScaledVector(axis, -distance * Math.sin(setback)),
        (eye.y += distance * (0.144 + 0.013 * push + 0.019 * recoil)),
        warm && vehicleId(A2) >= 8)
      ) {
        const t = cin.t,
          pose = bridgePose(t),
          open = smooth(2.074, 2.368, t),
          hold = 1 - smooth(2.363, 2.572, t),
          fit = Math.max(1, 16 / 9 / ratio),
          closeAim = anchor.copy(A2.p).addScaledVector(axis, pose[5]);
        closeAim.y += pose[4] + bankAbove(A2);
        const closeEye = to
          .copy(closeAim)
          .addScaledVector(right, pose[0] * fit)
          .addScaledVector(axis, (pose[2] - pose[5]) * fit);
        ((closeEye.y += (pose[1] - pose[4]) * fit),
          eye.addScaledVector(right, 1.45 * hold * ratioFit),
          (eye.y += 0.78 * hold),
          aim.lerp(closeAim, 1 - open),
          eye.lerp(closeEye, 1 - open),
          (lens2 = mix(pose[6], lens2 + 0.73 * hold, open)));
      }
      if (clash2) {
        const raw = anchor.copy(base).sub(target),
          dst = Math.hypot(raw.x, raw.z),
          yaw = Math.atan2(-raw.dot(axis), raw.dot(right)),
          swing = setback + angle(yaw - setback) * handoff,
          arc = mix(distance, dst, handoff),
          y = mix(eye.y - aim.y, raw.y, handoff);
        (aim.lerp(target, handoff),
          eye
            .copy(aim)
            .addScaledVector(right, arc * Math.cos(swing))
            .addScaledVector(axis, -arc * Math.sin(swing)),
          (eye.y += y),
          (lens2 = mix(lens2, focal, handoff)),
          (strength *= 1 - smooth(0.522, 0.614, age)));
      }
      (lastEye.copy(eye), lastAim.copy(aim), (lastFov = lens2));
    }
    if (
      (look.lerp(aim, strength),
      camera.position.lerp(eye, strength),
      (camera.position.y = max(groundY(camera.position) + 1.1, camera.position.y)),
      clash2 && config.shake)
    ) {
      const impulse = Math.exp(-age * 21) * strength;
      (camera.position.addScaledVector(axis, 0.165 * Math.sin(age * 84) * impulse),
        (camera.position.y += 0.062 * Math.sin(age * 69) * impulse));
    }
    ((camera.fov = mix(focal, lens2, strength)),
      camera.lookAt(look),
      camera.updateProjectionMatrix(),
      camera.updateMatrixWorld(),
      sky.position.copy(camera.position),
      to.copy(collisionPoint).project(camera),
      U.focus.value.set(clamp(0.5 + 0.5 * to.x), clamp(0.5 + 0.5 * to.y)),
      (decorated = !0));
  }
  return { restore, frame: frame2, clear };
}
let pierceLens;
function bridgePose(t) {
  const ease2 = (a, b) => {
      const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
      return u * u * (3 - 2 * u);
    },
    swing = ease2(1.828, 2.006),
    glide = ease2(1.93, 2.214);
  return [
    6.51 + 5.47 * swing + 1.42 * glide,
    1.58 + 1.49 * swing + 0.634 * glide,
    8.56 - 4.08 * swing + 0.26 * glide,
    0,
    1.48 - 0.058 * swing,
    1.46 + 1.38 * swing + 0.483 * glide,
    34.17 + 2.19 * swing + 0.68 * glide,
    -0.046 * (1 - swing),
  ];
}
function wingSilk(id, unitRig) {
  function makeRays(n, steps) {
    const sheet = new T.PlaneGeometry(1, 1, steps, 6),
      g = new T.InstancedBufferGeometry();
    (g.setIndex(sheet.index),
      g.setAttribute("position", sheet.attributes.position),
      g.setAttribute("uv", sheet.attributes.uv));
    const data = [];
    for (let i = 0; i < n; i++) data.push(i, (i * 0.61803399) % 1, (i * 0.41421356) % 1, (i * 0.189319) % 1);
    return (
      g.setAttribute("seed", new T.InstancedBufferAttribute(new Float32Array(data), 4)),
      (g.instanceCount = n),
      g
    );
  }
  function makeDuoImpact() {
    const root = group(scene);
    ((root.name = "DuoImpact"), (root.visible = !1));
    const heat = { value: 0 },
      elapsed = { value: 0 },
      turn = { value: 0 },
      hit = { value: 0 },
      fly = { value: 0 },
      uniforms = { heat, elapsed, turn, hit, fly },
      mat = (vertexShader, fragmentShader) =>
        new T.ShaderMaterial({
          defines: { IS_PHOENIX: id === 8 ? "1.0" : "0.0" },
          uniforms,
          transparent: !0,
          blending: T.AdditiveBlending,
          depthWrite: !1,
          side: T.DoubleSide,
          forceSinglePass: !0,
          vertexShader,
          fragmentShader,
        }),
      flash = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        mat(
          `
      varying vec2 st;
      void main(){st=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `
      uniform float heat,elapsed,turn,hit;varying vec2 st;
      float g(float r,float k){return exp(-k*r*r);}
      void main(){
        vec2 p=st;float r=length(st);float a=atan(st.x,st.y);
        float F=IS_PHOENIX;
        float edge=.66-.082*abs(sin(8.*a)),m=pow(.5+.5*cos(16.*a),37.);
        vec3 hot=mix(vec3(.751,.092,1.46),vec3(1.68,.49,.251),F);
        vec3 cold=mix(vec3(1.17,.093,.77),vec3(1.13,.077,.746),F);
        float plume=pow(.5+.5*cos(a*23.-turn*2.+r*6.),6.);
        vec3 c=hot*.47*g(r-.617,55.)+cold*.46*g(r-.61,540.)+.14*hot*plume;
        vec3 ic=F>.5?hot*(.44*g(r-.61,63.)+.77*plume)+cold*1.15*g(r-.684,229.):hot*(m+.41*g(r-.49,31.))+cold*(g(r-edge,861.)+g(r-edge*.53,651.)+.64*g(r-edge*1.27,1368.));
        gl_FragColor=vec4(mix(c,ic,hit)*heat*(1.-smoothstep(.54,1.,r)),1.);
      }`,
        ),
      );
    ((flash.rotation.x = -Math.PI * 0.5), (flash.position.y = 0.061), root.add(flash));
    const nova = new T.Mesh(
      makeRays(136, 32),
      mat(
        `
      attribute vec4 seed;uniform float elapsed,heat,turn;
      varying vec2 st;varying float strength,tint,kind;
      void main(){
       float u=uv.x,d=uv.y*2.-1.,i=seed.x,k=seed.y,v=sin(3.141593*u),F=IS_PHOENIX;
       float age=clamp(elapsed*(1.2+seed.w*.61)-seed.z*.074,0.,1.);
       float theta=k*6.283185,r=age*(1.56-.57*age)*(3.25+seed.w*7.1);
       vec3 dir=vec3(sin(theta),0.,cos(theta)),ortho=vec3(dir.z,0.,-dir.x);
       float height=1.47*(1.-age)+age*(1.-age)*(3.1+seed.z*17.);
       vec3 p=dir*r+vec3(0.,height,0.);
       st=vec2(u,d);tint=k;kind=0.;strength=heat*(1.-smoothstep(.44,.99,age));
       if(i<80.&&F<.5){
        float snap=smoothstep(.218,.481,elapsed),part=smoothstep(.46,.78,elapsed);
        float a=6.283185*mod(i,16.)/16.+.11+.136*snap,extent=.31+7.46*(1.-exp(-elapsed*8.1))*(1.-.47*snap)+1.94*part;
        bool spoke=i<16.;
        float m=spoke?u:floor(i/16.)*.231*(1.-.072*v*(1.-.82*snap)),off=spoke?.071*d:0.;
        if(!spoke){a+=u*.392699;m+=.059*d/extent;}
        float radius=extent*m;
        p=vec3(.35*radius*sin(a)-.24*radius*radius/extent,1.51+cos(a)*radius*.76-sin(a)*off,extent*.466+sin(a)*radius+cos(a)*off);
        p.x+=.052*d;
        p.z+=snap*1.19+part*seed.y*2.16;
        p.y+=part*(seed.z-.17)*2.85;
        float bright=exp(-39.*abs(elapsed-.351));
        strength*=(spoke?v*1.82:1.57)*(1.+.65*bright)*(1.-part*.72);kind=1.;
       }else if(i<38.){
        float side=mod(i,2.)*2.-1.,e=floor(i*.5)/18.,w=.59+5.*(1.-exp(-elapsed*8.9));
        p=vec3(side*w*u*(.613+e),1.46+w*u*(.08+e*.81)+.256*d*v+.97*v,w*u*(1.18-2.09*e)-v*.731);
        strength*=v*.736;kind=2.;
       }else{
        float z=(u-.5)*(1.8+1.4*seed.z)*(1.-age),spin=turn*9.71+theta;
        vec3 axis=normalize(dir*(1.-.5*age)+vec3(0.,.66*(1.-2.*age),0.));
        float w=F>.5?.206*v:.051;
        p+=axis*z+ortho*(d*w*cos(spin)+.071*v)+vec3(0.,d*w*(.6+.51*sin(spin)),.061*v);
        strength*=v*(.57+seed.z*.98);kind=F>.5?2.:1.;
       }
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
        `
       varying vec2 st;varying float strength,tint,kind;
       void main(){
        float d=abs(st.y),c=exp(-52.*d*d),e=exp(-4.*d*d);
        vec3 pigment=IS_PHOENIX>.5?mix(vec3(1.91,.19,.78),vec3(2.16,1.15,.22),tint):mix(vec3(.75,.17,1.75),vec3(1.85,.11,.81),tint);
        float shape=kind>1.5?.21+.097*cos(st.x*98.-d*6.)+.86*c+.59*pow(d,7.):.88*c+.26*e;
        gl_FragColor=vec4((pigment+.227*c)*shape*strength,1.);
       }`,
      ),
    );
    ((nova.frustumCulled = !1), root.add(nova));
    let age = 99;
    function reset() {
      ((age = 99), (hit.value = 0), (root.visible = nova.visible = !1));
    }
    function update2(c, dt, power) {
      if (state !== "fight" || c.falling || c.out || c.dead) {
        reset();
        return;
      }
      age = impactPulse(root, c, age < 0.84, id === 8 ? "phoenixRiderBreak" : "spiderRiderBreak", 0.84);
      const broken = age < 0.83;
      (broken || (root.position.copy(unitRig.root.position), (root.rotation.y = c.a)),
        (fly.value = driveUniforms.reach.value),
        (hit.value = +broken),
        (elapsed.value = broken ? age / 0.83 : 0),
        (turn.value = filmTime),
        (heat.value = broken ? 0.842 * (1 - smooth(0.102, 0.732, age)) : power * 0.84));
      const size = broken ? 1.55 + 7.23 * (1 - Math.exp(-age * 8.34)) : 3.21 + 1.78 * power;
      (flash.scale.set(size, size, 1), (root.visible = heat.value > 2e-3), (nova.visible = broken));
    }
    return { reset, update: update2 };
  }
  const burstFX = makeDuoImpact(),
    wake = group(unitRig.chassis);
  wake.name = "DuoWake";
  const driveUniforms = {
      amount: { value: 0 },
      reach: { value: 0 },
      press: { value: 0 },
      clock: { value: 0 },
      tip: { value: 3.42 },
    },
    sweepMesh = new T.Mesh(
      makeRays(76, 56),
      new T.ShaderMaterial({
        defines: { IS_PHOENIX: id === 8 ? "1.0" : "0.0" },
        side: T.DoubleSide,
        forceSinglePass: !0,
        transparent: !0,
        depthWrite: !1,
        blending: T.AdditiveBlending,
        uniforms: driveUniforms,
        vertexShader: `
    attribute vec4 seed;
    varying vec2 st;
    varying vec4 data;
    uniform float amount,reach,clock,tip,press;
    void main(){
      float u=uv.x, d=uv.y*2.-1., idx=seed.x, s=mod(idx,2.)*2.-1., k=seed.y;
      float wave=max(0.,sin(3.14159265*u)), open=reach*(1.-.25*press), t=clock*4.45;
      float a=amount, layer=0., tone=seed.z, phase=6.283*seed.w;
      vec3 p;
      if(idx<6.){
        float theta=t*(1.7+.24*k)+idx*1.047-u*2.75;
        float r=1.96+.135*wave*d+.065*k;
        p=vec3(r*sin(theta),1.405+.12*d+.08*sin(2.*theta),1.37+r*cos(theta));
        a*=.78*wave;
      }else if(idx<22.){
        float j=floor((idx-6.)*.5), h=j/7.;
        float flex=sin(5.7*u-t+h*1.62)*u;
        float env=pow(wave,.76)*(1.-.44*u), turn=1.47*h-.3*u;
        float sideWidth=(.69+.26*h)*env;
        float x=1.27+sin(u*1.37)*(.79+3.85*h)*(.42+.58*open)+wave*(1.48-1.19*h)+.225*flex;
        float y=1.46+u*(.21+2.36*h)+wave*(.11+1.53*h)+(.28+.35*h)*flex+.34*sin(u*8.-t+2.5*h)*wave;
        float z=1.55-u*(13.32-5.8*h+.47*sin(h*20.+.3*t))*(.61+.39*reach)+.37*sin(u*4.-t+h)*u;
        if(IS_PHOENIX<.5){
          float tension=sin(u*3.141593+.31*t)*.065;
          x=1.36+u*(.44+4.54*h)+wave*(.78+h*1.31)*open+tension;
          y=1.47+u*(.18+3.3*h)+wave*(.22+1.95*h)+flex*.21;
          z=1.13-u*(12.9-5.83*h)*(.67+.33*reach);
          sideWidth*=.78;
        }
        p=vec3(s*(x+d*sideWidth*sin(turn)),y+d*sideWidth*cos(turn),z+.26*d*env);
        a*=pow(wave,.37)*(.14+.86*reach);tone=h;layer=1.;
      }else if(idx<34.){
        float n=floor((idx-22.)*.5), h=n/5.;
        if(IS_PHOENIX>.5){
          float r=1.37+.85*u+(1.87+h*1.16)*wave;
          float w=sin(u*6.283-1.17*t+2.21*h);
          p=vec3(s*(r+.21*w+.57*d*wave),1.44+h*.42+wave*(1.52*h-.37)+.69*u+.52*w*u+.33*d,1.46-u*(10.9+2.*h));
          a*=.27*wave*reach;layer=2.;
        }else{
          float m=.17+.133*n,v=max(0.,sin(3.14159*m));
          float bend=sin(3.14159*fract(u*7.))*(.068+.19*m);
          float x=1.36+m*(.44+4.54*u)+v*(.78+u*1.31)*open+sin(m*3.14159+.31*t)*.065;
          float y=1.47+m*(.18+3.3*u)+v*(.22+1.95*u)+sin(5.7*m-t+u*1.62)*m*.21;
          p=vec3(s*(x-bend),y-.81*bend+.167*d,1.13-m*(12.9-5.83*u)*(.67+.33*reach)+.175*d);
          a*=.84*reach*(.34+.66*wave);layer=3.;
        }
       }else if(idx<48.){
        // 由两侧刃尖拉出的长弧，前端向同一受力点聚拢。收短时保留刀头轮廓。
        float h=floor((idx-34.)*.5)/6.;
        float angle=-1.05+2.31*h+sin(t*.57+u*3.4+h*2.64)*.23+u*.38;
        float bend=.2*sin(u*7.6-t*1.27+h*6.23)*wave;
        float rad=(1.98-.29*h+(.36+bend)*wave)*pow(max(.0,1.-u),.72);
        float width=(IS_PHOENIX>.5?.38:.27)*d*(.34+.66*wave);
        p=vec3(s*cos(angle)*(rad+width),1.47+sin(angle)*(rad+width)*.71+.09*wave,mix(1.77,tip,u)+.08*d);
        a*=reach*(.13+.75*smoothstep(3.45,7.1,tip))*pow(wave,.61);
        tone=h;layer=5.;
      }else if(idx<56.){
        // 浮动的外沿将车尾与翼面连接起来，碎光沿翼缘由近及远。
        float h=floor((idx-48.)*.5)/3.;
        float q=.48*sin(6.91*u-t+1.97*h)*u;
        p=vec3(s*(1.64+u*(.52+4.96*h)+wave*(2.9-1.15*h)+q+.24*d),
          1.29+u*(.18+2.71*h)+wave*(.05+1.74*h)+.49*q+.43*d,
          .75-u*(13.51-3.73*h)+.37*q);
        a*=reach*wave*.61;tone=h;layer=6.;
      }else{
        float q=fract(seed.w+clock*(.86+.73*k));
        float span=1.38+q*(1.+seed.z*3.4), speed=.24+1.66*seed.z;
        p=vec3(s*(span+.12*d+.31*sin(5.*q+phase-t*.35)),1.52+.08*d+q*(.22+2.8*seed.z)+.38*sin(3.*q+phase-t*.33),.95-13.91*q-speed*u);
        a*=sin(q*3.14159)*wave*reach;layer=4.;
      }
      st=vec2(u,d);data=vec4(a,layer,tone,phase);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
        fragmentShader: `
    varying vec2 st;
    varying vec4 data;
    uniform float clock;
    void main(){
      float u=st.x,d=abs(st.y),kind=data.y,tone=data.z;
      float phase=data.w+u*21.-clock*12., k=sin(phase)+.36*sin(phase*2.74);
      float flow=.5+.5*sin(12.*u-7.13*clock+tone*3.);
      float width=max(.04,.84*fwidth(d));
      float hair=exp(-pow(d/(width+.064),2.))*.118/(width+.055);
      float veil=exp(-3.95*d*d), halo=exp(-12.*d*d);
      vec3 edge=IS_PHOENIX>.5?mix(vec3(1.,.045,.096),vec3(1.,.49,.04),tone):mix(vec3(.19,.05,1.),vec3(.94,.076,.79),tone);
      vec3 core=IS_PHOENIX>.5?vec3(1.,.85,.40):vec3(.72,.64,1.);
      vec3 col=edge*(.20*veil+.34*halo)+core*.74*hair;
      if(kind>.5&&kind<1.5){
        if(IS_PHOENIX>.5){
          float rib=sin(81.*u-11.6*d-6.*clock+2.8*tone+.75*k);
          float comb=.58+.42*smoothstep(-.83,.73,rib);
          float cut=1.-smoothstep(.31+.16*flow,.92,d+.143*max(0.,u-.28)*rib);
          float fire=clamp(.75+.24*k+.24*flow,.04,1.23);
          float lip=exp(-175.*pow(abs(d-.61+.059*k),2.))*(.18+.82*flow);
          col=edge*(.078*veil+.61*comb*cut*fire+.11*halo+.26*lip)+core*hair*(.18+.22*flow);
        }else{
          float pearl=exp(-238.*pow(abs(fract(4.2*u-clock*1.37+tone*.32)-.5),2.));
          col=edge*(.197*veil+.29*halo+.58*pearl*veil)+core*(.34+1.23*pearl)*hair;
        }
      }else if(kind>1.5&&kind<2.5){
        float hairline=abs(st.y-.35*sin(phase*.41));
        col=edge*(.61*veil+.43*exp(-24.*hairline*hairline))*(.71+.27*k);
      }else if(kind>2.5&&kind<3.5){
        col=edge*(.29*veil+.21*halo)+core*(.32+.33*flow)*hair;
      }else if(kind>5.5){
        float spark=pow(.5+.5*sin(u*15.71-12.5*clock+tone*11.),6.);
        col=edge*(.21+.28*spark)*veil+core*(.28+.6*spark)*hair;
      }else if(kind>4.5){
        float thread=.42+.58*flow;
        col=edge*(.2*veil+.23*halo)*thread+core*.39*thread*hair;
      }else if(kind>3.5){
        col=(edge*.55+core*.74)*(.46*veil+.73*hair)*(1.-.72*u);
      }
      gl_FragColor=vec4(col*data.x*(1.-smoothstep(.84,1.,d)),1.);
    }`,
      }),
    );
  ((sweepMesh.frustumCulled = !1),
    wake.add(sweepMesh),
    (unitRig.mantle.update = function (c, dt) {
      const casting = cin && cin.list.includes(c),
        dash = c.ult > 0 || striking(c),
        live2 = state === "fight" && !c.dead && !c.falling && !c.out,
        power = live2 ? (casting ? smooth(0.041, 0.381, cin.t) : dash ? 1 : c.prep ? 0.52 : 0) : 0;
      this.power = power || Math.max(0, (this.power || 0) - 4.816 * dt);
      const press = striking(c)
          ? 0.76
          : casting
            ? smooth(2.14, 2.56, cin.t)
            : Math.max(0, driveUniforms.press.value - dt * 5.8),
        k = dash
          ? 1
          : casting
            ? 0.68 * smooth(1.51, 2.02, cin.t) + 0.32 * press
            : Math.max(0, driveUniforms.reach.value - dt * 9);
      ((driveUniforms.press.value = press),
        (driveUniforms.amount.value = this.power),
        (driveUniforms.reach.value = k),
        (driveUniforms.clock.value = casting ? cin.t : driveUniforms.clock.value + dt));
      const limit = Math.max(3.315, c.p.distanceTo(opponentOf(c)?.p ?? c.p) - 3.59);
      ((driveUniforms.tip.value = Math.min(3.32 + 7.638 * k, limit)),
        (wake.visible = live2 && this.power > 4e-3),
        burstFX.update(c, dt, this.power));
    }));
  const well = new T.Vector3(),
    reflector = new T.Color(id === 8 ? 16767681 : 14929663),
    shellLamp = unitRig.light,
    defaultTint = shellLamp.color.clone(),
    lampRange = shellLamp.distance;
  return (
    (unitRig.mantle.afterLight = function (c) {
      if (
        (shellLamp.color.copy(defaultTint),
        (shellLamp.distance = lampRange),
        !cin || !cin.list.includes(c) || !unitRig.root.visible || c.dead)
      )
        return;
      const t = cin.t,
        amount = smooth(1.87, 1.998, t) * (1 - smooth(2.222, 2.55, t));
      amount <= 0 ||
        (well.set(2.57, 4.06, 2.01 - 1.39 * smooth(1.96, 2.41, t)),
        unitRig.chassis.localToWorld(well),
        shellLamp.position.lerp(well, amount),
        shellLamp.color.lerp(reflector, amount),
        (shellLamp.distance = mix(lampRange, 8.1, amount)),
        (shellLamp.intensity = mix(shellLamp.intensity, id === 8 ? 58 : 36, amount)));
    }),
    {
      reset() {
        wake.visible = !1;
        for (const key2 of ["amount", "reach", "press", "clock"]) driveUniforms[key2].value = 0;
        (shellLamp.color.copy(defaultTint), (shellLamp.distance = lampRange), burstFX.reset());
      },
    }
  );
}
function teamMantle(id, chassis, height, setup, root, light2) {
  if (id === 11) return mantleRig(1, chassis, height, setup);
  const phoenix = id === 8,
    unitRig = { root, chassis, light: light2, mantle: { power: 0 } };
  function makeRays(n, steps) {
    const sheet = new T.PlaneGeometry(1, 1, steps, 6),
      g = new T.InstancedBufferGeometry();
    (g.setIndex(sheet.index),
      g.setAttribute("position", sheet.attributes.position),
      g.setAttribute("uv", sheet.attributes.uv));
    const data = [];
    for (let i = 0; i < n; i++) data.push(i, (i * 0.61803399) % 1, (i * 0.41421356) % 1, (i * 0.189319) % 1);
    return (
      g.setAttribute("seed", new T.InstancedBufferAttribute(new Float32Array(data), 4)),
      (g.instanceCount = n),
      g
    );
  }
  function makeDuoImpact() {
    const root2 = group(scene);
    ((root2.name = "DuoImpact"), (root2.visible = !1));
    const heat = { value: 0 },
      elapsed = { value: 0 },
      turn = { value: 0 },
      hit = { value: 0 },
      fly = { value: 0 },
      uniforms = { heat, elapsed, turn, hit, fly },
      mat = (vertexShader, fragmentShader) =>
        new T.ShaderMaterial({
          uniforms,
          transparent: !0,
          blending: T.AdditiveBlending,
          depthWrite: !1,
          side: T.DoubleSide,
          forceSinglePass: !0,
          vertexShader,
          fragmentShader,
        }),
      flash = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        mat(
          `
      varying vec2 st;
      void main(){st=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `
      uniform float heat,elapsed,turn,hit;varying vec2 st;
      float g(float r,float k){return exp(-k*r*r);}
      void main(){
        vec2 p=st;float r=length(st);float a=atan(st.x,st.y);
        float F=${phoenix ? "1.0" : "0.0"};
        float edge=.64+.025*sin(13.*a+elapsed*.73)+.017*sin(29.*a),m=pow(.5+.5*cos(9.*a+3.*r+sin(22.*r+a)),17.);
        vec3 hot=mix(vec3(1.78,.034,.036),vec3(1.68,.49,.251),F);
        vec3 cold=mix(vec3(1.46,.25,.071),vec3(1.13,.077,.746),F);
        float plume=pow(.5+.5*cos(a*23.-turn*2.+r*6.),6.);
        vec3 c=hot*.47*g(r-.617,55.)+cold*.46*g(r-.61,540.)+.14*hot*plume;
        vec3 ic=F>.5?hot*(.44*g(r-.61,63.)+.77*plume)+cold*1.15*g(r-.684,229.):hot*(m+.51*g(r-.49,31.))+cold*(g(r-edge,861.)+.64*g(r-edge*1.27,1368.));
        gl_FragColor=vec4(mix(c,ic,hit)*heat*(1.-smoothstep(.54,1.,r)),1.);
      }`,
        ),
      );
    ((flash.rotation.x = -Math.PI * 0.5), (flash.position.y = 0.061), root2.add(flash));
    const nova = new T.Mesh(
      makeRays(136, 32),
      mat(
        `
      attribute vec4 seed;uniform float elapsed,heat,turn;
      varying vec2 st;varying float strength,tint,kind;
      float zig(float x,float key){
        float i=floor(x);
        vec2 a=fract(sin((vec2(i,i+1.)+key)*18.679)*2816.94);
        return mix(a.x,a.y,fract(x))-.5;
      }
      void main(){
       float u=uv.x,d=uv.y*2.-1.,i=seed.x,k=seed.y,v=sin(3.141593*u),F=${phoenix ? "1.0" : "0.0"};
       float age=clamp(elapsed*(1.2+seed.w*.61)-seed.z*.074,0.,1.);
       float theta=k*6.283185,r=age*(1.56-.57*age)*(3.25+seed.w*7.1);
       vec3 dir=vec3(sin(theta),0.,cos(theta)),ortho=vec3(dir.z,0.,-dir.x);
       float height=1.47*(1.-age)+age*(1.-age)*(3.1+seed.z*17.);
       vec3 p=dir*r+vec3(0.,height,0.);
       st=vec2(u,d);tint=k;kind=0.;strength=heat*(1.-smoothstep(.44,.99,age));
       if(i<80.&&F<.5){
        // 先接入碰撞点，地面再向外爬电。破碎短枝比主干更早熄灭。
        bool sky=i<3.,tall=i<17.,branch=i>=47.;
        float id=mod(i,26.),a=id*2.39996;
        float l=1.-exp(-elapsed*15.);
        float reach=(sky?2.68:tall?5.16:7.64)*l*(.81+.42*seed.y);
        float f=branch?.27+.61*u:u,drift=floor(elapsed*17.);
        float z1=zig(f*9.,id*49.+7.)+.43*zig(f*22.,id*56.+drift);
        float z2=zig(f*13.,id*31.+drift)+.57*zig(f*29.,id*27.+1.);
        float fork=branch?.67*u*(mod(i,2.)*2.-1.):0.;
        float sh=f*(1.-f)*4.;
        float w=(sky?.211:branch?.065:.123)*d;
        float m=reach*f+w*.57;
        if(sky){
           p=vec3(m*sin(a)+z1*sh*1.46+w,1.47+f*l*(6.36+seed.y*6.7),m*cos(a)+z2*sh*1.61+w*.7);
        }else{
           p=vec3(m*sin(a+fork)+z1*sh+w,1.47*(1.-f)+.071+sh*(tall?1.3+seed.z*3.86:.26),m*cos(a+fork)+z2*sh+w);
           p.y+=tall?z2*sh+w:.13*w;p.z+=tall?f*1.41:0.;
        }
        kind=1.;tint=sky?.47:seed.z;
        float delay=sky?.0:tall?.031:.064;
        strength*=smoothstep(delay,delay+.053,elapsed)*(1.-smoothstep(.081,sky?.314:branch?.363:.583,elapsed));
        strength*=(sky?2.84:branch?.86:1.77)*(.63+.37*v)*(1.-smoothstep(.84,1.,u));
       }else if(i<38.){
        float side=mod(i,2.)*2.-1.,e=floor(i*.5)/18.,w=.59+5.*(1.-exp(-elapsed*8.9));
        p=vec3(side*w*u*(.613+e),1.46+w*u*(.08+e*.81)+.256*d*v+.97*v,w*u*(1.18-2.09*e)-v*.731);
        strength*=v*.736;kind=2.;
       }else{
        float z=(u-.5)*(1.8+1.4*seed.z)*(1.-age),spin=turn*9.71+theta;
        vec3 axis=normalize(dir*(1.-.5*age)+vec3(0.,.66*(1.-2.*age),0.));
        float w=F>.5?.206*v:.051;
        p+=axis*z+ortho*(d*w*cos(spin)+.071*v)+vec3(0.,d*w*(.6+.51*sin(spin)),.061*v);
        strength*=v*(.57+seed.z*.98);kind=F>.5?2.:1.;
       }
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
        `
       varying vec2 st;varying float strength,tint,kind;
       void main(){
        float d=abs(st.y),c=exp(-52.*d*d),e=exp(-4.*d*d);
        vec3 pigment=${phoenix ? "1.0" : "0.0"}>.5?mix(vec3(1.91,.19,.78),vec3(2.16,1.15,.22),tint):mix(vec3(2.29,.007,.033),vec3(2.01,.178,.057),tint);
        float shape=kind>1.5?.21+.097*cos(st.x*98.-d*6.)+.86*c+.59*pow(d,7.):.88*c+.26*e;
        gl_FragColor=vec4((pigment+mix(vec3(.16,.04,.041),vec3(.227),${phoenix ? "1.0" : "0.0"})*c)*shape*strength,1.);
       }`,
      ),
    );
    ((nova.frustumCulled = !1), root2.add(nova));
    let age = 99;
    function reset() {
      ((age = 99), (hit.value = 0), (root2.visible = nova.visible = !1));
    }
    function update2(c, dt, power) {
      if (state !== "fight" || c.falling || c.out || c.dead) {
        reset();
        return;
      }
      age = impactPulse(root2, c, age < 0.84, phoenix ? "phoenixProBreak" : "fleetRiderBreak", 0.84);
      const broken = age < 0.83;
      (broken || (root2.position.copy(unitRig.root.position), (root2.rotation.y = c.a)),
        (fly.value = driveUniforms.reach.value),
        (hit.value = +broken),
        (elapsed.value = broken ? age / 0.83 : 0),
        (turn.value = filmTime),
        (heat.value = broken ? 0.842 * (1 - smooth(0.102, 0.732, age)) : power * 0.84));
      const size = broken ? 1.55 + 7.23 * (1 - Math.exp(-age * 8.34)) : 3.21 + 1.78 * power;
      (flash.scale.set(size, size, 1), (root2.visible = heat.value > 2e-3), (nova.visible = broken));
    }
    return { reset, update: update2 };
  }
  const burstFX = makeDuoImpact(),
    wake = group(unitRig.chassis);
  wake.name = "DuoWake";
  const driveUniforms = {
      amount: { value: 0 },
      reach: { value: 0 },
      press: { value: 0 },
      clock: { value: 0 },
      tip: { value: 4.27 },
      blade: { value: setup.blade },
      hub: { value: setup.hub },
    },
    sweepMesh = new T.Mesh(
      makeRays(48, 64),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        forceSinglePass: !0,
        transparent: !0,
        depthWrite: !1,
        blending: T.AdditiveBlending,
        uniforms: driveUniforms,
        vertexShader: `attribute vec4 seed;varying vec2 st;varying float alpha,tint;
    uniform float amount,reach,clock,tip,press,blade,hub;
    float hash(float u){return fract(sin(u*42.73+1.773)*4218.186);}
    float walk(float x,float seed){
       float i=floor(x);return mix(hash(i+seed),hash(i+1.+seed),fract(x))-.5;
    }
    float spark(float u,float t,float key){
       float i=floor(t),a=smoothstep(.0,1.,fract(t));
       float n=mix(walk(16.*u,key+i*73.),walk(16.*u,key+73.*(i+1.)),a);
       return .63*walk(6.*u,key+11.)+.59*n+.246*walk(52.*u,key+149.+floor(t*.67));
    }
    void main(){
     float F=${phoenix ? "1.0" : "0.0"},u=uv.x,d=uv.y*2.-1.,id=seed.x,side=mod(id,2.)*2.-1.;
     float v=sin(3.141593*u),b=clock*7.41+id*2.4,k=seed.y,phase=id*2.39996+clock*6.21-4.1*u;
     vec3 p;st=vec2(u,d);alpha=amount*v;tint=seed.z;
     if(id<8.){
       float r=blade+.04+.164*d+.31*u;
       p=vec3(r*sin(phase),1.44+.26*d+.19*cos(b+u*5.),hub+r*cos(phase));
       alpha*=.51+.18*press;
     }else if(id<26.&&F<.5){
       // 弹头前的雷锥跟车收窄。分支取连续噪声，在刃与锥尖汇合。
       bool mainArc=id<17.;
       float k0=mod(id-8.,9.);
       float cutTime=5.97+clamp((clock-1.833333)/.366667,0.,1.)*1.23;
       float a=6.283185*k0/9.+cutTime*1.31+max(clock-2.2,0.)*3.89-u*2.04;
       float compression=1.-smoothstep(4.31,7.26,tip);
       float z=mix(-3.83,tip,u),r=(1.-u)*(4.06-.41*press-.61*compression)*(.99+.14*v);
       float w=(mainArc?.132:.38)*(.22+.78*smoothstep(.0,.13,1.-u));
       float dr=spark(u,clock*17.,k0*463.+2.)*v;
       float bend=spark(u,clock*17.,k0*164.+28.)*v;
       float radial=r+.89*dr+w*d;
       p=vec3(sin(a)*radial,2.03+.071*u+.73*cos(a)*radial+.51*bend,z);
       p.x+=.097*d*cos(a);p.y+=.092*d*sin(a);
       float impulse=exp(-82.*pow(abs(u-fract(clock*2.4+.29*k0)),2.));
       alpha=amount*reach*smoothstep(.0,.24,u)*(1.-smoothstep(.986,1.,u));
       alpha*=(mainArc?1.31:.217)*(.78+.52*impulse+.27*press+.36*u);
       tint=mod(k0,3.)<.5?.54:.057;
     }else if(F<.5&&id<30.){
       // 锥尖的十字电晕和弹头前伸的轴心，不越过对手接触面。
       float a=(id-26.)*1.571;
       float z=mix(4.228,tip,u),rad=.077*sin(clock*51.+u*21.)*v;
       p=vec3(rad+.097*d,mix(2.576,2.1,u)+.105*d+.069*v*cos(u*34.+clock*27.),z);
       if(id>26.5){
          p=vec3(.026*d+.49*sin(a)*(u-.5),2.1+.06*d+.52*cos(a)*(u-.5),tip-.09*abs(u-.5));
          if(id>28.5)p=vec3(.042*d,2.1+.028*d,tip-.46*u);
       }
       tint=.83;alpha*=1.41*reach*smoothstep(4.39,6.,tip);
     }else if(id<26.){
       float j=floor(id*.5)-4.,m=j/8.;
       float span=1.759+u*(2.863+2.43*m)*(1.-.24*press);
       float h=1.482+u*(-.37+3.12*m*m+.31*m)+.29*sin(u*4.+clock*8.1-m)*u+.66*sin(3.14*u);
       float a=sin(u*3.14159);
       p=vec3(side*span,h+.253*d*a+u*m*(.45-1.48*press),hub+1.126-.46*m-u*(10.93-4.02*m+1.64*press)+.23*d*a);
       float current=exp(-45.*pow(abs(u-1.+press),2.));
       alpha*=reach*(.402+.079*v+.31*current)*(.86+.14*cos(u*127.-7.*abs(d)));tint=m;
     }else{
       float r=1.39+u*(2.+seed.z*3.)+.57*sin(phase),w=.087+.164*k;
       float start=mix(hub+1.26,min(hub+blade+.16,tip),reach);
       p=vec3(side*(r+w*d),1.5+.29*cos(phase)+u*(2.51*seed.w-.68)+w*d,start-u*(6.+reach*7.+5.*k));
       alpha*=(.18+.56*reach)*(1.-.295*F)*(.62+.41*press);
     }
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
        fragmentShader: `varying vec2 st;varying float alpha,tint;
    void main(){
     float d=abs(st.y),c=exp(-d*d*37.),g=exp(-d*d*3.);
     vec3 dye=${phoenix ? "1.0" : "0.0"}>.5?mix(vec3(1.72,.1,.74),vec3(1.84,.94,.29),tint):mix(vec3(2.58,.002,.019),vec3(2.26,.242,.035),tint);
     gl_FragColor=vec4((dye*(.27*g+.77*c)+mix(vec3(.24,.046,.061),vec3(.334,.26,.31),${phoenix ? "1.0" : "0.0"})*c)*alpha,1.);
    }`,
      }),
    );
  ((sweepMesh.frustumCulled = !1),
    wake.add(sweepMesh),
    (unitRig.mantle.update = function (c, dt) {
      const casting = cin && cin.list.includes(c),
        dash = c.ult > 0 || striking(c),
        live2 = state === "fight" && !c.dead && !c.falling && !c.out,
        power = live2 ? (casting ? smooth(0.041, 0.381, cin.t) : dash ? 1 : 0) : 0;
      this.power = power || Math.max(0, (this.power || 0) - 4.816 * dt);
      const press = casting ? smooth(2.14, 2.56, cin.t) : Math.max(0, driveUniforms.press.value - dt * 5.8),
        k = dash
          ? 1
          : casting
            ? 0.68 * smooth(1.51, 2.02, cin.t) + 0.32 * press
            : Math.max(0, driveUniforms.reach.value - dt * 9);
      ((driveUniforms.press.value = press),
        (driveUniforms.amount.value = this.power),
        (driveUniforms.reach.value = k),
        (driveUniforms.clock.value = casting ? cin.t : driveUniforms.clock.value + dt));
      const limit = Math.max(4.29, c.p.distanceTo(opponentOf(c)?.p ?? c.p) - 3.59),
        tip = casting ? 4.25 + 4.11 * smooth(1.59, 1.977, cin.t) + 0.56 * press : 4.25 + 4.67 * k;
      ((driveUniforms.tip.value = Math.min(tip, limit)),
        (wake.visible = live2 && this.power > 4e-3),
        burstFX.update(c, dt, this.power));
    }));
  const well = new T.Vector3(),
    reflector = new T.Color(phoenix ? 16767681 : 16765389),
    shellLamp = unitRig.light,
    defaultTint = shellLamp.color.clone(),
    lampRange = shellLamp.distance;
  return (
    (unitRig.mantle.afterLight = function (c) {
      if (
        (shellLamp.color.copy(defaultTint),
        (shellLamp.distance = lampRange),
        !cin || !cin.list.includes(c) || !unitRig.root.visible || c.dead)
      )
        return;
      const t = cin.t,
        amount = smooth(1.87, 1.998, t) * (1 - smooth(2.222, 2.55, t));
      amount <= 0 ||
        (well.set(2.57, 4.06, 2.01 - 1.39 * smooth(1.96, 2.41, t)),
        unitRig.chassis.localToWorld(well),
        shellLamp.position.lerp(well, amount),
        shellLamp.color.lerp(reflector, amount),
        (shellLamp.distance = mix(lampRange, 8.1, amount)),
        (shellLamp.intensity = mix(shellLamp.intensity, phoenix ? 58 : 36, amount)));
    }),
    (unitRig.mantle.reset = () => {
      ((wake.visible = !1), (unitRig.mantle.power = 0));
      for (const key2 of ["reach", "amount", "clock", "press"]) driveUniforms[key2].value = 0;
      (shellLamp.color.copy(defaultTint), (shellLamp.distance = lampRange), burstFX.reset());
    }),
    unitRig.mantle
  );
}
function longXiangRig(chassis, height, setup, root, slot, boundLamp) {
  const lampTint = boundLamp?.color.clone(),
    jade = slot === 16,
    host = group(root),
    burn = group(chassis);
  ((host.name = "XiangGuardian"), (burn.name = "XiangEdge"));
  const u = {
      age: { value: 0 },
      clock: { value: 0 },
      jade: { value: jade ? 1 : 0 },
      force: { value: 0 },
      fold: { value: 0 },
      tip: { value: 5.6 },
      rise: { value: 0 },
      pin: { value: 0 },
      spin: { value: 0 },
      hit: { value: 0 },
      sea: { value: new T.Color(jade ? 45941 : 1199073) },
      ice: { value: new T.Color(jade ? 8585176 : 3378943) },
      gold: { value: new T.Color(jade ? 13890815 : 16752167) },
      blade: { value: new T.Vector3(0, height, setup.hub) },
    },
    vars = `uniform float age,clock,jade,force,fold,tip,rise,pin,spin,hit;uniform vec3 sea,ice,gold,blade;
    #define TAU 6.2831853
    float sat(float x){return clamp(x,0.,1.);}
    float peak(float x,float f,float r){float q=(x-f)/r;return exp(-q*q);}
    float hash1(float a){return fract(sin(a*73.5631+14.711)*4321.99);}
    mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
    float land(float side){return smoothstep(.805+.066*side,1.058+.066*side,age);}
    vec3 origin(){return vec3(.50*sin((age-.92)*5.)*(1.-fold),7.16+.49*(1.-land(0.))-.38*peak(age,1.108,.119)+.3*peak(age,1.42,.18),-5.06+1.54*smoothstep(.49,1.29,age));}
    vec3 descend(vec3 p){
      float f=fold,scale=1.-f*.964;
      vec3 at=origin();p*=scale;
      p.yz=rot(.135+.15*peak(age,1.1,.147)-.096*peak(age,1.45,.16)+f*.63)*p.yz;
      p.xz=rot(.12*sin((age-1.04)*4.6)*(1.-f))*p.xz;
      return mix(at,blade,f)+vec3(0.,1.38*sin(f*3.14159),1.11*sin(f*3.14159))+p;
    }
  `;
  function stage(parent, name, g, v, f, extra = {}) {
    const mat = new T.ShaderMaterial({
        ...blend,
        uniforms: u,
        vertexShader: vars + v,
        fragmentShader: vars + f,
        ...extra,
      }),
      m = mesh(parent, g, mat);
    return ((m.name = name), (m.renderOrder = 5), (m.castShadow = m.receiveShadow = m.frustumCulled = !1), m);
  }
  function strips(parent, name, count, steps, v, f, extra = {}) {
    const plane = new T.PlaneGeometry(1, 1, steps, 2),
      g = new T.InstancedBufferGeometry();
    ((g.index = plane.index),
      g.setAttribute("position", plane.attributes.position),
      g.setAttribute("uv", plane.attributes.uv));
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++)
      seeds.set([i, (i * 0.754877666 + 0.31) % 1, (i * 0.56984029 + 0.52) % 1, (i * 0.438579 + 0.037) % 1], i * 4);
    return (
      g.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 4)),
      (g.instanceCount = count),
      stage(
        parent,
        name,
        g,
        "attribute vec4 seed;varying vec2 st;varying float energy,hue;" + v,
        "varying vec2 st;varying float energy,hue;" + f,
        extra,
      )
    );
  }
  let skin = null;
  function manifest() {
    skin ||
      ((skin = stage(
        host,
        "Xiang · linked scale armour",
        ember.body(),
        `
    attribute vec2 part;attribute vec3 tint;
    varying vec3 N,V,paint,rest;varying vec4 flags;
    void main(){
      vec3 p=position,n=normal;
      float k=part.x,sg=sign(p.x),s=clamp(-p.z/11.65,0.,1.);
      float hook=0.,limb=step(3.5,k),jaw=step(1.9,k)*(1.-step(2.1,k));
      if(k==1.){
        // A deep S-curve rises behind the shoulders. Keep the neck joined to the jaw.
        float q=s*s*(3.-2.*s);
        p.xy*=1.40-.27*q;p.x+=sin(s*7.46)*1.69*s+.66*s*sin(age*6.);
        p.y+=.24*sin(s*10.-age*5.)*s+(1.-cos(s*6.283))*1.08-1.18*s;
        p.z=-s*5.9; 
      }else if(k==2.){
        float a=.02+.248*smoothstep(.69,1.016,age)-.21*smoothstep(1.23,1.59,age);
        p.yz=rot(a)*p.yz;n.yz=rot(a)*n.yz;
      }else if(k==3.){
        float tail=1.-smoothstep(-2.12,1.08,p.z);
        p.x*=1.+tail*.22;p.y+=.35*tail*sin(8.*age+4.2*p.z);p.z+=.38*tail*cos(4.*p.x+age*5.);
      }else if(k>=4.){
        float drop=land(sg),clasp=smoothstep(1.18,1.61,age+.026*sg);
        float reach=smoothstep(.40,.89,age+.027*sg);
        vec3 shoulder=vec3(.853*sg,-.226,-1.262),wrist=vec3(1.895*sg,-.968,-.146);
        if(k>=6.){
          vec3 v=p-wrist;v*=vec3(1.26,1.14,1.28);
          float curl=-.41+drop*.34+clasp*.49;
          v.yz=rot(curl)*v.yz;n.yz=rot(curl)*n.yz;
          v.xz=rot(sg*(.14+.29*clasp))*v.xz;n.xz=rot(sg*(.14+.29*clasp))*n.xz;
          p=wrist+v;hook=1.-step(.005,abs(tint.r-.055));
        }
        float r=k>=6.?1.:smoothstep(.03,1.68,distance(p,shoulder));
        p+=r*vec3(sg*(-.36+.49*reach-.49*clasp),.60-.761*drop+.20*clasp,.33+.48*reach+.41*clasp);
        p.y+=.036*r*sin(age*13.3+sg);
      }
      float lift=3.67*(.78+.22*smoothstep(.46,.89,age));
      p.x*=1.075;
      vec3 pos=descend(p*lift);
      if(limb>.5){
        float plant=land(sg)*(1.-fold);
        float crouch=peak(age,1.10,.163);
        pos.y+=plant*(.14+.78*crouch)*smoothstep(.8,1.6,abs(position.x)+.47);
        pos.y=.024+.5*(pos.y+sqrt(pos.y*pos.y+.022));
      }
      n.yz=rot(.18+fold*.63)*n.yz;
      vec4 view=modelViewMatrix*vec4(pos,1.);
      N=normalMatrix*n;V=-view.xyz;paint=tint;rest=position;
      flags=vec4(part.y,k,hook,pos.y);
      gl_Position=projectionMatrix*view;
    }`,
        `
    varying vec3 N,V,paint,rest;varying vec4 flags;
    void main(){
      vec3 n=normalize(N),v=normalize(V);float edge=pow(1.-abs(dot(n,v)),2.44);
      float key=sat(.29+.71*dot(n,normalize(vec3(-.54,.82,.50))));
      float fill=sat(dot(n,normalize(vec3(.72,.17,.49))));
      float spec=pow(sat(dot(n,normalize(v+vec3(-.54,.82,.50)))),33.);
      float glint=pow(sat(dot(n,normalize(v+vec3(.79,.13,-.13)))),21.);
      float enamel=smoothstep(.003,.28,paint.r);
      float gilt=smoothstep(.078,.28,paint.g)*smoothstep(.17,.65,paint.r);
      float mask=max(gilt,flags.z);
      if(flags.y>3.5)mask=max(mask,smoothstep(.082,.104,paint.g));
      if(flags.y==0.&&paint.r>.50&&paint.g<.49)mask=1.;
      float f=smoothstep(.53,.90,age-.035*cos(rest.z*15.));
      float illum=.076+.92*key*key+.27*fill;
      vec3 base=sea*enamel*(.48+.35*paint.r)+vec3(.0015,.003,.012);
      base=mix(base,gold*(.43+.53*paint.r),mask);
      if(paint.g>.51)base=mix(vec3(.86,.78,.68),vec3(.84,.94,1.),jade);
      vec3 lit=base*illum+(1.96*spec+glint*.95)*mix(ice,gold,mask);
      lit+=ice*(.018+.61*edge+.14*pow(1.-key,8.))*enamel;
      lit+=gold*mask*(.109+.64*edge+1.96*spec);
      float glaze=pow(sat(.5+.5*cos(n.y*10.6+n.x*3.1+age*3.2)),16.);
      lit+=mask*glaze*(vec3(.92)+.43*gold)*(.32+.56*edge);
      lit+=flags.z*gold*pow(1.-sat(flags.w*.62),2.)*1.72;
      float streak=pow(sat(.5+.5*cos(rest.z*5.-age*16.+2.4*rest.y)),8.);
      lit+=ice*(.27+.45*streak)*edge*enamel+.058*ice*smoothstep(.28,.94,flags.x);
      if(flags.y<2.5&&rest.y<-.038&&abs(rest.x)<.3&&rest.z>.05&&paint.r<.115&&paint.g<.01){
        float core=exp(-26.*rest.x*rest.x-9.*pow(abs(rest.y+.31),2.));
        lit=.065*lit+sea*core*(.08+1.06*peak(age,1.15,.19))+.24*ice*pow(core,5.);
      }
      if(flags.x>1.65&&flags.x<3.9)lit+=gold*.71;
      vec3 outCol=lit*(.026+.974*f)+ice*edge*.034;
      float eye=step(3.5,flags.x)+step(flags.x,-1.);
      if(flags.y==0.&&paint.r<.004&&abs(abs(rest.x)-.56)<.142&&abs(rest.y-.12)<.096&&abs(rest.z-.25)<.18)eye=1.;
      if(eye>.5){
        float ign=smoothstep(.391,.491,age+.038*abs(rest.x));
        outCol=(gold*4.6+vec3(1.83,1.41,.72))*(.019+ign*(.69+1.19*peak(age,.54,.052)));
      }
      outCol+=ice*(1.08*fold+.197*hit)*(.28+edge);
      float mist=smoothstep(-.021,.16,flags.w)*(.982-.14*edge);
      gl_FragColor=vec4(outCol,mist*(1.-smoothstep(.62,.995,fold)));
    }`,
        { blending: T.NormalBlending, side: T.FrontSide, depthWrite: !0 },
      )),
      (skin.renderOrder = 1));
  }
  const flow = `void main(){
    float d=abs(st.y),l=max(0.,1.-st.x);
    float line=exp(-d*d*82.), veil=exp(-d*d*3.6);
    vec3 c=mix(sea,ice,.43+.46*line);
    c=mix(c,gold,hue);
    gl_FragColor=vec4((.83*veil+line*2.26)*c*energy*(1.-d*d),1.);
  }`,
    mane = strips(
      host,
      "Xiang · rising mane",
      96,
      26,
      `
    void main(){
      float i=seed.x,q=seed.y,sg=mod(i,2.)*2.-1.,t=uv.x,d=uv.y*2.-1.;
      float a=seed.z*2.56-.53,wave=age*9.+q*17.+t*6.;
      vec3 p=vec3(sg*(.54+.32*seed.z),-.32+seed.z*1.14,-.32-q*.59);
      float extent=t*(1.07+1.37*seed.w);
      p+=vec3(sg*(.26+q*.25+sin(a)*.52),.28+.19*cos(a),-.98)*extent;
      p.x+=sg*extent*.091*sin(wave);p.y+=extent*.16*sin(wave*.78+1.);
      p.y+=d*(.032+.132*seed.w)*sin(t*3.08);
      p.z+=.31*seed.w*extent*sin(3.5*t+4.3*age);
      vec3 loc=descend(p*3.68);
      st=vec2(t,d);hue=step(.898,q);
      energy=smoothstep(.44,.89,age)*(1.-fold)*(.14+.52*q)*sin(t*3.14);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(loc,1.);
    }`,
      flow,
    ),
    current = strips(
      host,
      "Xiang · the return of the claws",
      48,
      32,
      `
    void main(){
      float q=seed.y,sg=mod(seed.x,2.)*2.-1.,t=uv.x,d=uv.y*2.-1.;
      float a=5.75*q+age*6.5+t*5.66;
      vec3 from=vec3(sg*(7.4+1.11*seed.z),.25+seed.w*5.+5.5*(1.-land(sg)),-.46+1.78*q);
      vec3 p=mix(from,blade,t);
      p.y+=sin(t*3.14)*(.66+2.1*seed.z+sin(a)*.49);p.z+=sin(t*3.14)*(2.36+sin(a)*.64);
      p.x+=sg*.78*sin(t*4.73+q*4.+age*8.)*(1.-t);
      p.y+=d*mix(.018,.103,q)*(.34+sin(t*3.14159));
      st=vec2(t,d);hue=step(.71,q);
      float pos=(age-1.316)*2.28-.32*seed.w;
      energy=peak(t,pos,.255)*smoothstep(1.25,1.62,age)*(1.-smoothstep(1.79,2.06,age))*(.26+q*.51);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      flow,
    ),
    breath = stage(
      host,
      "Xiang · throat vortex",
      new T.PlaneGeometry(1, 1),
      `
    varying vec2 st;
    void main(){
      st=uv*2.-1.;
      float charge=smoothstep(.71,1.19,age);
      vec3 p=descend(vec3(0.,-1.29-.21*charge,3.82));
      vec4 view=modelViewMatrix*vec4(p,1.);
      view.xy+=st*(.56+.87*charge)*(1.-.64*fold);
      gl_Position=projectionMatrix*view;
    }`,
      `
    varying vec2 st;
    void main(){
      float r=length(st),a=atan(st.y,st.x),f=smoothstep(.73,1.08,age)*(1.-smoothstep(1.41,1.73,age));
      float bend=sin(a*3.+8.*r-age*14.)*.049+sin(a*6.-age*12.+r*3.)*.033;
      float curve=peak(r,.30+bend,.06)+.37*peak(r,.41-.64*bend,.042);
      float core=exp(-r*r*37.);
      vec3 c=sea*(2.17*exp(-r*r*3.9))+ice*(.85*curve+4.*core)+gold*(.28*curve+4.*core*core);
      gl_FragColor=vec4(c*f*(1.-smoothstep(.66,1.,r))*(.78+.14*sin(age*30.)),1.);
    }`,
    ),
    sparks = stage(
      host,
      "Xiang · two ground flares",
      new T.PlaneGeometry(1, 1),
      `
    varying vec2 st;
    void main(){
      st=uv*2.-1.;
      vec3 p=vec3(st.x*14.,.072,st.y*5.+.94);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      `
    varying vec2 st;
    void main(){
      float sg=sign(st.x),life=age-1.03-.071*sg;
      vec2 v=vec2((abs(st.x)-.536)*3.72,st.y);
      float flame=peak(life,.042,.099)*exp(-dot(v,v)*4.8);
      float zone=peak(life,.107,.202)*exp(-dot(v,v)*1.85);
      gl_FragColor=vec4(.84*gold*flame+.53*sea*zone,1.);
    }`,
    ),
    mark = strips(
      host,
      "Xiang · claw scoring",
      8,
      8,
      `
    void main(){
      float d=uv.y*2.-1.,x=mod(seed.x,4.),sg=step(3.5,seed.x)*2.-1.;
      float t=uv.x,h=smoothstep(.014*x,.174+.014*x,age);
      vec3 p=vec3(sg*(.60+.237*x+.105*t),.049,3.18+.12*sin(x)+t*(.21+1.37*h));
      p.x+=d*.096;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      energy=h*(1.-smoothstep(.35,.7,age))*(.38+2.4*peak(t,h,.13))*(1.-.6*t);
      hue=1.;st=vec2(t,d);
    }`,
      flow,
    ),
    chips = strips(
      host,
      "Xiang · chips and grit",
      500,
      1,
      `
    void main(){
      float id=seed.x,r=seed.y,k=seed.z,sg=mod(id,2.)*2.-1.;
      float d=uv.y*2.-1.,x=mod(floor(id*.5),4.);
      bool first=id<172.;bool returning=id>366.;
      float a=r*TAU*2.36;float t=age-(first?.018*x+.31*seed.w:returning?1.61+.24*k:1.016+.066*sg+.108*k);
      float v=max(0.,t)+uv.x*(.002+.013*pow(r,3.));
      float speed=(first?2.31:7.46)+k*(first?3.8:8.62);
      vec3 p=first?vec3(sg*(.60+.237*x),.075,3.49+.26*k):
                   returning?blade:vec3(sg*(7.06+2.31*seed.w),.37,.55+1.71*k);
      p+=v*speed*vec3(sin(a),.22+seed.w*1.26,first?.38+.58*abs(cos(a)):cos(a));
      p.y-=v*v*(first?9.35:13.36);
      vec4 view=modelViewMatrix*vec4(p,1.);
      view.xy+=d*vec2(cos(a)*.75,1.)*(.013+.039*k)*(1.-uv.x*.54);
      gl_Position=projectionMatrix*view;st=vec2(uv.x,d);hue=first?1.:step(.37,k);
      energy=step(.0,t)*smoothstep(0.,.085,p.y)*max(0.,1.-t*(first?2.36:1.81))*(2.47+6.8*k)*smoothstep(.71,1.42,-view.z);
    }`,
      flow,
    ),
    wind = strips(
      host,
      "Xiang · pressure rings",
      24,
      72,
      `
    void main(){
      float t=uv.x,d=uv.y*2.-1.,r=seed.y,sg=mod(seed.x,2.)*2.-1.;
      bool paw=seed.x<14.;
      float born=paw?.98+.076*sg+seed.z*.094:1.63+.204*seed.z;
      float life=sat((age-born)*(paw?2.37:2.91));
      float a=TAU*(r+t*.62)+spin*.19;
      vec3 p=paw?vec3(sg*7.63,.083,.85):vec3(0.,.06,blade.z);
      p+=vec3(cos(a),0.,sin(a))*(.28+life*(5.21+r*2.2)+d*(.046+.157*r));
      p.y+=life*(.2+.33*r)*(.54+.4*sin(8.*a+age*15.));
      st=vec2(t,d);energy=sin(t*3.14159)*sin(life*3.14159)*(.53+1.18*r);hue=step(.71,r);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      flow,
    ),
    cone = stage(
      burn,
      "Xiang · four-ridge drill",
      new T.PlaneGeometry(1, 1, 68, 60),
      `
    varying vec2 st;varying float dist;
    void main(){
      float s=uv.x,a=uv.y*TAU;
      float radius=pow(max(0.,1.-s),.74)*(1.82+.014*sin(22.*s-spin));
      vec3 p=blade+vec3(radius*cos(a),radius*sin(a)*.637,(tip-blade.z)*s);
      p.y+=.12*s;
      vec4 v=modelViewMatrix*vec4(p,1.);dist=-v.z;st=uv;
      gl_Position=projectionMatrix*v;
    }`,
      `
    varying vec2 st;varying float dist;
    void main(){
      float s=st.x,a=st.y*TAU;
      float turn=4.*a+8.2*s-spin*.96;
      float ribs=pow(max(0.,cos(turn)),31.);
      float band=pow(max(0.,cos(36.*s+spin*.86-2.*a)),34.);
      float vein=pow(max(0.,cos(a*23.+s*7.+.63*sin(turn)-spin)),18.);
      float tipGlow=smoothstep(.80,.997,s);
      vec3 col=sea*(.084+.26*vein+.22*s)+ice*(.213*band+1.3*ribs+.16*s+.66*tipGlow);
      col+=gold*(.71*band+.36*pow(ribs,4.)+1.11*tipGlow);
      float fade=smoothstep(0.,.11,s)*smoothstep(.34,1.89,dist);
      gl_FragColor=vec4(col*force*fade,1.);
    }`,
    ),
    weave = strips(
      burn,
      "Xiang · four pennants",
      20,
      58,
      `
    void main(){
      float t=uv.x,d=uv.y*2.-1.,sg=mod(seed.x,2.)*2.-1.;
      float row=mod(floor(seed.x*.5),2.),j=floor(seed.x*.25);
      float a=t*8.2-clock*14.1+row*2.6+.13*j;
      float lengthZ=6.94+3.77*row+seed.y*2.61-2.09*pin;
      float radius=.5+smoothstep(.0,.29,t)*(1.36+row*.48);
      float x=sg*(radius+(.29*sin(a)+.54*t+.14*j)*t);
      float y=.61+row*.95+.51*row*sin(t*3.05)+.61*t*sin(a*.77+.52*row)+.056*j;
      vec3 p=vec3(x,y,mix(tip-.17,-lengthZ,t));
      p.y=mix(blade.y+.12,p.y,smoothstep(0.,.25,t));
      p.x*=smoothstep(-.053,.096,t);
      p.xy+=vec2(sg*.69,1.)*d*(j<.5?.146:.025)*(.78+.52*sin(t*3.14))*(1.-t*.88);
      st=vec2(t,d);hue=(j>1.5&&j<3.5)?1.:0.;
      energy=force*(1.-smoothstep(.52,1.,t))*(.77+.21*cos(a*2.))*(j<.5?.97:.68)*(.74+.26*rise);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      flow,
    ),
    rim2 = strips(
      burn,
      "Xiang · pinned edge",
      12,
      56,
      `
    void main(){
      float t=uv.x,d=uv.y*2.-1.,r=seed.y;
      float q=t*3.44+TAU*r+spin*(.52+.27*r);
      float b=1.33+.068*r+.102*d+.31*(1.-force)*sin(t*3.14159);
      vec3 p=blade+vec3(b*sin(q),.084*sin(2.*q+spin*.28)+d*.059,b*cos(q));
      st=vec2(t,d);hue=step(.68,r);energy=rise*(.4+r*.68)*sin(t*3.14);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      flow,
    ),
    fracture = group(scene);
  ((fracture.name = "XiangRake"), (u.fractureTime = { value: 99 }));
  const slash = strips(
    fracture,
    "Xiang · four claw fractures",
    48,
    22,
    `
    uniform float fractureTime;
    void main(){
      float id=seed.x,sg=mod(id,2.)*2.-1.,k=mod(floor(id*.5),4.);
      float t=uv.x,d=uv.y*2.-1.,r=seed.y;
      float a=fractureTime-.013*k-.035*seed.z;
      float age1=sat(a/.62);
      float speed=1.-exp(-max(0.,a)*7.);
      float extent=1.+speed*(4.+4.6*r);
      float z=(t-.43)*extent*1.34;
      float x=sg*(.29+.32*k+(.44+.066*k)*z+extent*(.38+seed.z*.21));
      float y=.092+(id<8.?.06:1.45*seed.w)*sin(3.14159*t)*(.19+2.*speed);
      vec3 pos=vec3(x,y,z);
      pos.xy+=d*vec2(.067+.126*seed.w,.088)*sin(t*3.14159);
      pos.z+=.25*sg*cos(t*6.3+age1*4.2+seed.z);
      st=vec2(t,d);hue=step(.48,seed.w);
      energy=step(.0,a)*sin(t*3.14159)*(1.-age1)*(1.-age1)*(id<8.?2.4:.76)*(.64+seed.w);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,
    flow,
  );
  function clearMantle() {
    ((host.visible = burn.visible = !1),
      (u.force.value = u.rise.value = u.hit.value = 0),
      boundLamp && boundLamp.color.copy(lampTint));
  }
  function reset() {
    (clearMantle(), (fracture.visible = !1), (u.fractureTime.value = 99));
  }
  return (
    reset(),
    {
      get power() {
        return u.force.value;
      },
      reset,
      update(c, dt) {
        const casting = cin?.list.includes(c) && !config.short,
          lock = striking(c),
          rush2 = c.ult > 0 || lock,
          active = state === "fight" && !c.dead && !c.rim && !c.falling && !c.out,
          t = casting ? cin.t : -1;
        if (!active) {
          reset();
          return;
        }
        if (
          ((u.fractureTime.value = impactPulse(fracture, c, fracture.visible, "xiangBreak", 0.8)),
          (fracture.visible = u.fractureTime.value < 0.84),
          !casting && !rush2 && u.force.value < 1e-3)
        ) {
          clearMantle();
          return;
        }
        const h = (u.hit.value = casting
          ? Math.exp(-(((t - 1.016) / 0.088) ** 2)) + 0.75 * Math.exp(-(((t - 1.151) / 0.088) ** 2))
          : 0);
        ((u.age.value = t),
          (u.clock.value = casting ? t : filmTime),
          (u.spin.value = u.clock.value * 14.1),
          (u.rise.value = rush2 ? 1 : casting ? smooth(0.028, 0.44, t) : max(0, u.rise.value - dt * 6.8)),
          (u.fold.value = smooth(1.428, 1.886, t)),
          (u.force.value = rush2 ? 1 : casting ? smooth(1.649, 1.94, t) : max(0, u.force.value - dt * 6.9)),
          (u.pin.value = lock ? 1 : 0));
        const tip = 3.69 + u.force.value * 2.79,
          lead = rush2 ? max(3.46, c.p.distanceTo(opponentOf(c)?.p ?? c.p) - 3.35) : tip;
        ((u.tip.value = lock ? clamp(pressurePoint(c).distanceTo(root.position), 3.35, 5.59) : min(tip, lead)),
          (host.visible = !!casting && t < 2.16),
          host.visible &&
            (manifest(),
            (skin.visible = mane.visible = t > 0.343 && t < 1.872),
            (current.visible = t > 1.258 && t < 2.048),
            (mark.visible = t < 0.733),
            (wind.visible = t > 0.807),
            (breath.visible = t > 0.73 && t < 1.73),
            (sparks.visible = t > 0.82 && t < 1.61)),
          (burn.visible = !0),
          (cone.visible = weave.visible = u.force.value > 3e-3));
      },
      afterLight(c) {
        if (!host.visible && !burn.visible) return;
        const { light: lamp, lamp: socket } = models[c.seat ?? c.id];
        (socket.getWorldPosition(lamp.position),
          lamp.color.copy(u.gold.value).lerp(u.ice.value, smooth(0.39, 0.98, u.age.value)),
          (lamp.intensity = (host.visible ? 8.6 * u.rise.value + 6.2 * u.hit.value : 0) + 15.6 * u.force.value));
      },
    }
  );
}
function xiangLens(t, c, eye, at, ratio) {
  const place = (v, x, y, z) =>
      v.copy(c.p).addScaledVector(side(c.a), x).addScaledVector(front(c.a), z).addScaledVector(up, y),
    lens2 = (x, y, z, a, b, d, f) => (
      place(eye, x, y, z),
      place(at, a, b, d),
      f * (ratio < 1.64 ? min(1.21, 1.64 / ratio) : 1)
    );
  if (t < 0.361) {
    const k2 = t / 0.361;
    return lens2(
      2.94 - 2.19 * k2,
      0.3 + 0.46 * k2,
      5.24 + 0.45 * k2,
      0.55 - 0.74 * k2,
      0.45 + 0.22 * k2,
      2.76,
      39 + 4 * k2,
    );
  }
  if (t < 0.702) {
    const k2 = (t - 0.361) / 0.341;
    return lens2(-0.72 + 0.94 * k2, 7.99 - 0.37 * k2, 2.96 + 2.86 * k2, 0.18, 7.46 - 0.22 * k2, -4.38, 39 + 3 * k2);
  }
  if (t < 1.441) {
    const k2 = (t - 0.702) / 0.739,
      a = 0.282 - 0.386 * k2,
      recoil = (r) => (r > 0 && r < 0.16 ? 0.153 * sin(70 * r) * (1 - r / 0.16) : 0),
      dx = config.shake ? recoil(t - 0.993) + recoil(t - 1.125) : 0;
    return lens2(
      sin(a) * 14.2,
      2.53 + 0.97 * k2 + dx,
      cos(a) * (15.4 - 0.83 * k2),
      0,
      4.99 + dx * 0.15,
      -0.98,
      47.4 + 0.8 * sin(k2 * PI),
    );
  }
  if (t < 1.839) {
    const k2 = (t - 1.441) / 0.398;
    return lens2(
      -9.13 + 2.7 * k2,
      2.29 + 0.94 * k2,
      9.13 + 0.95 * k2,
      -0.39,
      4.15 - 2.54 * k2,
      0.27 + 1.13 * k2,
      45 - 0.91 * k2,
    );
  }
  const k = smooth(1.839, 2.236, t);
  return lens2(
    7.73 + 4.37 * k,
    1.38 + 1.13 * k,
    6.42 - 4.25 * k,
    0.22,
    1.57 - 0.21 * k,
    1.32 + 0.28 * k,
    41.8 + 4.61 * k,
  );
}
const spec = [
    {
      vehicle: 0,
      name: "龙战骑",
      tag: "LONG ZHAN QI",
      skill: "赤龙焰",
      body: crimson,
      trim: gold,
      sub: ruby,
      tone: 16729362,
      hot: 16758044,
      hub: 1.194,
      blade: 1.93,
      guardZ: 1.5,
      guardR: 1.2,
      bodyZ: -1.28,
      bodyR: 1.67,
      exhaust: [0.478, 0.824, -2.91],
      panels: ["TailPlate", "Whisker", "CheekPorts", "TailMount", "ServicePanel"],
    },
    {
      vehicle: 1,
      name: "魔王骑",
      tag: "MO WANG QI",
      skill: "噬魂破",
      body: onyx,
      trim: steel,
      sub: violet,
      tone: 11732512,
      hot: 16733491,
      hub: 1.29,
      blade: 1.73,
      guardZ: 2.58,
      guardR: 1.21,
      bodyZ: -1.59,
      bodyR: 1.94,
      exhaust: [0.765, 1.298, -3.19],
      panels: ["Fin", "Guard", "RearPod", "Brow", "RearBumper", "ServicePanel"],
    },
    {
      vehicle: 2,
      name: "狮鹫骑",
      tag: "SHI JIU QI",
      skill: "鲲鹏万里",
      body: steel,
      trim: gold,
      sub: carbon,
      tone: 16763746,
      hot: 16772523,
      hub: 1.194,
      blade: 1.923,
      guardZ: 1.49,
      guardR: 1.19,
      bodyZ: -1.28,
      bodyR: 1.67,
      exhaust: [0.478, 0.824, -2.91],
      panels: ["TailPlate", "Whisker", "CheekPorts", "TailMount", "ServicePanel"],
    },
    {
      vehicle: 3,
      name: "重炮骑",
      tag: "ZHONG PAO QI",
      skill: "超级重炮冲击",
      body: steel,
      trim: gold,
      sub: carbon,
      tone: 16744472,
      hot: 16772513,
      hub: 1.1967864,
      blade: 1.62592,
      guardZ: 2.58,
      guardR: 1.38,
      bodyZ: -1.53,
      bodyR: 2.06,
      exhaust: [0.82, 0.73, -3.37],
      panels: [],
    },
    {
      vehicle: 4,
      name: "龙尊骑",
      tag: "LONG ZUN QI",
      skill: "暗影天雷",
      body: steel,
      trim: gold,
      sub: violet,
      tone: 3901439,
      hot: 12447487,
      hub: 1.741314,
      blade: 1.40182,
      guardZ: 2.44,
      guardR: 1.48,
      bodyZ: -1.48,
      bodyR: 2.05,
      exhaust: [0.83, 0.52, -3.66],
      panels: [],
    },
    {
      vehicle: 5,
      name: "银虎骑",
      tag: "YIN HU QI",
      skill: "虎啸天",
      body: steel,
      trim: steel,
      sub: carbon,
      tone: 3835135,
      hot: 9297919,
      hub: 1.422,
      blade: 1.919,
      guardZ: 2.289,
      guardR: 1.449,
      bodyZ: -1.57,
      bodyR: 2.088,
      exhaust: [0.472, 0.864, -3.12],
      panels: ["TailPlate", "Whisker", "CheekPorts", "TailMount", "ServicePanel", "Crown", "Guard", "RearBumper"],
    },
    {
      vehicle: 6,
      name: "海王骑",
      tag: "HAI WANG QI",
      skill: "聚寒暴击",
      body: steel,
      trim: steel,
      sub: carbon,
      hot: 8904447,
      tone: 3775999,
      hub: 1.37,
      blade: 1.917,
      guardZ: 2.371,
      guardR: 1.653,
      bodyZ: -1.537,
      bodyR: 2.327,
      exhaust: [1.425, 0.546, -4.21],
      panels: ["Pontoon", "Cradle", "Turbines", "Engine", "ServicePanel", "BowWing", "Guard", "Rudder"],
    },
    {
      vehicle: 7,
      name: "嗜血骑",
      tag: "SHI XUE QI",
      skill: "魔影刺",
      body: steel,
      trim: steel,
      sub: carbon,
      hot: 15910655,
      tone: 10040063,
      hub: 1.37,
      blade: 1.932,
      guardZ: 2.52,
      guardR: 1.737,
      bodyZ: -1.54,
      bodyR: 2.468,
      exhaust: [1.132, 2.13, -3.35],
      panels: ["Pontoon", "Rail", "Exhaust", "Fin", "Transmission", "BowWing", "Guard", "Spur", "Talons", "Cheek"],
    },
    {
      vehicle: 8,
      name: "凤翎骑",
      tag: "FENG LING QI",
      skill: "凤耀翔",
      body: steel,
      trim: steel,
      sub: carbon,
      hot: 16768888,
      tone: 16729374,
      hub: 1.37,
      blade: 1.933,
      guardZ: 2.52,
      guardR: 1.737,
      bodyZ: -1.54,
      bodyR: 2.468,
      exhaust: [0.812, 1.105, -3.85],
      panels: ["Pontoon", "Rail", "Exhaust", "Fin", "Transmission", "BowWing", "Guard", "Spur", "Talons", "Cheek"],
    },
    {
      vehicle: 9,
      name: "蜘蛛骑",
      tag: "ZHI ZHU QI",
      skill: "邪灵丝",
      body: steel,
      trim: steel,
      sub: carbon,
      hot: 16762100,
      tone: 11679743,
      hub: 1.37,
      blade: 1.931,
      guardZ: 2.52,
      guardR: 1.737,
      bodyZ: -1.54,
      bodyR: 2.468,
      exhaust: [1.04, 1.87, -3.605],
      panels: ["Pontoon", "Rail", "Exhaust", "Fin", "Transmission", "BowWing", "Guard", "Spur", "Talons", "Cheek"],
    },
    {
      vehicle: 10,
      name: "龙骧骑",
      tag: "LONG XIANG QI",
      skill: "苍龙撼岳",
      body: steel,
      trim: gold,
      sub: carbon,
      hot: 16771232,
      tone: 3328222,
      hub: 2.3623,
      blade: 1.365,
      guardZ: 2.35,
      guardR: 1.31,
      bodyZ: -1.49,
      bodyR: 2.21,
      exhaust: [0.87, 0.92, -3.41],
      panels: ["Flank"],
    },
    {
      vehicle: 11,
      name: "幻影骑",
      tag: "HUAN YING QI",
      skill: "战刃突击",
      body: steel,
      trim: steel,
      sub: violet,
      hot: 16755172,
      tone: 9913071,
      hub: 1.37,
      blade: 1.9285,
      guardZ: 2.52,
      guardR: 1.737,
      bodyZ: -1.54,
      bodyR: 2.468,
      exhaust: [1.057, 0.725, -3.22],
      panels: ["Pontoon", "Rail", "Exhaust", "Fin", "Transmission", "BowWing", "Guard", "Spur", "Talons", "Cheek"],
    },
    {
      vehicle: 12,
      name: "钢舰骑",
      tag: "GANG JIAN QI",
      skill: "震宇雷",
      body: steel,
      trim: steel,
      sub: violet,
      hot: 16767437,
      tone: 15548016,
      hub: 1.37,
      blade: 1.937,
      guardZ: 2.52,
      guardR: 1.737,
      bodyZ: -1.54,
      bodyR: 2.468,
      exhaust: [1.057, 0.725, -3.22],
      panels: ["Pontoon", "Rail", "Exhaust", "Fin", "Transmission", "BowWing", "Guard", "Spur", "Talons", "Cheek"],
    },
  ],
  roster = spec.slice();
spec.length = 2;
function loft(p, m, rows, e = 0.8, n = 18) {
  let pos = [],
    uv = [],
    idx = [],
    f = (x) => Math.sign(x) * pow(abs(x), e);
  rows.forEach(([z, x, y, w, h], i) => {
    for (let k = 0; k <= n; k++) {
      let a = (TAU * k) / n;
      if ((pos.push(x + w * f(cos(a)), y + h * f(sin(a)), z), uv.push(k / n, (z + 2.5) * 0.26), i && k < n)) {
        let a2 = (i - 1) * (n + 1) + k,
          b = a2 + n + 1;
        idx.push(a2, a2 + 1, b, b, a2 + 1, b + 1);
      }
    }
  });
  for (let i of [0, rows.length - 1])
    for (let j = 1; j < n - 1; j++) {
      let o = i * (n + 1);
      i ? idx.push(o, o + j, o + j + 1) : idx.push(o, o + j + 1, o + j);
    }
  return mesh(p, geo(pos, uv, idx), m);
}
function shadow(p, w, d, x, z) {
  let q = mesh(
    p,
    new T.PlaneGeometry(w, d),
    basic(591120, { map: soft, transparent: !0, opacity: 0.91, depthWrite: !1 }),
    x,
    0.026,
    z,
  );
  return ((q.rotation.x = -PI / 2), q);
}
let restDone = false, pendingMount = null;
const models = [],
  fleets = [],
  hasProGriffin = onlineVehicles.some((id, i) => id === 2 && onlineKits[i] === 0),
  outfits = [0, 0, hasProGriffin ? 0 : 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  rivals = [1, 0, 1, 4, 3, 2, 7, 6, 9, 8, 0, 12, 11];
let driverId = hasProGriffin ? 2 : 0;
const sameVehicle = () => spec[0].vehicle === spec[1].vehicle,
  seatName = (id) => (sameVehicle() ? (id ? "② " : "① ") : "") + spec[id].name,
  modelBySlot = (n) => fleets[onlineKits[n]]?.[onlineVehicles[n]],
  spareBodies = [],
  templates = [];
function secondBody(slot) {
  if (spareBodies[slot]) return spareBodies[slot];
  const primary = modelBySlot(slot),
    body = buildCar(primary.s.vehicle, templates[slot].clone(!0), slot, primary);
  return (prepareDebris(body), prepareHull(body), (spareBodies[slot] = body));
}
async function parseVehicle(id) {
  const loader = new Engine.GLTFLoader(),
    data = vehicleBytes[id];
  let buffer;
  phoneApp
    ? ((buffer = await phoneApp.bytes(data)),
      (vehicleAO[id] = vehicleAO[id] ? await phoneApp.bytes(vehicleAO[id]) : new Uint8Array(0)))
    : (buffer = await Engine.modelBytes(data));
  const gltf = await loader.parseAsync(buffer.buffer, ""),
    copy = gltf.scene.clone(!0),
    meshes = [];
  gltf.scene.traverse((o) => {
    o.isMesh && meshes.push(o);
  });
  const primary = buildCar(onlineVehicles[id], gltf.scene, id);
  let index = 0;
  return (
    copy.traverse((o) => {
      if (o.isMesh) {
        const src = meshes[index++];
        ((o.geometry = src.geometry), (o.material = src.material));
      }
    }),
    (templates[id] = copy),
    primary
  );
}
async function loadModels(slots = null) {
  var _a;
  const cars2 = await Promise.all((slots || vehicleBytes.map((_, i) => i)).map(parseVehicle));
  for (const m of cars2) {
    const row = fleets[(_a = onlineKits[m.slot])] ?? (fleets[_a] = []);
    if (row[m.s.vehicle]) throw Error("同车同外观重复登记");
    row[m.s.vehicle] = m;
  }
  for (const m of cars2) (m.hull || prepareHull(m), m.breakup || prepareDebris(m));
  for (const car2 of slots ? cars2 : cars2.slice(2)) (car2.root.removeFromParent(), car2.light.removeFromParent());
  (models.length < 2 && models.push(...cars2.slice(0, 2)), slots || (vehicleBytes.length = vehicleAO.length = 0));
}
function batchBody(chassis, body, base) {
  const sources = group(chassis);
  (sources.add(body, base), sources.updateWorldMatrix(!0, !0));
  const toLocal = chassis.matrixWorld.clone().invert(),
    batches = /* @__PURE__ */ new Map();
  sources.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material;
    (batches.has(mat) || batches.set(mat, []),
      batches.get(mat).push(o.geometry.clone().applyMatrix4(toLocal.clone().multiply(o.matrixWorld))));
  });
  const shell = group(chassis);
  shell.name = "ShellBatches";
  for (const [material, pieces] of batches) {
    const geometry = mergeGeometries(pieces);
    if (!geometry) {
      (shell.children.forEach((o) => o.geometry.dispose()), shell.removeFromParent());
      return;
    }
    const part = mesh(shell, geometry, material);
    part.castShadow = part.receiveShadow = !0;
  }
  sources.visible = !1;
}
function buildCar(id, asset, slot, primary = null) {
  const pro = id === 2 && onlineKits[slot] === 0,
    reference = slot === 4 || slot === 22,
    upgraded = slot < 2 || reference || pro || slot === 24 || slot === 25,
    s =
      id === 10
        ? { ...roster[id], tone: slot === 16 ? 2748329 : 3575295, hot: slot === 16 ? 14090230 : 16760919 }
        : roster[id],
    griffin = id === 2,
    painted = slot >= 7 && slot <= 9,
    tiger = id === 5,
    trimKit = duoFinishes[id],
    panels = painted
      ? []
      : slot >= 15 && slot <= 19
        ? ["Flank"]
        : slot === 24 || slot === 25
          ? s.panels.map((key2) => (key2 === "Guard" ? (slot === 24 ? "JawArmour" : "CheekGuard") : key2))
          : pro
            ? [...s.panels, "Guard", "RearBumper", "Crown"]
            : s.panels;
  function part(name) {
    const p = asset.getObjectByName(name);
    if (!p) throw Error(s.name + " 缺少节点 " + name);
    return p;
  }
  const root = group(scene);
  ((root.name = s.name), root.add(asset));
  const ao = primary
      ? null
      : phoneApp || vehicleAO[slot] instanceof Uint8Array
        ? vehicleAO[slot]
        : atob(vehicleAO[slot]),
    point = V(),
    normal = V();
  let cursor2 = 0;
  if (
    (asset.updateMatrixWorld(!0),
    asset.traverse((o) => {
      if (!o.isMesh || ((o.castShadow = o.receiveShadow = !0), primary)) return;
      if (painted) {
        if (!o.userData.preservePaint || !o.material.map || !o.geometry.attributes.uv)
          throw Error(s.name + " 车漆或 UV 不完整");
        if (((o.material.envMapIntensity = 0.76), (o.material.map.anisotropy = 4), slot === 7)) {
          const g2 = (o.geometry = o.geometry.clone());
          if (o.name === "Rotor") g2.scale(s.blade / 1.69136, 1, s.blade / 1.69136);
          else if (["Axle", "Body", "Chassis", "Guard"].includes(o.name)) {
            const p = g2.attributes.position;
            for (let k = 0; k < p.count; k++) {
              const z2 = p.getZ(k);
              p.setZ(k, z2 + (s.hub - 1.75685) * smooth(-3.7, 0.76, z2) * (1 - smooth(2.3, 3.75, z2)));
            }
            ((p.needsUpdate = !0), g2.computeBoundingBox(), g2.computeBoundingSphere());
          }
        }
        return;
      }
      const g = (o.geometry = o.geometry.clone()),
        mat = o.material,
        { position, normal: n } = g.attributes,
        uv = new Float32Array(position.count * 2),
        colours = new Uint8Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        (point.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld),
          normal.fromBufferAttribute(n, i).transformDirection(o.matrixWorld));
        const x2 = abs(normal.x),
          y2 = abs(normal.y),
          z2 = abs(normal.z);
        ((uv[2 * i] = (x2 > y2 && x2 > z2 ? point.z : point.x) * 0.38),
          (uv[2 * i + 1] = (y2 > x2 && y2 > z2 ? point.z : point.y) * 0.38));
        const shade = Math.round(
          255 * pow((typeof ao == "string" ? ao.charCodeAt(cursor2++) : ao[cursor2++]) / 255, 1.2),
        );
        colours.fill(shade, i * 3, i * 3 + 3);
      }
      if (
        (g.setAttribute("uv", new T.BufferAttribute(uv, 2)),
        g.setAttribute("color", new T.BufferAttribute(colours, 3, !0)),
        mat.vertexColors)
      )
        return;
      mat.vertexColors = !0;
      const tyre = ["tread", "rubber", "dark"].includes(mat.name),
        enamel =
          trimKit?.paint.includes(mat.name) ||
          [
            "red",
            "ruby",
            "plum",
            "wine",
            "onyx",
            "claret",
            "black",
            "garnet",
            "navy",
            "cobalt",
            "sapphire",
            "lazuli",
            "deepBlue",
            "racer",
            "raven",
            "carbon",
            "oxblood",
            "lacquer",
            "inkcoat",
          ].includes(mat.name);
      if (mat.emissive?.getHex()) return;
      const maps2 = tyre || enamel ? paintMap : steelMap;
      if (
        ((mat.map = maps2.map),
        (mat.roughnessMap = maps2.roughnessMap),
        (mat.normalMap = maps2.normalMap),
        mat.normalScale.setScalar(tyre ? 1.08 : enamel ? 0.143 : 0.64),
        (mat.roughness = tyre ? 0.995 : enamel ? (trimKit ? 0.387 : 0.345) : mat.name === "gold" ? 0.39 : 0.47),
        (mat.metalness = tyre ? 0.035 : enamel ? 0.54 : 0.875),
        (mat.envMapIntensity = tyre ? 0.37 : enamel ? (trimKit ? 1.04 : 1.22) : 1.48),
        mat.name === "gold" && mat.color.set(griffin ? 16762411 : reference ? 16763970 : trimKit ? 16431627 : 15179851),
        mat.name === "lemon" && mat.color.set(reference ? 16770165 : 16765316),
        mat.name === "red" && mat.color.set(reference ? 13241627 : 12128782),
        !tyre)
      ) {
        const maskSilver =
          trimKit?.silver.includes(mat.name) ||
          ((griffin || tiger) &&
            ["dusk", "alloy", "ceramic", "platinum", "argent", "quill", "pewter", "keel", "frost", "shale"].includes(
              mat.name,
            ));
        (maskSilver && ((mat.roughness = 0.554), (mat.metalness = 0.784), (mat.envMapIntensity = 1.16)),
          (mat.customProgramCacheKey = () => (maskSilver ? "griffin-pearl" : enamel ? "valley-coat" : "valley-steel")),
          (mat.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              `
          vec3 eye=normalize(vViewPosition);
          vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float graze=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
          float strip=1.-smoothstep(.006,.089+roughnessFactor*.18,abs(reflected.y-.235));
          float sunFacing=smoothstep(-.6,.8,dot(reflected,vec3(-.82,.17,-.47)));
          vec3 skyEdge=mix(vec3(.51,.68,1.),vec3(1.15,.70,.28),sunFacing);
          outgoingLight+=skyEdge*(graze*(.083+.2*strip)+strip*${enamel ? ".085" : ".167"})
            *(.53+.47*max(0.,normal.y));
          // 天光之下保留漆面与战刃粗糙度差异，侧向掠过的灯排只在朝向相合时可见。
          float line=1.-smoothstep(.008,.021+roughnessFactor*.059,abs(reflected.y-.425));
          float bank=pow(max(0.,cos(atan(reflected.z,reflected.x)*16.)),5.);
          float top=pow(max(0.,normal.y),.65);
          outgoingLight+=vec3(.78,.91,1.)*line*bank*(.31+.69*top)*${enamel ? ".55" : "1.15"};
          ${maskSilver ? "float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight/=1.+.694*max(0.,peak-.64);" : ""}
          #include <opaque_fragment>`,
            );
          }));
      }
    }),
    !primary && cursor2 !== ao.length)
  )
    throw Error("遮蔽数据与模型不符，请重新构建");
  const vehicle = part("VehicleRoot"),
    carrier = part("Rotor");
  if (painted && ((carrier.position.x = 0), slot === 7)) {
    carrier.position.z = s.hub;
    for (const name of ["Steer_FL", "Steer_FR", "Wheel_BL", "Wheel_BR"]) {
      const axle = part(name);
      axle.position.z -= name.startsWith("Steer") ? 0.46685 : 0.32;
    }
  }
  (tiger || trimKit) && !primary && finishTigerRotor(carrier, trimKit);
  const Z = carrier.position.z,
    height = carrier.position.y,
    R2 = s.blade;
  if (Math.abs(Z - s.hub) > 0.01) throw Error(s.name + " 盘心与碰撞轴不符");
  const chassis = group(vehicle);
  chassis.name = "Suspension";
  const shared = primary?.chassis.getObjectByName("ShellBatches");
  if (shared) {
    const originals = group(chassis);
    (originals.add(part("Body"), part("Chassis")), (originals.visible = !1), chassis.add(shared.clone(!0)));
  } else batchBody(chassis, part("Body"), part("Chassis"));
  (chassis.add(carrier), painted && chassis.add(part("Axle"), part(id === 4 ? "Tail" : "Guard")));
  const under = group(root);
  (shadow(under, 6.32, id === 1 || pro ? 10.55 : 9.64, 0, 0),
    (shadow(under, 4.92, id === 1 ? 7.55 : 6.9, 0, -0.54).material.opacity = 0.72));
  const wheels = ["FL", "FR", "BL", "BR"].map((label) => {
      const w = part("Wheel_" + label),
        steer = label.startsWith("F") ? part("Steer_" + label) : null,
        axis = (steer || w).position;
      return (shadow(under, 1.12, 1.6, axis.x, axis.z), { w, steer, radius: axis.y, x: axis.x, z: axis.z });
    }),
    fragments = [
      ...wheels.map(({ w }) => w),
      ...panels.flatMap((name) => ["_L", "_R"].map((side2) => part(name + side2))),
      ...(pro ? [part("ProGorget")] : []),
      ...(painted ? [part(id === 4 ? "Tail" : "Guard")] : []),
    ],
    exhaust =
      { 17: [0.79, 0.71, -3.43], 18: [0.79, 0.71, -3.43], 19: [0.85, 0.75, -3.35], 23: [0.72, 0.98, -3.53] }[slot] ||
      s.exhaust,
    [x, y, z] = exhaust,
    jets = [-1, 1].map((d) => {
      const flame = mesh(chassis, new T.ConeGeometry(0.188, 1, 16, 10, !0), nozzleFlame(s.hot, id === 1), d * x, y, z);
      return ((flame.rotation.x = -PI / 2), flame);
    }),
    rotor = group(chassis, 0, height, Z),
    bladeEdge = rotorEdge(
      id === 1,
      carrier,
      rotor,
      R2,
      upgraded && !reference,
      griffin,
      painted || slot >= 15,
      tiger,
      id === 4,
      trimKit || (id >= 10 ? { tone: s.tone, hot: s.hot } : null),
    ),
    edge = griffin ? goldenCurrent(chassis, carrier, bladeEdge) : bladeEdge,
    light2 = new T.PointLight(s.tone, 0, 5),
    mantle =
      id === 10
        ? longXiangRig(chassis, height, s, root, slot, light2)
        : id >= 11 || slot === 23
          ? teamMantle(id, chassis, height, s, root, light2)
          : trimKit
            ? duoMantle(id, chassis, root, light2)
            : id >= 3
              ? specialMantle(id, chassis)
              : griffin
                ? {
                    power: 0,
                    update(c) {
                      this.power =
                        state === "fight" && !c.dead && !c.falling
                          ? c.ult > 0 || striking(c)
                            ? 1
                            : cin?.list.includes(c)
                              ? smooth(1.64, 2.09, cin.t)
                              : 0
                          : 0;
                    },
                  }
                : mantleRig(id, chassis, height, s),
    lamp = group(rotor, 0, 0.78, 0);
  return (
    scene.add(light2),
    {
      slot,
      upgraded,
      pro,
      exhaust,
      shortTravel: !!trimKit || id >= 10,
      root,
      chassis,
      carrier,
      wheels,
      fragments,
      jets,
      edge,
      mantle,
      light: light2,
      lamp,
      under,
      height,
      s,
    }
  );
}
let audioOn = !0;
const sound = {
    tracks: {},
    songOrder: 0,
    active: /* @__PURE__ */ new Set(),
    voices: /* @__PURE__ */ new Set(),
    voiceOn: !0,
    duckUntil: 0,
    lastImpact: -1,
    lastGrind: -1,
    hits: 0,
    groundAt: -1,
    skidAt: -1,
    async prepare() {
      try {
        const c = this.pending || new AudioContext();
        (c.state === "running" && (await c.suspend()), (this.pending = c));
        const decode = async (name) => {
          try {
            const bytes = phoneApp ? await phoneApp.bytes(mediaBytes[name]) : unpackAsset(name);
            this.tracks[name] = await c.decodeAudioData(bytes.buffer);
          } catch {}
        };
        if (phoneApp) {
          const queue = audioTracks.slice();
          await Promise.all(
            Array.from({ length: 3 }, async () => {
              for (; queue.length;) await decode(queue.shift());
            }),
          );
        } else await Promise.all(audioTracks.map(decode));
      } catch {
        this.pending = null;
      }
    },
    init() {
      if (this.ctx) {
        this.ctx.resume();
        return;
      }
      try {
        const c = (this.ctx = this.pending || new AudioContext());
        ((this.pending = null), c.state === "suspended" && c.resume());
        const master = (this.vol = c.createGain()),
          comp = c.createDynamicsCompressor();
        (master.connect(comp),
          comp.connect(c.destination),
          (master.gain.value = audioOn ? 0.52 : 0),
          this.tracks.motor &&
            ((this.motor = c.createBufferSource()),
            (this.motor.buffer = this.tracks.motor),
            (this.motor.loop = !0),
            (this.motorGain = c.createGain()),
            (this.motorGain.gain.value = 0),
            this.motor.connect(this.motorGain).connect(master),
            this.motor.start()));
        let noise = (this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
          data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.bands = ["triangle", "sawtooth", "sine"].map((type, i) => {
          let a = c.createOscillator(),
            f = c.createBiquadFilter(),
            g = c.createGain();
          return (
            (g.gain.value = 0),
            (a.type = type),
            (f.frequency.value = [230, 163, 840][i]),
            a.connect(f).connect(g).connect(master),
            a.start(),
            { a, g }
          );
        });
      } catch {
        this.ctx = null;
      }
    },
    sample(name, level = 1, rate = 1, pan = 0, offset = 0) {
      const c = this.ctx;
      if (
        !c ||
        !audioOn ||
        (name === "galeRush" && !this.tracks.galeRush && (name = "rushAir"),
        name === "lift"
          ? (name = "flyby")
          : name === "rev"
            ? (name = "vroom")
            : name === "land"
              ? ((name = "ground"),
                c.currentTime - this.groundAt < 0.31 && (level *= 0.44),
                (this.groundAt = c.currentTime))
              : name === "slide" &&
                ((name = "skid"), c.currentTime - this.skidAt < 0.44 && (level *= 0.45), (this.skidAt = c.currentTime)),
        !this.tracks[name])
      )
        return;
      const source = c.createBufferSource(),
        gain = c.createGain();
      if (
        ((source.buffer = this.tracks[name]),
        (source.playbackRate.value = rate),
        (gain.gain.value = level),
        source.connect(gain),
        pan && c.createStereoPanner)
      ) {
        const stereo = c.createStereoPanner();
        ((stereo.pan.value = clamp(pan, -0.72, 0.72)), gain.connect(stereo).connect(this.vol));
      } else gain.connect(this.vol);
      return (
        (source.onended = () => {
          (this.active.delete(source), this.voices.delete(source));
        }),
        this.active.add(source),
        source.start(c.currentTime, clamp(offset, 0, Math.max(0, source.buffer.duration - 0.01))),
        source
      );
    },
    speak(name, offset = 0, lobby = !1) {
      if (!this.voiceOn || (!inSeries() && !lobby) || demo || !this.ctx || !audioOn) return;
      const line = this.sample(name, 1.04, 1, 0, offset);
      if (line)
        return (
          this.voices.add(line),
          (this.duckUntil = this.ctx.currentTime + max(0.2, line.buffer.duration - offset - 0.39)),
          this.mixScore(!0),
          line
        );
    },
    muteVoice(invalidate = !0) {
      invalidate && booth.cancel();
      for (const voice of this.voices) (voice.stop(), this.active.delete(voice));
      (this.voices.clear(), (this.duckUntil = 0), this.mixScore(!0));
    },
    resetSamples() {
      booth.cancel();
      for (const voice of this.active) voice.stop();
      (this.active.clear(),
        this.voices.clear(),
        (this.cast = null),
        (this.duckUntil = 0),
        (this.lastImpact = this.lastGrind = this.groundAt = this.skidAt = -1),
        (this.hits = 0));
    },
    beginScore() {
      ((this.deciding = inSeries() && series.wins.every((n) => n === 1)),
        (!inSeries() || !series.rounds.length) && this.releaseScore(),
        this.mixScore(!0));
    },
    releaseScore() {
      if ((++this.songOrder, this.pendingMusic?.abort(), (this.pendingMusic = null), this.musicSource)) {
        const now = this.ctx.currentTime;
        (this.musicGain.gain.setTargetAtTime(0, now, 0.045),
          this.musicSource.stop(now + 0.25),
          (this.musicSource = this.musicGain = null));
      }
      ((this.songRequest = this.song = this.stageBuffer = null), (this.lastLevel = 0));
    },
    async loadScore(key2) {
      const token = ++this.songOrder,
        controller = (this.pendingMusic = new AbortController()),
        timeout = setTimeout(() => controller.abort(), 7500);
      try {
        const embedded = "score_" + key2,
          staged = platformLoader && (await platformLoader.stageScore(key2));
        if (this.songOrder !== token) return;
        const response = staged
          ? new Response(staged)
          : mediaBytes[embedded]
            ? new Response(unpackAsset(embedded, !0))
            : await fetch("./media/music/" + key2 + ".mp3", { signal: controller.signal });
        if (!response.ok) throw Error("缺少赛场配乐 " + key2);
        const body = await response.arrayBuffer();
        if (this.songOrder !== token) return;
        const buffer = await this.ctx.decodeAudioData(body);
        if (this.songOrder !== token) return;
        ((this.song = key2), (this.stageBuffer = buffer));
      } catch {
        if (this.songOrder !== token) return;
        this.song = "arena";
      } finally {
        (clearTimeout(timeout), this.songOrder === token && (this.pendingMusic = null));
      }
      this.mixScore(!0);
    },
    mixScore(force = !1) {
      const c = this.ctx;
      if (!c) return;
      const betweenRounds = state === "score" && inSeries() && !series.done;
      if (!config.music || !audioOn || (!racing() && !betweenRounds)) {
        this.songRequest && this.releaseScore();
        return;
      }
      if (betweenRounds && !this.songRequest) return;
      const key2 = betweenRounds
          ? this.songRequest
          : venueId === 0 && this.deciding
            ? finalSong.key
            : stageSongs[isPetal() ? 3 : isCrown() ? 2 : venueId],
        speaking = c.currentTime < this.duckUntil;
      let level = arrival ? 0.54 : finish ? 0.245 : 0.38;
      if (
        (speaking && (level = arrival ? 0.215 : 0.165),
        cin && (level = 0.13),
        this.song === "arena" && (level = speaking || cin ? 0.13 : finish ? 0.18 : 0.263),
        betweenRounds && (level = 0),
        key2 !== this.songRequest)
      )
        (this.releaseScore(), (this.songRequest = key2), this.loadScore(key2));
      else if (!force && this.lastLevel === level) return;
      this.lastLevel = level;
      const buffer = this.stageBuffer || (this.song === "arena" && this.tracks.arena);
      if (level && !this.musicSource && buffer) {
        const src = c.createBufferSource();
        ((src.buffer = buffer),
          (src.loop = !0),
          (this.musicGain = c.createGain()),
          (this.musicGain.gain.value = 0),
          src.connect(this.musicGain).connect(this.vol));
        const offset = this.song === finalSong.key && finalSong.offset < buffer.duration ? finalSong.offset : 0;
        (src.start(0, offset), (this.musicSource = src));
      }
      if (this.musicGain) {
        const gain = this.musicGain.gain;
        gain.setTargetAtTime(
          level,
          c.currentTime,
          level === 0 ? 0.07 : level < gain.value ? 0.04 : gain.value < 0.01 ? 0.045 : 0.17,
        );
      }
    },
    set(v) {
      this.vol && this.vol.gain.setTargetAtTime(audioOn ? v : 0, this.ctx.currentTime, 0.03);
    },
    note(hz, end, dur, amp, type = "sine", delay = 0, pan = 0) {
      let c = this.ctx;
      if (!c) return;
      let t = c.currentTime + delay,
        n = type === "noise",
        a = n ? c.createBufferSource() : c.createOscillator(),
        g = c.createGain(),
        f = c.createBiquadFilter(),
        p = c.createStereoPanner();
      n
        ? ((a.buffer = this.buf), (f.type = "bandpass"), (f.Q.value = 0.72))
        : ((a.type = type), (f.frequency.value = 3e3));
      let freq = n ? f.frequency : a.frequency;
      (freq.setValueAtTime(hz, t),
        freq.exponentialRampToValueAtTime(end, t + dur),
        (p.pan.value = clamp(pan, -1, 1)),
        g.gain.setValueAtTime(1e-4, t),
        g.gain.exponentialRampToValueAtTime(amp, t + min(0.023, dur * 0.18)),
        g.gain.exponentialRampToValueAtTime(1e-4, t + dur),
        a.connect(f).connect(g).connect(p).connect(this.vol),
        a.start(t),
        a.stop(t + dur + 0.01));
    },
    engine(speed, rpm, vol) {
      if (!this.ctx) return;
      this.mixScore();
      let t = this.ctx.currentTime;
      if (this.motor) {
        const drive2 = clamp(abs(speed) / 33);
        (this.motor.playbackRate.setTargetAtTime(0.56 + 0.47 * drive2 + 0.29 * rpm, t, 0.096),
          this.motorGain.gain.setTargetAtTime(vol * (0.116 + 0.22 * drive2 + 0.084 * rpm), t, 0.083));
      }
      this.bands.forEach(({ a, g }, i) => {
        (g.gain.setTargetAtTime(vol * [0.135, 0.034, 0.018 * rpm][i], t, 0.06),
          a.frequency.setTargetAtTime([43 + speed * 2.8, 55 + speed * 3, 166 + rpm * 540][i], t, 0.043));
      });
    },
    punch(k, p, pierce = !1) {
      if (this.ctx && this.tracks.slam) {
        const t = this.ctx.currentTime,
          interval = t - this.lastImpact;
        if (interval < 0.13 && k < 1) return;
        this.lastImpact = t;
        const heavy = k > 0.83,
          gain = clamp(k, 0.31, 1.22),
          i = this.hits++ % 5,
          name = heavy ? "slam" : ["toll", "clink", "rattle", "toll", "clink"][i],
          pitch = heavy ? (exchange?.kind === "duel" ? 1.14 : 0.91) : [1.13, 0.86, 1.23, 0.92, 1.07][i];
        (this.sample(
          name,
          gain * (heavy ? (pierce ? 0.535 : 1.09) : interval < 0.74 ? 0.82 : 1.04),
          pierce ? 1.015 : pitch,
          p * 0.51,
        ),
          heavy && this.sample("toll", pierce ? 0.185 : 0.36, pierce ? 0.918 : 0.79, p * 0.35),
          exchange &&
            t - this.lastGrind > 0.92 &&
            ((this.lastGrind = t),
            this.sample(
              "friction",
              exchange.kind === "duel" ? 0.43 : 0.31,
              exchange.kind === "duel" ? 0.96 : 1.14,
              p * 0.4,
            )),
          this.note(119, 32, 0.63, 0.51 * gain, "sine", 0, p * 0.4));
        return;
      }
      (this.note(164, 28, 0.44, 0.91 * k, "triangle", 0, p), this.note(2900, 185, 0.55, 0.66 * k, "noise", 0, p));
      for (let i = 0; i < 4; i++)
        this.note(820 + 346 * i, 677 + i * 352, 0.32 + i * 0.14, 0.102 * k, "sine", 0.011 * i, p);
    },
    ult(i, seat) {
      if (!(cin && this.cast === cin && this.castType === i)) {
        if (((this.cast = cin), (this.castType = i), i >= 3)) {
          if (i === 8 && models[seat]?.slot === 23) {
            this.sample("phoenixProCast", 0.72, 1, seat ? 0.16 : -0.16);
            return;
          }
          this.sample(
            [
              "siegeCast",
              "tempestCast",
              "tigerCast",
              "seaKingCast",
              "bloodRiderCast",
              "phoenixRiderCast",
              "spiderRiderCast",
              "xiangCast",
              "eclipse",
              "fleetRiderCast",
            ][i - 3],
            cin?.list.length > 1 ? 0.52 : 0.78,
            1,
            seat ? 0.16 : -0.16,
            clamp(cin?.t || 0, 0, 0.7),
          );
          return;
        }
        if (i === 2) {
          const name = this.tracks.roc ? "roc" : this.tracks.galeEntry ? "galeEntry" : "flyby",
            both = cin?.list.length > 1;
          this.sample(
            name,
            both ? 0.46 : 0.62,
            name === "roc" ? 1 : 0.82,
            both ? (seat ? 0.18 : -0.18) : 0,
            clamp(cin?.t || 0, 0, 0.7),
          );
          return;
        }
        if (this.tracks.inferno) {
          const elapsed = i ? 0 : clamp(cin?.t || 0, 0, 0.7);
          (this.sample(
            i ? "eclipse" : "inferno",
            cin?.list.length > 1 ? 0.46 : 0.62,
            i ? 1.03 : 1,
            i ? 0.22 : -0.22,
            elapsed,
          ),
            i && this.note(135, 32, 1.12, 0.44, "sine"));
          return;
        }
        (this.note(177, 25, 1.26, 1.23, "sine"),
          this.note(860, 75, 0.8, 0.5, "noise"),
          this.note(76, 820, 1.7, 0.2, "sawtooth", 0.26));
        for (let k = 0; k < 5; k++) this.note(165 * pow(1.5, k), i ? 86 : 455, 1.3, 0.106, "sine", k * 0.16 + 0.13);
      }
    },
  },
  fx = group(scene),
  N = 1100,
  parts = [],
  spark = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      ...blend,
      // 用速度在视平面的投影拉出细丝。靠近镜头的火花缩为熔滴，尾部渐细。
      vertexShader: `
      varying vec2 st; varying vec3 heat;
      void main(){
        vec4 center=modelViewMatrix*instanceMatrix[3];
        vec3 axis=mat3(modelViewMatrix)*instanceMatrix[2].xyz;
        float width=length(instanceMatrix[0].xyz),len=length(axis.xy);
        vec2 dir=len>.0001?axis.xy/len:vec2(0.,1.);
        vec2 side=vec2(-dir.y,dir.x);
        float r=max(width*.97,-center.z*.00092);
        center.xy+=dir*((uv.x-.77)*max(3.8*r,len*1.43))+side*(uv.y-.5)*r*3.2;
        center.z+=axis.z*(uv.x-.77);
        // 火星顶点越过近裁剪面时避免把一条高亮拖尾拉满屏幕。
        st=uv;heat=instanceColor*smoothstep(.34,1.65,-center.z);
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      varying vec2 st; varying vec3 heat;
      void main(){
        float x=clamp(st.x,0.,1.), y=abs(st.y-.5)*2.;
        float cap=1.-smoothstep(.73,.99,x), energy=smoothstep(0.,.73,x)*cap;
        float ray=exp(-y*y*(16.+29.*(1.-x)))*energy;
        float mist=exp(-y*y*4.6)*energy;
        vec2 local=(st-vec2(.75,.5))*vec2(9.,4.);
        float bead=exp(-dot(local,local));
        vec3 c=heat*(2.45*ray+.39*mist+1.25*bead);
        c+=vec3(1.,.81,.47)*bead*min(heat.r,heat.g)*1.43;
        gl_FragColor=vec4(c,1.);
      }`,
    }),
    N,
  );
((spark.frustumCulled = !1),
  fx.add(spark),
  spark.instanceMatrix.setUsage(T.DynamicDrawUsage),
  spark.setColorAt(0, new T.Color()),
  spark.instanceColor.setUsage(T.DynamicDrawUsage),
  (spark.count = 0));
let cur = 0,
  cursor = 0;
const hits = [],
  debris = [],
  sparkColor = new T.Color(),
  o3 = new T.Object3D(),
  ax = V(0, 0, 1);
for (let i = 0; i < N; i++) parts.push({ p: V(), v: V(), c: new T.Color(), t: 0 });
function emit(p, v, col, life, size = 0.05, gravity = 17, ground = 0) {
  let a = parts[cur++ % N];
  return (
    a.p.copy(p),
    a.v.copy(v),
    a.c.set(col),
    (a.t = a.life = life),
    (a.r = size),
    (a.g = gravity),
    (a.ground = ground),
    (a.seam = a.metal = !1),
    (a.stream = !1),
    (a.bounces = 0),
    a
  );
}
function burst(p, num, col, k = 1, normal = null) {
  steelContact.strike(p, normal, k, num);
  let v = V();
  for (let i = 0; i < num; i++) {
    let a = rnd() * TAU,
      s = ran(2, 16) * k;
    (v.set(s * sin(a), ran(0.4, 10) * k, s * cos(a)), normal && v.addScaledVector(normal, ran(-4, 8)));
    const life = ran(0.19, 0.78) * sqrt(k),
      size = ran(0.02, 0.083) * k;
    if (!normal) {
      emit(p, v, i % 4 ? col : 16772262, life, size, 21);
      continue;
    }
    const streamer = i % 5 === 1,
      lateral = (i % 2 ? 1 : -1) * s * (streamer ? 1.91 : i % 7 === 0 ? 0.58 : 1.25),
      spit = v.dot(normal) * (streamer ? 0.29 : 0.55);
    v.set(
      normal.z * lateral + normal.x * spit,
      streamer ? (v.y - 3.2) * 0.68 : v.y * (i % 6 === 0 ? 1.54 : 0.8) - 1.48,
      -normal.x * lateral + normal.z * spit,
    );
    const bit = emit(
      p,
      v,
      streamer ? 16771739 : i % 3 ? 16755266 : 16772804,
      life * (streamer ? 0.67 : 1.14),
      size * (streamer ? 0.46 : 0.58),
      streamer ? 17 : 24,
    );
    ((bit.seam = !!exchange || (clinch > 0 && !!normal)), (bit.metal = !0), (bit.stream = streamer));
  }
}
const haloGeo = new T.TorusGeometry(1, 0.017, 6, 72);
function newWave() {
  const ring2 = mesh(fx, haloGeo, basic(16777215, blend));
  return ((ring2.visible = !1), { ring: ring2, t: 0, duration: 0, size: 0 });
}
const freeWaves = Array.from({ length: 10 }, newWave);
function wave(pos, col, size, duration, vertical = !1) {
  const hit = freeWaves.pop() || newWave(),
    ring2 = hit.ring;
  ((hit.size = size),
    (hit.duration = duration),
    (hit.t = 0),
    ring2.material.color.set(col),
    (ring2.material.opacity = 0.44),
    ring2.scale.setScalar(0.11),
    ring2.position.copy(pos),
    ring2.rotation.set(0, 0, 0),
    vertical
      ? ring2.lookAt(camera.position)
      : ((ring2.rotation.x = PI * 0.5),
        isBanked() &&
          ((ring2.position.y = max(ring2.position.y, groundY(pos) + 0.075)), bankAngle(ring2, pos.x, pos.z))),
    (ring2.visible = !0),
    hits.push(hit));
}
function recycleWave(hit) {
  ((hit.ring.visible = !1), freeWaves.push(hit));
}
const skidMat = basic(1510675, { transparent: !0, depthWrite: !1, opacity: 0.5 }),
  markLimit = 200,
  markPose = new T.Object3D(),
  marks = new T.InstancedMesh(new T.PlaneGeometry(0.24, 0.74), skidMat, markLimit);
((marks.frustumCulled = !1), (marks.count = 0), marks.instanceMatrix.setUsage(T.DynamicDrawUsage), fx.add(marks));
function skid(p, a) {
  ((markPose.position.copy(p).y = groundY(p) + 0.032),
    markPose.rotation.set(-PI / 2, a, 0, "YXZ"),
    !(isBanked() && (bankAngle(markPose, p.x, p.z), hypot(p.x, p.z) > R - 0.45)) &&
      (markPose.updateMatrix(),
      marks.setMatrixAt(cursor++ % markLimit, markPose.matrix),
      (marks.count = min(cursor, markLimit)),
      (marks.instanceMatrix.needsUpdate = !0)));
}
const hotSpot = new T.PointLight(16747825, 0, 16);
fx.add(hotSpot);
const shardShape = plaque(
  new T.Group(),
  gun,
  [
    [-0.35, 0],
    [0.35, -0.35],
    [0.27, 0.35],
    [0, 0.19],
  ],
  0.08,
  0,
  0.015,
).geometry;
function prepareDebris(model) {
  const root = group(fx),
    items = [],
    batches = [];
  root.visible = !1;
  for (const source of model.fragments) {
    const m = source.clone();
    (root.add(m), items.push({ source, m, v: V(), spin: V() }));
  }
  const mats = [model.s.body, gun, model.s.trim, carbon];
  for (let i = items.length; i < 34; i++) {
    const k = i % 4;
    if (!batches[k]) {
      const batch2 = new T.InstancedMesh(shardShape, mats[k], Math.ceil((34 - i) / 4));
      (batch2.instanceMatrix.setUsage(T.DynamicDrawUsage),
        (batch2.frustumCulled = !1),
        (batch2.castShadow = batch2.receiveShadow = !0),
        root.add(batch2),
        (batches[k] = batch2),
        (batch2.count = 0));
    }
    const batch = batches[k];
    items.push({ m: new T.Object3D(), v: V(), spin: V(), batch, index: batch.count++ });
  }
  model.breakup = { root, items, batches };
}
function kaboom(car2) {
  if (car2.dead) return;
  const model = models[car2.id],
    p = car2.p.clone();
  ((p.y += 0.87),
    (car2.dead = !0),
    model.root.updateMatrixWorld(!0),
    (model.root.visible = !1),
    (model.breakup.root.visible = !0));
  for (const item of model.breakup.items) {
    const { m, source, v, spin } = item;
    if (source) source.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    else {
      const size = ran(0.12, 0.65) / 0.35;
      (m.scale.set(size, 1, size),
        m.rotation.set(0, 0, 0),
        m.position.set(p.x + ran(-1, 1), p.y + 0.42, p.z + ran(-1, 1)));
    }
    (v.set(ran(-7, 7), ran(4, 13), ran(-7, 7)), spin.set(ran(-8, 8), ran(-8, 8), ran(-8, 8)), debris.push(item));
  }
  ((shadowAge = 1 / 0),
    wave(p, 16744755, 10, 0.6),
    burst(p, 450, 16736529, 1.45),
    hotSpot.position.copy(p),
    (hotSpot.intensity = 165),
    sound.note(102, 19, 1.8, 1.76),
    sound.note(950, 46, 1.8, 1.15, "noise"));
}
function cleanFx() {
  steelContact.clear();
  for (let a of parts) a.t = 0;
  for (const h of hits) recycleWave(h);
  hits.length = debris.length = 0;
  for (const m of models) m.breakup.root.visible = !1;
  ((cur = cursor = marks.count = 0), (hotSpot.intensity = 0), (spark.count = 0));
}
function updateInstances(attribute, count) {
  (attribute.clearUpdateRanges(),
    attribute.addUpdateRange(0, count * attribute.itemSize),
    (attribute.needsUpdate = !0));
}
function particles(dt) {
  let count = 0;
  for (let a of parts) {
    if (a.t <= 0) continue;
    a.t -= dt;
    let f = clamp(a.t / a.life);
    if (
      a.metal &&
      (a.v.multiplyScalar(Math.exp(-dt * (a.stream ? 1.78 : 0.83))),
      (a.ground = 0),
      hasLifts() && steelCity.banks[0].position.y + steelCity.banks[1].position.y > 0.01)
    )
      for (const pad2 of padsOnDeck) {
        const h = steelCity.banks[pad2.bank].position.y;
        if (h > 0 && abs(a.p.x - pad2.x) < pad2.hx && abs(a.p.z - pad2.z) < pad2.hz) {
          a.ground = h;
          break;
        }
      }
    (isBanked() && (a.ground = groundY(a.p)),
      (a.v.y -= a.g * dt),
      a.p.addScaledVector(a.v, dt),
      a.p.y < a.ground + 0.052 &&
        a.v.y < 0 &&
        ((a.v.y *= a.metal ? -0.43 : -0.31),
        a.metal && ((a.v.x *= 0.76), (a.v.z *= 0.76), ++a.bounces > 1 && (a.t = min(a.t, 0.047))),
        (a.p.y = a.ground + 0.06)),
      o3.position.copy(a.p),
      o3.quaternion.setFromUnitVectors(ax, ax2.copy(a.v).normalize()));
    let r = a.r * sqrt(f);
    const exposure = a.stream ? 0.087 : a.metal ? 0.053 : 0.031;
    (o3.scale.set(r, r, max(r, min(a.stream ? 2.52 : 1.55, a.v.length() * exposure * (0.33 + 0.67 * f)))),
      o3.updateMatrix(),
      spark.setMatrixAt(count, o3.matrix),
      sparkColor.copy(a.c),
      a.metal &&
        ((sparkColor.g *= 0.065 + 0.935 * f * f),
        (sparkColor.b *= f * f * f),
        a.bounces && sparkColor.multiplyScalar(0.61)),
      spark.setColorAt(count++, sparkColor.multiplyScalar((a.stream ? 5.68 : a.metal ? 4.28 : 2.65) * f)));
  }
  ((spark.count = count),
    count && (updateInstances(spark.instanceMatrix, count), updateInstances(spark.instanceColor, count)));
  for (let j = hits.length - 1; j >= 0; j--) {
    let a = hits[j];
    a.t += dt;
    let u = clamp(a.t / a.duration);
    (a.ring.scale.setScalar(0.11 + a.size * (1 - (1 - u) ** 2)),
      (a.ring.material.opacity = 0.235 * (1 - u) * (1 - u)),
      u >= 1 && (recycleWave(a), hits.splice(j, 1)));
  }
  for (let a of debris)
    (a.m.position.addScaledVector(a.v, dt),
      (a.v.y -= 15 * dt),
      a.m.position.y < 0.24 &&
        ((a.m.position.y = 0.24), a.v.multiplyScalar(0.71), (a.v.y = abs(a.v.y) * 0.6), a.spin.multiplyScalar(0.72)),
      (a.m.rotation.x += a.spin.x * dt),
      (a.m.rotation.z += a.spin.z * dt),
      (a.m.rotation.y += a.spin.y * dt),
      a.batch && (a.m.updateMatrix(), a.batch.setMatrixAt(a.index, a.m.matrix)));
  if (debris.length) {
    for (const m of models)
      if (m.breakup.root.visible) for (const b of m.breakup.batches) b.instanceMatrix.needsUpdate = !0;
  }
  hotSpot.intensity *= Math.exp(-6.35 * dt);
}
const ax2 = V();
function filament(n, mat, radial = 7) {
  let pos = [],
    u = [],
    idx = [];
  for (let j = 0; j <= n; j++)
    for (let k = 0; k <= radial; k++)
      if ((pos.push(0, 0, 0), u.push(j / n, k / radial), j > 0 && k < radial)) {
        let a = (j - 1) * (radial + 1) + k,
          b = a + radial + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
  let g = geo(pos, u, idx),
    m = mesh(scene, g, mat);
  m.frustumCulled = !1;
  let arr = g.attributes.position;
  arr.setUsage(T.DynamicDrawUsage);
  const rimX = [],
    rimY = [];
  for (let k = 0; k <= radial; k++) (rimX.push(cos((k / radial) * TAU)), rimY.push(sin((k / radial) * TAU)));
  let dir = V(),
    l = V(),
    h = V(),
    v = V(),
    pts = Array.from({ length: n + 1 }, () => V());
  return {
    m,
    pts,
    update(radius) {
      let a = 0;
      for (let j = 0; j <= n; j++) {
        let r = radius(j / n);
        (dir.subVectors(pts[min(n, j + 1)], pts[max(0, j - 1)]).normalize(),
          l.crossVectors(dir, up).normalize(),
          h.crossVectors(l, dir).normalize());
        for (let k = 0; k <= radial; k++)
          (v
            .copy(pts[j])
            .addScaledVector(l, r * rimX[k])
            .addScaledVector(h, r * rimY[k]),
            arr.setXYZ(a++, v.x, v.y, v.z));
      }
      arr.needsUpdate = !0;
    },
  };
}
function eclipseAvatar() {
  const root = group(scene),
    c = spec[1].tone;
  root.name = "SoulGaze";
  const corona = eclipseCorona(root);
  let strands = Array.from({ length: 13 }, (_, i) =>
      filament(64, basic(i % 3 === 1 ? spec[1].hot : c, { ...blend, opacity: i === 0 ? 0.72 : i == 1 ? 0.2 : 0.92 })),
    ),
    bolts = Array.from({ length: 6 }, () => filament(15, basic(16725014, { ...blend }), 4));
  const path = V(),
    tmp = V(),
    forward = V(),
    spine = Array.from({ length: 65 }, () => V());
  function trace(u, car2) {
    const a = u * 6.2 - 4.04 + car2.a,
      r = 1.18 + 1.65 * sin(PI * clamp(u)),
      d = smooth(0.68, 1.065, u);
    return (
      path.set(sin(a) * r, 0.69 + 3.67 * sin(PI * clamp(u * 0.77)), cos(a) * r),
      path.lerp(tmp.copy(forward).multiplyScalar(4.32).setY(1.43), d),
      u > 1.08 && path.addScaledVector(forward, (u - 1.08) * 12),
      path.add(car2.p)
    );
  }
  function draw2(car2, f, t, visible) {
    root.visible = visible && (cin?.t || 0) < 1.945;
    for (const a of bolts) a.m.visible = root.visible;
    for (const a of strands) a.m.visible = root.visible;
    if (!visible) return;
    const rad = clamp(f * 4, 0.01, 1) * (1 - 0.52 * smooth(0.79, 1, f)) * (1 - smooth(1.52, 1.945, cin?.t || 0)),
      u = f * 1.08;
    (forward.set(sin(car2.a), 0, cos(car2.a)),
      root.position.copy(trace(u, car2)),
      root.position.lerp(
        tmp
          .copy(car2.p)
          .addScaledVector(forward, -0.74)
          .setY(4.14 + 0.062 * sin(f * 8)),
        smooth(0, 0.24, f),
      ),
      root.position.lerp(
        tmp.copy(car2.p).addScaledVector(forward, car2.s.hub).setY(models[car2.id].height),
        smooth(1.52, 1.93, cin?.t || 0),
      ),
      root.quaternion.copy(camera.quaternion),
      root.scale.setScalar(rad * 1.17),
      corona(t));
    const wake = -8 * smooth(0.94, 1, f);
    for (let j = 0; j <= 64; j++) {
      const s = j / 64;
      (spine[j].copy(trace(u - s * min(0.84, u), car2)),
        spine[j].lerp(root.position, pow(1 - s, 3)),
        wake && spine[j].addScaledVector(forward, s * wake));
    }
    (strands.forEach((b, i) => {
      let off = (TAU * i) / 11;
      for (let j = 0; j <= 64; j++) {
        let s = j / 64,
          tw = off + s * 14 - t * 7,
          w = i < 2 ? 0 : (0.28 + 0.18 * sin(t * 10 + off + 5 * s)) * (1 - s) * rad,
          v = b.pts[j];
        (v.copy(spine[j]), (v.x += sin(tw) * w), (v.z += cos(tw) * w), (v.y += sin(tw + 0.84) * w));
      }
      b.update(
        (q) => (i == 0 ? 0.177 : i == 1 ? 0.42 : 0.023) * (1 - q * 0.93) * rad * (1 + sin(t * 20 - q * 64) * 0.15),
      );
    }),
      bolts.forEach((b, i) => {
        let a = (i / 6) * TAU + t * 1.62;
        for (let j = 0; j <= 15; j++) {
          let q = j / 15,
            r = 0.7 + q * 2.37;
          b.pts[j]
            .copy(car2.p)
            .add(
              tmp.set(
                sin(a) * r + ran(-0.24, 0.24),
                0.12 + 1.45 * (1 - q) + ran(-0.22, 0.22),
                cos(a) * r + ran(-0.24, 0.24),
              ),
            );
        }
        b.update((x) => 0.021 * rad * (1 - x * 0.74));
      }));
  }
  return (draw2(null, 0, 0, !1), draw2);
}
const eclipse = eclipseAvatar(),
  booth = /* @__PURE__ */ (() => {
    const cursors = /* @__PURE__ */ new Map(),
      cache = /* @__PURE__ */ new Map(),
      inflight = /* @__PURE__ */ new Map(),
      seen = [{}, {}];
    let epoch = 0,
      ambientUntil = 0,
      lastResult = null,
      versus = null;
    function pick(group2) {
      const options = voiceGroups[group2];
      if (!options?.length) return null;
      const i = cursors.get(group2) ?? Math.floor(Math.random() * options.length);
      return (cursors.set(group2, (i + 1) % options.length), options[i]);
    }
    function vehicleGroup(type, side2, ids) {
      const id = ids[side2];
      return id == null
        ? null
        : ids[0] === ids[1]
          ? "same" +
            (type === "enter" ? "Enter" : type === "round" ? "Round" : type === "rank" ? "Rank" : "Match") +
            "_" +
            id +
            "_" +
            side2
          : (type === "enter" ? "enter" + side2 : type) + "_" + id;
    }
    function resultGroup(winner, summary, kind, ids, more = !0) {
      if (winner !== 0 && winner !== 1) return "draw";
      const done = summary.done;
      let type = done ? (kind === "ranked" ? "rank" : "match") : "round";
      if (more && ids[0] !== ids[1]) {
        const other = summary.wins[1 - winner],
          rounds = summary.rounds.filter((r) => r && r.winner >= 0);
        (!done && summary.wins[winner] === 1 && other === 1 && (type = "level"),
          done &&
            kind !== "ranked" &&
            summary.wins[winner] === 2 &&
            (type = other ? (rounds[0]?.winner === 1 - winner ? "comeback" : "decider") : "sweep"));
      }
      return vehicleGroup(type, winner, ids);
    }
    function buffer(name) {
      if (!name || !sound.ctx) return Promise.resolve(null);
      if (sound.tracks[name]) return Promise.resolve(sound.tracks[name]);
      if (cache.has(name)) {
        const v = cache.get(name);
        return (cache.delete(name), cache.set(name, v), Promise.resolve(v));
      }
      if (inflight.has(name)) return inflight.get(name);
      if (!mediaBytes[name]) return Promise.resolve(null);
      const task = (phoneApp ? phoneApp.bytes(mediaBytes[name]) : Promise.resolve(unpackAsset(name, !0)))
        .then((bytes) => sound.ctx.decodeAudioData(bytes.buffer))
        .then((track) => (cache.set(name, track), cache.size > 14 && cache.delete(cache.keys().next().value), track))
        .catch(() => null)
        .finally(() => inflight.delete(name));
      return (inflight.set(name, task), task);
    }
    function cancel() {
      (epoch++, (ambientUntil = 0));
    }
    async function cue(group2, { adlib = !1, lobby = !1, follow = null } = {}) {
      const teamCall = inSquad() && ((arrival?.team && (group2 === "pairs" || group2 === "cheer")) || group2 === "go");
      if (
        !sound.ctx ||
        !audioOn ||
        !sound.voiceOn ||
        (!lobby && !inSeries() && !teamCall) ||
        demo ||
        (adlib && (sound.voices.size || sound.ctx.currentTime < ambientUntil || arrival || !live()))
      )
        return;
      const name = pick(group2);
      if (!name) return;
      const token = ++epoch;
      adlib && (ambientUntil = sound.ctx.currentTime + 5.5);
      const b = await buffer(name);
      if (!b || token !== epoch || !audioOn || !sound.voiceOn || (adlib && (!live() || finish))) return;
      (sound.muteVoice(!1), (sound.tracks[name] = b));
      const speech = sound.speak(name, 0, lobby || teamCall);
      if ((delete sound.tracks[name], !!speech))
        return (
          follow &&
            speech.addEventListener(
              "ended",
              () => {
                epoch === token && cue(follow, { lobby });
              },
              { once: !0 },
            ),
          name
        );
    }
    function reset() {
      (cancel(), (lastResult = versus = null));
      for (const s of seen) s.jumps = s.rimWins = 0;
      if (!((!inSeries() && !inSquad()) || !sound.ctx || !sound.voiceOn))
        for (const group2 of inSquad() ? ["pairs", "cheer", "go"] : ["go", "prep"])
          for (const key2 of voiceGroups[group2] || []) buffer(key2);
    }
    function beginRound() {
      cue(series.wins.every((n) => n === 1) ? "limit" : series.rounds.length === 1 ? "round2" : "prep");
    }
    function entry(side2) {
      return cue(
        vehicleGroup(
          "enter",
          side2,
          spec.map((s) => s.vehicle),
        ),
      );
    }
    function outcome() {
      if (!finish || lastResult === finish || !inSeries()) return;
      lastResult = finish;
      const id = finish.winner,
        group2 = resultGroup(
          id,
          series,
          void 0,
          spec.map((s) => s.vehicle),
          !series.done || Math.random() < 0.72,
        );
      return cue(group2);
    }
    function withdrawal(outcome2, kind, slots, seat) {
      if (outcome2?.winner < 0) return cue("cancel", { lobby: !0 });
      if (outcome2?.winner !== seat || !slots.every(validModel)) return;
      const label = vehicleGroup(
        kind === "ranked" ? "rank" : "match",
        seat,
        slots.map((s) => onlineVehicles[s]),
      );
      return cue("retire", { lobby: !0, follow: label });
    }
    function observe() {
      if (!inSeries() || !live() || arrival || finish) return;
      let line = null;
      exchange?.kind === "duel" && exchange !== versus && ((versus = exchange), (line = "clash"));
      for (const c of cars) {
        const s = seen[c.id];
        (c.jumps > s.jumps && (line ?? (line = "jump")),
          c.rimWins > s.rimWins && (line ?? (line = "edge")),
          (s.jumps = c.jumps),
          (s.rimWins = c.rimWins));
      }
      line && !cin && cue(line, { adlib: !0 });
    }
    return { reset, cancel, entry, outcome, withdrawal, beginRound, cue, observe, resultGroup, vehicleGroup, pick };
  })(),
  sheathSurface = `
  uniform float phase,strength,pressure,tip,moon;
  uniform vec2 join;
  float extent(float w){return (mix(12.2,11.7,moon)-3.1*pressure)*(.69+.31*w);}
  float breadth(float w){return (.74+.26*w)*(1.-.10*pressure);}
  vec3 mantlePoint(float s,float a,float offset,float w,out float squeeze) {
    float flow=sin(7.*a-6.*phase+5.*s)+.48*sin(11.*a+12.*phase-13.*s);
    float r=(4.32*pow(s,.67)+(.127+.115*moon)*s*flow)*breadth(w)+offset;
    float h=mix(join.y,1.41,smoothstep(0.,.41,s));
    float ly=r*.74*sin(a);
    squeeze=exp(min(0.,ly)/max(.14,h-.06));
    float y=ly<0.?.06+(h-.06)*squeeze:h+ly;
    return vec3(r*cos(a)+join.x*(1.-smoothstep(0.,.34,s)),y,mix(2.37,tip,w)-extent(w)*s);
  }
`;
function edgeSilks(cone) {
  const coords = [],
    uv = [],
    index = [],
    params = [],
    lanes = [
      [-0.29, 0.15, 0.84, 0.158, 0.74],
      [0.12, 0.09, 1.07, 0.265, 1.07],
      [0.64, 0.17, 0.89, 0.202, 0.94],
      [1.17, 0.22, 1.13, 0.231, 1.23],
    ],
    steps = 64;
  for (const side2 of [-1, 1])
    for (const [i, lane] of lanes.entries()) {
      const [angle2, start, finish2, width, lift] = lane,
        seed2 = i * 1.941 + side2 * 1.36;
      for (let thread = 0; thread <= (i === 1 || i === 3 ? 1 : 0); thread++)
        for (let j = 0; j <= steps; j++) {
          const k = coords.length / 3;
          for (const e of [-1, 1])
            (coords.push(side2, angle2, seed2),
              uv.push(j / steps, e),
              params.push(
                start + 0.023 * side2 + 0.044 * thread,
                finish2 + 0.051 * side2 * (i % 2 ? 1 : -1) - 0.094 * thread,
                width * (thread ? -0.29 : 1),
                lift,
              ));
          j < steps && index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
    }
  const g = geo(coords, uv, index);
  g.setAttribute("strand", new T.Float32BufferAttribute(params, 4));
  const mat = new T.ShaderMaterial({
      ...blend,
      blending: T.NormalBlending,
      uniforms: cone.material.uniforms,
      vertexShader:
        sheathSurface +
        `
      uniform float velocity;
      attribute vec4 strand;
      varying vec4 yarn;
      void main(){
        float u=uv.x, across=uv.y, side=position.x, seed=position.z+1.6*moon;
        float w=clamp(strength,0.,1.), t=phase*(1.-2.*moon);
        float fine=step(strand.z,0.);
        float stream=t*10.1-seed, wave=10.4*u-stream;
        float swell=sin(3.14159265*pow(u,.92));
        float bloom=smoothstep(0.,.24,u), loose=smoothstep(.04,.89,u);
        float breath=.74+.26*velocity-.21*pressure;
        float roll=wave*.67+seed+.68*sin(4.7*u-4.3*t);
        float heave=sin(wave)+.29*sin(2.12*wave+seed*.61);
        float spread=bloom*(.26+.69*swell+.33*loose*heave);
        float gap=strand.w*spread*breath*(.4+.6*w);
        float angle=position.y+(.11*heave+.22*sin(5.3*u-t*5.1+seed))*loose;
        angle+=.18*u*(1.-2.*moon)+.086*side*loose*cos(wave*.56);
        float s=mix(strand.x,strand.y,u)+.048*loose*sin(6.7*t+seed);
        // 宽带翻面露出亮边。副丝从同一只根部岔开，末端沿气流自然散开。
        float thickness=abs(strand.z)*pow(max(0.,swell),.72)*(1.28-.47*u);
        thickness*=1.+.16*sin(18.*u-12.*t+seed)+.12*moon;
        float radial=across*thickness*cos(roll);
        float arc=across*thickness*(.31+.87*sin(roll));
        gap+=radial+fine*bloom*(.26+.18*sin(wave+1.4));
        angle+=(arc+fine*bloom*.14*cos(wave))/(1.+s*3.2);
        float a=side>0.?angle:3.14159265-angle;
        float squash;
        vec3 p=mantlePoint(s,a,gap,w,squash);
        p.y=max(.078,p.y+(.15*gap+.24*loose*heave)*smoothstep(-.22,.4,position.y));
        p.z-=.36*radial;
        yarn=vec4(u,across,seed,fine);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform float strength,phase,moon,pressure;
      varying vec4 yarn;
      void main(){
        float u=yarn.x,x=yarn.y,seed=yarn.z,fine=yarn.w,t=phase*(1.-2.*moon);
        float flow=u*14.1-13.*t+seed;
        float pulse=.5+.5*sin(flow+1.7*sin(3.1*u+seed));
        float mask=smoothstep(.0,.11,u)*(1.-smoothstep(.62,1.,u));
        float path=x-.33*sin(flow*.59);
        float ridge=exp(-10.*path*path);
        float lip=exp(-38.*(x-.61)*(x-.61));
        float edge=1.-smoothstep(.65,1.,abs(x));
        float flicker=smoothstep(.07,.85,pulse);
        float vein=lip*(.37+.62*flicker)+ridge*(.28+.69*pulse);
        float shade=.5+.5*cos(3.8*x+flow*.65);
        vec3 fire=vec3(1.41,.037,.002)*(.50+.63*shade)+vec3(1.68,.54,.016)*vein;
        fire+=vec3(1.54,1.67,.57)*pow(vein,2.)*(.18+.67*pulse);
        vec3 dusk=vec3(.116,.0004,.014)*(.41+.9*shade)+vec3(2.22,.001,.019)*vein;
        dusk+=vec3(2.43,.40,.06)*lip*(.39+.61*pulse);
        vec3 col=mix(fire,dusk,moon);
        col+=fine*vec3(.88,.42-.36*moon,.024);
        float opac=(.35+.33*shade+.46*vein+.15*moon)*(.66+.34*flicker);
        opac*=edge*mask*strength*(1.-.13*pressure);
        gl_FragColor=vec4(col,min(.97,opac));
      }`,
    }),
    trails = mesh(cone, g, mat);
  ((trails.name = cone.name + "Silks"), (trails.renderOrder = 6), (trails.frustumCulled = !1));
}
function emberRig(shared) {
  const rig = group(scene);
  ((rig.name = "EmberDragon"), (rig.visible = !1));
  const length = 32,
    frames = () => Array.from({ length: length + 1 }, () => V()),
    centers = frames(),
    normals = frames(),
    rights = frames(),
    pose = {
      spine: { value: centers },
      rightward: { value: rights },
      dorsal: { value: normals },
      limbs: { value: Array.from({ length: 4 }, () => new T.Matrix4()) },
      age: { value: 0 },
      span: { value: 1 },
      jaw: { value: 0 },
      glowLevel: { value: 1 },
    },
    shader = new T.ShaderMaterial({
      uniforms: pose,
      vertexShader: `
      attribute vec3 tint;
      attribute vec2 part;
      uniform vec3 spine[33], rightward[33], dorsal[33];
      uniform float age,span,jaw;
      uniform mat4 limbs[4];
      varying vec3 pigment,eyeN,eyeV;
      varying float heat,station,eye;
      varying vec3 lensCoord;
      void main(){
        vec3 p=position,n=normal;
        station=clamp(-p.z/11.65,0.,1.);
        float s=part.x==1. ? station*32. : 0.;
        int k=min(31,int(s));
        float w=s-float(k);
        eye=step(3.5,part.y);
        // Corneal pigment is evaluated per pixel. Slit, iris and glint stay on the skull during the turn.
        lensCoord=vec3(((abs(p.x)-.555)*.768-(p.z-.25)*.64+.038)/.166,
                       (p.y-.128+.014)/.154,step(part.y,-1.));
        if(part.x>=4.){
          int bone=int(part.x)-4;
          p=(limbs[bone]*vec4(p,1.)).xyz;
          n=mat3(limbs[bone])*n;
        }
        vec3 center=mix(spine[k],spine[k+1],w);
        vec3 ax=mix(rightward[k],rightward[k+1],w);
        vec3 x=normalize(ax);
        vec3 y=normalize(mix(dorsal[k],dorsal[k+1],w));
        vec3 z=normalize(cross(x,y));
        mat3 frame=mat3(x,cross(z,x),z);
        if(part.x==1.)p.z=0.;
        if(part.x==2.){
          float a=cos(jaw),b=sin(jaw);
          mat2 turn=mat2(a,b,-b,a);
          vec2 hinge=vec2(0.);
          p.yz=hinge+turn*(p.yz-hinge);
          n.yz=turn*n.yz;
        }
        if(part.x==3.){
          float loose=1.-smoothstep(-1.78,1.03,p.z);
          p.y+=loose*.215*sin(age*11.+p.z*3.6);
          p.x+=loose*.13*cos(age*8.+p.z*4.2);
        }
        float absorb=smoothstep(1.57,1.76,age-station*.08);
        float radius=part.x==1.?length(ax):span;
        vec4 view=modelViewMatrix*vec4(center+frame*p*radius,1.);
        eyeN=normalMatrix*frame*n;
        eyeV=-view.xyz;
        pigment=mix(tint,vec3(1.65,.47,.039),absorb*absorb);
        heat=clamp(part.y,.0,1.7)+absorb;
        gl_Position=projectionMatrix*view;
      }`,
      fragmentShader: `
      varying vec3 pigment,eyeN,eyeV;
      varying float heat,station,eye;
      varying vec3 lensCoord;
      uniform float glowLevel,age;
      void main(){
        vec3 N=normalize(eyeN), V=normalize(eyeV);
        float rim=pow(1.-abs(clamp(dot(N,V),-1.,1.)),2.45);
        float key=dot(N,normalize(vec3(-.51,.79,.46)))*.5+.5;
        float current=.5+.5*sin(station*37.+age*15.);
        float pulse=pow(.5+.5*cos(station*10.-age*10.),5.);
        float spark=pow(max(0.,dot(normalize(V+vec3(.42,.79,.46)),N)),26.);
        float gleam=pow(max(0.,dot(N,normalize(V+vec3(-.76,.76,.13)))),18.);
        float sweep=pow(.5+.5*sin(station*16.+age*10.),7.);
        vec3 light=pigment*(.275+key*key*1.08+heat*(.46+.18*current));
        light*=mix(vec3(.73,.36,.43),vec3(1.04,.97,.94),smoothstep(.17,.61,key+heat*.72));
        light+=vec3(1.,.62,.145)*(gleam*(1.1+.83*sweep)+.51*spark)*smoothstep(.05,.45,pigment.r);
        light+=vec3(1.,.156,.011)*(rim*(.86+.44*current)+spark*.56)*smoothstep(.06,.61,pigment.r);
        light.gb*=mix(.62,1.,smoothstep(.09,.74,pigment.g));
        light+=vec3(.91,.173,.021)*rim*heat;
        light+=vec3(1.,.56,.12)*smoothstep(.67,.99,rim)*(.35+.68*sweep);
        light+=vec3(.61,.173,.017)*pulse*(.27+.73*rim)*smoothstep(.04,.22,station);
        // Warm bounce from the fire below. Keep the dark limb joints and the corneal rim legible.
        float underside=max(0.,dot(N,vec3(.17,-.86,.46)));
        float litScale=smoothstep(.005,.18,pigment.r);
        light+=pigment*vec3(.56,.34,.24)*(.82+underside*underside);
        light+=litScale*vec3(.19,.014,.001)*(.2+underside+.52*rim);
        light+=vec3(.21,.09,.026)*spark*(1.-litScale);
        float reveal=smoothstep(.644,.861,age+.024*sin(9.*N.y+station*32.));
        light=mix(vec3(.013,.0007,.002),light*glowLevel,reveal);
        light+=vec3(2.3,1.18,.1)*eye*smoothstep(.686,.761,age);
        if(lensCoord.z>.5){
          vec2 uv=lensCoord.xy;
          float radius=length(uv),a=atan(uv.y,uv.x);
          float slit=.208*pow(max(.0,1.-pow(abs(uv.y)/.812,1.55)),.89);
          float iris=smoothstep(0.,.04,abs(uv.x)-slit)*(1.-smoothstep(.72,1.01,radius));
          float fibers=.69+.186*sin(53.*a+.5*sin(16.*radius))+.135*sin(89.*a-1.63*radius);
          float sheen=iris*fibers*(1.06-.5*uv.y);
          light=vec3(.012,.001,.0003)+vec3(2.3,.55,.014)*vec3(sheen,sheen*sheen,sheen);
          light+=vec3(1.6,1.31,.87)*(1.-smoothstep(.017,.044,length(uv-vec2(-.136,.094))));
          light*=smoothstep(.677,.738,age);
        }
        gl_FragColor=vec4(light,1.);
      }`,
    });
  async function load() {
    let u8;
    (phoneApp ? (u8 = await phoneApp.bytes(emberData)) : (u8 = await Engine.modelBytes(emberData)), (emberData = ""));
    const { scene: asset } = await new Engine.GLTFLoader().parseAsync(u8.buffer, ""),
      types = { Head: 0, Body: 1, Jaw: 2, Whiskers: 3, ArmL: 4, ArmR: 5, PalmL: 6, PalmR: 7 },
      parts2 = [],
      expected = new Set(Object.keys(types));
    if (
      (asset.updateMatrixWorld(!0),
      asset.traverse((o) => {
        if (!o.isMesh) return;
        const role = o.userData.deform || o.name.split("_")[0];
        if (!Object.hasOwn(types, role)) throw Error("未知火龙部件 " + o.name);
        expected.delete(role);
        const g = o.geometry.applyMatrix4(o.matrixWorld),
          mat = o.material,
          n = g.attributes.position.count,
          tint = new Float32Array(n * 3),
          part = new Float32Array(n * 2),
          heat = /Cornea/.test(mat.name)
            ? -2
            : /solar amber|Arc core/.test(mat.name)
              ? 4
              : mat.emissiveIntensity * mat.emissive.r;
        for (let i = 0; i < n; i++)
          (mat.color.toArray(tint, i * 3), (part[i * 2] = types[role]), (part[i * 2 + 1] = heat));
        (g.setAttribute("tint", new T.BufferAttribute(tint, 3)),
          g.setAttribute("part", new T.BufferAttribute(part, 2)),
          parts2.push(g),
          mat.dispose());
      }),
      expected.size)
    )
      throw Error("火龙网格缺少 " + [...expected].join(","));
    attach(mergeGeometries(parts2));
    for (const g of parts2) g.dispose();
  }
  function attach(geometry) {
    const surface = mesh(rig, geometry, shader);
    ((surface.name = "EmberSkin"), (surface.castShadow = surface.receiveShadow = surface.frustumCulled = !1));
  }
  const tmp = V(),
    lean = V(),
    from = V();
  function charge(t) {
    return (
      0.11 +
      0.47 * smooth(0.04, 0.67, t) -
      0.22 * smooth(0.68, 0.89, t) +
      0.64 * smooth(1.48, 1.76, t) -
      0.24 * smooth(1.78, 1.9, t) +
      0.24 * smooth(1.9, 2.04, t)
    );
  }
  function frameCamera(t, c, goal2, watch2, ratio) {
    const film = emberMotion.camera,
      f = clamp(t * 60, 0, film.length - 1),
      i = floor(f),
      a = film[i],
      b = film[min(i + 1, film.length - 1)],
      u = emberMotion.cuts.includes(i + 2) ? 0 : f - i;
    function world(out, index) {
      (out.fromArray(a, index).lerp(from.fromArray(b, index), u).applyAxisAngle(up, c.a),
        (out.x += c.p.x),
        (out.z += c.p.z));
    }
    (world(goal2, 0), world(watch2, 3));
    const d = c.p.distanceTo(opponentOf(c).p),
      dx = goal2.x - c.p.x,
      dz = goal2.z - c.p.z,
      desired = hypot(dx, dz),
      radius = min(desired, max(9.7, d - 4.5)),
      pad2 = 4.25 * (1 - smooth(13.45, 14.1, d)),
      bearing = angle(atan2(dx, dz) - c.a),
      sign = i >= 80 && i < 106 ? -1 : 1,
      clearance = Math.asin(clamp(pad2 / max(1e-3, d))),
      safe = clearance > 0 ? sign * max(clearance, sign * bearing) : bearing;
    ((goal2.x = c.p.x + radius * sin(c.a + safe)), (goal2.z = c.p.z + radius * cos(c.a + safe)));
    const hfov = mix(a[6], b[6], u),
      zoom = desired / max(0.1, radius);
    return clamp(
      (2 * Math.atan((Math.tan((hfov * PI) / 360) * zoom) / Math.max(1.24, Math.min(16 / 9, ratio))) * 180) / PI + 1.9,
      18.1,
      86.9,
    );
  }
  const intake = (() => {
      const pts = [],
        uv2 = [],
        ix2 = [];
      for (let k = 0; k < 132; k++) {
        const base = k * 4;
        for (let j = 0; j < 4; j++)
          (pts.push(k, 0, 0), uv2.push(j === 1 ? 1 : j === 3 ? -0.21 : 0, j === 0 ? -1 : j === 2 ? 1 : 0));
        ix2.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const m = new T.ShaderMaterial({
          ...blend,
          uniforms: { age: { value: 0 } },
          vertexShader: `uniform float age; varying float power,hot;
        void main(){
          float j=position.x,seed=fract(j*.381966);
          float t=fract(seed+(age+age*age)*(.78+.67*fract(j*.153)));
          float a=6.283*fract(j*.732)+2.5*t*t;
          float r=1.81+(1.-t)*(1.-t)*(2.6+4.*fract(j*.2173));
          float h=1.27+(.11*sin(3.*a)+(1.-t)*1.82*(fract(j*.473)-.51));
          power=smoothstep(.0,.53,age)*(1.-smoothstep(.58,.78,age))*sin(3.14159*t);
          hot=fract(j*.4731);
          float len=(.08+.77*pow(hot,3.))*uv.x*power;
          vec3 p=vec3(cos(a)*(r+len)+sin(a)*len,h+.017*uv.y,sin(a)*(r+len)-cos(a)*len+1.2);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          power*=1.-max(0.,uv.x);
        }`,
          fragmentShader: `varying float power,hot;
        void main(){gl_FragColor=vec4(vec3(2.6,.38+.71*hot,.042)*power,1.);}`,
        }),
        o = mesh(scene, geo(pts, uv2, ix2), m);
      return ((o.name = "EmberIntake"), (o.frustumCulled = o.visible = !1), o);
    })(),
    silk = Array.from({ length: 4 }, (_, j) => {
      const mat = new T.ShaderMaterial({
          ...blend,
          uniforms: pose,
          vertexShader:
            "varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying vec2 st; uniform float age;
        void main(){
          float r=abs(2.*st.y-1.);
          float a=sin(st.x*3.14159)*(.73+.27*sin(st.x*39.+age*11.));
          vec3 tint=vec3(1.,.084,.008)*pow(max(0.,1.-r),2.)*1.66+vec3(1.,.48,.049)*exp(-19.*r)*1.67;
          gl_FragColor=vec4(tint*a,1.);
        }`,
        }),
        uv2 = [],
        ix2 = [];
      for (let i = 0; i <= length; i++) {
        uv2.push(i / length, 0, i / length, 1);
        const k = i * 2;
        i < length && ix2.push(k, k + 1, k + 2, k + 1, k + 2, k + 3);
      }
      const g = geo(new Float32Array((uv2.length / 2) * 3), uv2, ix2),
        ribbon = mesh(rig, g, mat);
      ribbon.frustumCulled = !1;
      const pos = g.attributes.position.setUsage(T.DynamicDrawUsage);
      return (t, span) => {
        for (let i = 0; i <= length; i++) {
          const s = i / length,
            a = j * 1.571 + 9 * s - 5 * t + 0.34 * sin(19 * s + t * 12 + j),
            width = (0.35 + 0.22 * sin(4 * s + j) ** 2) * (1 - 0.68 * s);
          lean
            .copy(normals[i])
            .multiplyScalar(cos(a) * rights[i].length())
            .addScaledVector(rights[i], sin(a));
          for (let k = 0; k < 2; k++) {
            const r =
              (width + (k - 0.5) * (j % 2 ? 0.45 : 0.71)) *
              (1 - 0.7 * s) *
              span *
              smooth(0.83, 1.03, t) *
              (1 - smooth(1.69, 1.84, t));
            (tmp.copy(centers[i]).addScaledVector(lean, r), pos.setXYZ(i * 2 + k, tmp.x, tmp.y, tmp.z));
          }
        }
        pos.needsUpdate = !0;
      };
    });
  function animate2(t) {
    const f = clamp(t * 60 + 1 - 42, 0, 69),
      i = floor(f),
      w = f - i,
      frames2 = emberMotion.flight,
      a = frames2[i],
      b = frames2[min(i + 1, 69)];
    ((pose.span.value = mix(a[0], b[0], w)), (pose.age.value = t), (pose.jaw.value = mix(a[1], b[1], w)));
    const arms = emberMotion.limbs[i],
      next = emberMotion.limbs[min(i + 1, 69)];
    for (let k = 0; k < 4; k++) {
      const elements = pose.limbs.value[k].elements;
      for (let j = 0; j < 16; j++) elements[j] = mix(arms[16 * k + j], next[16 * k + j], w);
    }
    pose.glowLevel.value = 1 + 0.46 * smooth(1.57, 1.74, t);
    function read(v, idx) {
      v.fromArray(a, idx).lerp(from.fromArray(b, idx), w);
    }
    for (let j = 0; j <= length; j++) {
      const idx = 2 + j * 9;
      (read(centers[j], idx), read(rights[j], idx + 3), read(normals[j], idx + 6), normals[j].normalize());
    }
    for (const fn of silk) fn(t, 1);
  }
  const material = new T.ShaderMaterial({
      ...blend,
      blending: T.NormalBlending,
      side: T.FrontSide,
      uniforms: {
        velocity: { value: 0 },
        phase: { value: 0 },
        strength: { value: 0 },
        pressure: { value: 0 },
        tip: { value: 4.5 },
        moon: { value: 0 },
        join: { value: new T.Vector2(0, 1.17) },
      },
      vertexShader:
        sheathSurface +
        `
      varying vec2 st;
      varying vec3 viewRay,normalV;
      void main(){
        float s=uv.x,a=uv.y*6.2831853;
        float w=clamp(strength,0.,1.);
        float reach=extent(w),width=breadth(w),compress;
        vec3 p=mantlePoint(s,a,0.,w,compress);
        float dr=2.89*width*pow(max(s,.013),-.33);
        vec4 v=modelViewMatrix*vec4(p,1.);
        normalV=normalMatrix*vec3(cos(a),sin(a)/(.74*compress),dr/reach);
        viewRay=-v.xyz;
        gl_Position=projectionMatrix*v;
        st=vec2(s,a);
      }`,
      fragmentShader: `
      varying vec2 st; varying vec3 viewRay,normalV;
      uniform float phase,strength,pressure,moon;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        p3+=dot(p3,p3.yzx+19.19);
        return fract((p3.x+p3.y)*p3.z);
      }
      float field(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        float s=st.x,a=st.y,t=phase*(1.-2.*moon);
        float face=abs(dot(normalize(normalV),normalize(viewRay)));
        float rim=pow(max(0.,1.-face),2.8);
        float lip=exp(-29.*face*face);
        // 以环向正弦坐标取噪声，闭合处的紊流保持连续，无贴图接缝。
        float q=a+.45*s*sin(7.*s-t*5.)+.23*phase;
        vec2 p=vec2(s*5.4-t*4.7+cos(q)*1.95,4.6*sin(q)+s*2.8);
        float n=field(p);
        float n2=field(p*2.31+vec2(2.8*n,t*2.5));
        float billow=n*.53+n2*.32+.15*field(p*5.27+vec2(t,-t));
        float curl=(billow-.5)*(.21+.66*s);
        float run=a+curl+.10*sin(5.*a+8.4*s-phase*5.);
        float flame=.5+.5*cos(7.*run-7.*s+phase*7.);
        float stripes=.5+.5*cos(13.*a+curl*7.-5.*s-phase*5.);
        float broad=smoothstep(.44,.91,.53*billow+.59*flame);
        float thread=pow(stripes,18.)*smoothstep(.25,.75,n2);
        float spine=pow(flame,11.);
        float fade=1.-smoothstep(.38,1.,s+.21*(.54-billow)+.14*(.51-flame));
        float nose=exp(-19.*s);
        float flare=.62+.38*smoothstep(.1,.8,billow);
        float core=.60*thread+spine*(.39+.85*billow)+.37*broad;
        float edge=(lip*(.42+.94*billow)+.55*rim)*(.78+.22*sin(s*24.-t*21.+3.*n));
        float cut=1.-smoothstep(.79,1.,s);
        float k=strength*fade*cut*(1.-.1*pressure);
        float smoke=smoothstep(.14,.81,billow+.22*flame);
        float alpha=clamp(.026+.18*smoke+.27*core+.43*edge+.61*nose,.0,.94);
        vec3 flameCol=vec3(.64,.009,.001)*(.56+.79*smoke)+vec3(1.84,.119,.004)*(core+.49*edge);
        flameCol+=vec3(2.15,.99,.16)*(2.36*nose+edge*.58+spine*.26+.27*thread)*flare;
        // 噬魂破用吸光的黑红涡流和不连续的橙红刀口，保留车漆和背鳍的剪影。
        float scar=pow(max(0.,cos(5.*run+6.3*s-phase*6.+.38*sin(s*28.-t*31.))),15.);
        float burn=smoothstep(.20,.87,billow+.29*stripes);
        vec3 abyss=vec3(.016,.0007,.011)+vec3(.19,.001,.018)*burn*burn;
        abyss+=vec3(1.97,.002,.017)*(.75*scar*flare+thread*.50+edge*.58);
        abyss+=vec3(2.83,.29,.027)*(nose*1.6+.22*edge*edge+.51*scar*thread);
        float cover=.15+.56*smoke+.38*scar+.28*edge+.53*nose+.17*thread;
        float centre=smoothstep(.05,.27,face)*smoothstep(.04,.26,s)*(1.-smoothstep(.52,.78,s));
        k*=1.-centre*mix(.57,.47,moon);
        alpha=mix(alpha,min(.97,cover),moon);
        gl_FragColor=vec4(mix(flameCol,abyss,moon),min(.985,k*alpha));
      }`,
    }),
    coords = [],
    uv = [],
    ix = [];
  for (let i = 0; i <= 48; i++)
    for (let k = 0; k <= 96; k++) {
      const index = i * 97 + k;
      (coords.push(0, 0, 0),
        uv.push(i / 48, k / 96),
        k < 96 && i < 48 && ix.push(index, index + 97, index + 1, index + 1, index + 97, index + 98));
    }
  const cone = mesh(scene, geo(coords, uv, ix), material);
  ((cone.visible = cone.frustumCulled = !1), (cone.name = "EmberCone"), (cone.renderOrder = 4));
  const violet2 = mesh(scene, cone.geometry, material.clone());
  ((violet2.name = "EclipseCone"),
    (violet2.visible = violet2.frustumCulled = !1),
    (violet2.renderOrder = 4),
    (violet2.material.uniforms.moon.value = 1),
    edgeSilks(cone),
    edgeSilks(violet2));
  const endpoint = V();
  function jet(c, t, clock2) {
    const obj = vehicleId(c) ? violet2 : cone,
      u = obj.material.uniforms,
      root = models[c.id].root,
      active = state === "fight" && !c.dead && !c.falling && !c.rim,
      lock = striking(c);
    if (
      ((u.strength.value = active
        ? c.ult > 0 || lock
          ? c.enhanced
            ? 1.08
            : 1
          : smooth(2.02, config.cinema + config.wind - 0.055, t)
        : 0),
      (obj.visible = u.strength.value > 1e-3),
      !obj.visible)
    )
      return;
    (obj.position.copy(root.position),
      obj.quaternion.copy(root.quaternion),
      (u.pressure.value = lock ? 0.83 + 0.13 * sin(22 * carExchange(c).t) : 0));
    const other = models[opponentOf(c).id].root.position;
    (lock
      ? (root.worldToLocal(endpoint.copy(pressurePoint(c))),
        (u.tip.value = max(0.5, endpoint.z - 0.018)),
        u.join.value.set(endpoint.x, max(0.36, endpoint.y)))
      : ((u.tip.value = min(
          vehicleId(c) ? 5.63 : 5.51,
          max(3.02, other.distanceTo(root.position) * (vehicleId(c) ? 0.51 : 0.49)),
        )),
        u.join.value.set(0, models[c.id].height)),
      (u.phase.value = vehicleId(c) ? -clock2 : clock2),
      (u.velocity.value = clamp(c.speed / 32)));
  }
  function update2(c, t, clock2) {
    const cast = live() && !c.dead && !c.falling && !c.ult && t >= 0;
    ((intake.visible = cast && t < 0.78),
      intake.visible &&
        (intake.position.copy(models[c.id].root.position),
        (intake.rotation.y = models[c.id].root.rotation.y),
        (intake.material.uniforms.age.value = t)),
      (rig.visible = cast && t >= 41 / 60 && t < 110 / 60),
      rig.visible &&
        (rig.position.copy(models[c.id].root.position), (rig.rotation.y = models[c.id].root.rotation.y), animate2(t)),
      jet(c, t, clock2));
  }
  shared && attach(shared);
  function clear() {
    intake.visible = rig.visible = cone.visible = violet2.visible = !1;
  }
  return (
    clear(),
    { load, update: update2, jet, frameCamera, charge, clear, body: () => rig.getObjectByName("EmberSkin").geometry }
  );
}
const ember = emberRig();
let twinEmber = null,
  twinGaze = null;
function resetPowers() {
  (ember.clear(),
    twinEmber?.clear(),
    eclipse(null, 0, 0, !1),
    twinGaze?.(null, 0, 0, !1),
    prepareWind(),
    bindAuras(),
    sameVehicle() &&
      spec[0].vehicle < 2 &&
      (twinEmber ?? (twinEmber = emberRig(ember.body())),
      spec[0].vehicle === 1 && (twinGaze ?? (twinGaze = eclipseAvatar()))));
}
function seal(parent, id, impact = !1) {
  const uniforms = {
      t: { value: 0 },
      amount: { value: 0 },
      accent: { value: new T.Color(id ? 12716573 : 16726536) },
      edge: { value: new T.Color(id ? 16745548 : 16768099) },
      shock: { value: impact ? 1 : 0 },
    },
    mat = new T.ShaderMaterial({
      uniforms,
      ...blend,
      vertexShader:
        "varying vec2 co; void main(){co=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
    varying vec2 co;
    uniform vec3 accent,edge; uniform float amount,t,shock;
    float arc(float n,float thickness) {
      float w = max(fwidth(n),0.001);
      return 1.-smoothstep(thickness,thickness+w,abs(n));
    }
    void main(){
      float d=length(co),a=atan(co.y,co.x);
      if(d>1.)discard;
      float turn=a*3.+t*2.5;
      float pulse=sin(7.*a-t*5.+d*6.)+.47*sin(13.*a+t*9.-d*3.);
      float flow=sin(turn+t*.7-4.9*d);
      float gap=smoothstep(-.8,.46,flow+.15*pulse);
      float band=d-.76-.034*pulse;
      float halo=exp(-14.*abs(band))+.38*exp(-6.*abs(d-.48));
      float thread=arc(band,.0045)*(.14+.86*gap)+arc(band+.056-.028*flow,.007)*gap;
      float glint=pow(max(0.,cos(3.*a+t*3.-d*6.+.1*pulse)),6.);
      float swirl=pow(max(0.,cos(6.*a-9.*d+t*4.+.21*pulse)),13.);
      float cut=smoothstep(.19,.62,d)*(1.-smoothstep(.68,.86,d));
      float dust=pow(max(0.,cos(39.*a-t*3.+d*5.+1.9*pulse)),11.);
      float front=d-.76-.031*pulse-.012*sin(21.*a+t*5.);
      float blast=exp(-30.*abs(front))+.36*exp(-9.*abs(front+.08));
      float streak=pow(max(0.,sin(a*37.+pulse*1.27+d*2.)),19.)*cut;
      vec3 charge=accent*(halo*(.53+.46*gap)+swirl*cut*1.6+.42*glint)
        +edge*(thread*1.74+.21*glint*halo+.55*dust*halo);
      vec3 hit=accent*(blast*(1.74+gap)+streak*1.65)
        +edge*(arc(front,.004)*(1.5+glint)+streak*.88+arc(front+.052,.003)*gap);
      vec3 col=mix(charge,hit,shock)*(1.-smoothstep(.865,.995,d));
      gl_FragColor=vec4(col*amount,1.);
    }`,
    }),
    obj = mesh(parent, new T.PlaneGeometry(2, 2), mat);
  return ((obj.rotation.x = -PI / 2), (obj.renderOrder = 4), { obj, uniforms });
}
function energyRibbon(parent, id, index, trail) {
  const coords = [],
    uvs = [],
    faces = [];
  for (let j = 0; j <= 52; j++) {
    (coords.push(0, 0, 0, 0, 0, 0), uvs.push(j / 52, 0, j / 52, 1));
    const k = j * 2;
    j < 52 && faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geometry = geo(coords, uvs, faces),
    attr = geometry.attributes.position,
    normals = geometry.attributes.normal;
  (normals.setUsage(T.DynamicDrawUsage), attr.setUsage(T.DynamicDrawUsage));
  const uniforms = {
      clock: { value: 0 },
      power: { value: 0 },
      hot: { value: new T.Color(id ? 16745044 : 16771190) },
      tone: {
        value: new T.Color(id ? (index % 3 === 0 ? 15079700 : 10813465) : index % 3 === 0 ? 16749585 : 16724230),
      },
    },
    mat = new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `
      varying vec2 st;
      varying float taper;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 d=normalize(normalMatrix*normal);
        // 贴着光带向前看时，宽度投影会折回。用相邻中心点的切线渐隐两侧，消除亮色直边。
        float facing=abs(dot(d,normalize(p.xyz)));
        taper=smoothstep(.035,.46,facing);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
    varying vec2 st;varying float taper;uniform float clock,power;uniform vec3 hot,tone;
    void main(){
      // 倒影采用多重采样。窄三角形边缘的插值可能超出 UV，先限幅再取分数次幂。
      float s=clamp(st.x,0.,1.);
      float q=abs(2.*st.y-1.+.12*sin(16.*s-clock))*(1.+1.65*(1.-taper));
      float flame=.7+.3*sin(s*30.-clock*2.+2.*sin(17.*s+clock));
      float grain=.72+.28*sin(s*52.+st.y*16.-clock*5.);
      float fall=sin(pow(s,.79)*3.1415926);
      vec3 c=tone*2.4*pow(max(0.,1.-q),1.4)*grain+hot*1.95*exp(-10.*q);
      gl_FragColor=vec4(c*power*fall*(.5+.7*flame)*(.048+.952*taper),1.);
    }`,
    }),
    obj = mesh(parent, geometry, mat);
  obj.frustumCulled = !1;
  const phase = (index * TAU) / (trail ? 6 : 5);
  return (time, power, flight) => {
    if (((obj.visible = power > 2e-3), !obj.visible)) return;
    ((uniforms.clock.value = time * 6 + phase), (uniforms.power.value = power));
    for (let j = 0; j <= 52; j++) {
      const s = j / 52,
        theta = phase + time * (id ? -5 : 5) + s * (id ? -5.7 : 5.7);
      let x, y, z, w;
      if (trail) {
        const a2 = phase + (id ? -1 : 1) * (s * (id ? 2.95 : 1.28) + time * 1.91),
          r = 1.28 + 1.88 * s + 0.24 * sin(s * 9 + phase + time * 7);
        ((x = sin(a2) * r + 0.082 * sin(21 * s + phase + time * 5) * s),
          (y = 1.33 + cos(a2) * min(1.18, r * 0.72) + s * s * 0.86),
          (z = 2.15 - s * (9.35 + 6.6 * flight + 1.27 * sin(phase))),
          (w = (1.08 - s) * (index % 2 ? 0.15 : 0.45) * (0.86 + 0.21 * cos(time * 9 + phase))));
      } else {
        const r = 2.3 + 1.48 * sin(PI * s) + 0.47 * cos(theta * 2);
        ((x = r * sin(theta)),
          (z = r * cos(theta)),
          (y = 0.15 + s * (2.8 + 0.6 * sin(phase + time * 1.9)) + 0.55 * sin(theta + s * 3) * s),
          (w = 0.036 + sin(PI * s) * (index % 2 ? 0.24 : 0.43)));
      }
      const xw = trail ? w * cos(phase) : w * sin(theta) * 0.32,
        yw = trail ? w * sin(phase) : w;
      (attr.setXYZ(j * 2, x - xw, y - yw, z), attr.setXYZ(j * 2 + 1, x + xw, y + yw, z));
    }
    const a = attr.array;
    for (let j = 0; j <= 52; j++) {
      const l = max(0, j - 1) * 6,
        r = min(52, j + 1) * 6,
        k = j * 6,
        dx = a[r] + a[r + 3] - a[l] - a[l + 3],
        dy = a[r + 1] + a[r + 4] - a[l + 1] - a[l + 4],
        dz = 2 * (a[r + 2] - a[l + 2]),
        wx = a[k + 3] - a[k],
        wy = a[k + 4] - a[k + 1];
      (normals.setXYZ(j * 2, -dz * wy, dz * wx, dx * wy - dy * wx),
        normals.setXYZ(j * 2 + 1, -dz * wy, dz * wx, dx * wy - dy * wx));
    }
    normals.needsUpdate = attr.needsUpdate = !0;
  };
}
function auraRig(kind, spare) {
  const id = kind === 1,
    wing = kind === 2,
    rig = group(scene),
    ground = seal(rig, id);
  rig.name = wing ? "WindAura" : id ? "EclipseAura" : "SolarAura";
  const threads = Array.from({ length: 5 }, (_, i) => energyRibbon(rig, id, i, !1)),
    groundWake = wakeReflection(rig, id),
    wake = Array.from({ length: 6 }, (_, i) => energyRibbon(rig, id, i, !0)),
    dust = new T.InstancedMesh(new T.OctahedronGeometry(1), glow(id ? 16725270 : 16762694, 2.6), 96);
  ((dust.frustumCulled = !1), dust.instanceMatrix.setUsage(T.DynamicDrawUsage), rig.add(dust));
  const p = new T.Object3D(),
    light2 = spare || new T.PointLight(id ? 13961996 : 16734221, 0, 13),
    lamp = group(rig, 0, 3.1, 1.3);
  scene.add(light2);
  let after = 0;
  const paint2 = (car2, t, dt) => {
    const cast = cin?.list.includes(car2),
      flight = car2.ult > 0 || striking(car2),
      proc = cast ? smooth(0, 0.58, cin.t) * (1 - smooth(1.79, id ? 2.28 : 2.19, cin.t)) : 0;
    (flight ? (after = 1) : (after = max(0, after - dt * 5.7)),
      (!racing() || car2.dead || state === "count" || car2.falling || car2.casts === 0) && (after = 0));
    const charge = car2.hold * 0.27,
      power = max(proc, charge);
    if (((rig.visible = !!(racing() && !car2.dead && !car2.falling && (power || after))), !rig.visible)) {
      light2.intensity = 0;
      return;
    }
    (rig.position.copy(models[car2.id].root.position),
      (rig.rotation.y = models[car2.id].root.rotation.y),
      lamp.getWorldPosition(light2.position),
      light2.color.setHex(wing ? 16764772 : id ? 13961996 : 16734221),
      (light2.intensity = power * 39 + after * 14),
      (ground.obj.position.y = 0.046),
      ground.obj.scale.setScalar(cast ? 2.2 + 2.35 * proc : 3.45),
      (ground.uniforms.t.value = t * (id ? -1 : 1)),
      (ground.uniforms.amount.value = power * (cast ? 0.32 : 0.88)));
    for (const fn of threads) fn(t, cast ? power * (id ? 0.52 : 0.35) : power, 0);
    const thrust = after * (carExchange(car2)?.kind === "duel" ? 0.46 : 1);
    groundWake(t, thrust);
    for (const fn of wake) fn(t, thrust * (id ? 0.12 : 0.18), clamp((0.63 - car2.ult) * 6));
    if (((dust.visible = power > 0.06), !!dust.visible)) {
      for (let i = 0; i < 96; i++) {
        const f = (i * 0.618 + t * (0.62 + (i % 4) * 0.09)) % 1,
          a = i * 1.73 + (id ? -1 : 1) * (t * 2.4 + f * 2.7),
          r = (1.85 + (i % 9) * 0.34) * (1 - f * 0.49);
        (p.position.set(r * sin(a), 0.12 + f * f * 5.47, r * cos(a)), p.rotation.set(0, a, cos(a * 3) * 0.85));
        const size = 0.029 * sin(f * PI) * power;
        (p.scale.set(size, size * ((i % 5) + 1.9), size), p.updateMatrix(), dust.setMatrixAt(i, p.matrix));
      }
      dust.instanceMatrix.needsUpdate = !0;
    }
  };
  return (
    (paint2.lamp = light2),
    (paint2.hide = () => {
      ((after = 0), (rig.visible = !1), (light2.intensity = 0));
    }),
    paint2
  );
}
const auras = [auraRig(0), auraRig(1)],
  auraBank = [[auras[0]], [, auras[1]]];
function bindAuras() {
  var _a;
  for (const a of auras) a.hide();
  for (const ring2 of mirrorRings) ring2.visible = !1;
  for (let seat = 0; seat < spec.length; seat++) {
    const kind = spec[seat].vehicle;
    (auras[seat] || ((auraBank[seat] = []), (auras[seat] = auraBank[seat][kind] = auraRig(kind))),
      auras[seat].hide(),
      (auras[seat] = (_a = auraBank[seat])[kind] ?? (_a[kind] = auraRig(kind, auras[seat].lamp))));
  }
}
const mirrorRings = [0, 1, 2, 3].map(() => {
    const ring2 = mesh(
      scene,
      new T.RingGeometry(2.22, 2.28, 64),
      basic(16777215, { transparent: !0, opacity: 0.86, depthWrite: !1, side: T.DoubleSide }),
    );
    return ((ring2.rotation.x = -PI / 2), (ring2.visible = !1), ring2);
  }),
  rupture = group(scene),
  shockSeal = seal(rupture, 0, !0),
  backSeal = seal(rupture, 1, !0),
  shockShards = new T.InstancedMesh(new T.OctahedronGeometry(1), basic(16777215, { ...blend }), 64);
((shockShards.frustumCulled = !1),
  shockShards.setColorAt(0, new T.Color()),
  shockShards.instanceColor.setUsage(T.DynamicDrawUsage),
  shockShards.instanceMatrix.setUsage(T.DynamicDrawUsage),
  rupture.add(shockShards));
const shard = new T.Object3D(),
  hitTint = new T.Color();
function updateAuras(dt) {
  for (const c of cars) {
    auras[c.id](c, filmTime, dt);
    const ring2 = mirrorRings[c.id];
    ((ring2.visible = !!(
      inSquad() &&
      !arrival &&
      !cin &&
      !c.dead &&
      !c.falling &&
      !c.vault &&
      (live() || state === "count")
    )),
      ring2.visible &&
        (ring2.material.color.setHex(
          inSquad()
            ? c.id === 0
              ? 6094847
              : c.id === 2
                ? 6222762
                : c === viewingEnemy()
                  ? 16759634
                  : 16735576
            : c.id === localSeat()
              ? 5826559
              : 16737089,
        ),
        ring2.position.copy(models[c.id].root.position),
        (ring2.position.y = groundY(c.p) + 0.06)));
  }
  if (((rupture.visible = !!impactFX && racing()), !rupture.visible)) return;
  const { p, t, colour, dual, big, id, axis } = impactFX,
    age = clamp(t / (big ? 0.77 : 0.46)),
    fade = pow(1 - age, 1.55) * (impactFX.pierced ? 0.39 : 1),
    radius = (big ? 12 : 6) * (1 - pow(1 - age, 3)) + 0.86;
  (rupture.position.copy(p),
    (rupture.rotation.y = atan2(axis.x, axis.z)),
    (shockSeal.obj.position.y = 0.075 - p.y),
    (backSeal.obj.rotation.x = 0));
  for (const [i, s] of [shockSeal, backSeal].entries())
    (s.obj.scale.setScalar(radius * (i ? 0.7 : 1)),
      (s.uniforms.amount.value = fade * (i ? 0.31 : 0.68)),
      (s.uniforms.t.value = t * 1.8),
      s.uniforms.accent.value.set(dual && i ? 12387869 : colour),
      s.uniforms.edge.value.set(
        big ? (id === 2 ? 16773038 : id === 1 || (dual && i) ? 16748371 : 16765515) : 11534335,
      ));
  for (let i = 0; i < 64; i++) {
    const a = i * 2.39996,
      r = radius * (0.28 + (0.62 * (i % 11)) / 11),
      h = sin(a),
      incline = i % 5 ? 0.14 + 0.24 * abs(sin(a * 4)) : 0.8;
    (shard.position.set(r * cos(a), abs(h) * r * incline - 0.19 - age * age * 4.1, r * 0.69 * sin(a * 13)),
      shard.quaternion.setFromUnitVectors(ax, ax2.copy(shard.position).normalize()),
      shard.scale.set(0.016 * fade, 0.012 * fade, fade * (0.22 + (i % 7) * 0.175)),
      shard.updateMatrix(),
      shockShards.setMatrixAt(i, shard.matrix),
      shockShards.setColorAt(
        i,
        hitTint.set(i % 3 ? (dual && i % 2 ? 16725282 : colour) : 16774621).multiplyScalar(1.74),
      ));
  }
  ((shockShards.instanceMatrix.needsUpdate = !0), (shockShards.instanceColor.needsUpdate = !0));
}
function rotorEdge(id, carrier, layer, radius, upgraded, griffin = !1, painted = !1, tiger = !1, storm = !1, trimKit) {
  const cold = tiger || storm,
    u = {
      infused: { value: 0 },
      lip: { value: griffin ? -9e-3 : id ? 0.043 : trimKit ? 0.045 : 0.15 },
      radius: { value: radius },
      drive: { value: 0 },
      t: { value: 0 },
      boost: { value: 0 },
      ember: { value: new T.Color(trimKit?.tone ?? (cold ? 2330367 : griffin ? 16764470 : id ? 9515519 : 16728072)) },
      hot: { value: new T.Color(trimKit?.hot ?? (cold ? 12512511 : id ? 15908095 : 16769178)) },
    },
    skin = new T.ShaderMaterial({
      ...blend,
      side: T.FrontSide,
      uniforms: u,
      vertexShader: `
      uniform float radius,drive,boost;
      varying vec3 local,face;
      void main(){
        local=position/radius;local.y=position.y;
        face=normal;
        vec3 p=position+normal*(.004+.009*boost);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform vec3 ember,hot;
      uniform float infused;
      uniform float t,drive,boost,lip;
      varying vec3 local,face;
      void main(){
        float r=length(local.xz);
        if(r<.64) discard;
        float a=atan(local.x,local.z);
        float flank=1.-abs(normalize(face).y);
        float ridge=smoothstep(.79,.99,r);
        float blade=smoothstep(.66,.84,r);
        float heat=.44+.56*pow(.5+.5*cos(8.*a-3.1*t+7.*r),2.);
        float edge=pow(smoothstep(.86,.998,r),3.);
        float rake=pow(max(0.,cos(32.*a+61.*r-6.*t)),9.);
        float d=abs(local.y-lip);
        float spine=1.-smoothstep(.004,.025+fwidth(d)*.45,d);
        float gold=exp(-d*21.);
        float bevel=exp(-abs(local.y+.145)*39.);
        float sweep=pow(max(0.,cos(4.*a+5.*r-t*5.)),5.);
        vec3 lit=mix(ember,${griffin ? "vec3(1.32,.78,.15)" : id ? "vec3(1.65,.004,.035)" : cold ? "vec3(.095,.35,1.72)" : "vec3(1.33,.069,.005)"},infused);
        vec3 tip=mix(hot,${id ? "vec3(2.4,.24,.04)" : cold ? "vec3(.54,1.64,2.2)" : "vec3(2.12,1.15,.16)"},infused);
        vec3 body=lit*blade*(.07+.15*ridge+.60*bevel+1.09*gold+.17*flank*heat);
        vec3 line=tip*(spine*1.65*blade+.21*edge*(.14+.86*sweep)+.19*rake*ridge+.34*bevel*ridge)
          *(.58+.42*heat);
        gl_FragColor=vec4((body+line+infused*ridge*lit*(.21+.44*sweep))*drive*(.70+.40*boost),1.);
      }`,
    });
  ((layer.name = "RotorEdge" + id), (layer.visible = !1), carrier.updateWorldMatrix(!0, !0));
  const inv = carrier.matrixWorld.clone().invert(),
    point = V(),
    tips = [];
  if (
    (carrier.traverse((o) => {
      if (
        !o.isMesh ||
        (!painted &&
          o.material.name !==
            (trimKit ? trimKit.rim : tiger ? "sapphire" : griffin ? "pulse" : id || upgraded ? "silver" : "gold"))
      )
        return;
      const xf = inv.clone().multiply(o.matrixWorld),
        halo = mesh(layer, o.geometry, skin);
      ((halo.matrixAutoUpdate = !1), halo.matrix.copy(xf));
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos, i).applyMatrix4(xf);
        const r = hypot(point.x, point.z);
        if (r < radius * 0.989) continue;
        const a = atan2(point.x, point.z),
          bin = floor((((a + TAU + 1e-3) % TAU) * 8) / TAU),
          prior = tips[bin];
        (!prior || r + 0.04 * point.y > prior.weight) && (tips[bin] = { a, r, h: point.y, weight: r + 0.04 * point.y });
      }
    }),
    !tips.some(Boolean))
  )
    throw Error("战刃未采到轮廓，请检查刀盘材质");
  const points = [],
    tex2 = [],
    index = [];
  for (const [j, tip] of tips.entries())
    if (tip)
      for (let strip = 0; strip < 2; strip++) {
        const base = points.length / 3;
        for (let k = 0; k <= 14; k++) {
          const f = k / 14,
            a = tip.a - f * (strip ? 0.28 : 0.5) * (1 + 0.17 * sin(j * 3.4));
          for (let s of [-1, 1]) {
            const taper = 1 - f * 0.91,
              lift = strip ? -0.08 : 0.022,
              r = tip.r + 7e-3 + (strip ? 0.052 : 0.092) * sin(PI * f) + s * taper * (strip ? 0.063 : 0.127),
              h = tip.h + lift + 0.038 * sin(PI * f) + s * taper * (strip ? 0.073 : 0.03);
            (points.push(r * sin(a), h, r * cos(a)), tex2.push(f, s));
          }
          if (k) {
            const v = base + 2 * k;
            index.push(v - 2, v - 1, v, v, v - 1, v + 1);
          }
        }
      }
  const trails = mesh(
    layer,
    geo(points, tex2, index),
    new T.ShaderMaterial({
      ...blend,
      uniforms: u,
      vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      uniform vec3 ember,hot;
      uniform float infused;
      uniform float drive,boost,t;
      varying vec2 st;
      void main(){
        float f=st.x, w=abs(st.y);
        float fade=(1.-smoothstep(.02,1.,f))*(1.-smoothstep(.45,1.,w));
        float fine=exp(-8.*w)+.22*exp(-16.*abs(w-.62));
        vec3 lit=mix(ember,${griffin ? "vec3(1.41,.98,.33)" : id ? "vec3(2.46,.006,.042)" : cold ? "vec3(.11,.42,2.08)" : "vec3(2.1,.19,.013)"},infused);
        vec3 tip=mix(hot,${id ? "vec3(2.85,.33,.04)" : cold ? "vec3(.81,1.81,2.45)" : "vec3(2.31,1.86,.30)"},infused);
        vec3 arc=lit*(.60+.72*boost)+tip*fine*(1.12+boost*.98);
        gl_FragColor=vec4(arc*fade*drive,1.);
      }`,
    }),
  );
  return (
    (trails.name = "ToothTrails"),
    (c, spirit) => {
      const strength = gasPower(c),
        battle = carExchange(c),
        ordinary = !!c.cell && !c.ult && !cin && !peril && battle?.kind !== "duel" && strength > 3e-3;
      if (
        ((layer.visible = state === "fight" && !c.dead && !c.falling && carrier.visible && (ordinary || spirit > 3e-3)),
        !layer.visible)
      )
        return;
      layer.quaternion.copy(carrier.quaternion);
      const resisting = battle?.kind === "brace" && battle.powered && battle.striker !== strikerIndex(c);
      ((u.t.value = filmTime),
        (u.infused.value = spirit),
        (u.drive.value = max(min(1.25, sqrt(ordinary ? strength : 0)), (id ? 1.07 : 0.93) * spirit)),
        (u.boost.value = max(spirit, resisting ? 1 : c.waveLevel)));
    }
  );
}
function goldenCurrent(chassis, carrier, edge) {
  const geometry = new T.BufferGeometry(),
    xyz = [],
    tex2 = [],
    idx = [],
    meta = [];
  function band2(blade2, layer, count, phase2, from, to) {
    const base = xyz.length / 3;
    for (let n = 0; n <= count; n++) {
      const s = n / count,
        u = from + (to - from) * s;
      for (const side2 of [-1, 1]) (xyz.push(u, side2, phase2), tex2.push(s, side2), meta.push(blade2, layer));
      const a = base + 2 * n;
      n && idx.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  for (let i = 0; i < 3; i++) {
    (band2(i, 0, 56, 0, 0, 1), band2(i, 1, 56, 0, 0, 1));
    for (let k = 0; k < 4; k++) band2(i, 2, 21, k, 0.099 + 0.165 * k, 0.56 + 0.126 * k);
    band2(i, 3, 46, 0, 0.075, 0.964);
    for (let k = 0; k < 7; k++) band2(i, 4, 6, k, 0.17, 0.94);
  }
  (geometry.setIndex(idx),
    geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3)),
    geometry.setAttribute("uv", new T.Float32BufferAttribute(tex2, 2)),
    geometry.setAttribute("bladeLayer", new T.Float32BufferAttribute(meta, 2)));
  const uniforms = { clock: { value: 0 }, intensity: { value: 0 }, flare: { value: 0 }, heat: { value: 0 } },
    material = new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      transparent: !0,
      depthWrite: !1,
      depthTest: !0,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec2 bladeLayer;
      uniform float clock,flare,heat;
      varying vec2 st;
      varying float row,fleck,energy;
      float hashSeed(float s){return fract(sin(s*17.13+2.1)*482.63);}
      void main(){
        float j=bladeLayer.x,u=position.x,v=position.y;
        row=bladeLayer.y;fleck=position.z;
        st=uv;
        float a=j*2.094395+.31-(1.-u)*(2.948-.142*j);
        float g=.37+1.63*j;
        float r=1.936+.081*sin(5.9*u+g)+.164*u+.348*pow(u,5.);
        float y=.043*sin(2.*a+g)+(.163+.024*j)*sin(u*6.38+g)+(j==1.?-.227:.311)*pow(u,6.);
        float tilt=.752+.412*cos(4.46*u+g);
        float taper=pow(max(.0001,sin(3.14159*u)),.61)*(.61+.92*u);
        float line=pow(max(.0001,sin(3.14159*st.x)),.74);
        float w=(.119+.118*heat)*taper;
        float across=w*v;
        energy=1.;
        if(row==1.){
          r-=(1.-v)*.159*taper;
          across=.093*taper;
        }else if(row==2.){
          float signum=mod(fleck,3.)==0.?-1.:1.;
          float tail=pow(1.-st.x,1.72);
          across=signum*(.129*taper+tail*(.212+.045*fleck))+v*line*(.028+.019*mod(fleck,2.));
          r+=.042+(.299+.087*fleck)*tail;
          y+=signum*(.047*sin(8.*st.x+j+fleck)+.128*tail);
          energy=.12+.88*heat;
        }else if(row==3.){
          across*=1.82;
          r+=.034;
        }else if(row==4.){
          float seed=j*11.+fleck, age=fract(.6147*seed+clock*(2.11+.384*mod(seed,5.)));
          a=j*2.094395+fleck*.861+.56*age+.178*st.x;
          r=1.897+age*age*(.54+.41*hashSeed(seed))+.236*st.x*age;
          y=(.147+.526*age)*sin(seed*13.42)+.085*st.x;
          across=v*(.016+.016*heat)*line;
          energy=sin(age*3.14159)*heat;
        }
        r=(r+sin(tilt)*across)*flare;
        y=(y+cos(tilt)*across)*(.62+.57*heat);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),y,-r*sin(a),1.);
      }`,
      fragmentShader: `
      uniform float intensity,heat;
      varying vec2 st;
      varying float row,fleck,energy;
      void main(){
        float x=st.x,w=st.y;
        float taper=pow(max(.001,sin(3.14159*x)),.54);
        vec3 gold=vec3(1.52,.54,.058);
        vec3 cream=vec3(1.72,1.45,.76);
        vec3 ice=vec3(.49,.773,1.);
        vec3 col;
        if(row<.5){
          float face=(1.-smoothstep(.38,1.,w))*smoothstep(-1.,-.17,w);
          float hot=exp(-16.*abs(w-.48));
          float edge=exp(-22.*abs(w+.74));
          col=gold*face*(.42+.11*heat)+cream*hot*1.84+ice*edge*.74;
        }else if(row<1.5) col=gold*smoothstep(-1.,.84,w)*.49+cream*exp(-15.*abs(w-.96));
        else if(row<2.5) col=mix(cream,ice,mod(fleck,2.)*.83)*exp(-2.77*abs(w));
        else if(row<3.5) col=gold*pow(max(0.,1.-abs(w)),2.)*.167;
        else col=cream*(1.-abs(w))*.81;
        gl_FragColor=vec4(col,max(0.,taper*intensity*energy));
      }`,
    });
  material.forceSinglePass = !0;
  const blade = mesh(chassis, geometry, material);
  ((blade.name = "KunPengWindEdge"),
    (blade.visible = !1),
    (blade.frustumCulled = !1),
    (blade.renderOrder = 8),
    blade.position.copy(carrier.position));
  let previous = 0,
    phase = 0;
  return (c, spirit) => {
    edge(c, spirit);
    const cast = cin?.list.includes(c),
      travel = c.ult > 0 || striking(c),
      normal = !cin && !peril && exchange?.kind !== "duel" && c.cell > 0 ? gasPower(c) : 0,
      t = cast ? cin.t : 0,
      peak = cast ? smooth(1.635, 1.875, t) * (1 - smooth(1.902, 2.294, t)) : 0,
      draw2 = travel
        ? 1
        : cast
          ? smooth(0.224, 0.42, t) * (0.39 + 0.53 * smooth(1.51, 1.837, t)) + 0.224 * peak
          : Math.sqrt(normal) * (0.54 + 0.26 * c.waveLevel);
    blade.visible = state === "fight" && carrier.visible && !c.rim && !c.dead && !c.falling && draw2 > 0.026;
    const elapsed = clamp(filmTime - previous, 0, 0.067);
    if (((previous = filmTime), !blade.visible)) return;
    const heat = travel ? 1 : cast ? 0.38 + 0.38 * smooth(1.532, 1.818, t) + 0.197 * peak : 0.13 + 0.56 * c.waveLevel,
      f = t * 60 + 1;
    (cast
      ? (phase = 0.173 * f + 663e-6 * f * f + 0.873 * smooth(104, 120, f))
      : (phase = (phase + elapsed * (8.76 + 6.86 * bladeRate(c) + heat * 6.833)) % TAU),
      blade.rotation.set(0.045 * sin(phase * 0.381), phase, 0.092 * heat * cos(phase * 0.52), "YXZ"),
      (uniforms.clock.value = filmTime),
      (uniforms.intensity.value = draw2),
      (uniforms.flare.value = cast ? 0.967 + 0.116 * peak : travel ? 1.065 : 0.908 + 0.058 * c.waveLevel),
      (uniforms.heat.value = heat));
  };
}
function dressSpirit(T2, model, film) {
  const materials = /* @__PURE__ */ new Map();
  return (
    model.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.material.name;
      if (!materials.has(name)) {
        const id = Number(name.slice(6)),
          glow2 = { 2: 0.089, 5: 1.21, 6: 3.75, 7: 4.16, 9: 0.084, 10: 0.285, 12: 1.32 }[id] || 0,
          mat = new T2.ShaderMaterial({
            uniforms: {
              stageFill: { value: 0 },
              ...film,
              tint: { value: o.material.color },
              emission: { value: glow2 },
              horn: { value: id === 10 ? 1 : 0 },
              edge: { value: [0.92, 0.33, 0.58, 3e-3, 0.96, 0.41, 0.23, 0.61, 0.68, 0.51, 0.23, 0.18, 0.18][id] },
            },
            transparent: !0,
            depthWrite: !0,
            side: T2.DoubleSide,
            vertexShader: `
          #include <common>
          #include <skinning_pars_vertex>
          varying vec3 local,vNormalView,eye;
          varying vec2 vane;
          void main(){
            vec3 transformed=vec3(position);
            vec3 objectNormal=vec3(normal);
            #include <skinbase_vertex>
            #include <skinnormal_vertex>
            #include <skinning_vertex>
            vec4 p=modelViewMatrix*vec4(transformed,1.);
            local=transformed;vane=uv;
            eye=-p.xyz;
            vNormalView=normalMatrix*objectNormal;
            gl_Position=projectionMatrix*p;
          }`,
            fragmentShader: `
          uniform vec3 tint;
          uniform float time,gain,emission,edge,horn,stageFill;
          varying vec3 local,vNormalView,eye;
          varying vec2 vane;
          void main(){
            vec3 v=normalize(eye);
            vec3 n=normalize(vNormalView);
            if(dot(n,v)<0.) n=-n;
            float rim=1.-clamp(dot(n,v),0.,1.);
            vec3 light=normalize(vec3(.42,.87,.54));
            float key=max(0.,dot(n,light));
            float fill=max(0.,dot(n,normalize(vec3(-.84,.48,-.24))));
            float h=horn*smoothstep(2.057,2.46,local.z);
            vec3 pigment=mix(tint,vec3(.019,.012,.008),h);
            vec3 base=pigment*(vec3(.197,.24,.31)+key*vec3(1.06,.923,.705)+fill*vec3(.47,.64,.91));
            float current=abs(local.x)*3.72-local.z*4.24+local.y*2.5-time*10.2;
            float wisp=.5+.5*sin(current+1.54*sin(5.84*local.y+local.z*2.04-time*4.16));
            float flame=wisp*wisp*wisp;
            float glint=pow(max(0.,dot(n,normalize(v+light))),36.);
            vec3 luminous=mix(vec3(.58,.784,1.),vec3(1.,.683,.304),wisp);
            float boundary=rim*rim*(.26+.74*rim);
            vec3 radiance=edge*(vec3(1.,.864,.631)*glint*.89+luminous*(boundary*(.816+1.693*flame)+.175*flame));
            float pitch=vane.x*363.+sin(vane.y*2.+local.y*5.)*.82;
            float filaments=.5+.5*sin(pitch+sin(pitch*.211));
            float coverage=(1.-smoothstep(1.7,4.6,fwidth(pitch)))*step(.01,vane.x);
            float fibre=mix(1.,.739+.346*filaments,coverage);
            vec3 color=base*(.81+.233*wisp)*fibre+radiance*(.868+.132*fibre)+pigment*emission;
            // 赛场的压暗遮罩叠在实时画面上，给喙缘与金羽单独补暖反光。
            color+=stageFill*(pigment*vec3(.41,.29,.179)*(.8+.2*wisp)+radiance*vec3(.56,.377,.157)+vec3(.09,.061,.031)*boundary);
            gl_FragColor=vec4(color,gain*min(1.,.998-edge*(.081-.078*rim)));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
          });
        ((mat.forceSinglePass = !0), (mat.name = name), materials.set(name, mat));
      }
      ((o.material = materials.get(name)), (o.renderOrder = 4), o.isSkinnedMesh && (o.frustumCulled = !1));
    }),
    materials
  );
}
function addSpiritWind(T2, model, film) {
  const layers = [],
    gust = new T2.ShaderMaterial({
      uniforms: film,
      transparent: !0,
      blending: T2.AdditiveBlending,
      depthWrite: !1,
      side: T2.DoubleSide,
      vertexShader: `
      attribute vec3 axis;
      attribute vec3 strand;
      varying vec2 coords;
      varying vec3 brush;
      uniform float time;
      void main(){
        coords=uv;
        brush=strand;
        float u=uv.x;
        float k=17.*u+strand.x-9.5*time;
        vec3 v=position;
        v.y+=strand.z*u*u*(.74*sin(k)+.39*sin(k*1.64-strand.x*.81));
        v.x+=strand.z*.28*u*cos(k*.71+strand.x);
        v+=axis*uv.y*pow(max(.001,sin(u*3.14159)),.55);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
      fragmentShader: `
      uniform float time,gain;
      varying vec2 coords;
      varying vec3 brush;
      void main(){
        float v=abs(coords.y),u=coords.x;
        float c=pow(max(0.,1.-v),2.3);
        float pulse=.58+.42*cos(8.6*u-7.3*time+brush.x+sin(12.*coords.y+brush.x)*.53);
        float w=pow(max(0.,sin(3.14159*u)),.87);
        float ink=.26*c+1.07*exp(-v*86.)+.166*exp(-abs(v-.34)*29.);
        vec3 flame=mix(vec3(.47,.71,1.),vec3(1.,.735,.39),brush.y);
        gl_FragColor=vec4(flame,(.19+.81*pulse)*ink*w*gain);
      }`,
    });
  gust.forceSinglePass = !0;
  function wisps(joint, org, sign, paths) {
    const vs = [],
      axes = [],
      params = [],
      uv = [],
      tri = [];
    for (const [line, width, seed2, temperature, noise, tilt] of paths) {
      const points = line.map(([x, y, z]) => {
          if (joint === "Neck") {
            const top = Math.max(0, z - 1.387);
            ((x *= 0.889 - 0.102 * top),
              (y = 1.084 * (y + 2.43) - 3.429 + top * 0.792),
              (z = 1.232 + 0.89 * (z - 1.096) - 0.34 * top));
          } else if (joint !== "Flight") {
            const t = Math.max(0, Math.abs(x) - 2.55);
            ((x *= 1.3), (y = 1.32 * y + 0.036 * t * t), (z = 1.22 * z + 0.113 + 0.048 * t - 7e-3 * t * t));
          }
          return new T2.Vector3(sign * (x - org[0]), z - org[2], org[1] - y);
        }),
        spline = new T2.CubicBezierCurve3(...points);
      for (let j = 0; j <= 42; j++) {
        const t = j / 42,
          pt = spline.getPoint(t),
          i = vs.length / 3;
        for (const v of [-1, 1])
          (vs.push(pt.x, pt.y, pt.z),
            uv.push(t, v),
            axes.push(width * sign * tilt, width, width * 0.15),
            params.push(seed2 + 0.414 * sign, temperature, noise));
        j && tri.push(i - 2, i - 1, i, i - 1, i, i + 1);
      }
    }
    const geo2 = new T2.BufferGeometry();
    for (const [key2, values, size] of [
      ["position", vs, 3],
      ["uv", uv, 2],
      ["axis", axes, 3],
      ["strand", params, 3],
    ])
      geo2.setAttribute(key2, new T2.Float32BufferAttribute(values, size));
    geo2.setIndex(tri);
    const obj = new T2.Mesh(geo2, gust);
    ((obj.renderOrder = 6), (obj.frustumCulled = !1), model.getObjectByName(joint).add(obj), layers.push(obj));
  }
  const gleam = new T2.ShaderMaterial({
    transparent: !0,
    blending: T2.AdditiveBlending,
    depthWrite: !1,
    side: T2.DoubleSide,
    uniforms: film,
    vertexShader: `varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;uniform float time,gain;
      void main(){
        float w=max(0.,1.-dot(st,st));
        float aura=exp(-dot(st*vec2(2.27,1.35),st*vec2(2.27,1.35))*2.);
        float flare=exp(-abs(st.y)*59.)*w;
        float peak=.32+.68*pow(.5+.5*cos(17.*(time-.88)),3.);
        gl_FragColor=vec4(vec3(1.,.663,.29),gain*(.357*aura+.917*flare)*w*peak);
      }`,
  });
  gleam.forceSinglePass = !0;
  for (const s of [-1, 1]) {
    const wing = s < 0 ? "L" : "R",
      glow2 = new T2.Mesh(new T2.PlaneGeometry(1.052, 0.378), gleam);
    (glow2.position.set(s * 0.442, 0.218, 1.777),
      (glow2.rotation.y = s * 0.517),
      (glow2.rotation.z = s * 0.19),
      (glow2.renderOrder = 7),
      model.getObjectByName("Neck").add(glow2),
      layers.push(glow2));
    const head = [],
      elbow = [],
      tips = [],
      breast = [];
    for (let i = 0; i < 4; i++) {
      const q = i * 0.124;
      (head.push([
        [
          [0.41, -2.445, 0.858 - 0.027 * i],
          [0.96, -1.93, 0.401 - q],
          [1.586 + q, -0.942, 1.205 - 0.81 * q],
          [2.492 + 0.152 * i, 1.248 + i * 0.46, 1.509 + q * 1.62],
        ],
        0.193,
        i * 0.981,
        i === 2 ? 0.03 : 0.93,
        0.203,
        0.469,
      ]),
        head.push([
          [
            [0.13 + q, -2.213, 1.478],
            [0.44 + q, -1.76, 2.017],
            [0.736 + q, -0.54, 2.395 + q],
            [0.81 + q * 2.8, 1.68, 2.539 + 0.48 * q],
          ],
          0.229,
          i * 0.857,
          i % 2 ? 0.34 : 0.81,
          0.231,
          -0.53,
        ]),
        elbow.push([
          [
            [0.38, -0.926, 0.277],
            [0.866, -0.986, 1.207 - 0.063 * i],
            [1.816, -1.025, 1.727 - q],
            [3.922, -0.534, 1.421 - 0.133 * i],
          ],
          0.267,
          i * 1.361,
          i % 2 ? 0.97 : 0.05,
          0.159,
          -0.604,
        ]),
        breast.push([
          [
            [0.297, -1.721, 0.133],
            [1.148, -1.506, -1.26 - q],
            [1.94 + q, 0.56, -1.92 - 0.17 * q],
            [1.892 + 0.452 * i, 3.982, -0.305 + 0.51 * q],
          ],
          0.186,
          i * 2.94,
          i === 0 ? 0.68 : 0.01,
          0.23,
          0.627,
        ]));
    }
    for (let i = 0; i < 7; i++)
      tips.push([
        [
          [2.47, -0.488, 1.453 - 0.13 * i],
          [3.869, -0.791, 1.971 - 0.331 * i],
          [5.658 + 0.06 * i, -0.342, 1.264 - 0.313 * i],
          [7.246 + i * 0.14, 1.942 + 0.296 * i, 3.393 - 0.594 * i],
        ],
        i % 3 === 0 ? 0.422 : 0.264,
        i * 1.042,
        i % 3 === 1 ? 0.02 : 0.979,
        0.366,
        0.27,
      ]);
    (wisps("Neck", [0, -1.868, 1.015], s, head),
      wisps("Wing" + wing, [0.774, -0.208, 0.452], s, elbow),
      wisps("Wrist" + wing, [3.605, -0.608, 1.661], s, tips),
      wisps("Flight", [0, 0, 0], s, breast));
  }
  return (visible) => {
    for (const o of layers) o.visible = visible;
  };
}
let windTemplate = null,
  twinWind = null;
function windRig() {
  const root = group(scene),
    flight = group(root),
    whirl = group(root),
    dash = group(root),
    pupil = group(root);
  ((root.name = "KunPengWanLi"), (root.visible = !1), (flight.name = "SpiritFlight"), (dash.name = "WindRush"));
  const film = { time: { value: 0 }, gain: { value: 1 }, stageFill: { value: 1 } };
  let mixer,
    wrists,
    after = 0,
    swell = 0;
  async function load() {
    const bytes = phoneApp ? await phoneApp.bytes(windData) : await Engine.modelBytes(windData);
    ((windData = ""), (windTemplate = await new Engine.GLTFLoader().parseAsync(bytes.buffer, "")), bind());
  }
  function bind() {
    const gltf = { scene: Engine.cloneRig(windTemplate.scene), animations: windTemplate.animations };
    if (!gltf.scene.getObjectByName("WingL") || !gltf.scene.getObjectByName("WristR") || gltf.animations.length !== 1)
      throw Error("缺失狮鹫翼骨或动画");
    (flight.add(gltf.scene),
      (wrists = ["WristL", "WristR"].map((k) => gltf.scene.getObjectByName(k))),
      dressSpirit(T, gltf.scene, film),
      addSpiritWind(T, gltf.scene, film),
      (mixer = new T.AnimationMixer(gltf.scene)));
    const action = mixer.clipAction(gltf.animations[0]);
    (action.setLoop(T.LoopOnce, 1), (action.clampWhenFinished = !0), action.play());
  }
  function ribbons(parent, count, segments, palette, order = 6) {
    const geo2 = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(count * (segments + 1) * 6), 3);
    pos.setUsage(T.DynamicDrawUsage);
    const uv = [],
      color = [],
      idx = [];
    for (let i = 0; i < count; i++) {
      const rgb = palette[i % palette.length];
      for (let j = 0; j <= segments; j++) {
        const n = (i * (segments + 1) + j) * 2;
        (uv.push(j / segments, -1, j / segments, 1),
          color.push(...rgb, ...rgb),
          j && idx.push(n - 2, n - 1, n, n, n - 1, n + 1));
      }
    }
    (geo2.setAttribute("position", pos),
      geo2.setIndex(idx),
      geo2.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)),
      geo2.setAttribute("color", new T.Float32BufferAttribute(color, 3)));
    const mat = new T.ShaderMaterial({
      uniforms: { level: { value: 1 } },
      vertexColors: !0,
      transparent: !0,
      depthWrite: !1,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;varying vec3 tint;void main(){
        v=uv;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 v;varying vec3 tint;uniform float level;void main(){
        float e=max(0.,1.-abs(v.y));
        float fade=pow(max(0.,sin(v.x*3.141593)),.76)*level;
        gl_FragColor=vec4(tint,fade*(.26*e+.74*pow(e,4.)));
      }`,
    });
    mat.forceSinglePass = !0;
    const ob = mesh(parent, geo2, mat);
    ((ob.frustumCulled = !1), (ob.renderOrder = order));
    const mid = V(),
      offset = V();
    return function (level, fn) {
      if (((ob.visible = level > 2e-3), !ob.visible)) return;
      mat.uniforms.level.value = level;
      let n = 0;
      for (let i = 0; i < count; i++)
        for (let j = 0; j <= segments; j++) {
          const u = j / segments;
          (fn(i, u, mid, offset),
            offset.multiplyScalar(0.031 + 0.969 * sin(u * PI)),
            pos.setXYZ(n++, mid.x - offset.x, mid.y - offset.y, mid.z - offset.z),
            pos.setXYZ(n++, mid.x + offset.x, mid.y + offset.y, mid.z + offset.z));
        }
      pos.needsUpdate = !0;
    };
  }
  const ivory = [
      [2.16, 1.82, 1.2],
      [0.48, 0.58, 0.71],
      [0.75, 0.54, 0.193],
      [0.32, 0.43, 0.53],
      [1.92, 1.28, 0.56],
    ],
    cloud = ribbons(whirl, 13, 52, ivory, 3),
    sweep = ribbons(dash, 24, 46, ivory),
    streaks = ribbons(dash, 16, 22, ivory),
    arcs = ribbons(dash, 9, 42, ivory),
    eyeGlow = [];
  for (const s of [-1, 1]) {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: 16768356,
        transparent: !0,
        blending: T.AdditiveBlending,
        depthWrite: !1,
      }),
    );
    (pupil.add(sp), sp.position.set(s * 0.353, 2.045, 2.166), sp.scale.set(2.15, 0.107, 1), eyeGlow.push(sp));
  }
  const foliage2 = (() => {
      const vs = [],
        indices = [],
        data = [];
      for (let i = 0; i < 90; i++) {
        const k = vs.length / 3;
        (vs.push(-1, 0, 0, -0.28, 0.35, 0.14, 1, 0, 0, -0.22, -0.42, 0.24),
          indices.push(k, k + 1, k + 2, k + 2, k + 3, k));
        const r = 2.7 + ((i * 1.157) % 3.65);
        for (let j = 0; j < 4; j++) data.push(i * 2.4, r, (i * 0.187) % 1, (i * 0.431) % 1);
      }
      const g = new T.BufferGeometry();
      (g.setAttribute("position", new T.Float32BufferAttribute(vs, 3)),
        g.setAttribute("leaf", new T.Float32BufferAttribute(data, 4)),
        g.setIndex(indices));
      const material = new T.ShaderMaterial({
          uniforms: { age: { value: 0 }, fade: { value: 0 } },
          side: T.DoubleSide,
          vertexShader: `uniform float age,fade;attribute vec4 leaf; varying float silver;
      void main(){
        float t=max(0.,age-leaf.w*.18);
        float a=leaf.x+t*(1.7+leaf.z*2.2);
        float r=leaf.y+.72*t*t, ph=leaf.y+15.*t;
        vec3 c=vec3(cos(a)*r,.045+t*(1.45+leaf.w*4.65),sin(a)*r-1.);
        vec3 v=vec3(position.x*cos(ph)-position.y*sin(ph),position.x*sin(ph)+position.y*cos(ph),position.z);
        v.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xz;
        silver=.5+.5*sin(ph*1.4);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(c+fade*smoothstep(.0,.08,t)*(.049+leaf.z*.118)*v,1.);
      }`,
          fragmentShader:
            "varying float silver;void main(){gl_FragColor=vec4(vec3(.012,.017,.022)+vec3(.045,.032,.017)*silver,1.);}",
        }),
        leaves2 = mesh(root, g, material);
      return (
        (leaves2.frustumCulled = !1),
        (age, fade) => {
          ((leaves2.visible = fade > 0.02), (material.uniforms.age.value = age), (material.uniforms.fade.value = fade));
        }
      );
    })(),
    cool = new T.Color(10147839),
    contact2 = V(),
    traces = ribbons(flight, 6, 55, ivory),
    updraft = ribbons(root, 8, 44, ivory),
    tips = [V(), V()],
    wake = group(scene),
    ring2 = ribbons(wake, 10, 58, ivory);
  ((wake.visible = !1), (wake.name = "KunPengResidual"));
  let wakeTime = -100,
    launched = !1;
  function clear() {
    ((root.visible = wake.visible = !1), (launched = !1), (wakeTime = -100), (after = swell = 0));
  }
  function light2() {
    if (!swell && !after) return;
    const shade = max(0.89 * swell, 0.67 * after);
    ((U.dark.value = max(U.dark.value, shade)),
      rim.color.set(16771245).lerp(cool, swell * 0.58),
      (rim.intensity += swell * 0.96 + after * 2.39),
      (key.intensity = max(0.64, key.intensity - after * 1.83 - swell * 0.48)),
      (fill.intensity = max(0.17, fill.intensity - shade * 0.18)),
      (scene.environmentIntensity = max(0.22, scene.environmentIntensity - shade * 0.28)));
  }
  function update2(c, t, clock2) {
    const rush2 = c.ult > 0 || striking(c),
      cast = t >= 0;
    if (state !== "fight" || c.dead || c.falling || c.rim) {
      clear();
      return;
    }
    const car2 = models[c.id].root;
    (rush2 &&
      !launched &&
      (wake.position.copy(car2.position), wake.quaternion.copy(car2.quaternion), (wakeTime = clock2)),
      (launched = rush2));
    const dt = clock2 - wakeTime;
    if (((wake.visible = dt >= 0 && dt < 0.523), wake.visible)) {
      const open = smooth(0, 0.48, dt);
      ring2((1 - open) * 0.866, (i, u, p, w) => {
        const a = i * 2.399 + dt * 5.7 + u * (2.91 + 0.51 * (i % 4)),
          r = 2.13 + 0.181 * (i % 5) + open * 2.93;
        (p.set(cos(a) * r, 1.73 + 0.84 * r * sin(a), 0.78 - u * 1.8 - 0.17 * (i % 3) - dt * 3.4),
          w.set(cos(a), sin(a), 0.09).multiplyScalar(0.087 + 0.123 * (i % 3)));
      });
    }
    const charge = cast ? smooth(0.12, 0.545, t) * (1 - smooth(1.773, 2.126, t)) : 0,
      power = rush2 ? 1 : smooth(1.829, 2.23, t);
    if (
      ((swell = charge),
      (after = cast ? power : max(rush2 ? 0.43 : 0, 1 - smooth(0.02, 0.54, dt))),
      (root.visible = rush2 || cast),
      !root.visible)
    )
      return;
    if (
      (root.position.copy(car2.position),
      root.quaternion.copy(car2.quaternion),
      (flight.visible = cast && t > 0.523 && t < 1.922),
      flight.visible)
    ) {
      (mixer.setTime(t),
        (film.time.value = t),
        (film.gain.value = smooth(0.504, 0.549, t) * (1 - smooth(1.79, 1.917, t))));
      for (let i = 0; i < 2; i++) {
        const v = tips[i].set(i ? 5.656 : -5.656, 1.963, -1.599);
        (wrists[i].localToWorld(v), flight.worldToLocal(v));
      }
      traces(film.gain.value, (i, u, p, w) => {
        const s = i % 2 ? 1 : -1,
          a = u * (4.8 + 0.09 * (i % 3)),
          d = 1 + 0.07 * (i % 3);
        (p.copy(tips[i % 2]),
          (p.x += s * d * (1.38 * sin(a) + 0.52 * u)),
          (p.y -= d * 1.54 * (1 - cos(a)) - 0.47 * u * u),
          (p.z -= 4.52 * u + 0.117 * i),
          w.set(s * sin(a), cos(a), 0.14).multiplyScalar(i % 3 === 1 ? 0.323 : 0.071));
      });
    }
    pupil.visible = cast || rush2;
    for (const e of eyeGlow) e.material.opacity = rush2 ? 0.48 : 0.31 + 0.69 * (1 - smooth(0, 0.16, abs(t - 0.135)));
    const early = t - 0.16,
      windup = t - 1.616;
    (foliage2(
      t < 1.42 ? early : windup,
      cast ? (t < 1.42 ? 1 - smooth(0.52, 0.94, early) : 1 - smooth(0.59, 0.89, windup)) : 0,
    ),
      updraft(max(0.31 * charge, power * 0.63), (i, u, p, w) => {
        const s = i % 2 ? 1 : -1,
          j = floor(i / 2),
          bend = sin(PI * u);
        (p.set(
          s * (7.47 - 14.53 * u),
          0.41 + 4.98 * (1 - bend) + 0.256 * j + 0.074 * sin(12 * u + i + clock2 * 5),
          -1.39 - j * 0.65 - 0.389 * u,
        ),
          w.set(0.049 * s, 0.084 + j * 0.046, 0.02));
      }),
      (dash.visible = power > 2e-3),
      (whirl.visible = charge > 1e-3));
    const spread = smooth(0.437, 0.74, t) * (1 - smooth(1.365, 1.812, t));
    if (
      (whirl.visible &&
        cloud(charge * (0.843 - 0.457 * spread), (i, u, p, w) => {
          const angle2 = i * 2.404 + u * (2.11 + (i % 4) * 0.67) + t * (2.13 + (i % 5) * 0.31),
            r = 2.42 + (i % 7) * 0.521 + u * 0.46 + 3.05 * spread;
          (p.set(cos(angle2) * r, 2.136 + 1.136 * spread + sin(angle2) * r, -0.9 - (i % 3) - u * 2.5 - 1.9 * spread),
            w.set(cos(angle2), sin(angle2), 0.03).multiplyScalar(i % 5 === 0 ? 0.056 : 0.408));
        }),
      !dash.visible)
    )
      return;
    const pressure2 = striking(c);
    let tip = 4.29;
    pressure2
      ? (car2.worldToLocal(contact2.copy(pressurePoint(c))), (tip = max(1.22, contact2.z - 0.025)))
      : ((tip = min(4.698, max(3.12, models[opponentOf(c).id].root.position.distanceTo(car2.position) * 0.468))),
        contact2.set(0, 1.311, tip));
    const running = clock2 * 12;
    (sweep(power * (pressure2 ? 0.61 : 0.69), (i, u, p, w) => {
      const a = i * 2.3999 + running * (0.6 + 0.028 * (i % 7)) + u * (4.06 + 0.42 * (i % 7)),
        radius = (0.1 + 1.033 * pow(u, 0.69)) * (1.5 + 0.196 * (i % 5)) * (1 + 0.076 * sin(9 * u + i + running)),
        bend = 1 - smooth(0, 0.53, u),
        x = cos(a) * radius + contact2.x * bend;
      (p.set(
        x,
        max(0.068, 1.33 + 0.73 * radius * sin(a) + (contact2.y - 1.33) * bend + u * 0.83),
        tip - u * (tip + 3.6 + 0.796 * (i % 5)),
      ),
        w.set(cos(a), sin(a), 0.19).multiplyScalar([0.067, 0.248, 0.343, 0.176, 0.088][i % 5]));
    }),
      streaks(power * 0.93, (i, u, p, w) => {
        const s = i % 2 ? 1 : -1,
          k = floor(i / 2),
          f = (clock2 * 2.15 + k * 0.384) % 1;
        (p.set(
          s * (0.49 + u * (2.22 + k * 0.174) + 0.35 * sin(f * TAU + u * 6)),
          0.91 + u * (0.35 + (k % 4) * 0.524) + 0.47 * f,
          -1.49 - u * (4.6 + k * 0.547) - f * 1.2,
        ),
          w.set(0.02, 0.031 + (k % 3) * 0.059, 0));
      }),
      arcs(power * 0.73, (i, u, p, w) => {
        const f = (clock2 * 1.99 + floor(i / 3) / 3) % 1,
          a = (i % 3) * 2.094 + u * 2.54 + running * 0.711,
          r = 1.584 + f * 1.392;
        (p.set(r * cos(a), 1.41 + 0.751 * r * sin(a), 2.217 - 9.928 * f + 0.34 * u),
          w.set(cos(a), sin(a), 0.014).multiplyScalar((0.03 + 0.084 * (i % 3)) * (1 - f)));
      }));
  }
  const target = V();
  function cameraCue(t, c, goal2, watch2, ratio) {
    const frames = windMotion.camera,
      f = clamp(t * 60, 0, frames.length - 1),
      i = floor(f),
      a = frames[i],
      b = frames[min(i + 1, frames.length - 1)],
      u = windMotion.cuts.includes(i + 2) ? 0 : f - i,
      v = target;
    function eye(out, j) {
      out.fromArray(a, j).lerp(v.fromArray(b, j), u).applyAxisAngle(up, c.a).add(c.p);
    }
    (eye(goal2, 0), eye(watch2, 3));
    const gap = c.p.distanceTo(opponentOf(c).p),
      x = goal2.x - c.p.x,
      z = goal2.z - c.p.z,
      bearing = angle(atan2(x, z) - c.a),
      radius = hypot(x, z),
      near = cos(bearing) > 0.32 && gap < radius + 4.57,
      safe = near ? min(radius, max(8.79, gap - 4.45)) : radius,
      limit = near ? Math.asin(clamp(3.61 / max(4.14, gap))) * (1 - smooth(12, 14.1, gap)) : 0,
      sign = i < 32 ? -1 : 1,
      rot = c.a + (limit ? sign : bearing < 0 ? -1 : 1) * max(limit, abs(bearing));
    ((goal2.x = c.p.x + safe * sin(rot)), (goal2.z = c.p.z + safe * cos(rot)));
    const lens2 = mix(a[6], b[6], u),
      wideShot = i >= 46 && i < 82,
      bank = i >= 82 && i < 106,
      margin = wideShot ? 1.31 : bank ? 2.1 * (1 - smooth(96, 106, f)) : 0;
    return (
      (wideShot || bank) && (watch2.y += wideShot ? 0.057 : 0.045 * (1 - smooth(96, 106, f))),
      clamp(
        (360 / PI) * Math.atan((18 * radius) / (lens2 * max(0.01, safe) * clamp(ratio, 0.96, 1.778))) + 2.6 + margin,
        18,
        87.5,
      )
    );
  }
  return {
    load,
    bind,
    update: update2,
    cameraCue,
    root,
    light: light2,
    clear,
    wake,
    strength: () => max(0.89 * swell, 0.67 * after),
  };
}
const windFX = windRig();
function prepareWind() {
  (windFX.clear(),
    twinWind?.clear(),
    sameVehicle() && spec[0].vehicle === 2 && !twinWind && ((twinWind = windRig()), twinWind.bind()));
}
function windLight() {
  (twinWind && twinWind.strength() > windFX.strength() ? twinWind : windFX).light();
}
const ENERGY = Object.freeze({
    ultimate: 14,
    enhanced: 16,
    pull: 0.48,
    brake: 0.36,
    turn: 0.55,
    counter: 1.62,
    tap: 0.095,
    idle: 0.055,
    throttle: 0.42,
    cruise: 0.26,
    rev: 0.96,
    drift: 0.64,
  }),
  BLADE_MAX = 2400,
  RESONANCE = 1e3,
  bladeRate = (c) => max(c.rpm, 0.96 * c.waveLevel),
  revs = (c) => Math.round(bladeRate(c) * BLADE_MAX),
  motorPower = (c) => (c.cell > 0 ? 0.76 + 0.24 * smooth(0, 15, c.cell) : 0),
  chargedSkill = (c) => c.en >= 100 && c.cell >= ENERGY.ultimate,
  gasPower = (c) =>
    c.falling || c.dead
      ? 0
      : smooth(RESONANCE, BLADE_MAX, revs(c)) * (0.38 + 0.62 * motorPower(c)) * (1 + 0.38 * c.waveLevel);
function spend(c, amount, strict = !1) {
  if (strict && c.cell + 1e-8 < amount) return !1;
  const prev = c.cell;
  return (
    (c.cell = max(0, c.cell - amount)),
    c.cell < 1e-8 && ((c.cell = 0), (c.waveLatch = !1), (c.waveOn = !1), (c.waveTime = 0)),
    !c.id &&
      prev > 15 &&
      c.cell <= 15 &&
      !demo &&
      (sound.note(594, 348, 0.26, 0.12, "triangle"), sound.note(594, 348, 0.31, 0.1, "triangle", 0.32)),
    !0
  );
}
function runningCost(c, act, dt) {
  if (c.ult || c.falling) return;
  const cost =
    ENERGY.idle +
    ENERGY.cruise * clamp(c.speed / 22) +
    ENERGY.throttle * abs(act.acc || 0) +
    (c.skid ? ENERGY.drift : 0) +
    ENERGY.rev * c.hold +
    (c.boost && !c.drive ? 0.58 : 0) +
    (c.surge ? DRIVE.surgeCost : 0) +
    (c.waveOn ? DRIVE.waveCost : 0);
  spend(c, cost * dt);
}
function bladeFace(c, zone) {
  return zone === "blade" || (vehicleId(c) === 1 && zone === "guard");
}
function meetBlades(e, a, b, relative) {
  if (
    demo ||
    A.ult ||
    B.ult ||
    a.slip ||
    b.slip ||
    e.airborne ||
    relative < 7 ||
    !bladeFace(A, e.u) ||
    !bladeFace(B, e.v) ||
    min(a.aim, b.aim) < 0.78 ||
    min(a.advance, b.advance) < 2.8 ||
    min(a.forward, b.forward) < 2.8
  )
    return !1;
  for (const [c, s, o] of [
    [A, a, b],
    [B, b, a],
  ]) {
    if (!c.cell || c.stun || c.air || c.pivotLeft || c.rim || !s.spin) continue;
    const center = smooth(0.78, 0.985, s.aim),
      drive2 = smooth(2.8, 15, s.advance),
      leverage = clamp((2 * s.advance) / (s.advance + o.advance), 0.35, 1.15);
    ((s.brace = clamp(center * drive2 * leverage * (0.26 + 0.74 * min(1, s.spin)))),
      s.brace > 0.015 ? c.meets++ : (s.brace = 0));
  }
  return !!(a.brace || b.brace);
}
function coast(c) {
  ((c.hold = c.tapBuffer = c.returnTime = c.driftTime = c.boost = 0),
    (c.skid = !1),
    (c.rpm *= Math.exp(-DT * 4)),
    (c.turn *= Math.exp(-DT * 6)),
    (c.a += c.omega * DT),
    (c.omega *= Math.exp(-DT * 4)),
    c.v.multiplyScalar(Math.exp(-DT * 1.9)),
    c.v.lengthSq() < 0.16 && c.v.set(0, 0, 0),
    (c.stalled = c.v.lengthSq() || c.air ? 0 : c.stalled + DT));
}
function energyResult() {
  if (demo || exchange || cin) return !1;
  const empty = (c) => !c.cell && c.stalled >= 0.72 && !c.falling,
    a = empty(A),
    b = empty(B);
  return (!a && !b) ||
    (mode === "ring" && (!a || !b || clinch || peril || cars.some((c) => c.air || c.vault || c.rim || c.v.lengthSq())))
    ? !1
    : (settle(a && b ? -1 : a ? 1 : 0, a && b ? "双方能源耗尽" : "能源耗尽 · 停驶"), !0);
}
function slipGuard(c, dir, opponent, relative) {
  if (
    !c.skid ||
    c.driftTime > 0.36 ||
    c.stun ||
    c.ult ||
    c.drive ||
    opponent.ult ||
    relative < 7 ||
    c.speed < 5 ||
    !c.cell
  )
    return 0;
  const yaw = c.turn,
    slip = c.v.dot(side(c.a)),
    tangent = V(dir.z, 0, -dir.x),
    slide = c.v.dot(tangent);
  return abs(yaw) < 0.27 || abs(slip) < 0.95 || abs(slide) < 1.05
    ? 0
    : (0.45 + 0.55 * clamp(abs(slip) / 4)) * clamp(abs(slide) / 3);
}
const RIM_TIME = 0.24,
  rimScale = () => (mode === "practice" ? 0.15 : [0.18, 0.21, 0.24][config.level]);
function combatRate(rate) {
  if (A.rim?.phase === "keys") return min(rate, rimScale());
  if (A.rim?.phase === "turn" && !config.short) return min(rate, 0.7);
  if (mode === "practice" && !cin && !exchange && !peril && !A.landings && !B.landings) {
    if (drill === "slip" && B.speed > 10) return min(rate, 0.29);
    if (drill === "air" && A.p.distanceToSquared(B.p) < 256) return min(rate, 0.45);
  }
  return clinch > 0 && !config.short && !cin ? min(rate, drill === "air" ? 0.3 : 0.64) : rate;
}
function offerRim(c, o) {
  if (
    c.vault ||
    !openArena() ||
    demo ||
    cin ||
    peril ||
    exchange ||
    c.rim ||
    c.rimCD ||
    c.ult ||
    o.ult ||
    c.falling ||
    o.falling ||
    c.hp <= 0 ||
    c.cell < ENERGY.brake ||
    (c.id && mode === "practice" && training !== 2)
  )
    return;
  const dist = c.p.length(),
    gap = R + 1.13 - dist;
  if (gap <= 0 || gap > 4.1) return;
  const n = c.p.clone().normalize(),
    out = c.v.dot(n);
  if (out < 7.2 || gap > out * 0.237) return;
  const tangent = V(n.z, 0, -n.x),
    across = c.v.dot(tangent),
    aim = o.p.clone().sub(c.p),
    diff = angle(atan2(aim.x, aim.z) - c.a),
    sign =
      abs(abs(diff) - PI) < 0.06 || abs(diff) < 0.18 ? (abs(across) > 0.5 ? Math.sign(across) : 1) : Math.sign(diff),
    s = (c.rim = {
      phase: "keys",
      n,
      tangent,
      sign,
      out,
      across,
      t: 0,
      step: 0,
      last: -1,
      start: c.p.clone(),
      distance: max(0, min(gap - 0.08, out * RIM_TIME * 0.82, gap - 0.66)),
      seq: ["KeyS", sign > 0 ? "KeyA" : "KeyD", "KeyJ"],
      miss: "",
    });
  if (
    ((c.hold = c.tapBuffer = c.driftTime = c.faceTime = c.returnTime = c.drive = c.boost = 0),
    (c.skid = !1),
    breakPivot(c),
    c.rimChances++,
    c.id)
  ) {
    const roll = decision(),
      rate = [0.13, 0.35, 0.58][config.level];
    ((s.aiCount = roll < rate ? 3 : roll < rate + 0.17 ? 1 : 0), (s.first = 0.047 + decision() * 0.044));
  } else ((callTime = 0), sound.note(271, 735, 0.32, 0.16, "triangle"));
}
function rimKey(c, code) {
  const s = c.rim;
  return !s || !["KeyS", "KeyA", "KeyD", "KeyJ", "KeyL", "KeyQ", "Space", "KeyE", "ShiftLeft"].includes(code)
    ? !1
    : s.phase !== "keys" || s.miss || s.step === 3
      ? !0
      : s.t - s.last < 9e-3 || code !== s.seq[s.step]
        ? ((s.miss = "按键失误"), c.id || sound.note(205, 84, 0.24, 0.14), !0)
        : spend(c, [ENERGY.brake, ENERGY.turn, ENERGY.counter][s.step], !0)
          ? (s.step++,
            (s.last = s.t),
            s.step === 1 && sound.sample("slide", 0.46, 1.04),
            c.id || sound.note(381 + s.step * 128, 526 + s.step * 217, 0.17, 0.095, "triangle"),
            !0)
          : ((s.miss = "能源不足"), !0);
}
function releaseRim(c) {
  ((c.rim = null), (c.rimCD = 2.25), (c.brake = c.turn = c.omega = c.tapBuffer = c.hold = 0));
}
function tickRim(c, o) {
  const s = c.rim;
  if (((s.t += DT), s.phase === "keys")) {
    c.id && s.step < s.aiCount && s.t >= s.first + 0.047 * s.step && rimKey(c, s.seq[s.step]);
    const u = clamp(s.t / RIM_TIME),
      grip = s.step > 0,
      drift2 = s.across * 0.13 * u;
    grip && s.brakeAt === void 0 && (s.brakeAt = u);
    const braking = grip ? 0.22 * (u - s.brakeAt) ** 2 : 0,
      carRadius = min(R + 1.055, s.start.length() + s.distance * (u - braking));
    if (
      (c.p.copy(s.start).addScaledVector(s.tangent, drift2).normalize().multiplyScalar(carRadius),
      c.v
        .copy(c.p)
        .sub(c.prev)
        .multiplyScalar(1 / DT),
      (c.brake = grip ? 0.74 : 0.06),
      (c.turn = s.step > 1 ? s.sign : 0.08 * s.sign),
      (c.omega *= 0.94),
      u >= 1)
    )
      if (s.step === 3 && !s.miss) {
        ((s.phase = "turn"), (s.t = 0), (s.origin = c.p.clone()), (s.yaw = c.a));
        const tangent = V(s.n.z, 0, -s.n.x);
        ((s.sweep = (abs(s.across) > 2 ? Math.sign(s.across) : s.sign) * clamp(1.66 + 0.08 * abs(s.across), 1.66, 3.2)),
          (s.end = c.p
            .clone()
            .addScaledVector(tangent, s.sweep)
            .normalize()
            .multiplyScalar(R - 1.18)));
        const to = o.p.clone().addScaledVector(o.v, 0.14).sub(s.end).normalize(),
          inward = s.n.clone().negate(),
          lateral = clamp(to.dot(tangent), -0.76, 0.76),
          f = inward.multiplyScalar(sqrt(1 - lateral * lateral)).addScaledVector(tangent, lateral);
        ((s.angle = angle(atan2(f.x, f.z) - s.yaw)),
          abs(s.angle) > 2.74 && Math.sign(s.angle) !== s.sign && (s.angle += s.sign * TAU),
          (c.air = null),
          (c.stun = 0),
          (c.omega = 0),
          sound.sample("skid", 0.36, 1.08));
      } else
        grip && !s.miss && s.out < 29.5 && s.brakeAt < 0.81
          ? (c.v
              .copy(s.n)
              .multiplyScalar(-1.85)
              .addScaledVector(s.tangent, s.across * 0.19),
            (c.stun = 0.19),
            c.brakeSaves++,
            releaseRim(c),
            say(c.id ? "对手极限刹停" : "极限刹停", 0.75))
          : (c.v
              .copy(s.n)
              .multiplyScalar(s.out * 0.88)
              .addScaledVector(s.tangent, s.across * 0.71),
            (c.stun = max(c.stun, 0.25)),
            releaseRim(c),
            driverHint(c, s.miss || "错过回转", 0.52));
  } else {
    const u = clamp(s.t / 0.36),
      k = ease(u),
      bow = sin(PI * u),
      radius = mix(s.origin.length(), s.end.length(), u * u) + 0.22 * bow;
    (c.p
      .lerpVectors(s.origin, s.end, k)
      .normalize()
      .multiplyScalar(min(R + 0.93, radius)),
      c.v
        .copy(c.p)
        .sub(c.prev)
        .multiplyScalar(1 / DT),
      (c.a = s.yaw + s.angle * k + s.sign * bow * 1.24 * (1 - smooth(0.3, 1.96, abs(s.angle)))),
      (c.turn = s.sign * bow),
      (c.brake = 0.55 * (1 - u)),
      (c.rpm = mix(0.48, 1, k)),
      u >= 1 &&
        (releaseRim(c),
        c.v.copy(front(c.a)).multiplyScalar(min(23, s.out * 0.84)),
        rush(c, 1, !0),
        (c.riposte = 0.61),
        c.rimWins++,
        (c.lockout = 0.63),
        wave(c.p.clone().setY(0.062), c.s.hot, 3.9, 0.45),
        sound.sample("flyby", 0.45, 1.08),
        say(c.id ? "对手贴边反击" : "贴边反击", 0.68)));
  }
  ((c.speed = c.v.length()), (c.wheel += DT * c.v.dot(front(c.a))));
}
let rimPracticeSide = 1;
function setupDriveDrill() {
  drill === "turn"
    ? (A.p.set(0, 0, R - 14.6),
      B.p.set(rimPracticeSide * 1.54, 0, R - 22.5),
      (rimPracticeSide = -rimPracticeSide),
      (A.a = A.pa = B.a = B.pa = 0),
      (A.v.z = 10.5),
      rush(A, 0.83),
      say("沿台边急刹　·　等按键提示", 0.61))
    : drill === "reserve"
      ? ((A.cell = 3),
        (A.en = 0),
        A.p.set(B.s.bodyZ, 0, -12.1),
        B.p.set(0, 0, 0),
        (B.a = B.pa = PI / 2),
        say("仅剩 3%　·　按住 J 蓄满后松开", 2.5))
      : drill === "air"
        ? ((A.p.z = -11.5),
          (B.p.z = 14.5),
          (B.v.z = -11),
          (B.rpm = 0.74),
          say(typeof touch < "u" && touch ? "前推摇杆 + 气刃　·　正面迎击" : "点 U，按住 W　·　正面迎击", 2.6))
        : ((A.a = A.pa = PI / 2),
          A.p.set(-5.1, 0, 3.5),
          (A.v.x = 12),
          (B.a = B.pa = 0),
          B.p.set(-2.9, 0, -12),
          rush(B, 0.62),
          say("撞前按住 Shift + A　·　横向卸力", 1.38));
  for (const c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p), (c.steerHold = 1.22));
}
let exchange = null,
  peril = null,
  drill = "";
const useBreakApart = () => config.breakApart && drill !== "rescue",
  drillKeys = {
    KeyG: "clash",
    Digit1: "brace",
    KeyP: "handling",
    KeyI: "jump",
    KeyT: "turn",
    KeyZ: "reserve",
    KeyX: "air",
    KeyM: "slip",
    KeyV: "attack",
    KeyN: "defend",
    KeyB: "rescue",
    KeyY: "rollAttack",
    KeyO: "rollSave",
  },
  replayDrill = () => Object.keys(drillKeys).find((code) => drillKeys[code] === drill),
  timing = {
    brace: { duration: 0.8, start: 0.43, end: 0.69 },
    duel: { duration: 2.05, start: 1.46, end: 1.79 },
    side: { duration: 1.04, start: 0.44, end: 0.77 },
    tip: { duration: 0.96, start: 0.45, end: 0.77 },
  },
  inBeat = (s) => s.t >= s.start && s.t <= s.end;
function newBeat(kind, canAI) {
  const beat = { kind, t: 0, ...timing[kind], tried: [!1, !1], good: [!1, !1] };
  return (
    (beat.aiAt =
      canAI && decision() < [0.12, 0.32, 0.55][config.level]
        ? mix(beat.start + 0.025, beat.end - 0.025, decision())
        : 1 / 0),
    beat
  );
}
function tryPull(s, id) {
  if (!(s.tried[id] || (s.kind === "side" && s.striker === id) || (s.kind === "tip" && s.car.id !== id)))
    if (((s.tried[id] = !0), (s.good[id] = inBeat(s) && spend(cars[id], ENERGY.pull, !0)), s.good[id])) {
      const c = cars[id];
      (wave(c.p.clone().setY(0.34), 9043966, 3.5, 0.31),
        sound.note(480, 1450, 0.24, 0.19, "triangle"),
        s.kind === "tip" && saveTilt(s));
    } else
      id ||
        ((s.miss = inBeat(s) ? "能源不足" : s.t < s.start ? "回拉过早" : "回拉过晚"),
        sound.note(166, 71, 0.18, 0.13, "sine"));
}
const pressGapMs = 72;
function addPressure(s, id, spaced = !1) {
  const now = max(s.pressTime, s.t);
  return (!spaced && now - s.lastPress[id] < pressGapMs / 1e3) || !spend(cars[id], ENERGY.tap, !0)
    ? !1
    : ((s.lastPress[id] = now),
      (s.last[id] = s.t),
      s.taps[id]++,
      id || sound.note(365 + min(10, s.taps[id]) * 24, 205, 0.071, 0.064, "triangle"),
      !0);
}
function contestInput(code, id = 0) {
  const self = cars[id];
  if (self.rim && rimKey(self, code)) return !0;
  const s = peril || exchange;
  return s
    ? (code === "KeyL"
        ? tryPull(s, id)
        : (s.kind === "duel" || s.kind === "brace") && (code === "KeyJ" || code === "Space") && addPressure(s, id),
      ["KeyL", "KeyJ", "KeyQ", "Space"].includes(code))
    : !1;
}
function sideEntry(c, other, normal, zone, rel) {
  if (zone === "body" || c.stun || other.stun || rel < 6) return !1;
  const face = front(c.a).dot(normal),
    flank = abs(front(other.a).dot(normal)),
    speed = c.v.dot(normal);
  return face > 0.51 && flank < 0.61 && speed > 5.6 && (c.drive > 0 || c.skid || c.boost > 0 || speed > 10.5);
}
function braceEntry(e, a, b) {
  const striker = A.ult ? 0 : 1,
    c = cars[1 - striker],
    defence = striker ? a : b;
  return demo ||
    e.airborne ||
    !bladeFace(A, e.u) ||
    !bladeFace(B, e.v) ||
    min(a.aim, b.aim) < 0.82 ||
    !c.cell ||
    c.rim ||
    c.air ||
    c.stun ||
    c.skid ||
    c.pivotLeft ||
    c.returnTime ||
    c.falling ||
    min(defence.advance, defence.forward) < 2.8
    ? null
    : { striker, powered: !!(c.waveOn && c.waveLevel >= 0.93) };
}
function braceQuality(s) {
  const i = s.striker,
    j = 1 - i;
  return clamp(
    0.2 +
      0.1 * clamp(s.entrySpeed / 15) +
      0.095 * (s.taps[j] - s.taps[i]) +
      0.36 * Number(s.good[j]) -
      0.19 * Number(s.good[i]),
  );
}
function frontalForce(s) {
  return s.kind === "brace"
    ? (s.striker ? -1 : 1) * (0.85 - 0.69 * braceQuality(s))
    : clamp(pressure(s) / 6 + s.bias, -1, 1);
}
function lockCars(e, a, b, relative, dual, intercept = null) {
  const frontal = dual || !!intercept;
  let striker = intercept?.striker ?? -1;
  if (!frontal)
    if (sideEntry(A, B, e.n, e.u, relative)) striker = 0;
    else if (sideEntry(B, A, e.n.clone().negate(), e.v, relative)) striker = 1;
    else return !1;
  const s = (exchange = {
    ...newBeat(
      dual ? "duel" : intercept ? "brace" : "side",
      frontal || (striker === 0 && (mode !== "practice" || training === 2)),
    ),
    entrySpeed: intercept ? (striker ? a : b).advance : 0,
    powered: !!intercept?.powered,
    bias: dual ? 0.1 * (Number(A.enhanced) - Number(B.enhanced)) : 0,
    e,
    a,
    b,
    relative,
    striker,
    taps: [0, 0],
    last: [-1, -1],
    pressTime: 0,
    lastPress: [-1, -1],
    aiTap: 0.24 + 0.06 * decision(),
    pushed: 0,
    held: 0,
    nextSpark: 0,
    nextSound: 0,
    nextWave: 0.27,
    swing: 0,
    tangent: V(e.n.z, 0, -e.n.x),
    velocity: cars.map((c) => c.v.clone()),
  });
  if (
    ((e.pen = 0),
    frontal && (s.pushed = frontalForce(s)),
    (s.slide = frontal
      ? 0
      : clamp(s.velocity[striker].dot(s.tangent) * 0.12 + s.velocity[1 - striker].dot(s.tangent) * 0.21, -2.5, 2.5)),
    !frontal && abs(s.slide) < 0.72 && (s.slide = (s.slide < 0 ? -1 : 1) * 0.88),
    (s.view = s.tangent.clone()),
    (frontal || s.view.dot(camera.position.clone().sub(e.point)) < 0) && s.view.negate(),
    !frontal)
  ) {
    const victim = cars[1 - striker],
      zone = striker ? e.u : e.v,
      offset = zone === "blade" ? victim.s.hub : zone === "guard" ? victim.s.guardZ : victim.s.bodyZ;
    s.pivot = front(victim.a).multiplyScalar(offset);
    const across = s.velocity[striker]
      .clone()
      .sub(s.velocity[1 - striker])
      .dot(s.tangent);
    s.arc =
      (abs(across) > 1 ? Math.sign(across) : Math.sign(front(victim.a).dot(s.tangent))) * (striker ? 1 : -1) * 0.245;
  }
  for (const c of cars)
    (c.prev.copy(c.p),
      (c.pa = c.a),
      c.v.set(0, 0, 0),
      (c.speed = c.omega = c.drive = c.hold = c.tapBuffer = c.driftTime = 0),
      (c.skid = !1),
      (c.rpm = frontal || c.id === striker ? 1 : 0.55),
      (c.air = null),
      (c.boost = frontal || c.id === striker ? 0.12 : 0));
  return (
    (overlap = !0),
    collisionPoint.copy(e.point),
    (hitGlow = 0.54),
    shakeDir.copy(e.n),
    (stop = 0.036),
    (callTime = 0),
    (impactFX = null),
    burst(e.point, frontal ? 104 : 48, 16762462, 0.85, e.n),
    wave(e.point.clone().setY(0.055), 16764533, frontal ? 5 : 2.6, 0.43),
    sound.punch(frontal ? 0.95 : 0.62, 0),
    !0
  );
}
function pressure(s) {
  return s.taps[0] - s.taps[1] + 2 * (Number(s.good[0]) - Number(s.good[1]));
}
function canShift(c, delta) {
  const r = openArena() ? R + 1.08 : wallRadius(c),
    future = c.p.clone().add(delta).lengthSq();
  return future <= r * r || future < c.p.lengthSq();
}
function slideAlong(s) {
  const c = cars[s.striker],
    victim = cars[1 - s.striker],
    wanted = s.arc * smooth(0, s.duration, s.t),
    da = wanted - s.swing,
    pivot = victim.p.clone().add(s.pivot),
    zone = s.striker ? s.e.v : s.e.u,
    arm = front(c.a).multiplyScalar(zone === "blade" ? c.s.hub : c.s.guardZ),
    offset = c.p.clone().add(arm).sub(pivot),
    movement = offset.clone().applyAxisAngle(up, da).sub(offset);
  canShift(c, movement) &&
    (c.p.add(movement),
    s.e.n.applyAxisAngle(up, da),
    s.e.point.sub(pivot).applyAxisAngle(up, da).add(pivot),
    (s.swing = wanted));
}
function tickExchange(s) {
  s.t += DT;
  const brace = s.kind === "brace",
    duel = brace || s.kind === "duel",
    p = s.e.point,
    n = s.e.n;
  (s.t >= s.aiAt && !s.tried[1] && tryPull(s, 1),
    duel &&
      s.t >= s.aiTap &&
      (addPressure(s, 1), (s.aiTap += [0.316, 0.226, 0.17][config.level] * (0.88 + 0.24 * decision()))),
    !duel &&
      (s.striker === 1 || A.seat || pad(s.striker).keys.has("KeyJ")) &&
      (s.held = min(1, s.held + DT / s.duration)));
  for (const c of cars) {
    const load = duel ? 1.14 : c.id === s.striker ? 0.56 + 0.95 * s.held : 0.48;
    (spend(c, DT * load), (c.rpm = min(c.rpm, motorPower(c))));
  }
  const difference = duel
    ? frontalForce(s)
    : (s.striker ? -1 : 1) * (s.good[1 - s.striker] ? -0.72 : 0.61 + s.held * 0.36);
  s.pushed = mix(s.pushed, difference, DT * 12);
  const delta = n
    .clone()
    .multiplyScalar(DT * (s.pushed * 2.45 + sin(s.t * 25) * 0.67))
    .addScaledVector(s.tangent, DT * s.slide * (1 - (0.72 * s.t) / s.duration));
  (!canShift(A, delta) || !canShift(B, delta)) && delta.set(0, 0, 0);
  for (const c of cars)
    (c.prev.copy(c.p),
      (c.pa = c.a),
      c.p.add(delta),
      (c.speed = delta.length() / DT),
      (c.wheel += DT * (duel || s.striker === c.id ? 13.2 + 3 * sin(36 * s.t) : 2.8)),
      (c.hit = 0.085 + 0.067 * sin(s.t * 55 + c.id * PI)),
      (c.brake = 0.13 * sin(s.t * 25 + c.id * PI)),
      (c.reload = max(0, c.reload - DT)),
      (c.lockout = max(0, c.lockout - DT)));
  (p.add(delta),
    duel || slideAlong(s),
    collisionPoint.copy(p),
    s.t >= s.nextSpark &&
      ((s.nextSpark += 0.036),
      burst(p, duel ? 10 : 7, 16760632, duel ? 0.84 : 0.7, n),
      hotSpot.position.copy(p),
      (hotSpot.intensity = duel ? 16 + 6 * sin(s.t * 54) : 11)),
    s.t >= s.nextSound &&
      ((s.nextSound += 0.25),
      sound.note(935 + abs(s.pushed) * 330, 367, 0.43, 0.038, "noise"),
      sound.note(135, 62, 0.37, 0.055, "triangle")),
    duel &&
      s.t >= s.nextWave &&
      ((s.nextWave += 0.39), wave(p.clone().setY(0.055), s.pushed < 0 ? B.s.hot : A.s.hot, 2.96, 0.34)));
  const sustained = brace ? cars[1 - s.striker].cell : A.cell && B.cell;
  if (!(sustained && s.t + 1e-7 < s.duration && (duel || !s.good[1 - s.striker]))) {
    ((exchange = null), A.seat || keys.delete("KeyJ"));
    for (const c of cars)
      (c.v.copy(s.velocity[c.id]),
        (c.boost = 0),
        (c.brake = 0),
        (c.reload = max(c.reload, 0.24)),
        (c.lockout = max(c.lockout, 0.24)));
    if (brace) {
      const resisted = sustained && braceQuality(s) >= 0.55;
      ((s.advantage = (s.striker ? -1 : 1) * 65),
        (s.label = s.striker ? (resisted ? "硬扛卸力" : "正面受压") : resisted ? "对手卸力成功" : "绝招压制"));
    } else if (duel) {
      const lead = pressure(s);
      ((s.advantage = lead === 0 ? 0 : Math.sign(lead) * (12 + min(6, abs(lead)) * 4.6)),
        (s.relative = 43),
        (s.label = lead === 0 ? "势均力敌" : lead > 0 ? (s.good[0] ? "回拉破势" : "对拼压胜") : "对拼失利"));
    } else {
      const reverse = s.good[1 - s.striker];
      ((s.advantage = (s.striker ? -1 : 1) * (reverse ? -20 : 12 + 14 * s.held)),
        (s.relative = reverse ? 10 : 14 + 7 * s.held),
        (s.label = reverse
          ? s.striker
            ? "回拉脱身"
            : "对手脱身"
          : s.striker
            ? "遭遇侧咬"
            : s.held > 0.6
              ? "侧咬重击"
              : "侧咬推开"));
    }
    (!brace &&
      (!A.cell || !B.cell) &&
      ((s.advantage = !A.cell && !B.cell ? 0 : A.cell ? 27 : -27),
      (s.label = !A.cell && !B.cell ? "双方动力中断" : A.cell ? "对手动力中断" : "动力中断")),
      clash(s));
  }
}
function pullDrive(c, o) {
  const { edges: edges2 } = pad(c.id);
  if (!(c.id || demo || cin || c.stun || c.ult || c.drive || c.falling)) {
    if (edges2.has("KeyL") && !c.pullCD && !c.reload) {
      if (!spend(c, ENERGY.pull, !0)) return;
      ((c.pullCD = 2.6),
        (c.returnTime = 0.63),
        (c.hold = c.tapBuffer = 0),
        (c.skid = !1),
        (c.driftTime = 0),
        c.v.multiplyScalar(0.13).addScaledVector(front(c.a), -13),
        (c.faceTime = 0.59),
        sound.sample("slide", 0.29, 1.22),
        driverHint(c, "回拉　·　接 J 反冲", 0.57));
    }
    if (c.returnTime && c.returnTime <= 0.49 && (edges2.has("KeyJ") || c.tapBuffer > 0)) {
      {
        const to = o.p.clone().sub(c.p);
        c.a += clamp(angle(atan2(to.x, to.z) - c.a), -0.45, 0.45);
      }
      if (((c.returnTime = 0), !rush(c, 0.93))) return;
      (wave(c.p.clone().setY(0.18), 8452095, 3.2, 0.32), driverHint(c, "回身反冲", 0.55));
    }
  }
}
function updateBalance(c, dt) {
  c.unsettled = max(0, c.unsettled - dt);
  const slip = abs(c.v.dot(side(c.a))),
    corner = abs(c.turn) * smooth(5, 22, c.speed),
    target = 100 - clamp(2.45 * slip + 18 * corner + (c.skid ? 21 : 0) + 5 * abs(c.omega), 0, 79);
  c.balance > target
    ? (c.balance = mix(c.balance, target, 1 - Math.exp(-dt * 7)))
    : !c.unsettled &&
      !c.air &&
      !c.stun &&
      !c.skid &&
      (c.balance = min(target, c.balance + dt * (corner > 0.42 ? 11 : 23)));
}
function lateralImpact(e, a, b, relative) {
  if (demo || relative < 5 || (A.ult && B.ult)) return null;
  const normalSpeed = max(0, relative),
    directness = clamp(normalSpeed / max(0.01, A.v.distanceTo(B.v)));
  let best = null;
  for (const c of cars) {
    const hitter = cars[1 - c.id],
      own = c.id ? b : a,
      attack = c.id ? a : b;
    if ((c.id ? e.u : e.v) === "body" || attack.aim < 0.5) continue;
    const n = c.id ? e.n : e.n.clone().negate(),
      entry = hitter.v.dot(n);
    if (entry < 5) continue;
    const lateral = side(c.a).dot(n),
      flank = abs(lateral);
    if (flank < 0.36) continue;
    const load =
        min(normalSpeed, entry * 1.35, 38) *
        flank *
        flank *
        (0.68 + 0.32 * attack.aim) *
        (0.8 + 0.2 * directness) *
        (1 - 0.45 * (own.slip || 0)),
      limit = 17 + 0.1 * c.balance;
    (best && best.load >= load) ||
      (best = {
        car: c,
        closing: normalSpeed,
        load,
        limit,
        balance: c.balance,
        degrees: Math.round((atan2(flank, abs(front(c.a).dot(n))) * 180) / PI),
        axis: front(c.a).multiplyScalar(-Math.sign(lateral)),
        dir: n.clone(),
        critical: mode !== "ring" && flank >= 0.7 && load >= limit,
      });
  }
  return best;
}
function drainBalance(hit, escaped) {
  if (!hit) return;
  const c = hit.car,
    loss = hit.critical ? c.balance : clamp(hit.load * 1.9, 0, 54) * (escaped ? 0.18 : 1);
  ((c.balance = max(0, c.balance - loss)), (c.unsettled = escaped ? 0.23 : 0.8));
}
function checkTilt(hit = null) {
  if (demo || mode === "ring" || clock <= 0 || (A.hp <= 0 && B.hp <= 0)) return;
  const sideRoll = hit?.critical && hit.car.hp > 0 && A.hp > 0 && B.hp > 0,
    c = sideRoll ? hit.car : A.hp <= 0 ? A : B.hp <= 0 ? B : null;
  if (!c || c.falling || (!sideRoll && (useBreakApart() || ringOnly() || c.worn || c.saved))) return;
  const dir = sideRoll ? hit.dir : c.v.clone().setY(0).normalize();
  if (!dir.lengthSq()) return;
  ((c.air = null), (c.tip = { axis: sideRoll ? hit.axis : V(dir.z, 0, -dir.x), angle: 0, sideRoll }));
  const aiCanSave = !!(c.seat ?? c.id) && (mode !== "practice" || training === 2);
  ((peril = { ...newBeat("tip", aiCanSave), car: c, dir, impact: sideRoll ? hit : null }),
    sound.sample("slide", 0.44, 0.83),
    (callTime = 0));
}
function saveTilt(s) {
  const c = s.car;
  (s.impact || ((c.saved = !0), (c.hp = 1), (cars[1 - c.id].damage = max(0, cars[1 - c.id].damage - 1))),
    (c.balance = max(38, c.balance)),
    (c.unsettled = 0.62),
    (c.air = { t: 0, duration: 0.42, axis: c.tip.axis, height: 0.17, from: c.tip.angle, pitch: 0.065 }),
    (c.tip = null),
    (c.stun = 0.42),
    c.v.multiplyScalar(0.18),
    (c.omega *= 0.14),
    (c.speed = c.v.length()),
    (hitDelay = 0.56),
    (peril = null),
    say(c.id ? "对手救回" : s.impact ? "侧翻救回　·　耐久 " + Math.ceil(c.hp) + "%" : "极限救车　·　耐久 1%", 0.85),
    sound.sample("land", 0.39, 1.17));
}
function tickPeril(s) {
  const c = s.car;
  s.t += DT;
  const u = clamp(s.t / s.duration);
  for (const k of cars) (k.prev.copy(k.p), (k.pa = k.a));
  const heavy = !s.impact && c.heavyHit,
    entry = heavy ? clamp(c.v.dot(s.dir), 9, 29) : 0,
    d = s.dir.clone().multiplyScalar((heavy ? entry * (0.48 + 0.44 * Math.exp(-4 * u)) : 3.5 - 2.3 * u) * DT);
  canShift(c, d) && c.p.add(d);
  const intensity = s.impact ? clamp((s.impact.load - s.impact.limit) / 10) : 0;
  ((c.tip.angle = heavy
    ? 0.43 * sin(PI * u) * Math.exp(-2 * u) + 0.93 * smooth(0.17, 1, u) + 0.11 * smooth(0.77, 1, u)
    : (0.91 + 0.14 * intensity) * smooth(0, 0.91, u) + 0.105 * sin(PI * u) + 0.11 * smooth(0.77, 1, u)),
    (c.wheel += DT * (1 - u) * 4),
    s.t >= s.aiAt && !s.tried[c.id] && tryPull(s, c.id),
    peril && u >= 1 && (s.impact && (c.overturned = !0), (peril = null)));
}
function pursueTilt(s) {
  const victim = s.car,
    chaser = cars[1 - victim.id];
  if (
    (drive(chaser, victim, DT), chaser.drive > 0 && (s.thrustUntil = s.t + 0.16), chaser.falling && chaser.p.y <= FLOOR)
  ) {
    peril = null;
    return;
  }
  const e = contact();
  if (!e) {
    s.separated = !0;
    return;
  }
  const toward = chaser.id ? e.n.clone().negate() : e.n,
    closing = chaser.v.dot(toward),
    attacking = s.t <= s.thrustUntil || (chaser.cell > 0 && forwardHeld(pad(chaser.id).keys));
  s.separated && s.t >= 0.16 && !chaser.stun && attacking && closing > 6 && front(chaser.a).dot(toward) > 0.52
    ? ((victim.overturned = !0),
      chaser.landings++,
      (peril = null),
      burst(e.point, 110, chaser.s.hot, 1, e.n),
      wave(e.point.clone().setY(0.09), chaser.s.hot, 4, 0.46),
      sound.punch(0.94, 0),
      settle(chaser.id, "追击打断救车"))
    : (chaser.p.addScaledVector(toward, -e.pen), chaser.v.addScaledVector(toward, -max(0, closing)));
}
function setupDrill(code) {
  if (((training = 0), resetCars(), (drill = drillKeys[code]), drill === "clash")) {
    ((A.en = B.en = 100),
      (B.drillDelay = 1.45),
      say(typeof touch < "u" && touch ? "即将对拼 · 点气刃试强化" : "即将对拼 · 点 U 试强化", 1.42));
    return;
  }
  if (drill === "brace") {
    (A.p.set(0, 0, -16), B.p.set(0, 0, 16), (A.en = 0), (B.en = 100), (B.drillDelay = 1.05));
    for (const c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p));
    say(typeof touch < "u" && touch ? "点气刃，向前迎击" : "点 U，按住 W 迎击", 1.05);
    return;
  }
  if (drill === "handling") {
    (A.p.set(0, 0, -21), B.p.set(-11, 0, 14));
    for (const c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p));
    return;
  }
  if (drill === "jump") {
    isCrown()
      ? (A.p.set(0, 0, CROWN.shoulder - 21), B.p.set(0, 0, CROWN.shoulder + CROWN.length + 0.9))
      : (A.p.set(BOWL.shoulder, 0, -21), B.p.set(BOWL.shoulder, 0, 8.7));
    for (const c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p));
    say(typeof touch < "u" && touch ? "按住前进　·　沿箭头飞越靶车" : "按住 W　·　沿箭头飞越靶车", 1.65);
    return;
  }
  if (["turn", "reserve", "air", "slip"].includes(drill)) {
    setupDriveDrill();
    return;
  }
  const fast = drill === "rollAttack" || drill === "rollSave",
    attacker = drill === "attack" || drill === "rollAttack" ? A : B,
    victim = cars[1 - attacker.id];
  ((victim.a = victim.pa = drill === "rescue" ? PI : PI / 2),
    victim.p.set(0, 0, 2.6),
    (attacker.a = attacker.pa = 0),
    attacker.p.set(drill === "rescue" ? 0 : victim.s.bodyZ, 0, fast ? -12.5 : -8.7));
  for (const c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p), (c.steerHold = 0.85));
  if (
    (drill === "rescue" && (victim.hp = 6),
    fast && (attacker.v.z = 20),
    rush(attacker, fast ? 1 : drill === "rescue" ? 0.94 : 0.38),
    fast)
  ) {
    say(attacker === A ? "高速切入　·　侧撞满耐久靶车" : "满耐久侧撞　·　等金区按 L", 0.85);
    return;
  }
  say(
    drill === "rescue"
      ? "准备救车　·　等金区按 L"
      : drill === "defend"
        ? "准备脱身　·　等金区按 L"
        : "贴住侧翼　·　按住 J",
    0.68,
  );
}
const DT = 1 / 120,
  config = {
    seconds: 90,
    charge: 0.62,
    hitStop: 0.036,
    cinema: 2.32,
    wind: 0.25,
    shake: !0,
    flash: !0,
    short: !1,
    breakApart: !1,
    music: !0,
    assist: !0,
    level: 1,
  };
let mode = "duel",
  state = "boot",
  paused = !1,
  training = 0,
  clock = config.seconds,
  cin = null,
  finish = null,
  countdown = 0,
  worldTime = 0,
  filmTime = 0,
  stop = 0,
  hitGlow = 0,
  whiteTime = 0,
  slow = 1,
  camYaw = 0,
  realT = 0,
  dtAccum = 0,
  quick = 0,
  debug = !1,
  showHUD = !0,
  demo = !1,
  demoId = 0,
  demoT = 0,
  modeBefore = "duel",
  overlap = !1,
  clinch = 0,
  hitDelay = 0,
  callout = "",
  callTime = 0,
  collisionPoint = V(),
  impactNormal = V(),
  shakeDir = V(),
  impactFX = null;
const keys = /* @__PURE__ */ new Set(),
  edges = /* @__PURE__ */ new Set();
let teams = null;
const inSquad = () => mode === "squad" && !!teams?.active(),
  opponentOf = (c) => (inSquad() ? teams.mark(c) : cars[1 - c.id]),
  viewingCar = () => (inSquad() ? teams.focus() : cars[localSeat()]),
  viewingEnemy = () => (inSquad() ? teams.watched() : cars[1 - localSeat()]),
  pad = (id) => (mode === "squad" && cars[id]?.seat ? cars[id].squadPad : { keys, edges });
function clearEdges() {
  edges.clear();
}
function car(id) {
  return {
    ...freshCarStats(),
    id,
    s: spec[id],
    p: V(),
    prev: V(),
    a: id ? PI : 0,
    pa: id ? PI : 0,
    spin: 0,
    v: V(),
    speed: 0,
    omega: 0,
    wheel: 0,
    hp: 100,
    en: 0,
    no: 100,
    rpm: 0.13,
    boost: 0,
    skid: !1,
    power: 0,
    hold: 0,
    reload: 0,
    stun: 0,
    comb: 0,
    combT: 0,
    falling: !1,
    dead: !1,
    ult: 0,
    drive: 0,
    turn: 0,
    brake: 0,
    topple: 0,
    air: null,
    think: 0,
    strategy: "approach",
    target: V(),
    delay: 0.94,
    choice: 0,
    hit: 0,
  };
}
let A = car(0),
  B = car(1),
  cars = [A, B];
const live = () => state === "fight" && !paused;
function resetCars() {
  ((liftTick = 0), (exchange = peril = null), (drill = ""), (A = car(0)), (B = car(1)), (cars = [A, B]));
  const start = demo || mode === "practice" ? 8 : GRID;
  ((A.p.z = -start),
    (B.p.z = start),
    (B.delay = [1.9, 0.78, 0.39][config.level]),
    (B.think = [0.27, 0.115, 0.04][config.level]),
    mode === "practice" && ((A.en = 100), (B.hp = 100)),
    demo && ((A.en = demoId ? 0 : 100), (B.en = demoId ? 100 : 0), (cars[1 - demoId].hp = 30)));
  for (let c of cars) (c.prev.copy(c.p), c.target.copy(cars[1 - c.id].p));
  (mode === "squad" && state === "count" && spec.length === 4 && teams.start(),
    cleanFx(),
    (camYaw = 0),
    (cin = finish = null),
    (callout = ""),
    (stop = hitGlow = whiteTime = 0),
    (dtAccum = hitDelay = clinch = callTime = 0),
    (overlap = !1),
    (impactFX = null),
    (slow = 1),
    (clock = config.seconds),
    keys.clear(),
    edges.clear());
  for (let m of models)
    ((m.root.visible = !0), m.root.scale.setScalar(1), (m.chassis.visible = !0), (m.carrier.visible = !0));
}
const say = (s, t = 0.72) => {
  ((callout = s), (callTime = t));
};
function driverHint(c, message, duration = 0.58) {
  c.id || say(message, duration);
}
function rush(c, q, prepaid = !1) {
  const power = motorPower(c);
  if (!prepaid && !spend(c, 0.93 + 1.04 * q, !0))
    return ((c.hold = c.tapBuffer = 0), driverHint(c, "能源不足 · 收油滑行"), !1);
  ((q *= 0.87 + 0.13 * max(power, prepaid ? 0.76 : 0)),
    (c.drive = 0.235 + 0.19 * q),
    (c.boost = c.drive),
    (c.power = 0.38 + 0.62 * q),
    (c.rpm = max(0.8, q)),
    (c.reload = 0.72 + 0.35 * q),
    (c.hold = c.tapBuffer = 0));
  const f = front(c.a),
    momentum = clamp(c.v.dot(f), 0, 23);
  return (
    c.v.multiplyScalar(0.12).addScaledVector(f, 19.4 + 12.4 * q + 0.24 * momentum),
    sound.note(246, 64, 0.34, 0.32, "sawtooth"),
    sound.note(840, 110, 0.46, 0.28, "noise"),
    !0
  );
}
function drive(c, o, dt) {
  (c.prev.copy(c.p),
    (c.prevVault = c.vault),
    (c.pa = c.a),
    c.ult > 0 &&
      c.ult <= dt &&
      (c.v.multiplyScalar(0.23), (c.stun = 0.34), (c.enhanced = !1), driverHint(c, "绝招落空", 0.72)));
  for (let k of [
    "pivotCD",
    "wTap",
    "padKick",
    "stun",
    "drive",
    "boost",
    "reload",
    "combT",
    "ult",
    "hit",
    "faceTime",
    "lockout",
    "tapBuffer",
    "grip",
    "returnTime",
    "pullCD",
    "rimCD",
    "riposte",
  ])
    c[k] = max(0, c[k] - dt);
  if (
    (c.combT || (c.comb = 0),
    c.air && ((c.air.t += dt), (c.air.t >= c.air.duration || c.falling) && (c.air = null)),
    c.falling)
  ) {
    c.p.addScaledVector(c.v, dt);
    let drop = Math.exp(-dt * 10.2);
    ((c.v.x *= drop), (c.v.z *= drop), (c.v.y -= 29 * dt), (c.topple += dt * (3.3 + min(1.2, abs(c.v.y) * 0.085))));
    const radial = hypot(c.p.x, c.p.z),
      distance = clamp(radial, R + 1.13 + 2.59 * smooth(0, 1.76, c.topple), R + 3.76);
    radial > 1e-3 && ((c.p.x *= distance / radial), (c.p.z *= distance / radial));
    return;
  }
  if (c.rim) {
    tickRim(c, o);
    return;
  }
  const paidPivot = c.pivotKind === 1 && c.pivotLeft > 0;
  if (((c.stun || c.air || c.vault || (!c.cell && !paidPivot) || c.ult) && breakPivot(c), c.vault)) {
    ((c.turn *= Math.exp(-dt * 5)),
      (c.omega *= Math.exp(-dt * 4)),
      (c.a += c.omega * dt),
      c.v.multiplyScalar(Math.exp(-dt * 0.085)),
      runningCost(c, {}, dt),
      moveCar(c, o, dt));
    return;
  }
  if (!c.cell && !c.pivotLeft && !c.drive && !c.ult && !cin?.list.includes(c)) {
    (coast(c), moveCar(c, o, dt));
    return;
  }
  if (
    (!c.id && pad(c.id).edges.has("KeyJ") && !cin && c.reload < 0.15 && c.stun < 0.15 && (c.tapBuffer = 0.155),
    c.pivotLeft || pivotInput(c, o, dt),
    c.pivotLeft)
  ) {
    advancePivot(c, o, dt);
    return;
  }
  pullDrive(c, o);
  const busy = c.stun > 0 || c.ult > 0 || cin?.list.includes(c),
    act = busy ? { turn: 0, acc: 0, cancel: !0 } : input(c, o, dt);
  if (cin?.list.includes(c)) {
    c.rpm = 1;
    return;
  }
  if (
    (c.cell || ((act.acc = act.turn = 0), (act.tap = act.wind = act.drift = !1), (act.cancel = !0)),
    c.returnTime > 0 && ((act.wind = act.tap = act.drift = !1), (act.acc = 0)),
    act.tap &&
      act.drift &&
      !busy &&
      !c.drive &&
      !c.reload &&
      c.no >= 14 &&
      (c.skid || (abs(act.turn) > 0.25 && c.v.length() > 5)))
  ) {
    const glide = side(c.a),
      offset = c.v.dot(glide);
    if (!rush(c, 0.54)) {
      moveCar(c, o, dt);
      return;
    }
    (c.v.addScaledVector(glide, offset * 0.74 + act.turn * 4.6), (c.no -= 14), (c.grip = 0.38), say("滑铲切入", 0.4));
  }
  const response = act.turn ? 15 : 23;
  c.turn = mix(c.turn, act.turn || 0, 1 - Math.exp(-dt * response));
  const speed = c.v.length(),
    lat = side(c.a),
    f = front(c.a),
    forward = c.v.dot(f),
    drift2 = !!(
      act.drift &&
      c.no > 0 &&
      !busy &&
      !c.drive &&
      (c.skid || (c.no >= 12 && abs(act.turn) > 0.24 && forward > 4))
    );
  if (drift2)
    ((c.skid = !0),
      (c.driftTime += dt * (0.32 + 0.68 * abs(c.turn))),
      (c.no = max(0, c.no - dt * 39)),
      (c.grip = 0.34));
  else {
    if (c.skid && c.driftTime > 0.16 && !busy && !c.drive && act.acc >= 0) {
      const gained = clamp((c.driftTime - 0.1) / 0.7);
      ((c.en = min(100, c.en + 8 * gained)),
        c.v.lerp(f.clone().multiplyScalar(max(7, speed)), 0.68),
        c.v.addScaledVector(f, 4 + 7.4 * gained).clampLength(0, 33),
        (c.boost = 0.26 + 0.24 * gained),
        sound.note(164, 515, 0.18, 0.12, "triangle"));
    }
    ((c.skid = !1), (c.driftTime = 0), c.grip <= 0 && (c.no = min(100, c.no + dt * 14)));
  }
  (act.cancel
    ? (c.hold = c.tapBuffer = 0)
    : !c.returnTime &&
      (act.wind || act.tap || c.tapBuffer > 0) &&
      c.reload <= 0 &&
      !cin &&
      ((c.tapBuffer = 0), (c.hold = min(1, c.hold + dt / config.charge))),
    c.hold > 0 && !act.wind && (!busy && c.reload <= 0 && !cin && rush(c, c.hold), (c.hold = 0)),
    motorStep(c, act, dt),
    runningCost(c, act, dt),
    (c.rpm = mix(
      c.rpm,
      c.ult || c.drive ? 1 : motorPower(c) * clamp(0.12 + speed * 0.026 + c.hold * 0.85),
      1 - Math.exp(-dt * 5),
    )));
  const pace = !demo && mode !== "practice" && (isCrown() || isPetal()) && !c.hold && !c.ult && !c.drive ? 1.205 : 1;
  let steer = drift2 ? 3.85 : mix(3.46, 1.71, smooth(4, 25 * pace, speed));
  if (
    (c.faceTime > 0 && (steer = max(steer, 3.6)),
    (c.a += dt * (c.ult ? 0 : c.turn * steer * (c.drive ? 0.17 : 1)) + dt * c.omega),
    (c.omega *= Math.exp(-dt * 5.6)),
    (c.brake = mix(c.brake, act.acc < 0 && forward > 0 ? 0.13 : -0.028 * act.acc, dt * 10)),
    !c.stun && !c.ult && !c.drive)
  ) {
    const traction = drift2 ? 1.97 : c.boost > 0 ? 11.4 : 9.8;
    c.v.addScaledVector(lat, -c.v.dot(lat) * (1 - Math.exp(-dt * traction)));
    const accel = act.acc || 0;
    if (accel) {
      const force =
        accel * forward < -0.1
          ? 56 * pace
          : accel < 0
            ? 19
            : drift2
              ? 31
              : 32 * pace * (c.surge ? DRIVE.surgeRatio : 1);
      c.v.addScaledVector(f, dt * force * motorPower(c) * accel * (c.hold > 0 ? 0.75 : 1));
    }
    const friction = accel ? (c.boost > 0 ? 0.94 : accel < 0 ? 1.95 : 1.48) : 1.64;
    (c.v.multiplyScalar(Math.exp(-dt * friction)),
      !accel && c.v.lengthSq() < 0.07 && c.v.set(0, 0, 0),
      speed > 25.8 * pace * (c.surge ? DRIVE.surgeRatio : 1) &&
        c.boost <= 0 &&
        c.v.multiplyScalar(Math.exp(-dt * 1.22)));
  } else c.ult <= 0 && c.v.multiplyScalar(Math.exp(-dt * (c.drive ? 0.49 : 1.55)));
  moveCar(c, o, dt);
}
function moveCar(c, o, dt) {
  (isBanked() && descend(c, dt),
    c.p.addScaledVector(c.v, dt),
    isBanked() && jumpStep(c, dt),
    (c.wheel += dt * c.v.dot(front(c.a))),
    (c.speed = c.v.length()),
    (c.peak = max(c.peak, c.speed)),
    updateBalance(c, dt),
    venueId === 1 && crossLift(c),
    isCrown() && resolvePylons(c));
  let d = c.p.length();
  if (openArena())
    (offerRim(c, o),
      d > R + 1.13 &&
        (isBanked() && ((c.p.y = bankAbove(c)), (c.vault = c.prevVault = c.flightV = 0), (c.prev.y = c.p.y)),
        breakPivot(c),
        (c.falling = !0),
        c.v.clampLength(0, 17),
        (c.v.y = -0.56),
        (c.ult = 0),
        (c.enhanced = !1),
        (c.hold = 0),
        c.v.addScaledVector(c.p.clone().setY(0).normalize(), 1.5),
        sound.note(216, 34, 0.63, 0.36, "sine")));
  else if (d > wallRadius(c)) {
    let n = c.p.clone().normalize();
    const radius = wallRadius(c);
    c.p.copy(n).multiplyScalar(radius);
    let hit = c.v.dot(n);
    hit > 0 &&
      (c.v.addScaledVector(n, -hit * 1.56),
      (c.ult = c.drive = 0),
      (c.enhanced = !1),
      hit > 5 &&
        (breakPivot(c),
        (c.stun = 0.26),
        burst(c.p.clone().setY(groundY(c.p) + 0.18), 42, c.s.hot),
        sound.punch(0.32, 0),
        (hitGlow = 0.49)));
  }
}
function zones(c, old = !1) {
  let p = old ? c.prev : c.p,
    f = front(old ? c.pa : c.a);
  return [
    [p.clone().addScaledVector(f, c.s.hub), c.s.blade, "blade"],
    [p.clone().addScaledVector(f, c.s.guardZ), c.s.guardR, "guard"],
    [p.clone().addScaledVector(f, c.s.bodyZ), c.s.bodyR, "body"],
  ];
}
function contact() {
  if (differentLevels() || A.falling || B.falling || A.p.distanceToSquared(B.p) > 65) return null;
  let aa2 = zones(A),
    bb = zones(B),
    a0 = zones(A, !0),
    b0 = zones(B, !0),
    best = null;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let [x, r, u] = aa2[i],
        [y, s, v] = bb[j],
        d = y.clone().sub(x),
        d0 = b0[j][0].clone().sub(a0[i][0]),
        vel = d.clone().sub(d0),
        len = d.length(),
        rr = r + s,
        t = clamp(-d0.dot(vel) / max(1e-9, vel.lengthSq())),
        sweep = d0.addScaledVector(vel, t);
      if (min(len, sweep.length()) > rr) continue;
      let pen = rr - len,
        score2 = pen + (i === 0 ? 0.045 : 0) + (j === 0 ? 0.045 : 0);
      if (best && best.score >= score2) continue;
      let n = len > 1e-6 ? d.normalize() : front(A.a);
      best = { n, pen: max(pen, 0), score: score2, point: x.clone().addScaledVector(n, r), u, v };
    }
  return best;
}
function score(c, dir, z) {
  const f = front(c.a),
    aim = max(0, f.dot(dir)),
    advance = max(0, c.v.dot(dir)),
    forward = c.v.dot(f),
    edge = bladeFace(c, z),
    engaged = edge ? smooth(0, 5, min(forward, advance)) : 0,
    rate = mix(c.rpm, bladeRate(c), engaged),
    spin = !c.ult && c.cell > 0 ? engaged * gasPower(c) : 0;
  return {
    force:
      advance * (0.31 + 0.46 * aim) +
      (edge ? 4.3 : 1.7) * aim * rate +
      (c.drive ? 8 * c.power * aim : 0) +
      spin * aim * 1.65 +
      (c.ult ? 43 : 0),
    aim,
    advance,
    forward,
    spin,
    brace: 0,
  };
}
function clash(resolved = null) {
  if (cin || exchange || peril) return;
  let e = resolved?.e || contact();
  if (!e) {
    overlap = !1;
    return;
  }
  let { n, point, u, v, pen } = e,
    neg = n.clone().negate(),
    relative = resolved?.relative ?? A.v.clone().sub(B.v).dot(n),
    a = resolved?.a || score(A, n, u),
    b = resolved?.b || score(B, neg, v);
  if (
    (A.p.addScaledVector(n, -pen * 0.51),
    B.p.addScaledVector(n, pen * 0.51),
    impactNormal.copy(n),
    resolved || point.addScaledVector(n, -pen * 0.5),
    (point.y = (u === "blade" || v === "blade" ? 1.31 : 0.7) + groundY(point)),
    isBanked() && (A.vault || B.vault))
  ) {
    ((e.airborne = !0), (point.y += 0.5 * (vaultClear(A) + vaultClear(B))));
    for (const c of cars) c.vault && ((c.vault = c.flightV = 0), (c.touchDown = 0.22));
  }
  let big = A.ult > 0 || B.ult > 0,
    dual = A.ult > 0 && B.ult > 0;
  if (!resolved && (overlap || hitDelay > 0 || relative < 1.42) && !big) {
    let q = (a.force - b.force) * DT * 1.72;
    (A.v.addScaledVector(n, -max(0, relative) * 0.5 + q),
      B.v.addScaledVector(n, max(0, relative) * 0.5 + q),
      rnd() < 0.22 && relative > 0.03 && burst(point, 2, 16757296, 0.46));
    return;
  }
  resolved ||
    ((a.slip = slipGuard(A, n, B, relative)),
    (b.slip = slipGuard(B, neg, A, relative)),
    (e.lateral = lateralImpact(e, a, b, relative)));
  const intercept = !resolved && big && !dual && braceEntry(e, a, b),
    meeting = !resolved && meetBlades(e, a, b, relative);
  for (const c of cars) (meeting && (c.rpm = bladeRate(c)), c.rim && releaseRim(c), breakPivot(c));
  if (
    !resolved &&
    !a.slip &&
    !b.slip &&
    !e.lateral?.critical &&
    !demo &&
    (dual || !big || intercept) &&
    lockCars(e, a, b, relative, dual, intercept)
  )
    return;
  ((overlap = !0), (hitDelay = 0.48), collisionPoint.copy(point));
  const col = meeting
    ? 16760922
    : big && !dual
      ? [
          16742163, 13829913, 16768120, 16751408, 5279231, 7659775, 3775999, 10040063, 16729374, 11679743, 4635647,
          9913071, 15548016,
        ][vehicleId(A.ult ? A : B)]
      : 16742163;
  let advantage = resolved?.advantage ?? a.force - b.force,
    enemy = advantage < 0,
    even = abs(advantage) < 4.8;
  const amplified = cars.map((c) => !!(c.ult && c.enhanced));
  function knock(c, s, other, dir, q, ownUlt, foeUlt) {
    const brace = s.brace || 0;
    let damage = clamp(6 + relative * 0.22 - q * 0.41 + (foeUlt ? 21 : 0), 2, 52) * (1 - 0.46 * brace);
    (dual && q > 0 && (damage *= 0.27), resolved?.kind === "side" && q > 0 && (damage *= 0.25));
    let push = clamp(8.5 + relative * 0.16 - q * 0.45 + (foeUlt ? 3.2 : 0), 2.4, 35) * (1 - 0.48 * brace);
    if ((dual && q > 0 && (push *= 0.58), resolved?.kind === "brace" && foeUlt && c.cell)) {
      c.meets++;
      const quality2 = braceQuality(resolved);
      ((damage = (resolved.powered ? 28 - 6 * quality2 : 32 - 4 * quality2) / 0.63),
        (push = resolved.powered ? 23 - 10 * quality2 : 29 - 8 * quality2));
    }
    (amplified[1 - c.id] && !amplified[c.id] && (push *= DRIVE.waveImpulse),
      s.slip && ((damage *= 1 - 0.37 * s.slip), (push *= 1 - 0.51 * s.slip), c.slips++));
    let tangent = c.v.clone().addScaledVector(dir, -c.v.dot(dir));
    c.v.copy(tangent.multiplyScalar(0.65 + 0.33 * (s.slip || 0))).addScaledVector(dir, -push);
    let arm = point.clone().sub(c.p);
    c.omega = clamp((arm.z * dir.x - arm.x * dir.z) * -push * 0.143, -4.7, 4.7) * (1 - 0.45 * brace);
    const oldHp = c.hp,
      scale =
        inSeries() || mode === "squad" || drill === "brace" || drill === "clash"
          ? big
            ? 0.63
            : 0.49
          : big || ringOnly()
            ? 1
            : 0.66;
    c.hp = max(0, c.hp - damage * scale);
    const attacker = cars[1 - c.id];
    if (
      ((attacker.damage += oldHp - c.hp),
      drill === "air" && !c.id && !c.meetResult && !big && (c.meetResult = { held: brace > 0, loss: oldHp - c.hp }),
      drill === "brace" &&
        !c.id &&
        foeUlt &&
        (c.braceResult = { held: resolved?.kind === "brace" && !!c.cell, loss: oldHp - c.hp }),
      c.hp < oldHp && (other.aim > 0.37 || foeUlt) && attacker.landings++,
      (c.hit = damage > 4 ? 0.32 : 0),
      (c.stun = (q > 5 ? 0.125 : foeUlt ? 0.49 : 0.256) * (1 - 0.32 * brace)),
      foeUlt || push > 14)
    ) {
      const strength = clamp((push - 10) / 24);
      c.air = {
        t: 0,
        axis: V(-dir.z, 0, dir.x),
        duration: foeUlt ? 0.47 : 0.255,
        height: (foeUlt ? 0.64 : 0.16) + 0.47 * strength,
        pitch: (foeUlt ? 0.24 : 0.09) + 0.19 * strength,
      };
    }
    (ringOnly() && c.hp === 0 && ((c.stun = 0.91), (c.hp = 62), c.id || say("失衡")),
      (c.heavyHit = foeUlt && q <= 0),
      mode === "squad" && (c.lastStriker = attacker.seat),
      (c.worn = !demo && c.hp <= 0 && push < 15.5 && !(foeUlt && q <= 0) && !(resolved?.kind === "side" && q < 0)),
      (c.returnTime = 0),
      (c.en = min(100, c.en + (ownUlt ? 0 : q > 3 ? 23 : 17))),
      q > 0 ? (c.comb++, (c.combT = 4.5)) : (c.comb = 0),
      (c.seat ?? c.id) && ((c.think = 0.025), (c.meetTime = c.commitment = c.recover = 0), (c.strategy = "approach")),
      (c.tapBuffer = c.driftTime = 0),
      (c.skid = !1),
      (c.rpm *= meeting ? 0.91 : 0.42),
      (c.drive = c.hold = c.ult = 0),
      (c.enhanced = !1),
      (c.speed = c.v.length()));
  }
  let au = A.ult > 0,
    bu = B.ult > 0;
  const riposte = A.riposte && advantage > 0 ? A : B.riposte && advantage < 0 ? B : null;
  A.riposte = B.riposte = 0;
  const lifeA = A.hp,
    lifeB = B.hp;
  (knock(A, a, b, n, advantage, au, bu),
    knock(B, b, a, neg, -advantage, bu, au),
    (clinch = meeting ? 0.125 : even && !big ? 0.075 : 0),
    meeting && (sound.sample("friction", 0.43, 1.19), sound.sample("clink", 0.34, 0.98)));
  const striker = au && !bu && B.hp < lifeB ? A : bu && !au && A.hp < lifeA ? B : null,
    pierced = !!striker && vehicleId(striker) >= 7;
  (big &&
    (impactFX = {
      p: point.clone(),
      axis: n.clone(),
      t: 0,
      pierced,
      source: striker ? (striker.seat ?? striker.id) : -1,
      colour: col,
      big,
      dual,
      id: vehicleId(dual ? (enemy ? B : A) : bu && !au ? B : A),
    }),
    (stop = big ? 0.05 : config.hitStop),
    (hitGlow = big ? 1.08 : 0.65),
    (whiteTime = big ? 0.065 : 0),
    shakeDir.copy(n).multiplyScalar(enemy ? -1 : 1),
    burst(point, big ? 290 : meeting ? 94 : 82, col, big ? (pierced ? 0.91 : 1.21) : 0.84, n),
    meeting || wave(point.clone().setY(0.051), col, big ? 7.4 : 3.8, 0.51),
    hotSpot.position.copy(point),
    (hotSpot.intensity = big ? (pierced ? 43 : 77) : 32));
  const impactCar = au && !bu ? A : bu && !au ? B : null;
  (impactCar && [3, 4].includes(vehicleId(impactCar))
    ? sound.sample(
        vehicleId(impactCar) === 3 ? "siegeHit" : "tempestHit",
        1.04,
        1,
        clamp(n.dot(side(camYaw)), -1, 1) * 0.48,
      )
    : sound.punch(
        big ? 1.44 : clamp(0.36 + relative * 0.019 + (meeting ? 0.14 : 0), 0.39, 0.82),
        clamp(n.dot(side(camYaw)), -1, 1),
        pierced,
      ),
    say(
      resolved
        ? resolved.label
        : a.slip || b.slip
          ? a.slip
            ? "横向卸力"
            : "对手卸力"
          : riposte
            ? riposte.id
              ? "遭遇反击"
              : "贴边反击命中"
            : dual
              ? duelTitle()
              : meeting
                ? even
                  ? "正面对顶"
                  : enemy
                    ? "对手顶退"
                    : "正面顶退"
                : big
                  ? au
                    ? "绝招命中"
                    : "遭遇绝招"
                  : even
                    ? "战刃对拼"
                    : enemy
                      ? "受击"
                      : b.aim < 0.48
                        ? "侧翼重击"
                        : "压制",
      drill === "air" ? 1.38 : 0.65,
    ),
    drill === "air" && !big && !a.brace && !resolved && say("错过对顶　·　正对来车给油", 1.35),
    drainBalance(e.lateral, resolved?.kind === "side" && resolved.good[1 - resolved.striker]),
    checkTilt(e.lateral));
}
function checkResult() {
  if (peril || exchange?.kind === "brace" || exchange?.kind === "duel") return;
  const lost = (c) => c.overturned || (openArena() && c.p.y <= FLOOR) || (!ringOnly() && c.hp <= 0),
    la = lost(A),
    lb = lost(B);
  if (clock <= 0 && ringOnly())
    return settle(-1, A.falling || B.falling ? "时间到 · 落地前鸣哨" : "时间到 · 双方守住擂台");
  if (la || lb) {
    const fallen = (la && A.p.y <= FLOOR) || (lb && B.p.y <= FLOOR);
    return settle(
      la && lb ? -1 : la ? 1 : 0,
      la && lb
        ? "同时退场"
        : fallen
          ? "跌落擂台"
          : (la ? A : B).overturned
            ? "高速侧翻"
            : useBreakApart()
              ? whiteTime > 0
                ? "绝招击破"
                : "耐久耗尽"
              : (la ? A : B).worn
                ? "耐久耗尽 · 滑停"
                : (la ? A : B).tip
                  ? "失衡翻覆"
                  : whiteTime > 0
                    ? "绝招击翻"
                    : "战车翻覆",
    );
  }
  if (!energyResult() && clock <= 0)
    return settle(abs(A.hp - B.hp) < 1e-3 ? -1 : A.hp > B.hp ? 0 : 1, "时间到 · 耐久判定");
}
function settle(winner, label) {
  if (finish) return;
  const defeated = cars.filter((c) => c.overturned || (!ringOnly() && c.hp <= 0 && c.p.y > FLOOR)),
    explode = useBreakApart() && defeated.length > 0 && defeated.every((c) => !c.overturned),
    rolls = explode
      ? []
      : defeated.filter((c) => !c.worn).map((c) => throwPlan(c, c.heavyHit || (!!impactFX?.big && impactFX.t < 0.15))),
    stops = explode
      ? []
      : defeated
          .filter((c) => c.worn)
          .map((c) => ({
            car: c,
            start: c.p.clone(),
            slide: c.v.clone().multiplyScalar(0.24).clampLength(0, 2.8),
          }));
  exchange = peril = null;
  for (const c of cars) (c.rim && releaseRim(c), breakPivot(c));
  if (
    ((finish = {
      winner,
      label,
      t: 0,
      record: roundRecord(winner, label),
      explode,
      rolls,
      stops,
      fallen: cars.find((c) => c.falling && c.p.y <= FLOOR),
      fov: camera.fov,
      duration: rolls.length ? (demo ? 2.91 : 2.62) : demo ? 2.63 : 1.85,
      focus: cars[winner === 1 ? 0 : 1].p.clone(),
      from: camera.position.clone(),
      at: look.clone(),
    }),
    finish.explode)
  )
    for (const c of defeated) kaboom(c);
  if ((stops.length && sound.sample("slide", 0.52, 0.78), !finish.explode && defeated.length)) {
    for (const c of defeated) ((c.dead = !0), (c.air = null), (c.hold = c.ult = c.boost = 0));
    rolls.length && sound.sample("lift", 0.52, rolls[0].heavy ? 0.91 : 1.08);
  }
  (finish.fallen && sound.sample("land", 0.75, 0.86), (state = "finish"), (cin = null), keys.clear(), edges.clear());
}
function impactRate(dt, rate) {
  if (
    (exchange && live() && (exchange.pressTime += dt),
    live() && (rate = combatRate(rate)),
    impactFX &&
      ((impactFX.t += dt),
      impactFX.t > 0.84
        ? (impactFX = null)
        : impactFX.big && !cin && (rate = min(rate, mix(0.38, 1, smooth(0.05, 0.21, impactFX.t))))),
    stop <= 0)
  )
    return rate;
  const locked = min(dt, stop);
  return ((stop -= locked), dt > 0 ? rate * (1 - locked / dt) : 0);
}
function physics() {
  if (inSquad()) return teams.step();
  if (
    (B.drillDelay > 0 &&
      (cin || (B.drillDelay -= DT) <= 1e-8) &&
      ((B.drillDelay = 0),
      drill === "clash" && !cin && startUlt(A),
      drill === "brace" && !cin && A.p.distanceTo(B.p) > ULT_RANGE
        ? ((B.drillDelay = DT), callTime || say("靠近至 " + ULT_RANGE + " 米内，迎接对方绝招", 0.85))
        : (startUlt(B), drill === "brace" && !B.casts && !cin && !A.falling && !B.falling && (B.drillDelay = 0.1))),
    venueId === 1 && advanceLifts(),
    isCrown() && advancePylons(),
    (clock = max(0, clock - (mode === "practice" ? 0 : DT))),
    peril || exchange)
  ) {
    (peril ? tickPeril(peril) : tickExchange(exchange), clearEdges(), checkResult());
    return;
  }
  if (clinch > 0) {
    clinch = max(0, clinch - DT);
    for (let c of cars)
      if ((c.prev.copy(c.p), (c.pa = c.a), c.id === 0)) {
        const { keys: keys2 } = pad(c.id);
        (c.cell &&
          forwardHeld(keys2) &&
          (c.v.addScaledVector(front(c.a), 21 * motorPower(c) * DT), spend(c, ENERGY.throttle * DT)),
          (c.omega += (+keys2.has("KeyA") - keys2.has("KeyD")) * DT * 9));
      }
    (rnd() < 0.62 && burst(collisionPoint, 4, 16758083, 0.67, impactNormal), checkResult());
    return;
  }
  if (((hitDelay -= DT), drive(A, B, DT), drive(B, A, DT), clearEdges(), clash(), isCrown() && !exchange && !peril))
    for (const c of cars) resolvePylons(c);
  checkResult();
}
function castingTarget(c) {
  return inSquad() && cin?.victim === c ? cin.list[0] : opponentOf(c);
}
function ultimateBlock(c) {
  const other = castingTarget(c);
  if (inSquad()) {
    if (c.out || other.out) return "已离场";
    if (teams.busy(c) || teams.busy(other) || c.prep || other.prep) return "交锋中";
    if (cin && cin.victim !== c) return "绝招中";
  }
  return live()
    ? !inSquad() && (exchange || peril)
      ? "交锋中"
      : (inSquad() ? c.rim || other.rim : A.rim || B.rim)
        ? "贴边中"
        : c.returnTime
          ? "回拉中"
          : c.en < 100
            ? "绝招蓄势不足"
            : c.vault
              ? "腾空中"
              : c.pivotLeft
                ? "摆头中"
                : c.falling || other.falling
                  ? "已离场"
                  : c.stun > 0
                    ? "失衡中"
                    : c.ult > 0 || other.ult > 0 || cin?.list.includes(c)
                      ? "绝招中"
                      : c.lockout > 0
                        ? "冷却中"
                        : cin && cin.t > 0.7
                          ? "迎击结束"
                          : !cin && c.p.distanceToSquared(other.p) > ULT_RANGE * ULT_RANGE
                            ? "距离过远"
                            : c.cell + 1e-8 < ENERGY.ultimate
                              ? "能源不足"
                              : ""
    : "未开赛";
}
function startUlt(c) {
  const blocked = ultimateBlock(c);
  if (blocked) {
    const msg =
      blocked === "距离过远"
        ? "距离过远 · 靠近至 " + ULT_RANGE + " m"
        : blocked === "能源不足"
          ? "能源不足 · 绝招需 14%"
          : blocked === "失衡中"
            ? "失衡中 · 稳住后再放"
            : blocked;
    (blocked === "距离过远" || blocked === "能源不足" || inSquad()) &&
      driverHint(c, msg, blocked === "距离过远" ? 0.72 : 0.65);
    return;
  }
  const aim = castingTarget(c);
  if (inSquad() && teams.background(c, aim)) return;
  const enhanced = canEnhance(c),
    primed = cin?.primed ?? cars.map(waveReady);
  if (!spend(c, enhanced ? ENERGY.enhanced : ENERGY.ultimate, !0)) {
    driverHint(c, "能源不足 · 绝招需 14%", 0.65);
    return;
  }
  (cin ||
    (cin = {
      t: 0,
      list: [],
      primed,
      victim: aim,
      from: camera.position.clone(),
      at: look.clone(),
      fov: camera.fov,
      heading: [],
    }),
    stopMotor(c),
    (c.enhanced = enhanced),
    cin.list.push(c),
    c.casts++,
    (c.reserve = null),
    (c.en = 0),
    (c.tapBuffer = c.driftTime = c.faceTime = 0),
    (c.skid = !1),
    (c.omega = 0),
    (c.hold = c.drive = 0),
    c.v.multiplyScalar(0.09));
  let to = aim.p.clone().sub(c.p);
  ((c.a = atan2(to.x, to.z)),
    (c.pa = c.a),
    (cin.heading[c.id] = c.a),
    wave(c.p.clone().setY(0.17), c.s.hot, 3.7, 0.62),
    sound.ult(vehicleId(c), c.id),
    cin.list.length === 1 && vehicleId(c) < 2 && sound.sample("rev", 0.37, vehicleId(c) ? 0.92 : 1.05));
}
function timeline(dt) {
  let u = cin;
  u.t += dt;
  let c = u.list[0];
  const singleWind = u.list.length === 1 && vehicleId(c) >= 2;
  if (
    (inSquad() &&
      u.victim?.seat &&
      !u.answered &&
      u.t > 0.36 &&
      u.t < 0.7 &&
      chargedSkill(u.victim) &&
      ((u.answered = !0),
      (u.victim.practiceReply || decision() < [0.54, 0.78, 0.92][config.level]) && startUlt(u.victim)),
    !inSquad() &&
      !demo &&
      c === A &&
      !u.answered &&
      u.t > 0.36 &&
      u.t < 0.7 &&
      chargedSkill(B) &&
      (mode !== "practice" || training === 2) &&
      ((u.answered = !0), decision() < [0.54, 0.78, 0.92][config.level] && startUlt(B)),
    u.t < config.cinema)
  ) {
    for (let h of u.list) {
      let a = rnd() * TAU,
        r = ran(1, 3);
      (emit(
        h.p.clone().add(V(sin(a) * r, 0.05, cos(a) * r)),
        V(-sin(a) * 1.3, ran(2, 7), -cos(a) * 1.3),
        h.s.hot,
        0.51,
        0.063,
        1,
      ),
        (h.rpm = 1));
    }
    return (
      u.t > 0.82 &&
        !u.echo &&
        (singleWind || sound.note(181, 63, 0.83, 0.46), (u.echo = !0), wave(c.p.clone().setY(0.26), c.s.tone, 5, 0.6)),
      0.03
    );
  }
  if (!u.locked) {
    ((u.locked = !0), singleWind || sound.note(260, 1200, 0.39, 0.19, "triangle"));
    for (let h of u.list) h.a = u.heading[h.id];
  }
  if (u.t >= config.cinema + config.wind) {
    const volley = inSquad() ? u.list.concat(teams.wingLaunch(u)) : u.list;
    for (let h of volley)
      h.falling ||
        ((h.ult = 0.625),
        (h.lockout = 1.25),
        (h.boost = 0.52),
        (h.a = u.heading[h.id]),
        h.v.copy(front(h.a)).multiplyScalar(50),
        (h.reload = 1),
        burst(h.p, 112, h.s.hot, 0.98),
        wave(h.p.clone().setY(0.4), h.s.tone, 6, 0.42));
    for (const id of new Set(volley.map(vehicleId)))
      if (id >= 3) {
        const who = volley.find((h) => vehicleId(h) === id),
          upgraded = typeof models < "u" && id === 8 && models[who.seat ?? who.id]?.slot === 23;
        sound.sample(
          upgraded
            ? "phoenixProDash"
            : [
                "siegeDash",
                "tempestDash",
                "tigerDash",
                "seaKingDash",
                "bloodRiderDash",
                "phoenixRiderDash",
                "spiderRiderDash",
                "xiangDash",
                "flyby",
                "fleetRiderDash",
              ][id - 3],
          singleWind ? 0.67 : 0.45,
          1,
        );
      }
    (volley.some((h) => vehicleId(h) === 2) && sound.sample("galeRush", singleWind ? 0.68 : 0.46, 1),
      singleWind ||
        (sound.sample("rushAir", 0.86, 1.08),
        sound.note(1800, 116, 0.77, 0.28, "noise"),
        sound.note(450, 36, 0.72, 0.33, "triangle")),
      (cin = null),
      (hitGlow = 0.36),
      (hitDelay = 0));
  }
  return 1;
}
const pilots = [
  { tick: 0.33, pace: 0.72, lead: 0.12, meet: 0.15, flank: 0.12, delay: 2.45, error: 0.135 },
  { tick: 0.19, pace: 0.9, lead: 0.24, meet: 0.41, flank: 0.29, delay: 1.4, error: 0.061 },
  { tick: 0.115, pace: 1, lead: 0.35, meet: 0.68, flank: 0.43, delay: 0.88, error: 0.029 },
];
let pilotSeed = 68847199;
function decision() {
  return ((pilotSeed = (Math.imul(1664525, pilotSeed) + 1013904223) >>> 0), pilotSeed / 4294967296);
}
function decide(c, o, profile) {
  c.think = profile.tick * (0.86 + decision() * 0.29);
  const to = o.p.clone().sub(c.p),
    range = to.length(),
    dir = to.normalize(),
    closing = -o.v.dot(dir) + c.v.dot(dir),
    danger = R - c.p.length() - max(0, c.p.dot(c.v) / max(1, c.p.length())) * 0.36,
    straight = front(c.a).dot(dir),
    coming = front(o.a).dot(dir) < -0.73 && (o.hold > 0.27 || o.drive || o.ult || closing > 14),
    nearEdge = R - o.p.length() < 8,
    lead = profile.lead * clamp(range / 12, 0.3, 1.2);
  if (
    (c.target.copy(o.p).addScaledVector(o.v, lead),
    (c.aimError = (decision() * 2 - 1) * profile.error),
    danger < (openArena() ? 4.8 : 5.6) || (c.strategy === "rescue" && danger < 8))
  ) {
    ((c.strategy = "rescue"), c.target.set(0, 0, 0), (c.meetTime = c.commitment = 0));
    return;
  }
  if (c.drive || c.ult || cin?.list.includes(c)) return;
  if (inSquad() && c.seat) {
    const mate = cars[c.seat ^ 2],
      catchAt = teams.catchPoint(c, mate);
    if (catchAt) {
      (c.target.copy(catchAt),
        (c.strategy = "catch"),
        (c.meetTime = c.commitment = c.recover = 0),
        c.p.distanceToSquared(catchAt) < 2.9 * 2.9 && c.target.copy(mate.p));
      return;
    }
    c.strategy === "catch" && (c.strategy = "chase");
  }
  if (inSquad() && c.seat && c.protecting === o.seat && !c.hold && !o.out && !teams.busy(o)) {
    const mate = cars[c.seat ^ 2];
    if (!mate.out && !mate.falling && !teams.busy(mate)) {
      const lead2 = min(0.46, max(0, range - 5.9) / max(22, c.speed + o.speed * 0.48)),
        delta = mate.p.clone().sub(o.p),
        gap = delta.length();
      (c.target.copy(o.p).addScaledVector(delta.normalize(), min(max(0, gap - 6.4), o.speed * lead2)),
        (c.strategy = "intercept"),
        (c.commitment = c.recover = 0),
        (c.meetTime = straight > 0.69 ? 0.29 : 0),
        c.delay <= 0 &&
          straight > 0.9 &&
          range > 8 &&
          range < 17 &&
          c.reload <= 0 &&
          c.cell > 3 &&
          ((c.strategy = "wind"), (c.targetCharge = 0.16), (c.meetTime = 0)));
      return;
    }
  }
  if ((o.ult || cin?.list.includes(o)) && straight > 0.75 && c.cell > 1 && config.level > 0) {
    ((c.strategy = "meet"), (c.meetTime = 0.52), (c.recover = 0));
    return;
  }
  if (c.meetTime > 0 || c.recover > 0) return;
  const impact = (range - 6.62) / max(1, closing);
  if (
    coming &&
    straight > 0.55 &&
    c.cell > 1 &&
    !c.hold &&
    (impact < profile.tick + 0.115 || range < 9.3) &&
    decision() < profile.meet
  ) {
    ((c.strategy = "meet"), (c.meetTime = clamp(impact + 0.14, 0.21, 0.55)));
    return;
  }
  if (
    inSquad() &&
    c.seat >= 2 &&
    c.formationTarget === o.seat &&
    teams.elapsed < c.waitWingUntil &&
    chargedSkill(c) &&
    !c.hold &&
    !o.out &&
    !o.ult &&
    !teams.busy(o) &&
    range > 9.2 &&
    danger > 7
  ) {
    const mate = cars[c.seat ^ 2];
    if (!mate.out && !mate.falling && !teams.busy(mate) && mate.en >= 74) {
      if (isCrown() && routePylons(c, range)) return;
      ((c.strategy = "wing"), (c.recover = c.commitment = 0), c.target.copy(o.p).addScaledVector(o.v, 0.095));
      return;
    }
  }
  if (
    (chargedSkill(c) &&
      o.cell >= ENERGY.ultimate &&
      o.en >= 60 &&
      o.en < 100 &&
      c.reserve == null &&
      danger > 8 &&
      (c.reserve = clock - [2.8, 3.6, 3.1][config.level]),
    !(c.reserve != null && clock > c.reserve && o.en < 100 && danger > 8 && mode !== "practice") &&
      chargedSkill(c) &&
      !o.rim &&
      range < ULT_RANGE - 3 &&
      range > 7.6 &&
      straight > 0.92 &&
      !o.falling &&
      !cin &&
      c.delay < 0.52 &&
      c.lockout <= 0)
  ) {
    ((c.strategy = "finish"), startUlt(c));
    return;
  }
  c.hold > 0 ||
    c.commitment > 0 ||
    (isCrown() && routePylons(c, range)) ||
    (isBanked() && bankPilot(c, o, range)) ||
    (venueId === 1 && detour(c, range)) ||
    (range < 8.55 && (c.reload > 0 || straight < 0.53)
      ? ((c.strategy = "break"), (c.recover = 0.34 + 0.17 * decision()))
      : range < 18 + c.speed * 0.25 && range > 6 && straight > 0.79 && c.delay <= 0 && c.reload <= 0 && c.cell > 1.1
        ? ((c.strategy = "wind"),
          (c.targetCharge = clamp(((range - 6.1) / max(9, c.speed + max(0, -o.v.dot(dir)))) * 1.35, 0.18, 0.92)),
          nearEdge && (c.targetCharge = min(c.targetCharge, 0.48)),
          c.cell < 12 && (c.targetCharge = min(c.targetCharge, clamp((c.cell - 1.12) / 1.7, 0.04, 0.56))))
        : range > 11 &&
            range < 31 &&
            !nearEdge &&
            danger > 10 &&
            (o.waveOn || o.hold > 0.5 || decision() < profile.flank)
          ? ((c.strategy = "flank"), (c.choice = decision() < 0.5 ? -1 : 1), (c.commitment = 0.39 + decision() * 0.32))
          : (c.strategy = nearEdge ? "press" : "approach"));
}
function ai(c, o, dt) {
  if (c.waitCue && inSquad()) {
    if ((!A.casts && A.speed < 1 && teams.elapsed < 5) || cin) return { turn: 0, acc: 0, cancel: !0 };
    c.waitCue = !1;
  }
  const profile = pilots[config.level];
  for (const k of ["delay", "think", "meetTime", "commitment", "recover"]) c[k] -= dt;
  if ((c.think <= 0 && decide(c, o, profile), cin?.list.includes(c) || o.falling)) return { turn: 0, acc: 0 };
  const to = c.target.clone().sub(c.p),
    range = to.length(),
    rescue = c.strategy === "rescue",
    flank = c.strategy === "flank",
    offset = flank ? c.choice * (c.commitment > 0 ? 0.56 : 0.18) : 0,
    diff = angle(atan2(to.x, to.z) + offset + (rescue ? 0 : c.aimError) - c.a),
    turn = clamp(diff * 1.94, -1, 1);
  let acc = abs(diff) > 1.3 ? 0 : profile.pace * clamp(1.22 - abs(diff) * 0.66, 0.3, 1);
  if (rescue) return ((acc = abs(diff) > 1.08 ? -1 : 1), { acc, turn, cancel: !0 });
  if (inSquad() && c.strategy === "catch") {
    const point = teams.catchPoint(c, cars[c.seat ^ 2]);
    if (point) return { turn, acc: c.p.distanceToSquared(point) < 2.9 * 2.9 ? 0 : acc, cancel: !0 };
  }
  if (inSquad() && c.strategy === "wing" && teams.elapsed < c.waitWingUntil && c.formationTarget === o.seat)
    return { turn, acc: range < 15 ? (c.speed > 5 ? -0.45 : 0) : range < 23 ? 0.36 * acc : acc, cancel: !0 };
  if ((c.recover > 0 && (acc = -0.9), c.meetTime > 0)) return { acc: abs(diff) < 0.8 ? 1 : 0.35, turn, airKey: !0 };
  let wind = c.strategy === "wind" && abs(diff) < 0.84;
  wind &&
    ((acc = range > 12 ? 0.63 : 0.22),
    (c.hold >= c.targetCharge || (c.hold > 0.075 && range < 8.6)) &&
      ((wind = !1), (c.delay = profile.delay * (0.8 + decision() * 0.55)), (c.strategy = "attack")));
  const drift2 =
      (profile.meet > 0.2 &&
        c.speed > 8 &&
        abs(diff) > 0.48 &&
        !rescue &&
        !wind &&
        range < 11.5 &&
        (o.drive || o.hold > 0.46) &&
        c.cell > 1 &&
        !c.reload) ||
      (flank && c.speed > 9 && c.no > 20 && c.cell > 10 && c.commitment > 0.13),
    line = config.level === 2 && !flank && !wind && !drift2 && c.cell > 26 && abs(diff) < 0.26,
    preparing = c.en >= 95 && range < 36 && c.delay < 1.36,
    airKey = line && range > 5 && (preparing || (range < 16 && front(o.a).dot(front(c.a)) < -0.65)),
    boostKey = line && range > 24 && c.p.length() < 26 && c.speed > 9;
  return { acc, turn, wind, drift: drift2, airKey, boostKey, cancel: abs(diff) > 1.03 };
}
function input(c, o, dt) {
  if (demo) return { acc: 0, turn: 0 };
  if (c.id)
    return mode === "practice" && drill === "air" && !training && !A.landings && !B.landings
      ? { acc: 0.74, turn: 0, airKey: !0 }
      : mode === "practice" && training === 0
        ? { acc: 0, turn: 0 }
        : mode === "practice" && training === 1
          ? { acc: 0.56, turn: 0.65 }
          : ai(c, o, dt);
  const { keys: keys2, edges: edges2 } = pad(c.id);
  let acc = +forwardHeld(keys2) - keys2.has("KeyS"),
    wind = keys2.has("KeyJ"),
    turn = +keys2.has("KeyA") - keys2.has("KeyD");
  turn || keys2.has("ShiftLeft") ? ((c.steerHold = 0.25), (c.faceTime = 0)) : (c.steerHold = max(0, c.steerHold - dt));
  const manual =
    keys2.has("KeyA") || keys2.has("KeyD") || keys2.has("ShiftLeft") || edges2.has("KeyA") || edges2.has("KeyD");
  if ((edges2.has("KeyE") && (c.faceTime = 1.32), !turn && !o.falling && c.faceTime > 0)) {
    const diff = angle(atan2(o.p.x - c.p.x, o.p.z - c.p.z) - c.a);
    ((turn = clamp(diff * 2.45, -1, 1)), abs(diff) < 0.035 && (c.faceTime = 0));
  } else if (
    isBowl() &&
    acc > 0 &&
    !turn &&
    !wind &&
    abs(abs(c.p.x) - BOWL.shoulder) < 4.1 &&
    abs(c.p.z) < 17 &&
    abs(c.p.z) > BOWL.lip &&
    c.p.z * cos(c.a) < 0 &&
    abs(sin(c.a)) < 0.31
  )
    turn = 0;
  else if (
    mode !== "squad" &&
    config.assist &&
    !c.surgeArmed &&
    !keys2.has("Boost") &&
    !(drill === "reserve" && !c.landings && c.speed < 0.1) &&
    c.steerHold <= 0 &&
    !turn &&
    !o.falling &&
    acc >= 0
  ) {
    const diff = angle(atan2(o.p.x - c.p.x, o.p.z - c.p.z) - c.a),
      range = c.p.distanceTo(o.p),
      returning = abs(diff) > 1.38 && range < 25,
      aim = wind || !acc || returning;
    (aim || abs(diff) < 0.72) && (turn = clamp(diff * (aim ? 2.1 : 1.42), aim ? -1 : -0.43, aim ? 1 : 0.43));
    const outward = c.p.dot(c.v) / max(1, c.p.length()),
      edgeBrake =
        openArena() &&
        R - c.p.length() < 3.8 + max(0, outward) * 0.52 &&
        front(c.a).dot(c.p) > 0 &&
        outward > 0 &&
        !c.drive;
    acc &&
      (returning || edgeBrake) &&
      (edgeBrake && (turn = clamp(diff * 1.9, -1, 1)), (acc = c.v.dot(front(c.a)) > 4 ? -1 : 0));
  }
  return {
    acc,
    turn,
    wind,
    airKey: c.waveLatch || keys2.has("AirHold"),
    boostKey: keys2.has("Boost"),
    tap: edges2.has("KeyJ"),
    drift: keys2.has("ShiftLeft"),
  };
}
teams = /* @__PURE__ */ (() => {
  const order = [
    [0, 1],
    [2, 3],
    [0, 3],
    [2, 1],
  ];
  let pairs = [],
    current = null,
    elapsed = 0,
    cycle = 0;
  const withoutKeys = { keys: /* @__PURE__ */ new Set(), edges: /* @__PURE__ */ new Set() },
    starts = [
      [-7, -1],
      [-7, 1],
      [7, -1],
      [7, 1],
    ],
    active = () => mode === "squad" && !0 && !demo && cars.length === 4,
    liveCar = (c) => !!c && !c.out && !c.falling,
    mates = (c, d) => (c.seat & 1) === (d.seat & 1),
    focus = () => (A.out ? cars[2] : A);
  function mark(c) {
    const other = cars[c.mark];
    return liveCar(other) && !mates(c, other)
      ? other
      : cars.find((d) => !mates(c, d) && liveCar(d)) || other || cars[c.seat ^ 1];
  }
  const watched = () => (current ? cars[current.b] : cin?.victim === focus() ? cin.list[0] : mark(focus())),
    busy = (c) => pairs.some((q) => (q.a === c.seat || q.b === c.seat) && (q.beat || q.tip || q.hold > 0));
  function start() {
    ((elapsed = cycle = 0),
      (current = null),
      (pairs = order.map(([a, b]) => ({ a, b, beat: null, tip: null, hold: 0, delay: 0, touch: !1 }))),
      cars.push(car(2), car(3)));
    for (const c of cars) {
      const i = c.id,
        [x, sign] = starts[i];
      if (((c.seat = i), (c.mark = i ^ 1), (c.out = !1), (c.rethink = 0.22 + 0.06 * i), isPetal())) {
        const { lanes, teamLine } = COURSES[venueId];
        c.p.set(lanes[i >> 1], 0, sign * teamLine);
      } else c.p.set(x, 0, GRID * sign);
      (c.prev.copy(c.p),
        (c.a = c.pa = sign > 0 ? PI : 0),
        (c.delay = [1.9, 0.78, 0.39][config.level] + 0.03 * i),
        (c.think = [0.27, 0.115, 0.04][config.level] + 0.021 * i),
        (c.squadPad = { keys: /* @__PURE__ */ new Set(), edges: /* @__PURE__ */ new Set() }));
    }
    for (const c of cars) c.target.copy(cars[c.mark].p);
  }
  function cycleTarget() {
    if (!live() || cin || current || !liveCar(A)) return !1;
    const next = cars[A.mark ^ 2];
    return liveCar(next)
      ? ((A.mark = next.seat), say("锁定　" + next.s.name, 0.55), !0)
      : (say("只剩一名对手", 0.53), !1);
  }
  function coverTarget(c) {
    const mate = cars[c.seat ^ 2];
    if (
      !c.seat ||
      !liveCar(c) ||
      !liveCar(mate) ||
      busy(mate) ||
      busy(c) ||
      c.stun > 0 ||
      c.prep ||
      c.rim ||
      c.ult ||
      c.drive ||
      c.hold ||
      c.falling ||
      c.vault ||
      c.p.length() > R - 7
    )
      return null;
    let best = null,
      priority = 0;
    for (const d of cars) {
      if (mates(c, d) || !liveCar(d) || busy(d) || d.stun > 0 || d.vault) continue;
      const lane = mate.p.clone().sub(d.p),
        r = lane.length();
      if (r < 7.2 || r > 32) continue;
      lane.multiplyScalar(1 / r);
      const approach = d.v.dot(lane),
        closing = approach - mate.v.dot(lane);
      if (
        front(d.a).dot(lane) < 0.77 ||
        closing < 4 ||
        approach < 5 ||
        !(
          mate.stun > 0 ||
          mate.balance < 43 ||
          mate.p.length() > R - 14 ||
          mate.hp <= 32 ||
          front(mate.a).dot(lane) > -0.35 ||
          d.ult ||
          d.drive
        )
      )
        continue;
      const reach = (r - 5.4) / closing,
        delta = d.p.clone().sub(c.p),
        dist = delta.length();
      if (dist > 29 || dist < 4 || reach > 1.65) continue;
      const heading = front(c.a).dot(delta.normalize());
      if (heading < -0.22 || max(0, dist - 6) / max(19, c.speed) + 0.24 * (1 - heading) > reach + 0.33) continue;
      const score2 = 32 - dist + 6 * heading + (d.ult ? 12 : 0) + (mate.stun > 0 ? 5 : 0);
      score2 > priority && ((best = d), (priority = score2));
    }
    return best;
  }
  function wingMark(c, mate) {
    if (
      c.seat < 2 ||
      !liveCar(mate) ||
      busy(mate) ||
      busy(c) ||
      mate.en < 74 ||
      mate.cell < ENERGY.ultimate ||
      !chargedSkill(c) ||
      c.rim ||
      c.stun ||
      mate.stun ||
      c.vault ||
      mate.vault ||
      c.hold ||
      c.prep ||
      mate.drive ||
      mate.ult ||
      clock < 3 ||
      c.p.distanceToSquared(mate.p) > 1444
    )
      return null;
    const foe = mark(mate),
      second = cars[foe.seat ^ 2];
    return !liveCar(foe) ||
      !liveCar(second) ||
      busy(foe) ||
      busy(second) ||
      second.ult ||
      c.p.distanceToSquared(second.p) > 1849 ||
      mate.p.distanceToSquared(foe.p) > 1764
      ? null
      : (c.waitForCast !== c.casts && ((c.waitForCast = c.casts), (c.waitWingUntil = elapsed + 2.6)),
        elapsed < c.waitWingUntil ? second : null);
  }
  function catchPoint(c, mate) {
    if (
      !c.seat ||
      !liveCar(mate) ||
      !liveCar(c) ||
      busy(c) ||
      busy(mate) ||
      c.rim ||
      mate.rim ||
      c.prep ||
      c.ult ||
      c.hold ||
      c.stun ||
      c.drive ||
      mate.drive ||
      mate.ult ||
      mate.vault ||
      c.vault
    )
      return null;
    const r = mate.p.length(),
      v = mate.v.length(),
      back = mate.v.dot(front(mate.a));
    if (
      v < 8.5 ||
      r > R - 4.4 ||
      back > -0.41 * v ||
      ((r < R - 29 || mate.p.dot(mate.v) < 0.55 * r * v) && !(mate.stun > 0 || mate.hit > 0.24))
    )
      return null;
    const dir = mate.v.clone().multiplyScalar(1 / v),
      rel = c.p.clone().sub(mate.p),
      along = rel.dot(dir);
    if (along < 4.5 || along > 22 || c.p.length() > R - 4.5) return null;
    const point = mate.p
      .clone()
      .addScaledVector(dir, along)
      .clampLength(0, R - 5.6);
    return point.distanceTo(c.p) > min(13, 3 + (max(0, along - 5) * 14) / v) ? null : point;
  }
  function select(c) {
    if (!liveCar(c)) return;
    let other = mark(c);
    if (c.seat !== 0 && (c.rethink -= DT) <= 0 && !c.ult && !c.drive && !c.rim && !cin) {
      c.rethink = 0.28 + 0.11 * decision();
      const mate = cars[c.seat ^ 2],
        cover = coverTarget(c),
        wing = cover ? null : wingMark(c, mate);
      ((c.formationTarget = wing?.seat), (c.protecting = cover?.seat));
      let low = 1 / 0;
      for (const d of cars) {
        if (mates(c, d) || !liveCar(d)) continue;
        const range = c.p.distanceTo(d.p),
          same = liveCar(mate) && mate.mark === d.seat,
          threat = d.drive && front(d.a).dot(c.p.clone().sub(d.p).normalize()) > 0.85,
          cost =
            range +
            (same && d.hp > 22 ? 9 : 0) +
            (busy(d) ? 11 : 0) -
            (threat ? 6 : 0) -
            (d.seat === c.mark ? 4 : 0) -
            (d.hp < 20 ? 4 : 0);
        if (cover === d || wing === d) {
          other = d;
          break;
        }
        cost < low && ((other = d), (low = cost));
      }
    }
    c.mark !== other.seat &&
      ((c.mark = other.seat),
      (c.think = 0),
      (c.commitment = 0),
      c.seat === 0 && say("转移锁定　" + other.s.name, 0.79));
  }
  function pairStep(q) {
    const field = cars,
      one = A,
      two = B,
      sa = field[q.a],
      sb = field[q.b],
      player = !q.a,
      oldStop = stop,
      oldLabel = callout,
      oldTime = callTime,
      oldHit = hitGlow,
      oldFlash = whiteTime,
      oldFx = impactFX;
    (player ||
      (q.savedPoint ?? (q.savedPoint = V()),
      q.savedPoint.copy(collisionPoint),
      q.savedNormal ?? (q.savedNormal = V()),
      q.savedNormal.copy(impactNormal),
      q.savedShake ?? (q.savedShake = V()),
      q.savedShake.copy(shakeDir)),
      q.point && (collisionPoint.copy(q.point), impactNormal.copy(q.normal)),
      (A = sa),
      (B = sb),
      (cars = [sa, sb]),
      (sa.id = 0),
      (sb.id = 1),
      (exchange = q.beat),
      (peril = q.tip),
      (clinch = q.hold),
      (hitDelay = q.delay),
      (overlap = q.touch));
    try {
      if (peril) tickPeril(peril);
      else if (exchange) {
        const s = exchange;
        (player ||
          ((s.pressTime += DT),
          s.leftPull == null &&
            ((s.leftPull =
              decision() < [0.12, 0.32, 0.55][config.level] ? mix(s.start + 0.02, s.end - 0.02, decision()) : 1 / 0),
            (s.leftTap = 0.24 + 0.06 * decision())),
          s.t >= s.leftPull && !s.tried[0] && tryPull(s, 0),
          s.kind !== "side" &&
            s.t >= s.leftTap &&
            (addPressure(s, 0), (s.leftTap += [0.316, 0.226, 0.17][config.level] * (0.88 + 0.24 * decision())))),
          tickExchange(s));
      } else if (clinch > 0) {
        clinch = max(0, clinch - DT);
        for (const c of cars)
          (c.prev.copy(c.p),
            (c.pa = c.a),
            c.cell &&
              (c.seat ? c.strategy === "meet" : forwardHeld(keys)) &&
              (c.v.addScaledVector(front(c.a), 21 * motorPower(c) * DT), spend(c, ENERGY.throttle * DT)));
        rnd() < 0.43 && burst(collisionPoint, 3, 16759648, 0.52, impactNormal);
      } else clash();
      (overlap || clinch || exchange
        ? (q.point ?? (q.point = V()),
          q.point.copy(collisionPoint),
          q.normal ?? (q.normal = V()),
          q.normal.copy(impactNormal))
        : (q.point = null),
        (q.beat = exchange),
        (q.tip = peril),
        (q.hold = clinch),
        (q.delay = hitDelay),
        (q.touch = overlap));
    } finally {
      ((sa.id = sa.seat),
        (sb.id = sb.seat),
        (cars = field),
        (A = one),
        (B = two),
        (exchange = peril = null),
        (clinch = hitDelay = 0),
        (overlap = !1),
        player ||
          ((stop = oldStop),
          (callout = oldLabel),
          (callTime = oldTime),
          (hitGlow = oldHit),
          (whiteTime = oldFlash),
          (impactFX = oldFx),
          collisionPoint.copy(q.savedPoint),
          impactNormal.copy(q.savedNormal),
          shakeDir.copy(q.savedShake)));
    }
  }
  function separate(a, b, holdA, holdB) {
    if (
      !liveCar(a) ||
      !liveCar(b) ||
      (holdA && holdB) ||
      a.p.distanceToSquared(b.p) > 64 ||
      ((a.vault || b.vault) && abs(bankAbove(a) - bankAbove(b)) > BOWL.clearance)
    )
      return;
    const aa2 = zones(a),
      bb = zones(b);
    let pen = 0,
      n;
    for (const [x, r] of aa2)
      for (const [y, s] of bb) {
        const vec = y.clone().sub(x),
          len = vec.length(),
          d = r + s - len;
        d > pen && ((pen = d), (n = len > 1e-5 ? vec.multiplyScalar(1 / len) : V(1, 0, 0)));
      }
    if (!n) return;
    const f = holdA ? 0 : holdB ? 1 : 0.5,
      rel = max(0, a.v.clone().sub(b.v).dot(n));
    if (mates(a, b) && rel > 8 && (a.strategy === "catch" || b.strategy === "catch")) {
      const helper = a.strategy === "catch" ? a : b;
      if ((helper.lastSave || -2) < elapsed - 0.6) {
        helper.lastSave = elapsed;
        const center = a.p.clone().lerp(b.p, 0.5);
        ((center.y = groundY(center) + 0.76), burst(center, 34, 16762740, 0.58, n), sound.sample("clink", 0.26, 1.13));
      }
    }
    (a.p.addScaledVector(n, -pen * f),
      b.p.addScaledVector(n, pen * (1 - f)),
      a.v.addScaledVector(n, -1.15 * rel * f),
      b.v.addScaledVector(n, 1.15 * rel * (1 - f)));
  }
  function linkLane(lead, foe) {
    if (clock <= 0 || !liveCar(lead) || !liveCar(foe) || mates(lead, foe)) return null;
    const c = cars[lead.seat ^ 2],
      target = cars[foe.seat ^ 2];
    if (
      !c.seat ||
      !target.seat ||
      !liveCar(c) ||
      !liveCar(target) ||
      busy(c) ||
      busy(target) ||
      c.rim ||
      target.rim ||
      c.prep ||
      target.prep ||
      c.stun > 0 ||
      c.vault ||
      target.vault ||
      c.ult ||
      target.ult ||
      c.pivotLeft ||
      c.returnTime ||
      c.lockout > 0 ||
      c.drive ||
      !chargedSkill(c)
    )
      return null;
    const diff = target.p.clone().sub(c.p),
      gap = diff.length(),
      formation = c.p.clone().sub(lead.p),
      line = foe.p.clone().sub(lead.p).normalize();
    if (
      gap < 7 ||
      gap > ULT_RANGE ||
      formation.lengthSq() > ULT_RANGE * ULT_RANGE ||
      abs(formation.dot(line)) > 18 ||
      (diff.multiplyScalar(1 / gap), front(c.a).dot(diff) < 0.7)
    )
      return null;
    const across = V(line.z, 0, -line.x),
      left = formation.dot(across),
      right = target.p.clone().sub(foe.p).dot(across);
    return left * right <= 0 ||
      min(abs(left), abs(right)) < 5.25 ||
      (diff.dot(line) < 0.4 && min(abs(left), abs(right)) < 9.25)
      ? null
      : { c, target, diff };
  }
  function wingLaunch(u) {
    const shots = [];
    for (const lead of u.list) {
      const lane = linkLane(lead, lead === u.list[0] ? u.victim : u.list[0]);
      if (!lane) continue;
      const { c, target, diff } = lane,
        powered = canEnhance(c);
      spend(c, powered ? ENERGY.enhanced : ENERGY.ultimate, !0) &&
        (stopMotor(c),
        (c.mark = target.seat),
        (c.enhanced = powered),
        (c.en = 0),
        c.casts++,
        (c.reserve = null),
        (c.hold = c.tapBuffer = c.drive = c.driftTime = c.faceTime = c.omega = 0),
        (c.skid = !1),
        (c.a = c.pa = u.heading[c.seat] = atan2(diff.x, diff.z)),
        (c.linkedCasts = (c.linkedCasts || 0) + 1),
        shots.push(c));
    }
    return shots;
  }
  function exitCar(c) {
    ((c.overturned || (c.hp <= 0 && c.heavyHit)) &&
      !c.falling &&
      c.lastStriker != null &&
      ((c.exitRoll = throwPlan(c, !!c.heavyHit, cars[c.lastStriker])), (c.exitRoll.localTime = 0)),
      (c.dead = c.out = !0),
      (c.removedAt = elapsed),
      (c.hold = c.drive = c.ult = c.boost = c.faceTime = 0),
      (c.chargeTarget = void 0),
      (c.prep = 0),
      (c.air = c.rim = null),
      c.v.set(0, 0, 0),
      c.prev.copy(c.p),
      stopMotor(c),
      breakPivot(c),
      !c.falling && !c.exitRoll && burst(c.p.clone().setY(groundY(c.p) + 0.66), 54, c.s.hot, 0.81),
      sound.sample("land", 0.46, 0.9),
      say(c.seat === 0 ? "你已退场　·　观战队友" : (c.seat === 2 ? "队友" : "对手") + c.s.name + "退场", 1.17),
      c.seat || (keys.clear(), edges.clear()));
  }
  const remaining = (side2) => cars.filter((c) => !c.out && (c.seat & 1) === side2);
  function result() {
    for (const c of cars)
      c.out ||
        busy(c) ||
        ((c.overturned || c.hp <= 0 || (c.falling && c.p.y <= FLOOR) || (!c.cell && c.stalled >= 0.72 && !c.falling)) &&
          exitCar(c));
    const left = remaining(0),
      right = remaining(1);
    if (pairs.some((q) => q.beat || q.tip || q.hold > 0)) return;
    if (!left.length || !right.length)
      return end(
        !left.length && !right.length ? -1 : left.length ? 0 : 1,
        !left.length && !right.length ? "双方全部退场" : left.length ? "对方全员退场" : "我方全员退场",
      );
    if (clock > 0) return;
    const hp = (arr) => arr.reduce((total, c) => total + c.hp, 0),
      diff = left.length - right.length || hp(left) - hp(right);
    end(
      abs(diff) < 1e-3 ? -1 : diff > 0 ? 0 : 1,
      left.length !== right.length ? "时间到 · 存活数判定" : "时间到 · 全队耐久判定",
    );
  }
  function end(winner, why) {
    const remain = [remaining(0), remaining(1)],
      champion = winner < 0 ? A : remain[winner][0];
    ((stop = 0), (cin = exchange = peril = current = null));
    for (const c of cars)
      ((c.air = c.rim = null), (c.ult = c.drive = c.hold = c.boost = 0), stopMotor(c), breakPivot(c));
    const rolls = cars.filter((c) => c.exitRoll && c.exitRoll.localTime < 1.6).map((c) => c.exitRoll);
    ((finish = {
      winner,
      label: why,
      record: roundRecord(winner, why),
      t: 0,
      duration: rolls.length ? 2.37 : 1.42,
      rolls,
      stops: [],
      explode: !1,
      focus: champion.p.clone(),
      from: camera.position.clone(),
      at: look.clone(),
      teamIds: remain.map((row) => row.map((c) => c.seat)),
      hero: champion.seat,
    }),
      (state = "finish"),
      keys.clear(),
      edges.clear());
  }
  function background(c, o) {
    if (!c.seat || !o.seat || c === focus() || o === focus() || cin) return !1;
    if (c.prep || o.prep || busy(c) || busy(o)) return !0;
    const enhanced = canEnhance(c);
    return (
      spend(c, enhanced ? ENERGY.enhanced : ENERGY.ultimate, !0) &&
        ((c.enhanced = enhanced),
        (c.en = 0),
        c.casts++,
        (c.reserve = null),
        (c.hold = c.drive = 0),
        (c.prep = 0.62),
        (c.chargeTarget = o.seat),
        (c.a = c.pa = atan2(o.p.x - c.p.x, o.p.z - c.p.z)),
        c.v.multiplyScalar(0.1),
        stopMotor(c),
        wave(c.p.clone().setY(groundY(c.p) + 0.13), c.s.hot, 3.9, 0.55)),
      !0
    );
  }
  function charging(c) {
    if (!c.prep) return !1;
    const o = cars[c.chargeTarget];
    return c.stun || c.falling || !liveCar(o) || busy(c)
      ? ((c.prep = 0), (c.enhanced = !1), !1)
      : (c.prev.copy(c.p),
        (c.pa = c.a),
        (c.rpm = 1),
        (c.hold = 0.9),
        (c.prep = max(0, c.prep - DT)),
        c.prep ||
          ((c.ult = 0.625),
          (c.lockout = 1.25),
          (c.boost = 0.52),
          (c.hold = 0),
          (c.reload = 1),
          c.v.copy(front(c.a)).multiplyScalar(50),
          burst(c.p, 48, c.s.hot, 0.8),
          sound.sample("rushAir", 0.37, 1.1)),
        !0);
  }
  function step() {
    (isCrown() && advancePylons(), (elapsed += DT), (clock = max(0, clock - DT)));
    for (const c of cars)
      if (c.out && c.exitRoll) {
        const r = c.exitRoll;
        ((r.localTime += DT),
          sampleThrow(r, r.localTime),
          !r.touched &&
            r.phase >= 1 &&
            !r.dropped &&
            ((r.touched = !0), burst(r.position, 70, 16758360, 0.72, r.dir), sound.sample("land", 0.66, 0.89)),
          r.localTime > 2.1 && (c.exitRoll = null));
      }
    ((current = exchange = peril = null), (clinch = 0), (overlap = !1));
    const fixed = /* @__PURE__ */ new Set();
    for (const q of pairs)
      ((q.delay = max(0, q.delay - DT)),
        (q.beat || q.tip || q.hold > 0) && (fixed.add(q.a), fixed.add(q.b), pairStep(q)));
    if (clock <= 0) {
      (publishContact(), clearEdges(), result());
      return;
    }
    for (const c of cars) c.out || fixed.has(c.seat) || (select(c), charging(c) || drive(c, mark(c), DT));
    const start2 = cycle++ % pairs.length;
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < pairs.length; i++) {
        const q = pairs[(i + start2) % pairs.length],
          a = cars[q.a],
          b = cars[q.b];
        if (
          !(!!(a.ult || b.ult) != (pass === 0) || q.visited === cycle) &&
          ((q.visited = cycle), !(!liveCar(a) || !liveCar(b)))
        ) {
          if (fixed.has(q.a) || fixed.has(q.b)) {
            !q.beat && !q.tip && !q.hold && separate(a, b, fixed.has(q.a), fixed.has(q.b));
            continue;
          }
          if (a.p.distanceToSquared(b.p) > 65) {
            q.touch = !1;
            continue;
          }
          (pairStep(q), (q.beat || q.tip || q.hold > 0) && (fixed.add(q.a), fixed.add(q.b)));
        }
      }
    for (const i of [0, 1]) separate(cars[i], cars[i + 2], fixed.has(i), fixed.has(i + 2));
    if (isCrown()) for (const c of cars) liveCar(c) && !fixed.has(c.seat) && resolvePylons(c);
    if ((publishContact(), clearEdges(), result(), active() && !finish))
      for (const c of cars) !c.out && !liveCar(cars[c.mark]) && select(c);
  }
  function publishContact() {
    ((current = pairs.find((q) => !q.a && (q.beat || q.tip)) || null),
      (exchange = current?.beat || null),
      (peril = current?.tip || null));
    const contact2 = current || pairs.find((q) => !q.a && q.touch);
    (contact2?.point && (collisionPoint.copy(contact2.point), impactNormal.copy(contact2.normal)),
      (overlap = pairs.some((q) => !q.a && q.touch)),
      (clinch = pairs.find((q) => !q.a && q.hold > 0)?.hold || 0));
  }
  return {
    active,
    start,
    mark,
    watched,
    focus,
    step,
    cycleTarget,
    busy,
    background,
    withoutKeys,
    wingLaunch,
    linkLane,
    catchPoint,
    get pairs() {
      return pairs;
    },
    get elapsed() {
      return elapsed;
    },
  };
})();
function throwPlan(c, heavy, opponent = null) {
  const start = c.p.clone().setY(0),
    other = opponent || cars[1 - c.id],
    away = start.clone().sub(other.p).setY(0);
  (away.lengthSq() < 1e-3 && away.copy(front(c.a)).negate(), away.normalize());
  const dir = c.v.clone().setY(0);
  ((dir.lengthSq() < 0.01 || dir.dot(away) < 0) && dir.copy(away), dir.normalize().lerp(away, 0.14).normalize());
  const force = clamp(max(c.speed, c.v.dot(dir)) / 35),
    lateral = !!c.tip?.sideRoll,
    launchSpeed = lateral ? 6.8 + force * 4.2 : heavy ? 19.5 + force * 11.2 : 11.3 + force * 8.7,
    flight = lateral ? 0.47 + 0.065 * force : (heavy ? 0.71 : 0.61) + 0.104 * force,
    height = lateral ? 0.94 + 0.28 * force : (heavy ? 2.81 : 2.36) + force * 0.62,
    glide = launchSpeed * (lateral ? 0.39 : heavy ? 0.52 : 0.46),
    slideTime = 0.28 + 0.023 * glide,
    airborne = launchSpeed * flight,
    skate = 0.5 * glide * slideTime,
    distance = airborne + skate,
    fromLift = c.tip && !lateral ? max(0, 2.1 * sin(c.tip.angle)) : 0,
    bounce = lateral ? 0.105 : 0.19 + 0.11 * force,
    hopTime = 0.17 + 0.07 * force,
    axis = c.tip?.axis.clone() || V(dir.z, 0, -dir.x),
    arm = collisionPoint.clone().sub(start).dot(axis),
    twist = clamp(c.omega * 0.16 - arm * 0.16, -0.85, 0.85) * (lateral ? 0.35 : 1),
    radius = openArena() ? R + 0.44 : R - (vehicleId(c) === 1 ? 3.8 : 3.26),
    b = start.dot(dir),
    edge = max(0, sqrt(max(0, b * b + radius * radius - start.lengthSq())) - b),
    wall2 = start.clone().addScaledVector(dir, edge),
    normal = wall2.clone().normalize(),
    rebound = dir
      .clone()
      .addScaledVector(normal, -1.78 * dir.dot(normal))
      .multiplyScalar(0.48);
  return {
    id: c.id,
    start,
    dir,
    axis,
    twist,
    yaw: c.a,
    distance,
    flight,
    height,
    edge,
    wall: wall2,
    rebound,
    heavy,
    launchSpeed,
    airborne,
    skate,
    glide,
    slideTime,
    fromLift,
    bounce,
    hopTime,
    open: openArena(),
    position: start.clone(),
    center: start.clone(),
    from: c.tip?.angle || 0,
    angle: c.tip?.angle || 0,
    lift: 0,
    phase: 0,
    speed: 0,
    touched: !1,
    bounced: !1,
    wallHit: !1,
    dropped: !1,
    skidTime: 0,
  };
}
function sampleThrow(r, seconds) {
  const t = max(0, seconds),
    u = clamp(t / r.flight),
    land = t - r.flight,
    slide = clamp(land / r.slideTime),
    after = slide * (2 - slide),
    travel = r.airborne * u + r.skate * after,
    fall = r.open && travel > r.edge;
  if (
    ((r.offTime = 0),
    (r.phase = u),
    (r.speed = land < 0 ? r.launchSpeed : r.glide * (1 - slide)),
    r.position.copy(r.start).addScaledVector(r.dir, travel),
    travel > r.edge)
  )
    if (fall) {
      const beyond = travel - r.edge,
        leave =
          r.edge <= r.airborne
            ? r.edge / r.launchSpeed
            : r.flight + r.slideTime * (1 - sqrt(max(0, 1 - (r.edge - r.airborne) / r.skate)));
      ((r.offTime = max(0, t - leave)),
        r.position.copy(r.wall).addScaledVector(r.dir, 3.05 * (1 - Math.exp(-beyond / 3.05))));
      const clearance = R + 0.44 + 3.11 * (1 - Math.exp(-5 * r.offTime));
      r.position.length() < clearance && r.position.setLength(clearance);
    } else r.position.copy(r.wall).addScaledVector(r.rebound, travel - r.edge);
  const hop = clamp(land / r.hopTime),
    tap = clamp((land - r.hopTime) / (0.49 * r.hopTime));
  if (
    ((r.lift =
      r.fromLift * (1 - u) +
      4 * (r.height - r.fromLift * 0.41) * u * (1 - u) +
      4 * r.bounce * (hop * (1 - hop) + 0.21 * tap * (1 - tap))),
    (r.angle = mix(r.from, PI, u)),
    land > 0 && (r.angle += 0.119 * sin(land * 24) * Math.exp(-land * 7.3)),
    fall)
  ) {
    const duration = r.offTime;
    ((r.lift = max(FLOOR, r.lift - 11.6 * duration * duration)),
      (r.angle += min(duration, 1.05) * 0.62 * (1 - smooth(0.32, 0.88, duration))));
  }
  return ((r.dropped = fall), r.center.copy(r.position).setY(1.31 + r.lift), travel);
}
function prepareHull(model) {
  const shell = model.root.getObjectByName("ShellBatches"),
    pieces = shell ? [shell] : ["Body", "Chassis"].map((name) => model.root.getObjectByName(name));
  (pieces.push(model.carrier, ...model.wheels.map((item) => item.w)), model.root.updateMatrixWorld(!0));
  const unique = /* @__PURE__ */ new Set(),
    points = [],
    v = V();
  for (const node of pieces)
    node.traverse((mesh2) => {
      if (!mesh2.isMesh) return;
      const pos = mesh2.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh2.matrixWorld);
        const key2 = (Math.round(v.x * 16) + 128) * 131072 + Math.round(v.y * 32) * 512 + Math.round(v.z * 16) + 256;
        unique.has(key2) || (unique.add(key2), points.push(v.x, v.y, v.z));
      }
    });
  ((model.hull = new Float32Array(points)),
    (model.floorShade = shadow(scene, 5.25, 7.5, 0, 0)),
    (model.floorShade.visible = !1));
}
function supportHeight(m) {
  const normal = up.clone().applyQuaternion(m.root.quaternion.clone().invert()),
    a = m.hull;
  let low = 1 / 0;
  for (let i = 0; i < a.length; i += 3) low = min(low, a[i] * normal.x + a[i + 1] * normal.y + a[i + 2] * normal.z);
  return -low;
}
const flipQuaternion = new T.Quaternion(),
  pivotOffset = V();
function poseFlight(c, m, yaw) {
  m.floorShade.visible = !1;
  const r = state === "finish" ? finish?.rolls?.find((x) => x.id === c.id) : state === "fight" ? c.exitRoll : null,
    tipping = !r && live() && c.tip,
    air = !r && live() && !c.falling && c.air,
    falling = c.falling && racing() && !r;
  if (!r && !air && !falling && !tipping) return;
  const p = m.root.position;
  let lift, axis, angle2;
  if (r)
    (p.copy(r.position),
      (yaw =
        r.yaw + r.twist * (r.phase + 0.24 * smooth(r.flight, r.flight + 0.96, (finish?.t || 0) + (r.localTime || 0)))),
      (lift = r.lift),
      (axis = r.axis),
      (angle2 = r.angle));
  else if (tipping) ((axis = tipping.axis), (angle2 = tipping.angle), (lift = 0));
  else if (falling) {
    const q = clamp(c.topple / 2.04);
    axis = V(p.z, 0, -p.x).normalize();
    const t = finish?.t || 0,
      hop = clamp(t / 0.31),
      tap = clamp((t - 0.31) / 0.155),
      rebound = 4 * hop * (1 - hop) + 0.24 * 4 * tap * (1 - tap);
    ((angle2 = PI * q + 0.186 * sin(t * 17) * Math.exp(-t * 4.7)),
      (lift = max(FLOOR, p.y) + 4 * q * (1 - q) * 1.14 + 0.39 * rebound));
  } else {
    const q = clamp(air.t / air.duration);
    ((lift = air.height * 4 * q * (1 - q)),
      (angle2 = (air.from || 0) * (1 - smooth(0, 0.91, q)) + air.pitch * sin(q * PI) * (1.12 - 0.36 * q)),
      (axis = air.axis));
  }
  ((m.under.visible = !1),
    m.chassis.rotation.set(0, 0, 0),
    (m.chassis.position.y = 0),
    m.root.quaternion.setFromAxisAngle(up, yaw),
    m.root.quaternion.premultiply(flipQuaternion.setFromAxisAngle(axis, angle2)),
    pivotOffset.set(0, 1.31, 0).applyQuaternion(m.root.quaternion));
  const shade = m.floorShade,
    surface = falling || r?.dropped ? FLOOR : 0;
  ((shade.visible = !0),
    shade.position.set(p.x, surface + 0.026, p.z),
    shade.rotation.set(-PI / 2, yaw, 0, "YXZ"),
    (shade.material.opacity = 0.82 / (1 + max(0, lift - surface) * 1.2)));
  const centerY = 1.31 + lift;
  (p.sub(pivotOffset),
    (p.y = centerY - pivotOffset.y),
    (p.y = max(p.y, surface + supportHeight(m) + 8e-3)),
    r && (r.center.y = p.y + pivotOffset.y));
}
function catchImpact(point) {
  const p = point.clone().setY(FLOOR + 0.081),
    v = V(),
    at = V();
  (hotSpot.position.copy(p).addScaledVector(up, 1.14), (hotSpot.intensity = 55), wave(p, 16761973, 3.37, 0.34));
  for (let j = 0; j < 76; j++) {
    const a = j * 2.39996,
      speed = 2.8 + ((j * 17) % 31) * 0.247;
    (v.set(sin(a) * speed, 1.8 + ((j * 31) % 23) * 0.215, cos(a) * speed),
      at.copy(p).addScaledVector(v, 0.105),
      emit(at, v, j % 4 ? 16087329 : 16765063, 0.38 + 0.035 * (j % 11), 0.023 + 8e-3 * (j % 5), 20, FLOOR));
  }
  (sound.note(107, 37, 0.38, 0.38, "sine"), (shadowAge = 1 / 0));
}
function updateThrows(dt) {
  if (state === "finish") {
    finish.fallen && !finish.landed && ((finish.landed = !0), catchImpact(finish.fallen.p));
    for (const stop2 of finish.stops) {
      const c = stop2.car,
        q = clamp(finish.t / 0.83),
        next = stop2.start.clone().addScaledVector(stop2.slide, q * (2 - q));
      (canShift(c, next.clone().sub(c.p)) && c.p.copy(next),
        (c.wheel += c.v.dot(front(c.a)) * dt * (1 - q)),
        (c.rpm *= Math.exp(-dt * 6)));
    }
    for (const r of finish.rolls) {
      const travel = sampleThrow(r, finish.t + (r.localTime || 0)),
        point = r.position.clone();
      if (
        ((point.y = groundY(point) + 0.17),
        !r.open &&
          travel >= r.edge &&
          !r.wallHit &&
          ((r.wallHit = !0),
          burst(r.wall.clone().setY(max(0.4, r.center.y)), 72, 16752964, 0.74),
          sound.sample("land", 0.44, 1.17)),
        r.dropped)
      ) {
        !r.groundHit &&
          r.lift <= FLOOR &&
          ((r.groundHit = !0), catchImpact(r.position), sound.sample("land", 0.77, 0.86));
        continue;
      }
      (r.phase >= 1 &&
        !r.touched &&
        ((r.touched = !0),
        burst(point, 145, 16751161, 0.83, r.dir),
        wave(point, 16766608, 3.85, 0.38),
        sound.sample("land", 0.91, 0.92),
        sound.note(102, 31, 0.26, 0.58, "sine"),
        (hitGlow = max(hitGlow, 0.32)),
        shakeDir.copy(r.axis),
        collisionPoint.copy(point),
        (shadowAge = 1 / 0)),
        finish.t + (r.localTime || 0) >= r.flight + r.hopTime &&
          !r.bounced &&
          ((r.bounced = !0),
          burst(point, 49, 16757342, 0.58),
          sound.sample("land", 0.43, 1.22),
          sound.sample("slide", 0.5, 1.08)),
        r.touched &&
          r.speed > 0.25 &&
          r.lift < 0.14 &&
          finish.t >= r.skidTime &&
          ((r.skidTime = finish.t + 0.032), burst(point, 7, 16749109, 0.41), skid(point, atan2(r.dir.x, r.dir.z))));
    }
  }
}
function throwCamera() {
  const [one, two] = finish.rolls,
    t = finish.t,
    focus = one.center.clone(),
    dir = one.dir;
  let extra = 0;
  two && (focus.lerp(two.center, 0.5), (extra = one.center.distanceTo(two.center) * 0.69));
  const sideView = one.axis.clone();
  sideView.dot(finish.from.clone().sub(one.start)) < 0 && sideView.negate();
  const approach = smooth(0.025, 0.66, t),
    land = smooth(one.flight - 0.1, one.flight + 0.62, t),
    close = 1 - smooth(0.12, 0.81, t),
    range = 12.2 + extra - 2.05 * land + close * 2.5,
    eye = focus
      .clone()
      .addScaledVector(sideView, range)
      .addScaledVector(dir, -range * (0.35 + 0.18 * land));
  eye.y = max(2.4, focus.y + 2.6 + 1.2 * close - 1.36 * land);
  const outer = hypot(eye.x, eye.z);
  if (outer > R + 4.8) {
    const k = (R + 4.8) / outer;
    ((eye.x *= k),
      (eye.z *= k),
      (eye.y = max(eye.y, focus.y + sqrt(max(0, range * range - (eye.x - focus.x) ** 2 - (eye.z - focus.z) ** 2)))));
  }
  if (one.dropped && !two) {
    const radial = one.position.clone().normalize(),
      tangent = V(radial.z, 0, -radial.x);
    tangent.dot(sideView) < 0 && tangent.negate();
    const perch = radial.multiplyScalar(R + 4.05).addScaledVector(tangent, 6.35);
    ((perch.y = max(6.25, focus.y + 6.8)), eye.lerp(perch, smooth(0, 0.47, one.offTime)));
  }
  return (
    goal.copy(finish.from).lerp(eye, approach),
    watch.copy(finish.at).lerp(focus, smooth(0, 0.35, t)),
    watch.addScaledVector(dir, 0.48 * (1 - land) * approach),
    mix(finish.fov, 45.5 - 2.8 * land, approach)
  );
}
function ledgeCamera(c) {
  const radial = V(c.p.x, 0, c.p.z).normalize(),
    tangent = V(radial.z, 0, -radial.x);
  tangent.dot(camera.position) < 0 && tangent.negate();
  const q = finish ? smooth(0, 1.48, finish.t) : 0;
  return (
    goal
      .copy(radial)
      .multiplyScalar(R + 5.18)
      .addScaledVector(tangent, 7.16 - q * 0.93),
    (goal.y = 8.6 - 2.93 * q),
    watch.copy(c.p).addScaledVector(up, 1.54),
    52 - 6 * q
  );
}
function progressMatch() {
  if (state === "score") {
    if (mode === "practice" && replayDrill()) {
      practice(replayDrill());
      return;
    }
    begin(demo, demoId, inSeries() && !series.done);
  }
}
function displayResult() {
  const { winner, label, record } = finish,
    retry = mode === "practice" && replayDrill(),
    retryTilt = retry && winner === 1 && (label === "失衡翻覆" || label === "高速侧翻"),
    rollover = cars.find((c) => c.overturned),
    outcome = rollover ? label + "　·　" + rollover.s.name + " 剩余耐久 " + Math.ceil(rollover.hp) + "%" : label,
    won = winner === localSeat(),
    draw2 = winner < 0,
    seriesMode = inSeries(),
    end = seriesMode && series.done;
  let header = demo ? "演示结束" : draw2 ? "平局" : won ? "胜利" : "惜败";
  (seriesMode && !draw2 && (header = end ? (won ? "对决胜利" : "对决落败") : won ? "本局胜利" : "本局落败"),
    text("conclusion", retryTilt ? "救车失误" : header),
    text(
      "roundBadge",
      seriesMode
        ? (venueId ? venueNames[venueId] + "    /    " : "雾岭公开赛    /    ") +
            (end ? "全场战报" : "第 " + series.rounds.length + " 局")
        : demo
          ? "战车工坊    /    绝招演示"
          : formats[mode].name + "    /    赛后战报",
    ));
  const elapsed = end ? series.rounds.reduce((value, round) => value + round.time, 0) : record.time;
  if (
    (text(
      "cause",
      demo
        ? spec[demoId].name + " · " + spec[demoId].skill + "　/　" + label
        : retryTilt
          ? rollover
            ? "剩余耐久 " + Math.ceil(rollover.hp) + "%　·　金区按 L 救回侧翻"
            : "白针进入金区时按一次 L，提前按会错过机会"
          : mode === "practice"
            ? rollover
              ? outcome
              : label + "　·　练习结束"
            : outcome +
              "　·　" +
              (end ? "全场 " : "本局 ") +
              elapsed +
              " 秒" +
              (seriesMode && draw2 ? "　·　平局加赛" : ""),
    ),
    show("seriesResult", seriesMode),
    show("scoreStats", !demo),
    show("resetPrompt", mode === "practice"),
    mode === "practice" &&
      text(
        "resetPrompt",
        retry ? retry.replace(/^(Key|Digit)/, "") + "　重试本项　 /　 R　复位练习" : "R　复位练习　 /　 T　台边反击",
      ),
    seriesMode)
  ) {
    (text("scoreCarA", seatName(0)),
      text("scoreCarB", seatName(1)),
      text("finalA", series.wins[0]),
      text("finalB", series.wins[1]));
    const history = $("roundHistory"),
      rounds = series.rounds;
    (history.replaceChildren(),
      history.classList.toggle("long", rounds.length > 3),
      (history.title = rounds
        .map(
          ({ winner: winner2 }, i) =>
            "第" + (i + 1) + "局" + (winner2 < 0 ? "平" : winner2 !== localSeat() ? "负" : "胜"),
        )
        .join("  ")),
      rounds.length > 4 && history.append("…"));
    for (let i = max(0, rounds.length - 4); i < rounds.length; i++) {
      const place = rounds[i].winner,
        mark = document.createElement("span");
      ((mark.className =
        (place < 0 ? "draw" : place !== localSeat() ? "loss" : "win") + (i === rounds.length - 1 ? " fresh" : " past")),
        mark.append(
          document.createElement("i"),
          "R" + (i + 1) + " " + (place < 0 ? "平" : place !== localSeat() ? "负" : "胜"),
        ),
        history.append(mark));
    }
  }
  if (!demo) {
    const records = end ? series.rounds : [record],
      sum = (key2) => records.reduce((value, item) => value + item.cars[localSeat()][key2], 0);
    (text("landings", sum("attacks")),
      text("damage", sum("damage")),
      text("defence", sum("meets")),
      text("ultCount", sum("casts")));
  }
  if (
    (text(
      "restart",
      retry
        ? {
            KeyG: "再练对拼",
            Digit1: "再练硬扛",
            KeyP: "再练机动",
            KeyI: "再练飞跃",
            KeyT: "再练反击",
            KeyZ: "再练低能量",
            KeyX: "再练对顶",
            KeyM: "再练卸力",
            KeyV: "再练侧咬",
            KeyN: "再练脱身",
            KeyY: "再练侧撞",
            KeyO: "再练救车",
            KeyB: "再练救车",
          }[retry]
        : demo
          ? "再看一次"
          : seriesMode
            ? end
              ? "再战一场"
              : draw2
                ? "重新争分"
                : "下一局"
            : "再战一局",
    ),
    $("score").classList.toggle("lost", !won && !draw2),
    inSquad())
  )
    squadView.result();
  else if (victory.start()) return;
  const base = draw2 ? 294 : won ? 392 : 261;
  [1, won ? 1.25 : 0.89, won ? 1.5 : 0.75, won ? 2 : 0.67].forEach((k, i) =>
    sound.note(base * k, base * k, i === 3 ? 0.61 : 0.24, 0.13, "triangle", i * 0.13),
  );
}
function verdictCamera(ratio) {
  const winner = cars[finish.winner < 0 ? 0 : finish.winner],
    v = winner.dead || winner.falling ? V() : winner.p,
    left = front(winner.a - 0.83).dot(v),
    right = front(winner.a + 0.83).dot(v),
    a = winner.a + (v.length() > R - 9 && left < right ? -0.83 : 0.83) + 0.08 * sin(realT * 0.36);
  (watch.copy(v).addScaledVector(up, 1.19),
    goal
      .copy(v)
      .addScaledVector(front(a), ratio < 1 ? 12 : 10.6)
      .addScaledVector(up, 3.65));
}
function drawRadar() {
  const A2 = viewingCar(),
    B2 = viewingEnemy(),
    ctx = $("radar").getContext("2d"),
    r = 86,
    scale = r / R;
  (ctx.clearRect(0, 0, 204, 204), ctx.save(), ctx.translate(102, 102));
  const disk = (x, y, w, color) => {
    (ctx.beginPath(), ctx.arc(x, y, w, 0, TAU), (ctx.fillStyle = color), ctx.fill());
  };
  (disk(0, 0, 96, "#0e10169e"), (ctx.strokeStyle = "#fff0ca46"), (ctx.lineWidth = 1.75));
  for (const size of [r * 0.5, r])
    (size === r && (ctx.strokeStyle = R - A2.p.length() < 6 && openArena() ? "#ff6834" : "#ffe0a7bb"),
      ctx.beginPath(),
      ctx.arc(0, 0, size, 0, TAU),
      ctx.stroke());
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    (ctx.moveTo(cos(a) * r, sin(a) * r), ctx.lineTo(cos(a) * (r - 5), sin(a) * (r - 5)));
  }
  (ctx.stroke(), liftRadar(ctx, A2.a, scale));
  const right = side(A2.a),
    f = front(A2.a),
    coords = (c) => [-c.p.dot(right) * scale, -c.p.dot(f) * scale],
    [ax3, ay] = coords(A2),
    [bx, by] = coords(B2);
  ((ctx.strokeStyle = "#fff3bc75"), ctx.beginPath(), ctx.moveTo(ax3, ay), ctx.lineTo(bx, by), ctx.stroke());
  const tint = [
    "#ffcc70",
    "#e8acff",
    "#fff1a2",
    "#ffb358",
    "#86aaff",
    "#78edff",
    "#92dbff",
    "#dd99ff",
    "#ff9f6d",
    "#f0a0ff",
  ];
  if (inSquad())
    for (const car2 of cars) {
      if (car2 === A2 || car2 === B2 || car2.out) continue;
      const [x, y] = coords(car2);
      disk(x, y, 6, car2.id & 1 ? "#ff6556" : "#72faba");
    }
  const own = inSquad() ? "#71e9ff" : sameVehicle() ? "#58e7ff" : tint[vehicleId(A2)],
    other = inSquad() ? "#ffb850" : sameVehicle() ? "#ff8050" : tint[vehicleId(B2)];
  (disk(bx, by, 11, other + "55"),
    disk(bx, by, 6.8, other),
    disk(ax3, ay, 12, own + "45"),
    ctx.translate(ax3, ay),
    (ctx.fillStyle = own),
    ctx.beginPath(),
    ctx.moveTo(0, -12),
    ctx.lineTo(8, 9),
    ctx.lineTo(0, 5),
    ctx.lineTo(-8, 9),
    ctx.closePath(),
    ctx.fill(),
    ctx.restore());
}
function roundHUD() {
  const A2 = viewingCar(),
    B2 = viewingEnemy();
  (text("myName", seatName(A2.id)),
    text("enemyName", seatName(B2.id)),
    text("myTag", inSquad() ? (A2.id ? "观战" : "你") : "玩家"));
  const seriesMode = inSeries(),
    dist = A2.p.distanceTo(B2.p);
  if (
    (text("rules", seriesMode ? "第 " + (series.rounds.length + (finish ? 0 : 1)) + " 局" : formats[mode].name),
    show("winsA", seriesMode),
    show("winsB", seriesMode),
    seriesMode)
  )
    for (const [i, id] of ["winsA", "winsB"].entries()) {
      const markers = $(id).children;
      for (let j = 0; j < 2; j++) markers[j].classList.toggle("on", series.wins[i ^ localSeat()] > j);
    }
  (text(
    "opLevel",
    inSquad() ? "锁定" : W < 520 ? "AI" : mode === "practice" ? "训练" : levelNames[config.level] + " AI",
  ),
    text("enemyQ", floor(B2.en) + "%"),
    ($("enemyEnergy").style.transform = "scaleX(" + B2.en / 100 + ")"));
  const starting = state === "count";
  (show("roundIntro", starting),
    starting &&
      (text(
        "roundTitle",
        seriesMode
          ? series.wins.every((k) => k === 1)
            ? "决胜局"
            : "第 " + (series.rounds.length + 1) + " 局"
          : formats[mode].name,
      ),
      text(
        "roundDetail",
        inSquad()
          ? touch
            ? "一名队友　·　换敌后点对准"
            : "F 切换敌车　·　E 对准　·　C 全场"
          : isPetal()
            ? "直径 160 米　·　沿双翼高坡绕行"
            : isCrown()
              ? "直径 160 米　·　避开黄灯，沿坡台箭头冲刺"
              : isFalls()
                ? "直径 100 米　·　外圈亮红时注意收油"
                : isBowl()
                  ? "贴壁回切　·　沿箭头 50 km/h 冲坡腾空"
                  : venueId
                    ? "黄灯预警　·　绕行或减速至 30 km/h 以内"
                    : seriesMode
                      ? "三局两胜　·　击翻、击破、落台或断能"
                      : formats[mode].goal,
      )));
  const edge = R - A2.p.length();
  (show("radar", !starting && !dualView), !starting && !dualView && drawRadar());
  const anchor = B2.p
      .clone()
      .addScaledVector(up, 3.15 + bankAbove(B2))
      .project(camera),
    onScreen = anchor.z < 1 && anchor.z > 0 && abs(anchor.x) < 0.86 && anchor.y < 0.71 && anchor.y > -0.63;
  if ((show("target", !starting && !dualView && !B2.falling && onScreen && dist > 8.1), !$("target").hidden)) {
    const charging = B2.hold > 0.14;
    (($("target").style.left = anchor.x * 50 + 50 + "%"),
      ($("target").style.top = 50 - anchor.y * 50 + "%"),
      $("target").classList.toggle("danger", charging || B2.ult > 0),
      text("range", (B2.waveOn ? "气刃  " : B2.surge ? "加速  " : charging ? "蓄力  " : "") + Math.round(dist) + " m"));
  }
  show(
    "helpTurn",
    !starting &&
      !dualView &&
      !A2.pivotLeft &&
      !B2.falling &&
      !A2.falling &&
      !onScreen &&
      (dist > 8 || front(A2.a).dot(B2.p.clone().sub(A2.p)) < 0),
  );
  const edgeRisk = openArena() && edge < 7 && !A2.falling;
  ($("hud").classList.toggle("edgeRisk", edgeRisk),
    text(
      "driftState",
      A2.pivotLeft
        ? A2.pivotKind === 2
          ? "高速掉头"
          : "快速摆头"
        : A2.skid
          ? A2.driftTime > 0.16
            ? "松开加速"
            : "漂移中"
          : A2.boost > 0 && !A2.drive
            ? "加速中"
            : "漂移　SHIFT",
    ));
  const locked = "",
    reason = locked === "能源不足" ? "能源需 14%" : locked === "距离过远" ? "靠近至 " + ULT_RANGE + " m" : locked;
  text(
    "chargeLabel",
    reason ||
      (A2.cell < ENERGY.ultimate
        ? "能源需 14%"
        : A2.en >= 100 && dist > ULT_RANGE
          ? "靠近至 " + ULT_RANGE + " m"
          : canEnhance(A2)
            ? "强化 · 16%"
            : waveReady(A2)
              ? "普通 · 14%"
              : A2.s.skill),
  );
  const bar = $("rushFill");
  ((bar.style.transform =
    "scaleX(" + clamp(A2.hold || (A2.reload > 0 ? 1 - A2.reload / (0.72 + 0.35 * A2.power) : 1)) + ")"),
    bar.classList.toggle("winding", A2.hold > 0),
    text(
      "actionText",
      A2.pivotLeft
        ? touch
          ? "出弯点突击"
          : "出弯按 J 反冲"
        : A2.cell
          ? A2.returnTime > 0
            ? "回拉中　·　按 J 反冲"
            : A2.stun > 0.32
              ? "失衡"
              : A2.hold
                ? "突击蓄力  " + Math.round(A2.hold * 100) + "%　松开发动"
                : A2.drive
                  ? "突击"
                  : A2.reload > 0
                    ? "突击冷却  " + A2.reload.toFixed(1) + " s"
                    : chargedSkill(A2) && !locked && dist <= ULT_RANGE
                      ? (canEnhance(A2) ? "强化就绪" : "绝招就绪") + "　 Q / 空格"
                      : A2.pullCD > 0
                        ? "回拉冷却　" + A2.pullCD.toFixed(1) + " s"
                        : "J 突击　 U 气刃　 L 回拉"
          : "能源耗尽 · 惯性滑行",
    ));
}
function contestHUD() {
  const me = localSeat(),
    A2 = viewingCar(),
    B2 = viewingEnemy(),
    s = peril || exchange;
  if ((show("contest", !!s), $("hud").classList.toggle("engaged", !!s), !s)) {
    contestHUD.last = null;
    return;
  }
  const brace = s.kind === "brace",
    duel = brace || s.kind === "duel",
    tip = s.kind === "tip",
    striking2 = s.kind === "side" && s.striker === me,
    resisting = brace && s.striker !== me,
    watching = tip && s.car === B2,
    panel2 = $("contest");
  s !== contestHUD.last &&
    ((contestHUD.last = s),
    show("rollInfo", !!s.impact),
    s.impact &&
      (text("rollSpeed", Math.round(3.6 * s.impact.closing) + " km/h"),
      text("rollAngle", s.impact.degrees + "°"),
      text("rollBalance", Math.round(s.impact.balance) + "%")),
    text(
      "contestTitle",
      s.impact
        ? watching
          ? "对手即将侧翻"
          : "侧翻警报"
        : brace
          ? resisting
            ? s.powered
              ? "气刃硬扛"
              : "正面硬扛"
            : "绝招压制"
          : duel
            ? duelTitle()
            : tip
              ? watching
                ? "对手失衡"
                : "临界翻覆"
              : striking2
                ? "侧翼咬合"
                : "侧翼受制",
    ),
    show("tug", duel),
    show("pressKey", duel || striking2),
    show("pullKey", !striking2 && !watching),
    show("beatZone", !striking2 && !watching),
    ($("beatZone").style.left = (100 * s.start) / s.duration + "%"),
    ($("beatZone").style.width = (100 * (s.end - s.start)) / s.duration + "%"));
  const aim = s.t,
    active = aim >= s.start && aim <= s.end && !s.tried[me] && !striking2 && !watching;
  if (
    (panel2.classList.toggle("now", active),
    panel2.classList.toggle("good", s.good[me]),
    text("contestClock", (s.duration - aim).toFixed(2) + " s"),
    ($("beatNeedle").style.left = clamp(aim / s.duration) * 100 + "%"),
    duel)
  ) {
    (text("myTaps", seatName(me) + "　" + s.taps[me]), text("theirTaps", s.taps[1 - me] + "　" + seatName(B2.id)));
    const sign = me ? -1 : 1,
      diff = pressure(s) * sign,
      force = frontalForce(s) * sign;
    (text(
      "clashLead",
      brace
        ? resisting
          ? braceQuality(s) >= 0.55
            ? "卸力中"
            : "受压中"
          : "压制中"
        : diff === 0
          ? s.bias
            ? s.bias * sign > 0
              ? "气刃占优"
              : "气刃受压"
            : "相持"
          : diff > 0
            ? "领先 +" + diff
            : "落后 " + diff,
    ),
      ($("forceFill").style.width = 50 + force * 44 + "%"),
      $("pressKey").classList.toggle("pressed", s.t - s.last[me] < 0.083));
  }
  text(
    "pressKey",
    resisting ? "连点 J · 顶住" : duel ? "连点 J · 加力" : "按住 J · 施压　" + Math.round(s.held * 100) + "%",
  );
  const what = tip ? "救车" : duel ? "回拉" : "脱身";
  text(
    "pullKey",
    s.good[me]
      ? brace
        ? "回拉成功"
        : "回拉 +2"
      : s.miss || (active ? "现在按 L · " : aim > s.end ? "已错过 · " : "金区按 L · ") + what,
  );
}
function driveHUD() {
  const A2 = viewingCar();
  for (const [id, c] of [A2, viewingEnemy()].entries()) {
    const low = c.cell <= 15,
      reading = energyReading(c.cell);
    (text(
      "cellPct" + id,
      (c.cell > 0 && c.cell < 0.1 ? "<0.1" : reading.toFixed(c.cell < ENERGY.enhanced + 1 ? 1 : 0)) + "%",
    ),
      ($("cellFill" + id).style.transform = "scaleX(" + clamp(c.cell / 100) + ")"),
      $("cell" + id).classList.toggle("low", low));
  }
  (text("bladeRpm", revs(A2) + " RPM"),
    text(
      "airState",
      A2.cell === 0
        ? "动力中断"
        : clinch > 0 && A2.meets && callout.includes("顶")
          ? "正面对顶"
          : A2.waveOn
            ? "强化气刃"
            : revs(A2) > RESONANCE
              ? [
                  "龙牙气刃",
                  "魔王气刃",
                  "狮吼气浪",
                  "重炮气刃",
                  "雷霆气刃",
                  "银虎气浪",
                  "海王气浪",
                  "嗜血气浪",
                  "凤翎气浪",
                  "蜘蛛气浪",
                ][vehicleId(A2)]
              : "战刃转速",
    ),
    $("bladeInfo").classList.toggle("on", revs(A2) > RESONANCE));
  const s = A2.rim,
    active = s?.phase === "keys" && !exchange && !peril;
  if ((show("edgeBeat", active), $("hud").classList.toggle("atRim", !!s), !active)) return;
  const remain = clamp(1 - s.t / RIM_TIME),
    locked = s.step === 3,
    key2 = s.seq[1].slice(-1);
  (($("edgeDir").dataset.key = s.seq[1]),
    text("edgeGlyph", key2),
    text("edgeText", key2 === "A" ? "向左甩头" : "向右甩头"),
    text("edgeSeconds", ((remain * RIM_TIME) / rimScale()).toFixed(2) + " s"),
    text(
      "edgeCaption",
      s.miss ||
        (locked
          ? "反击就绪"
          : s.step === 0
            ? "贴边反击　·　依次点按"
            : s.step === 1
              ? "急刹咬地　·　转向"
              : "车头回摆　·　反冲"),
    ),
    ($("edgeMeter").style.transform = "scaleX(" + remain + ")"),
    $("edgeBeat").classList.toggle("miss", !!s.miss));
  for (let i = 0; i < 3; i++) {
    const el = $(["edgeBrake", "edgeDir", "edgeRush"][i]);
    (el.classList.toggle("done", s.step > i), el.classList.toggle("next", s.step === i && !s.miss));
  }
}
function driverHUD(c) {
  const active = state === "fight" && !cin && !exchange && !peril && !c.rim && !c.falling,
    spin = c.pivotLeft > 0,
    cd = c.pivotCD > 0,
    el = $("driverLine");
  if (
    ((el.hidden = !active || !(spin || cd || c.surge || c.waveOn || c.waveLatch || (c.ult && c.enhanced))), !el.hidden)
  ) {
    const use = (c.waveOn ? DRIVE.waveCost : 0) + (c.surge ? DRIVE.surgeCost : 0);
    (el.classList.toggle("recover", !use && !spin),
      text(
        "driverLine",
        c.ult && c.enhanced
          ? "强化绝招 · 推力 +10%"
          : spin
            ? c.pivotKind === 2
              ? "刹车回身"
              : c.pivotDir > 0
                ? "◀ 左摆 90°"
                : "右摆 90° ▶"
            : use
              ? (c.surge ? (c.waveOn ? "加速＋气刃" : "能源加速") : c.waveLatch ? "气刃开" : "临时气刃") +
                "  −" +
                use +
                "%/s"
              : c.waveLatch
                ? "气刃开 · 暂停供能"
                : "摆头  " + (Math.ceil(c.pivotCD * 10) / 10).toFixed(1) + " s",
      ));
  }
  if (
    ($("airKey").classList.toggle("powered", !!c.waveOn),
    $("airKey").setAttribute("aria-pressed", String(!!c.waveLatch)),
    $("chargeBox").classList.toggle("enhanced", !!(chargedSkill(c) && canEnhance(c))),
    $("powerKey").classList.toggle("powered", !!c.surge),
    $("pivotKey").classList.toggle("recover", cd),
    $("hud").classList.toggle("surging", !!c.surge),
    $("hud").classList.toggle("windUp", !!c.waveOn),
    active && mode === "practice" && drill === "brace" && c.braceResult)
  ) {
    const { held, loss } = c.braceResult;
    (show("motionGuide", !0),
      $("motionGuide").classList.toggle("done", held),
      text("motionCount", held ? "正面硬扛" : "直接命中"),
      text("motionHint", "耐久 −" + loss.toFixed(1) + (touch ? "" : "　 1 重试")));
    return;
  }
  if (active && mode === "practice" && drill === "air" && c.meetResult) {
    const { held, loss } = c.meetResult;
    (show("motionGuide", !0),
      $("motionGuide").classList.toggle("done", held),
      text("motionCount", held ? "对顶成功" : "未顶住"),
      text("motionHint", "耐久 −" + loss.toFixed(1) + (touch ? "" : "　 X 重试")));
    return;
  }
  const train = active && mode === "practice" && drill === "handling" && !c.vault;
  if ((show("motionGuide", train), !train)) return;
  const mask = c.lessons,
    done = (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1),
    hint =
      mask & 1
        ? mask & 2
          ? mask & 4
            ? touch
              ? "完成！可练出弯突击"
              : "完成！试试摆头接 J"
            : touch
              ? "点气刃开关"
              : "按 U 开启气刃"
          : touch
            ? "摇杆左右推，再点对准"
            : "按住 A 或 D，再点 E 摆头"
        : touch
          ? "按住加速"
          : "双击 W，第二下按住";
  ($("motionGuide").classList.toggle("done", done === 3), text("motionCount", done + " / 3"), text("motionHint", hint));
}
const victory = (() => {
  const root = group(scene),
    band2 = seal(root, 0),
    paper2 = new T.InstancedMesh(new T.PlaneGeometry(1, 1), basic(16777215, { side: T.DoubleSide }), 236);
  ((root.name = "VictoryCeremony"),
    (root.visible = paper2.frustumCulled = !1),
    root.add(paper2),
    paper2.instanceMatrix.setUsage(T.DynamicDrawUsage),
    (band2.obj.position.y = 0.044),
    band2.uniforms.accent.value.set(16742422),
    band2.uniforms.edge.value.set(16771996));
  const card = new T.Object3D(),
    col = new T.Color(),
    paperColors = [16756763, 16765030, 16733730, 16773552, 16760383, 13252112],
    noise = (i, k) => {
      const v = sin((i + 1) * 78.233 + k * 12.9898) * 4172.33;
      return v - floor(v);
    },
    stream = Array.from({ length: paper2.count }, (_, i) => {
      const dir = i % 2 ? 1 : -1,
        spray = i < 104;
      return {
        dir,
        spray,
        delay: noise(i, 1) * 0.36 + (spray ? 0.19 : 0.25),
        x: spray ? dir * (3.23 + 0.82 * noise(i, 2)) : (noise(i, 2) - 0.5) * 13,
        z: spray ? -1.65 + noise(i, 3) * 1.6 : (noise(i, 3) - 0.5) * 9,
        y: spray ? 0.34 : 5.6 + noise(i, 4) * 4.1,
        dy: spray ? 6.5 + noise(i, 5) * 6.4 : -0.18,
        vx: spray ? -dir * (noise(i, 6) * 7 - 2.7) : 1.6 * noise(i, 6) - 0.41,
        vz: spray ? noise(i, 7) * 6.3 - 2.52 : noise(i, 7) - 0.52,
        yaw: noise(i, 8) * TAU,
        spin: dir * (5 + noise(i, 9) * 12),
        size: 0.045 + noise(i, 10) * 0.065,
        color: paperColors[floor(noise(i, 11) * paperColors.length)],
      };
    });
  let active = !1,
    final = !1,
    simple = !1,
    age = 0,
    lastNote = 0,
    duration = 0,
    launched = 0,
    reveal = 0,
    shot = -1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
    celebrate = () => finish?.winner === localSeat() && !demo && mode !== "practice",
    fullMotion = () => !config.short && !reduced.matches,
    score2 = $("score"),
    fanfare = [
      [0, 196, 0.39, 0.42],
      [0.12, 294, 0.25, 0.26],
      [0.23, 392, 0.39, 0.22],
      [0.4, 494, 0.54, 0.19],
      [0.58, 587, 0.62, 0.18],
      [0.77, 784, 0.95, 0.19],
      [0.77, 392, 1.06, 0.18],
      [0.78, 988, 0.86, 0.075],
    ];
  function reset() {
    ((root.visible = active = !1),
      (shot = -1),
      score2.classList.remove("won", "champion", "settled", "filming"),
      score2.removeAttribute("style"));
  }
  function followWinner(fov, ratio) {
    const A2 = cars[localSeat()];
    if (!celebrate() || !fullMotion() || A2.falling || A2.dead || finish.explode) return fov;
    const r = finish.rolls[0],
      start2 = r ? max(r.flight + 0.43, 1.43) : finish.fallen?.falling ? 0.31 : 0.56,
      k = smooth(start2, finish.duration - 0.26, finish.t);
    if (!k || (r?.dropped && !r.groundHit)) return fov;
    if (!finish.returnView) {
      const target = A2.p.clone().setY(1.11),
        sideSign = side(A2.a).dot(goal.clone().sub(target)) < 0 ? -1 : 1,
        eye = target.clone().addScaledVector(front(A2.a + sideSign * 1.02), ratio < 1 ? 12.7 : 10.45),
        radius = hypot(eye.x, eye.z),
        reach = min(1, (R + 4.96) / max(0.1, radius));
      ((eye.x *= reach),
        (eye.z *= reach),
        (eye.y = 4.45 + max(0, radius - R - 4.96) * 0.78),
        (finish.returnView = { eye, target, arc: min(7, eye.distanceTo(goal) * 0.145) }));
    }
    const v = finish.returnView;
    return (
      goal.lerp(v.eye, k),
      (goal.y += v.arc * sin(PI * k)),
      watch.lerp(v.target, k),
      mix(fov, 43.5, k) + 5.4 * sin(PI * k)
    );
  }
  function start() {
    return (
      reset(),
      (active = celebrate()),
      booth.outcome(),
      active
        ? ((final = !inSeries() || series.done),
          (simple = !fullMotion()),
          (duration = final ? 1.28 : 0.96),
          (reveal = simple ? 0 : final ? 1.44 : 0.79),
          (age = 0),
          (lastNote = 0),
          (launched = 0),
          score2.classList.add("won"),
          score2.classList.toggle("champion", final),
          score2.classList.toggle("filming", !simple),
          (root.visible = !simple),
          (paper2.count = final ? stream.length : 84),
          text("winCaption", seatName(localSeat()) + (final ? "　/　CHAMPION" : "　/　ROUND WIN")),
          simple ||
            (sound.sample("crowd", final ? 0.38 : 0.24, final ? 1.035 : 1.09),
            sound.note(162, 49, 0.52, 0.42, "triangle")),
          !0)
        : !1
    );
  }
  const launchPos = V(),
    velocity = V();
  function fountains(t) {
    const target = floor(184 * clamp((t - 0.42) / 0.9));
    for (
      target > 0 &&
      !launched &&
      (sound.note(1225, 3150, 0.38, 0.115, "noise", 0, -0.5), sound.note(1470, 3870, 0.42, 0.11, "noise", 0.085, 0.5));
      launched < target;
    ) {
      const i = launched++,
        s = i % 2 ? -1 : 1,
        x = s * (3.44 + noise(i, 21) * 0.25),
        z = -2.68;
      launchPos.set(0.717 * x + 0.697 * z, 0.12, 0.717 * z - 0.697 * x);
      const travel = s * (noise(i, 22) * 5.1 - 2.3),
        depth = (noise(i, 23) - 0.58) * 3.55;
      (velocity.set(0.717 * travel + 0.697 * depth, 7.3 + noise(i, 24) * 6.7, 0.717 * depth - 0.697 * travel),
        emit(
          launchPos,
          velocity,
          i % 3 ? 16755484 : 16769691,
          0.52 + 0.43 * noise(i, 27),
          0.012 + 0.022 * noise(i, 29),
          19,
        ));
    }
  }
  function confetti(t) {
    if (((paper2.visible = t < 4.9), !!paper2.visible)) {
      for (let i = 0; i < paper2.count; i++) {
        const s = stream[i],
          u = t - s.delay,
          drag = s.spray ? 1.41 : 2.3,
          fall = s.spray ? 4.68 : 2.93,
          fly = (1 - Math.exp(-drag * max(0, u))) / drag,
          y = s.y + (s.dy + fall) * fly - fall * u;
        if (u < 0 || y < 0.055) card.scale.setScalar(0);
        else {
          const bob = s.yaw + u * s.spin,
            size = s.size * smooth(0, 0.12, u) * smooth(0.055, 0.54, y);
          (card.position.set(s.x + s.vx * fly + 0.17 * sin(bob * 0.67), y, s.z + s.vz * fly + 0.2 * cos(bob * 0.6)),
            card.rotation.set(bob, 0.67 * bob + s.yaw, bob * 0.44),
            card.scale.set(size * 0.69, size * 1.77, size),
            col.set(s.color).multiplyScalar(0.53 + 1.83 * abs(cos(bob))),
            paper2.setColorAt(i, col));
        }
        (card.updateMatrix(), paper2.setMatrixAt(i, card.matrix));
      }
      ((paper2.instanceMatrix.needsUpdate = !0), paper2.instanceColor && (paper2.instanceColor.needsUpdate = !0));
    }
  }
  function update2(dt) {
    if (!active) return;
    age += dt;
    const reportTime = simple ? 4.95 : max(0, age - reveal);
    for (
      age >= reveal && score2.classList.remove("filming");
      lastNote < (final ? fanfare.length : 4) && age - reveal >= fanfare[lastNote][0];
    ) {
      const [, pitch, decay, gain] = fanfare[lastNote++];
      sound.note(pitch, pitch, decay, gain * (final ? 0.54 : 0.81), "triangle");
    }
    const t = simple ? 4.95 : age,
      s = reportTime / 0.94,
      A2 = cars[localSeat()],
      m = models[localSeat()],
      v = 1 - pow(1 - clamp(t / duration), 2),
      travel = (final ? 2.42 : 1.41) * (1 - v);
    (m.root.position.set(0, 0, -travel), m.root.rotation.set(0, 0, 0));
    for (const { w, steer, radius } of m.wheels)
      ((w.rotation.x = (A2.wheel - travel) / radius), steer && (steer.rotation.y = 0));
    const brake = max(0, t - duration * 0.22);
    ((m.chassis.rotation.x = 0.047 * sin(18 * brake) * Math.exp(-brake * 6.3)),
      (m.chassis.rotation.z = 0),
      (m.chassis.position.y = -0.058 * sin(14 * brake) * Math.exp(-brake * 6.3)),
      (m.carrier.rotation.y = A2.spin + (simple ? 0 : 4.5 * (1 - Math.exp(-t * 3.7)))),
      (m.under.visible = !0));
    for (const jet of m.jets) jet.visible = !1;
    if (
      (m.light.position.set(2.77, 3.95, 2.94 - travel),
      (m.light.intensity = 8.2 + (simple ? 0 : 5.35 * sin(PI * clamp(t / duration)))),
      simple ||
        (age < duration + 0.15 && (shadowAge = 1 / 0),
        band2.obj.scale.setScalar(3.35 + 2.28 * smooth(0.15, 1.65, t)),
        (band2.uniforms.t.value = t * 0.68),
        (band2.uniforms.amount.value =
          smooth(0.03, 0.51, t) * (0.61 - 0.5 * smooth(0.39, 1.12, s)) * (1 - smooth(1.47, 2.23, reportTime))),
        (band2.obj.visible = reportTime < 2.23),
        confetti(max(0, t - reveal * 0.61)),
        final && t > reveal - 0.37 && reportTime < 1.5 && fountains(t - reveal + 0.37)),
      !score2.classList.contains("settled"))
    ) {
      const set = (name, val) => score2.style.setProperty("--" + name, val.toFixed(4));
      (set("shade", smooth(0.03, 0.55, s)),
        set("badge", smooth(0.11, 0.48, s)),
        set("type", 1 - pow(1 - smooth(0.19, 0.52, s), 2)),
        set("stats", smooth(0.39, 0.8, s)),
        set("buttons", smooth(0.49, 0.79, s)),
        set("shine", smooth(0.42, 1.12, s)),
        set("pulse", sin(PI * smooth(0.43, 0.91, s))),
        s >= 1.12 && score2.classList.add("settled"));
    }
  }
  function cameraPose(ratio) {
    const narrow = ratio <= 1,
      t = simple ? duration * 2 : max(0, age - reveal),
      s = t / duration,
      next = simple || age >= reveal ? 2 : final && age >= 0.67 ? 1 : 0;
    if (
      (next !== shot && ((shot = next), (shadowAge = 1 / 0)), watch.copy(models[localSeat()].root.position), shot === 0)
    ) {
      const q = age / (final ? 0.67 : 0.79),
        yaw = mix(-1.32, -0.54, q);
      return (
        (watch.y = 1.15 + 0.33 * q),
        (watch.z += 0.54),
        goal.copy(watch).addScaledVector(front(yaw), max(6.92 + q * 0.87, 6.45 / ratio)),
        (goal.y = 0.61 + q * 1.12),
        { fov: 45 - 3 * q, ox: 0, oy: 0 }
      );
    }
    if (shot === 1) {
      const q = (age - 0.67) / (reveal - 0.67),
        yaw = 2.17 - 0.67 * q;
      return (
        (watch.y = 1.03),
        goal.copy(watch).addScaledVector(front(yaw), max(6.65, 7.55 / ratio)),
        (goal.y = mix(9.87, 6.76, q)),
        { fov: 43, ox: 0, oy: 0 }
      );
    }
    const pan = 1 - pow(1 - clamp(s / 1.18), 3),
      settle2 = smooth(0.05, 0.81, s),
      drift2 = simple ? 0 : 0.085 * sin(0.47 * t),
      a = mix(0.29, 0.78, pan) + drift2,
      distance = narrow ? max(11.5, 8.05 / ratio) : max(9.65, 15.65 / ratio);
    return (
      (watch.y = mix(1.24, 1.32, pan)),
      goal.copy(watch).addScaledVector(front(a), distance * mix(0.96, 1, pan)),
      (goal.y = mix(2.37, 3.93, pan) + drift2 * 1.9),
      {
        fov: narrow ? 52 : mix(44, 39, pan),
        ox: narrow ? 0 : -0.192 * settle2,
        oy: narrow ? 0.225 * settle2 : 0,
      }
    );
  }
  function warm(on) {
    (on && (paper2.setColorAt(0, col.set(16760650)), (paper2.count = 1)), (root.visible = on));
  }
  return {
    start,
    reset,
    update: update2,
    warm,
    cameraPose,
    followWinner,
    get active() {
      return active;
    },
    get shot() {
      return shot;
    },
  };
})();
function unpackAsset(name, keep = !1) {
  if (mediaBytes[name] instanceof Uint8Array) {
    const bytes = mediaBytes[name];
    return (keep || delete mediaBytes[name], keep ? bytes.slice() : bytes);
  }
  const decoded = atob(mediaBytes[name]),
    data = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) data[i] = decoded.charCodeAt(i);
  return (keep || delete mediaBytes[name], data);
}
const insertShot = {
  clips: [],
  bySlot: [],
  active: null,
  cast: null,
  peer: null,
  standby: null,
  splitAt: null,
  lastSeek: /* @__PURE__ */ new WeakMap(),
  reflection: null,
  readyFrames: /* @__PURE__ */ new WeakMap(),
  assign(next) {
    if (
      ((this.clips = next.map((m) => this.bySlot[m.slot])),
      !this.reflection && this.clips.some((v, i, list) => v && list.indexOf(v) !== i))
    ) {
      const extra = document.createElement("canvas");
      ((extra.width = touch ? 960 : 1280),
        (extra.height = (extra.width * 9) / 16),
        (extra.className = "cutShot"),
        extra.setAttribute("aria-hidden", "true"),
        this.screen.insertBefore(extra, this.divider),
        (this.reflection = extra),
        (this.mirrorCtx = extra.getContext("2d", { alpha: !1 })),
        this.mirrorCtx.setTransform(-1, 0, 0, 1, extra.width, 0));
    }
  },
  prepare() {
    ((this.screen = document.createElement("div")),
      (this.screen.className = "spellScreen"),
      this.screen.setAttribute("aria-hidden", "true"),
      $("view").after(this.screen));
    for (const name of shotNames) {
      const clip = document.createElement("video");
      ((clip.className = "cutShot"),
        (clip.muted = !0),
        (clip.playsInline = !0),
        (clip.preload = "none"),
        (clip.dataset.shot = name),
        (clip.disablePictureInPicture = !0),
        clip.setAttribute("aria-hidden", "true"),
        this.screen.appendChild(clip),
        this.bySlot.push(clip));
    }
    shotNames[7] !== "moonWing" && this.bySlot.splice(7, 0, this.bySlot[1]);
    const film = (name) => this.bySlot.find((v) => v?.dataset.shot === name),
      steelShot = film("fleetRiderShot"),
      phoenixShot = film("phoenixProShot"),
      blue = film("xiangBlueShot"),
      jade = film("xiangJadeShot");
    if (
      ((this.bySlot.length = 15),
      this.bySlot.push(blue, jade, null, null, null, null, steelShot, null, phoenixShot, null, null),
      !blue || !jade || blue === jade || !steelShot || !phoenixShot || this.bySlot.length !== onlineVehicles.length)
    )
      throw Error("战车特写表不全");
    ((this.clips = this.bySlot.slice(0, 2)),
      phoneApp && phoneApp.clips(this),
      (this.divider = document.createElement("div")),
      (this.divider.className = "spellDivider"),
      this.screen.appendChild(this.divider));
  },
  // 平台静态托管可能不支持 Range。只下载当前阵容，取完再给解码器，避免从首帧重试。
  sources: /* @__PURE__ */ new Map(),
  // 只给锁定阵容的影片准备合成层，不让十段影片常驻显存。
  stageOnline(on) {
    if (this.screen) {
      ((this.screen.style.contain = on ? "layout paint" : ""),
        (this.screen.style.willChange = on ? "opacity, transform" : ""));
      for (const node of [...this.bySlot, this.reflection])
        node &&
          (node.style.willChange =
            on && (this.clips.includes(node) || (node === this.reflection && this.clips[0] === this.clips[1]))
              ? "opacity, transform"
              : "");
    }
  },
  prime(force = !1, clips = this.clips) {
    if (phoneApp || (!force && platformLoader && !platformLoader.canPrime)) return;
    const selected = new Set(clips.filter(Boolean));
    for (const [clip, source] of this.sources)
      (selected.has(clip) && !clip.error) ||
        (this.sources.delete(clip),
        source.job.abort(),
        clip.pause(),
        clip.removeAttribute("src"),
        clip.load(),
        source.url && URL.revokeObjectURL(source.url),
        this.lastSeek.delete(clip),
        this.readyFrames.delete(clip));
    for (const clip of selected)
      if (!this.sources.has(clip)) {
        const request = this.loadFilm(clip);
        this.sources.get(clip).request = request;
      }
  },
  async loadFilm(clip) {
    const path = "./media/" + clip.dataset.shot + ".mp4",
      source = { job: new AbortController(), url: null };
    (this.sources.set(clip, source), (clip.preload = "auto"));
    try {
      const name = clip.dataset.shot,
        response = mediaBytes[name]
          ? new Response(unpackAsset(name, !0))
          : await fetch(path, { signal: source.job.signal });
      if (!response.ok) throw Error("HTTP " + response.status);
      const data = await response.blob();
      if (this.sources.get(clip) !== source) return;
      ((source.url = URL.createObjectURL(data.type === "video/mp4" ? data : data.slice(0, data.size, "video/mp4"))),
        (clip.src = source.url));
    } catch {
      if (this.sources.get(clip) !== source) return;
      mediaBytes[clip.dataset.shot] || (clip.src = path);
    }
  },
  stop() {
    if (this.active) {
      ((this.screen.style.opacity = "0"),
        (this.screen.style.clipPath = "none"),
        (this.divider.style.display = "none"),
        ($("sweep").hidden = !0),
        this.reflection && (this.reflection.style.opacity = "0"));
      for (const v of new Set(this.clips.filter(Boolean)))
        ((v === this.active || v === this.peer || v === this.standby) &&
          (v.pause(), v.readyState > 0 && v.currentTime > 0 && (v.currentTime = 0), (v.playbackRate = 1)),
          (v.style.zIndex = "1"),
          (v.style.opacity = "0"),
          (v.style.clipPath = "none"),
          (v.style.transform = "none"));
    }
    this.active = this.peer = this.standby = this.cast = this.splitAt = null;
  },
  // 部分网页容器能播放 MP4，但不能按时间跳转。反复写 currentTime 会让解码器一直从第零帧重来。
  seek(v, t) {
    if (v.seeking || t > 2.18 || performance.now() - (this.lastSeek.get(v) ?? -1 / 0) < 500) return !1;
    for (let i = 0; i < v.seekable.length; i++)
      if (v.seekable.start(i) <= t && v.seekable.end(i) >= t)
        return (this.lastSeek.set(v, performance.now()), (v.currentTime = t), !0);
    return !1;
  },
  start(v, t, manual) {
    (t > 0.035 && (phoneApp && !manual ? this.seek(v, t) : (v.currentTime = Math.min(t, 2.18))),
      manual || v.play().catch(() => {}));
  },
  inTime(v, t, manual) {
    if ((phoneApp && v && !manual && phoneApp.recover(v, t), !v || v.error || v.readyState < 1)) return !1;
    if (manual) return (abs(v.currentTime - t) > 82e-4 && (v.currentTime = t), !0);
    if (v.paused || v.seeking || v.readyState < 2) return !1;
    const frame2 = this.readyFrames.get(v),
      drift2 = v.currentTime - t;
    if (phoneApp) {
      if (abs(drift2) > 0.24 && this.seek(v, t)) return !1;
      const rate = 1 - clamp(drift2 * 1.1, -0.08, 0.08);
      return (abs(v.playbackRate - rate) > 0.012 && (v.playbackRate = rate), v.currentTime > 0 && abs(drift2) < 0.36);
    }
    return abs(drift2) > 0.155
      ? ((v.currentTime = t), !1)
      : ((v.playbackRate = 1 - Math.max(-0.075, Math.min(0.075, drift2 * 1.6))), v.currentTime > 0);
  },
  // 共用同一个比赛时钟。迎击者插入自己的镜头时，两边从本轮已过去的时间继续。
  split(p) {
    const leftFirst = (this.cast.list[0].id & 1) === 0,
      mirror2 = this.peer === this.active;
    mirror2 && this.mirrorCtx.drawImage(this.active, 0, 0, this.reflection.width, this.reflection.height);
    const cut = 50 + (leftFirst ? 55 : -55) * (1 - p),
      z = 1 - 0.297 * p,
      slant = 3.7;
    for (let i = 0; i < 2; i++) {
      const isFirst = i === (this.cast.list[0].id & 1),
        v = mirror2 && !isFirst ? this.reflection : this.clips[this.cast.list[isFirst ? 0 : 1].id],
        x = (i ? 1 : -1) * (isFirst ? 25 * p : 65 - 40 * p),
        b = 50 + (cut - 50 - x) / z,
        top = b + slant + (i ? -0.12 : 0.12),
        low = b - slant + (i ? -0.12 : 0.12);
      ((v.style.opacity = "1"),
        (v.style.transform = "translate3d(" + x + "vw,0,0) scale(" + z + ")"),
        (v.style.clipPath = i
          ? "polygon(" + top + "% 0,100% 0,100% 100%," + low + "% 100%)"
          : "polygon(0 0," + top + "% 0," + low + "% 100%,0 100%)"));
    }
    ((this.divider.style.display = "block"),
      (this.divider.style.transform =
        "translateX(" + (cut - 50) + "vw) scaleY(" + z + ") skewX(" + Math.atan((-0.074 * W) / H) + "rad)"));
  },
  sync() {
    if (paused && this.active && this.cast === cin) return;
    if (
      !window.ready ||
      !cin ||
      !live() ||
      config.short ||
      !cin.list.length ||
      cin.list.some((c) => !this.clips[c.id]) ||
      (cin.list.length === 1 && models[cin.list[0].id].slot === 7 && this.bySlot[7] === this.bySlot[1]) ||
      W / H < 1.12 ||
      cin.t >= 2.2
    ) {
      this.active && this.stop();
      return;
    }
    const v = this.clips[cin.list[0].id],
      t = cin.t,
      manual = location.hash === "#studio" && !window.realtimeClips;
    if (this.cast !== cin || this.active !== v) {
      if ((this.stop(), !v || v.error || v.readyState < 1)) {
        phoneApp && v && !manual && phoneApp.recover(v, t);
        return;
      }
      ((this.cast = cin), (this.active = v), this.start(v, t, manual));
    }
    if (cin.list.length > 1 && !this.peer) {
      const other = this.clips[cin.list[1].id];
      (phoneApp && other && !manual && (other.error || other.readyState < 1) && phoneApp.recover(other, t),
        other &&
          !other.error &&
          other.readyState >= 1 &&
          ((this.peer = other),
          (v.style.zIndex = other.style.zIndex = "1"),
          other === this.standby ? (this.standby = null) : other !== v && this.start(other, t, manual)));
    }
    if (this.standby && cin.list.length === 1 && t > 0.98) {
      const hidden = this.standby;
      ((hidden.style.opacity = "0"),
        hidden.pause(),
        hidden.readyState && hidden.currentTime && (hidden.currentTime = 0),
        (hidden.playbackRate = 1),
        (this.standby = null));
    }
    const ready = this.inTime(v, t, manual),
      both = this.peer === v ? ready : this.inTime(this.peer, t, manual);
    (both && ready && this.splitAt === null && (this.splitAt = Math.min(t, 0.71)),
      both && ready
        ? this.split(smooth(this.splitAt, this.splitAt + 0.18, t))
        : ((this.divider.style.display = "none"),
          this.peer && this.peer !== v && (this.peer.style.opacity = ".012"),
          this.reflection && (this.reflection.style.opacity = "0"),
          (v.style.opacity = "1"),
          (v.style.clipPath = "none"),
          (v.style.transform = "none")));
    const visible = ready && (cin.list.length === 1 || both),
      opacity = visible ? smooth(0.025, 0.125, t) : 0,
      wipe = smooth(1.965, 2.185, t),
      edge = 119 - 138 * wipe;
    ((this.screen.style.opacity = String(opacity)),
      (this.screen.style.clipPath =
        wipe === 0 ? "none" : "polygon(0 0," + (edge + 9) + "% 0," + (edge - 9) + "% 100%,0 100%)"));
    const seam = $("sweep");
    return (
      (seam.hidden = !(visible && wipe > 0 && wipe < 1)),
      seam.hidden ||
        (seam.style.setProperty(
          "--tone",
          both
            ? "#ffd286"
            : [
                "#ffb853",
                "#ff442a",
                "#fff1b3",
                "#ffb345",
                "#76bfff",
                "#83eeff",
                "#abf1ff",
                "#cb79ff",
                "#ff9355",
                "#ed9aff",
                "#63dbf9",
                "#df78fa",
                "#ff706b",
              ][vehicleId(cin.list[0])],
        ),
        (seam.style.transform = "translateX(" + (edge - 50) + "vw) matrix(1,0," + (-0.18 * W) / H + ",1,0,0)"),
        (seam.style.opacity = config.flash ? ".90" : ".42")),
      opacity === 1 && !wipe ? 1 : 0
    );
  },
  pause() {
    for (const v of /* @__PURE__ */ new Set([this.active, this.peer, this.standby])) v?.pause();
  },
  resume() {
    if (this.cast === cin && (location.hash !== "#studio" || window.realtimeClips))
      for (const v of /* @__PURE__ */ new Set([this.active, this.peer, this.standby])) v && v.play().catch(() => {});
  },
};
let arrival = null;
const prologueSeconds = 6.75,
  entranceSeconds = liftFilm.duration;
function endEntrance(skip = !1) {
  if (arrival) {
    if (arrival.team) for (const m of models) m.root.visible = !0;
    ((arrival = null),
      show("opening", !1),
      ($("entryID").style.opacity = "0"),
      skip && (sound.resetSamples(), cleanFx()),
      (quick = 0),
      (shadowAge = 1 / 0),
      menuViews(),
      sound.note(465, 423, 0.27, 0.24, "sine"));
  }
}
function advanceEntrance(dt) {
  if (arrival.team) {
    squadView.advanceIntro(dt);
    return;
  }
  const last2 = arrival.t;
  if (((arrival.t += dt), arrival.t >= entranceSeconds - 1e-8 || config.short)) {
    endEntrance(config.short);
    return;
  }
  const t = arrival.t,
    slice = liftShot(t),
    take = [3, 4, 5, 8, 6, 7, 9, 10, 0, 1, 2][slice];
  arrival.take !== take &&
    ((arrival.take = take),
    (shadowAge = 1 / 0),
    show("opening", take === 7),
    take === 3 && sound.sample("rev", 0.26, 1.08, -0.28),
    take === 4 && sound.sample("rev", 0.19, 0.88, 0.28),
    take === 6 && (sound.sample("crowd", 0.32, 1.01), booth.cue("venue_" + venueId)),
    take === 7 && sound.sample("crowd", 0.16, 0.92),
    (take === 9 || take === 10) && sound.sample("rev", 0.139, take === 9 ? 0.88 : 1.03, take === 9 ? -0.28 : 0.28),
    take < 2 &&
      (sound.sample("crowd", 0.176, take ? 0.96 : 1.05),
      spec[take].vehicle === 2 && sound.sample("galeEntry", 0.24, 1, take ? 0.24 : -0.24),
      text("entryName", spec[take].name),
      text("entryNumber", (take ? "02" : "01") + "　/　" + (take === localSeat() ? "玩家" : "对手")),
      text("entryTag", spec[take].tag),
      $("entryID").classList.toggle("away", !!take),
      $("entryID").classList.toggle("soul", spec[take].vehicle === 1),
      $("entryID").classList.toggle("wind", spec[take].vehicle === 2)));
  const firstAt = sameVehicle() && spec[0].vehicle === 1 ? 11.06 : 11.48;
  (t >= firstAt && last2 < firstAt && t < firstAt + 0.34 && booth.entry(0),
    t >= 13.3 && last2 < 13.3 && t < 13.64 && booth.entry(1));
  const title = $("opening");
  take === 7 &&
    ((title.style.opacity = smooth(6.75, 6.96, t) * (1 - smooth(7.67, 8.05, t))),
    (title.style.transform = "translate(-50%,-50%) scale(" + mix(1.045, 0.98, smooth(6.75, 8.1, t)) + ")"));
  const at = liftFilm.cuts[slice] / liftFilm.fps,
    until = liftFilm.cuts[slice + 1] / liftFilm.fps,
    fade = take > 1 ? 0 : smooth(at, at + 0.17, t) * (1 - smooth(until - 0.17, until, t));
  (($("entryID").style.opacity = fade),
    ($("entryID").style.transform = "translateX(" + (take ? 1 : -1) * (1 - fade) * 25 + "px)"),
    $("entry").style.setProperty("--bars", 4.3 * (1 - smooth(15.02, 16.29, t)) + "%"));
}
function entryCamera(ratio) {
  const { t, online, track } = gantry;
  if (track[0] >= 0) {
    const id = track[0],
      dir2 = id ? -1 : 1,
      y = isBanked() ? 0.061 : 0;
    (goal.set(dir2 * track[1], track[2] + y, dir2 * (track[3] - pitGrid())),
      watch.set(dir2 * track[4], track[5] + y, dir2 * (track[6] - pitGrid())));
    const tag = t >= liftFilm.cuts[8] / liftFilm.fps;
    return { fov: track[7], ox: tag ? (id ? 0.05 : -0.05) * smooth(1.1, 1.57, ratio) : 0, oy: tag ? 0.012 : 0 };
  }
  if (t < 6.75) return broadcastBox.cameraShot(smooth(5.04, 6.75, t));
  if (t < 8.15) {
    const s2 = smooth(6.75, 8.38, t);
    return largeCourse()
      ? (goal.set(mix(53, 39, s2), mix(103, 85, s2), mix(-80, -67, s2)),
        watch.set(0, 0.4, -1.2),
        { fov: mix(60, 56, s2), ox: 0, oy: 0 })
      : (goal.set(mix(31, 23, s2), mix(31.8, 20, s2), mix(-9, -13.45, s2)).multiplyScalar(GRID / 16),
        watch.set(0, -0.28, -s2 * 3.5),
        { fov: mix(45, 48, s2), ox: 0, oy: 0.016 });
  }
  const dir = online && localSeat() ? -1 : 1,
    width = GRID / 16,
    aim = GRID - 6.75 + 5.4325 / GRID,
    s = smooth(liftFilm.cuts[10] / liftFilm.fps, entranceSeconds, t);
  if (largeCourse()) {
    const pull = smooth(14.91, 16.32, t);
    return (
      goal.set(dir * mix(28, 7.14, s), mix(14.9, 12.38, s), -dir * mix(10, GRID + 13.05, pull)),
      watch.set(0, mix(0.66, 1.125, s), -dir * mix(0, aim * 0.47, s)),
      { fov: mix(55, 51, s), ox: 0, oy: 0.07 * s }
    );
  }
  const k = smooth(7.08, 12.71, t);
  return (
    goal.set(
      dir * mix((27.5 - 6.5 * k) * width, 7.14, s),
      mix((18.55 - 6.9 * k) * width, 12.38, s),
      -dir * mix((6.12 + 9.82 * k) * width, GRID + 13.05, s),
    ),
    watch.set(0, mix(0.64, 1.125, s), -dir * mix(1.4, aim * 0.47, s)),
    { fov: mix(54, 51, s), ox: 0, oy: 0.071 * s * smooth(0.76, 1.23, ratio) }
  );
}
const contactView = (() => {
  const normal = V(),
    point = V(),
    offset = V(),
    rotor = V();
  let last2 = null;
  const upper = [0, 0],
    lower = [0, 0];
  let braced = !1;
  const blockSize = 96,
    boundsCache = /* @__PURE__ */ new WeakMap();
  function ranges(a, p, stride, start) {
    if (boundsCache.has(a)) return boundsCache.get(a);
    const bounds = new Float64Array(Math.ceil(a.count / blockSize) * 6);
    for (let j = 0, first = start; first < p.length; first += stride * blockSize, j += 6) {
      let x0 = 1 / 0,
        y0 = 1 / 0,
        z0 = 1 / 0,
        x1 = -1 / 0,
        y1 = -1 / 0,
        z1 = -1 / 0;
      const stop2 = min(first + stride * blockSize, p.length);
      for (let i = first; i < stop2; i += stride) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        (x < x0 && (x0 = x),
          x > x1 && (x1 = x),
          y < y0 && (y0 = y),
          y > y1 && (y1 = y),
          z < z0 && (z0 = z),
          z > z1 && (z1 = z));
      }
      ((bounds[j] = x0),
        (bounds[j + 1] = x1),
        (bounds[j + 2] = y0),
        (bounds[j + 3] = y1),
        (bounds[j + 4] = z0),
        (bounds[j + 5] = z1));
    }
    return (boundsCache.set(a, bounds), bounds);
  }
  function prepare(m) {
    if (m.solids) return;
    m.solids = [];
    const shell = m.root.getObjectByName("ShellBatches"),
      body = shell ? [shell] : ["Body", "Chassis"].map((name) => m.root.getObjectByName(name));
    for (const node of [...body, m.carrier, ...m.wheels.map((w) => w.w)])
      node.traverseVisible((o) => {
        if (!o.isMesh) return;
        const a = o.geometry.getAttribute("position"),
          p = a.isInterleavedBufferAttribute ? a.data.array : a.array,
          stride = a.isInterleavedBufferAttribute ? a.data.stride : 3,
          start = a.offset || 0;
        m.solids.push({ o, p, stride, start, bounds: ranges(a, p, stride, start) });
      });
  }
  function support(m, sign, seam) {
    (prepare(m), m.root.updateWorldMatrix(!0, !0));
    const x = normal.x * sign,
      z = normal.z * sign;
    let hi = -1 / 0,
      top = -1 / 0,
      bottom = -1 / 0;
    for (const { o, p, stride, start, bounds } of m.solids) {
      const b = o.matrixWorld.elements,
        u = x * b[0] + z * b[2],
        v = x * b[4] + z * b[6],
        w = x * b[8] + z * b[10],
        d = x * b[12] + z * b[14],
        ix = u < 0 ? 0 : 1,
        iy = v < 0 ? 2 : 3,
        iz = w < 0 ? 4 : 5;
      for (let j = 0, first = start; j < bounds.length; j += 6, first += blockSize * stride) {
        if (u * bounds[j + ix] + v * bounds[j + iy] + w * bounds[j + iz] + d < (braced ? min(top, bottom) : hi) - 1e-9)
          continue;
        const stop2 = min(first + blockSize * stride, p.length);
        if (braced)
          for (let i = first; i < stop2; i += stride) {
            const h = u * p[i] + v * p[i + 1] + w * p[i + 2] + d;
            if (h <= top && h <= bottom) continue;
            const height = b[1] * p[i] + b[5] * p[i + 1] + b[9] * p[i + 2] + b[13] - seam;
            (height > -0.065 && h > top && (top = h), height < 0.065 && h > bottom && (bottom = h));
          }
        else {
          let far = hi - d;
          for (let i = first; i < stop2; i += stride) {
            const h = u * p[i] + v * p[i + 1] + w * p[i + 2];
            h > far && (far = h);
          }
          hi = max(hi, far + d);
        }
      }
    }
    if (braced) {
      const i = sign === 1 ? 0 : 1;
      return ((upper[i] = top), (lower[i] = bottom), max(top, bottom));
    }
    return hi;
  }
  let peer = 1;
  function shift() {
    (models[0].root.position.sub(offset), models[peer].root.position.add(offset));
    for (const m of models) m.light.intensity && m.lamp.getWorldPosition(m.light.position);
  }
  function update2(dt) {
    const other = inSquad()
      ? exchange || peril
        ? viewingEnemy().id
        : (teams.pairs.find((q) => q.a === 0 && q.touch)?.b ?? viewingEnemy().id)
      : 1;
    peer !== other && (offset.setScalar(0), (last2 = null), (peer = other));
    const B2 = cars[peer];
    braced = !1;
    const s = exchange;
    if (!live() || A.falling || B2.falling || cin || peril) {
      (offset.setScalar(0), (last2 = null));
      return;
    }
    if (!s && !overlap) {
      (offset.lengthSq() > 1e-7 && (offset.multiplyScalar(Math.exp(-dt * 29)), shift()), (last2 = null));
      return;
    }
    if (s) normal.copy(s.e.n);
    else if (A.p.distanceToSquared(B2.p) < 65) normal.copy(impactNormal);
    else return;
    ((normal.y = 0), normal.normalize());
    const y0 = models[0].root.position.y,
      y1 = models[peer].root.position.y;
    braced =
      (s?.kind === "brace" || (!s && clinch > 0)) &&
      !A.air &&
      !B2.air &&
      abs(y0 - y1) < 0.23 &&
      front(A.a).dot(normal) > 0.84 &&
      front(B2.a).dot(normal) < -0.84;
    const seam = (y0 + y1) * 0.5 + 1.016,
      a = support(models[0], 1, seam),
      b = -support(models[peer], -1, seam),
      desired = ((braced ? max(upper[0] + upper[1], lower[0] + lower[1]) : a - b) + 0.014) * 0.5,
      distance = max(braced ? -0.23 : s ? -0.175 : 0, desired),
      retain = !braced && (last2 === s || !s) ? offset.dot(normal) - max(0.026, dt * 3.1) : distance;
    if ((offset.copy(normal).multiplyScalar(max(distance, retain)), shift(), braced))
      (point.copy(collisionPoint),
        point.addScaledVector(normal, 0.5 * (upper[0] - upper[1]) - point.dot(normal)),
        (point.y = seam + 0.27));
    else if (s) {
      const index = s.kind === "duel" ? 0 : s.striker;
      (models[index ? peer : 0].carrier.getWorldPosition(rotor),
        point.copy(rotor).addScaledVector(normal, (a + b) * 0.5 - rotor.dot(normal)),
        s.kind === "duel" && point.lerp(s.e.point, 0.28),
        point.addScaledVector(normal, (a + b) * 0.5 - point.dot(normal)));
      const floorY = groundY(point);
      point.y = clamp(rotor.y, floorY + 0.78, floorY + 1.48);
    }
    if (s || braced) {
      (hotSpot.position.copy(point), (hotSpot.position.y += 0.22));
      for (const particle of parts) particle.seam && (particle.p.copy(point), (particle.seam = !1));
    }
    last2 = s;
  }
  return {
    prepare,
    update: update2,
    point,
    normal,
    get braced() {
      return braced;
    },
  };
})();
function bindDriveControls() {
  const pad2 = $("stick"),
    knob = $("grip"),
    hud = $("hud"),
    ids = /* @__PURE__ */ new Map(),
    screens = { drive: $("touch"), cut: $("cut"), contest: $("contest"), rim: $("edgeBeat") };
  let stickId = null,
    bounds,
    lastScreen = "";
  function setTray(open) {
    (hud.classList.toggle("drillsOpen", open),
      $("drillMenu").setAttribute("aria-expanded", String(open)),
      text("drillMenu", open ? "收起项目" : "练习项目"),
      ($("touch").inert = open),
      open && ($("practice").scrollTop = 0));
  }
  (click("drillMenu", () => {
    const open = !hud.classList.contains("drillsOpen");
    (open && clear(), setTray(open));
  }),
    hud.addEventListener("click", (e) => {
      e.target === hud && setTray(!1);
    }),
    $("practice").addEventListener("click", (e) => {
      touch && e.target.closest("button") && setTray(!1);
    }));
  function enableTouch() {
    (controls?.touchMode(),
      (touch = !0),
      document.documentElement.classList.add("phone"),
      show("phoneGuide", !0),
      show("keyGuide", !1),
      show("keyNotes", !1),
      show("expand", !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== !1),
      show("touch", !0),
      show("drillMenu", mode === "practice"));
    for (const b of qAll("#practice button")) b.textContent = b.textContent.replace(/ [A-Z0-9]$/, "");
    (text("helpTurn", "转向对手"),
      text("counterBtn", "迎击对拼"),
      text("prepareClash", "接触后连点加力　·　金区回拉"),
      text("edgeGlyph", "2"),
      ($("edgeBrake").querySelector("b").textContent = "1"),
      ($("edgeRush").querySelector("b").textContent = "3"),
      (document.querySelector("#garage .label").textContent = "拖动旋转　·　参考图仅在本地显示"),
      (document.querySelector("#pauseBox p").textContent = "摇杆配合对准摆头　·　按住加速，点按气刃开关"),
      venueId || text("hint", formats[mode].goal));
  }
  touch
    ? enableTouch()
    : navigator.maxTouchPoints &&
      window.addEventListener(
        "pointerdown",
        (e) => {
          !touch && e.pointerType === "touch" && enableTouch();
        },
        !0,
      );
  const owned = (code) => {
    for (const p of ids.values()) if (p.codes.has(code)) return !0;
    return !1;
  };
  function change(p, next, cancelled = !1) {
    for (const code of p.codes)
      next.includes(code) || (p.codes.delete(code), owned(code) || upKey(code, "touch", cancelled));
    for (const code of next)
      if (!p.codes.has(code)) {
        const first = !owned(code);
        (p.codes.add(code), first && down(code, "touch", p.pressedAt));
      }
  }
  function steer(e) {
    if (stickId !== e.pointerId) return;
    const dx = e.clientX - bounds.x,
      dy = e.clientY - bounds.y,
      r = hypot(dx, dy),
      scale = min(1, (bounds.radius * 0.62) / max(1, r));
    knob.style.transform = "translate(" + dx * scale + "px," + dy * scale + "px)";
    const p = ids.get(stickId),
      next = [];
    if (r > bounds.radius * (p.codes.size ? 0.15 : 0.22)) {
      const h = dx < 0 ? "KeyA" : "KeyD",
        v = dy < 0 ? "KeyW" : "KeyS";
      (abs(dx) / r > (p.codes.has(h) ? 0.31 : 0.42) && next.push(h),
        abs(dy) / r > (p.codes.has(v) ? 0.31 : 0.42) && next.push(v));
    }
    change(p, next);
  }
  function end(id, cancelled = !1) {
    const p = ids.get(id);
    p &&
      (change(p, [], cancelled),
      ids.delete(id),
      id === stickId && ((stickId = null), (knob.style.transform = "")),
      [...ids.values()].some((x) => x.el === p.el) || p.el.classList.remove("held"));
  }
  for (const el of [pad2, ...qAll("[data-key]")])
    ((el.oncontextmenu = (e) => e.preventDefault()),
      (el.onpointerdown = (e) => {
        e.preventDefault();
        const id = e.pointerId;
        if (ids.has(id) || (el === pad2 && stickId !== null)) return;
        el.setPointerCapture(id);
        const p = { el, codes: /* @__PURE__ */ new Set(), pressedAt: e.timeStamp };
        if ((ids.set(id, p), el.classList.add("held"), el === pad2)) {
          stickId = id;
          const rect = el.getBoundingClientRect();
          ((bounds = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, radius: rect.width / 2 }),
            steer(e));
        } else change(p, [el.dataset.key]);
      }),
      (el.onpointerup = (e) => end(e.pointerId)),
      (el.onlostpointercapture = (e) => end(e.pointerId, !0)),
      (el.onpointercancel = (e) => {
        const air = ids.get(e.pointerId)?.codes.has("KeyU");
        (end(e.pointerId, !0), air && !owned("KeyU") && ((A.waveLatch = !1), keys.has("AirHold") || cutWave(A)));
      }));
  pad2.onpointermove = steer;
  function clear() {
    for (const id of ids.keys()) end(id, !0);
    setTray(!1);
  }
  function screen(name) {
    if (name !== lastScreen) {
      lastScreen = name;
      for (const [id, p] of ids)
        if (!screens[name]?.contains(p.el)) {
          if ((name === "cut" || name === "drive") && p.codes.has("KeyW")) {
            change(p, ["KeyW"]);
            continue;
          }
          end(id, !0);
        }
      name !== "drive" && setTray(!1);
    }
  }
  for (const event of ["blur", "pagehide", "resize"]) window.addEventListener(event, clear);
  if (
    (document.addEventListener("visibilitychange", () => {
      document.hidden && clear();
    }),
    0)
  )
    var fitLobby;
  return { clear, screen };
}
function touchLabel(id, s) {
  switch (id) {
    case "resetPrompt":
      return "点下方按钮再练一次";
    case "hint":
      return (
        {
          duel: "三局两胜，击翻、击破、落台或断能停驶。",
          practice: "打开练习项目，单练贴边反击、对拼和救车。",
          hp: "护栏升起，击翻、击破或耗尽对手能源。",
        }[mode] || s
      );
    case "cameraMode":
      return s.replace(" C", "");
    case "gameCamera":
      return s.replace("C　", "");
    case "edgeGlyph":
      return "2";
    case "driftState":
      return s.replace("　SHIFT", "");
    case "pressKey":
      return s.replace(" J · ", "");
    case "pullKey":
      return s.replace("现在按 L · ", "现在").replace("金区按 L · ", "金区");
    case "actionText":
      return s
        .replace("J 突击　 U 气刃　 L 回拉", "长按突击蓄力")
        .replace("　 Q / 空格", "")
        .replace("按 J 反冲", "点突击反冲")
        .replace("突击蓄力  ", "蓄力 ")
        .replace("　松开发动", " 松开");
    case "cause":
      return s.replace("按一次 L", "点一次救车").replace("按 L 救回侧翻", "点救车");
    case "flashmsg":
      return s
        .replace("按住 Shift + A", "左推并按住漂移")
        .replace("按住 J", "按住突击")
        .replace("接 J", "接突击")
        .replace("等金区按 L", s.includes("脱身") ? "金区点脱身" : "金区点救车")
        .replace("连点 J", "连点加力")
        .replace("按 Q ", "点");
    default:
      return s;
  }
}
const modelLabel = [
    "改装",
    "改装",
    "初代",
    "初代",
    "实物参考",
    "初代",
    "职业赛",
    "长翼改装",
    "职业赛",
    "双钩翼",
    "职业赛",
    "职业赛",
    "职业赛",
    "职业赛",
    "职业赛",
    "四爪·蓝金",
    "四爪·青绿",
    "基础稿",
    "龙形前杠",
    "究极版",
    "职业赛",
    "职业赛",
    "精修版",
    "精修版",
    "结构试装",
    "原位拆件",
  ],
  providedSlots = /* @__PURE__ */ new Set([7, 8, 9, 15, 16, 17, 18, 19]),
  selectedSlot = (id) => fleets[outfits[id]]?.[id]?.slot ?? 0,
  modelTitle = (n) => roster[onlineVehicles[n]].name + " · " + modelLabel[n],
  cardColors = [
    "#ff8453",
    "#dc91ff",
    "#ffcf63",
    "#ffaa45",
    "#aba3ff",
    "#70e8ff",
    "#5fbdff",
    "#d086ff",
    "#ff9258",
    "#e692ff",
    "#62dccf",
    "#df83ed",
    "#ff7f77",
  ],
  workshop = /* @__PURE__ */ (() => {
    const crests = [
        "M4 5l12 7 8-9 8 9 12-7-7 18-8 3 6-9-11 6-11-6 6 9-8-3zM5 27l13 5 6-6 6 6 13-5-10 11-9 6-9-6z",
        "M1 3l11 10 12 3 12-3L47 3l-6 18-10 4-7 10-7-10-10-4zM4 26l10 5 8 13-12-8zm40 0-10 5-8 13 12-8zM18 4h12l-6 8z",
        "M1 4l16 7 7-5 9 3-5 4 19-9-4 12-12 6 9-1-10 7-6 15-6-12 7 1-13-9 9 1-15-7zM6 26l11 7 3 11-10-9zm36 0-11 7-3 11 10-9z",
        "M4 10l11 5 2-8h14l2 8 11-5v17l-6 4V19l-6 4-3 13-5 6-5-6-3-13-6-4v12l-6-4zM20 11l2 16h4l2-16zM3 31l10 5 4 8-11-6zm42 0-10 5-4 8 11-6z",
        "M7 2l12 8-4 7 9 3 9-3-4-7 12-8-1 15-10 9-6 18-6-18L8 17zM1 17l13 11 3 10-10-6zm46 0L34 28l-3 10 10-6zM24 3l5 9-5 5-5-5z",
        "M2 4l13 6 9-4 9 4 13-6-5 17-7 2 3-9-10 3-3 13-3-13-10-3 3 9-7-2zM5 24l15 4-3 6L9 31zm38 0-15 4 3 6 8-3zM13 35l11 3 11-3-11 10z",
        "M23 1l5 11-2 6v10l8-6 1-8-5 2L41 5l5 16-6-3-1 8-13 9v4l7 3-9 5-10-5 7-3v-4L8 26l-1-8-6 3L6 5l11 11-5-2 1 8 8 6V18l-2-6z",
        "M1 4l16 10 7 9 7-9L47 4l-6 16-8 1 5 4 7-1-10 10-4-6-7 18-7-18-4 6L3 24l7 1 5-4-8-1zM24 1l4 10-4 7-4-7z",
        "M24 3l6 7-4 6 2 4 18-18-4 15-12 8 14-4-7 9-11 2-2 14-5-11 3-11-6-7 3-8zM2 2l14 14 3 7-13-6zM4 21l15 6-2 6-7-3zM9 35l7 2 5 9zm30 0-7 3-5 8z",
        "M24 9l5 6-2 5 5 7-8 15-8-15 5-7-2-5zM7 1l7 12 4 1 1 5-9-3zM1 10l9 10 8 1-3 3-8-1zM1 37l5-11h8l2 4-8 1zM8 46l3-12 5-3 2 4-5 3zM41 1l-7 12-4 1-1 5 9-3zM47 10L37 20l-8 1 3 3 8-1zM47 37l-5-11h-8l-2 4 8 1zM40 46l-3-12-5-3-2 4 5 3z",
        "M2 4l13 8 9-10 9 10 13-8-6 17-9 4 4-8-11 5-11-5 5 8-10-4zM5 30l11 5 8-9 8 9 11-5-7 11-12 5-12-5z",
        "M1 19L24 3l22 12-23-4L7 25zM6 31l18-17 18 6-17 2-11 13zM17 37l11-12 18-2-23 22z",
        "M4 7l11 8 4-10h10l4 10 11-8-5 19-15 19L9 26zM14 22l10 13 10-13-10 5z",
      ],
      maps2 = [
        "平坦开阔　·　留意外沿",
        "内外升板　·　错峰通过",
        "环形斜坡　·　借势反击",
        "临崖赛道　·　提防落台",
        "升降铁桩　·　四向跳坡",
        "金线双翼　·　侧坡回切",
      ];
    let active = !1,
      net = !1,
      mapOnly = !1,
      locked = !1,
      side2 = 0,
      draft = [],
      skins = [],
      partner = !1;
    const names = ["我方", "对手 1", "队友", "对手 2"];
    let team = !1,
      roomTick = null,
      leave = null,
      act = null,
      lost = !1,
      partnerLost = !1,
      expired = !1;
    const cur2 = () => draft[side2],
      fmt = (n) => String(n).padStart(2, "0");
    function bind() {
      text("benchTotal", "01 — " + fmt(roster.length));
      const grid = $("benchGrid");
      for (const [i, s] of roster.entries()) {
        const b = document.createElement("button");
        ((b.type = "button"),
          (b.dataset.driver = i),
          b.style.setProperty("--paint", cardColors[i]),
          (b.innerHTML =
            '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill-rule="evenodd" d="' +
            crests[i] +
            '"/></svg><span>' +
            s.name +
            "</span><small>" +
            fmt(i + 1) +
            "</small>"),
          (b.onclick = () => choose(i)),
          grid.append(b));
      }
      for (const b of qAll("#benchSide button"))
        b.onclick = () => {
          const index = +b.dataset.side;
          if (!active || net || draft[index] == null) return;
          const go = () => {
            active && !net && ((side2 = index), preview());
          };
          platformLoader?.needCars([draft[index]], go) || go();
        };
      (click("benchBack", () => cancel()),
        click("benchReady", () => confirm()),
        click("openWorkshop", () => open()),
        click("cycleRival", () => open(1)));
    }
    function preview() {
      const slot = cur2(),
        id = onlineVehicles[slot],
        s = roster[id];
      (mountLineup(0, [slot, platformLoader ? (id === 1 ? 6 : 1) : id === 0 ? 1 : 0], void 0, !0),
        resetShowroomCars(),
        (models[0].root.visible = !mapOnly),
        (models[1].root.visible = !1),
        $("workshop").style.setProperty("--paint", cardColors[id]));
      for (const b of qAll("#benchGrid button")) {
        const target = +b.dataset.driver,
          seat = team ? draft.findIndex((s2) => onlineVehicles[s2] === target) : -1;
        (b.setAttribute("aria-pressed", String(target === id)),
          (b.querySelector("small").textContent = seat >= 0 ? names[seat] : fmt(target + 1)),
          (b.title = seat >= 0 && seat !== side2 ? "与" + names[seat] + "对调" : roster[target].name));
      }
      (show("modelCredit", providedSlots.has(slot)), team && text("benchMode", "双打测试　/　" + names[side2]));
      for (const b of qAll("#benchSide button")) b.setAttribute("aria-pressed", String(+b.dataset.side === side2));
      (text("benchNo", "NO. " + fmt(id + 1) + "   /   " + s.tag),
        text("benchName", s.name),
        text("benchSkill", s.skill));
      const kits = $("benchKits");
      kits.replaceChildren();
      for (const option of onlineVehicles
        .map((v, i) => (v === id ? i : -1))
        .filter((v) => v >= 0)
        .sort((a, b) =>
          id < 3 ? (onlineKits[a] === 1 ? -1 : onlineKits[a]) - (onlineKits[b] === 1 ? -1 : onlineKits[b]) : a - b,
        )) {
        const b = document.createElement("button");
        ((b.textContent = modelLabel[option]),
          (b.dataset.skin = option),
          providedSlots.has(option) &&
            (b.classList.add("contributor"),
            (b.title = modelLabel[option] + " · 牛总提供"),
            b.setAttribute("aria-label", b.title)),
          b.setAttribute("aria-pressed", String(slot === option)),
          (b.onclick = () => choose(id, option)),
          kits.append(b));
      }
      if (!net && id === 10) {
        const pair = document.createElement("button");
        ((pair.type = "button"),
          (pair.id = "xiangPair"),
          (pair.textContent = "双龙对练"),
          (pair.title = "用当前配色与另一套龙骧骑对拼，保留已保存的阵容"),
          (pair.onclick = pairPractice),
          kits.append(pair));
      }
      status();
    }
    function pairPractice() {
      if (!active || net || onlineVehicles[cur2()] !== 10) return;
      const pair = [cur2(), cur2() === 15 ? 16 : 15];
      if (platformLoader?.needCars(pair, pairPractice)) return;
      const start = () => {
          (begin(!1, 0, !1, !0), practice("KeyG"));
        },
        previous = mode;
      (close(),
        (pairReturnMode = previous),
        modePick("practice"),
        mountLineup(0, pair),
        platformLoader?.play(start, !1) || start());
    }
    function choose(id, slot = skins[id]) {
      if (
        !(!active || locked || mapOnly || lost || expired || id !== onlineVehicles[slot] || slot === cur2()) &&
        !platformLoader?.needCars([slot], () => choose(id, slot))
      ) {
        if (!net) {
          const taken = draft.findIndex((s) => onlineVehicles[s] === id);
          taken >= 0 && taken !== side2 && (draft[taken] = cur2());
        }
        ((skins[id] = slot),
          (draft[side2] = slot),
          preview(),
          net && (platformLoader?.preparePick(slot, 320), act("pick", slot)));
      }
    }
    function status() {
      for (const b of qAll("#benchGrid button,#benchKits button")) b.disabled = locked || lost || expired;
      (($("benchReady").disabled = lost || expired),
        $("workshop").classList.toggle("locked", locked),
        text("benchReady", net ? (locked ? "取消准备" : "准备出战") : "确认出战"),
        text(
          "benchOther",
          team
            ? "点已上阵的战车可对调席位"
            : net
              ? partnerLost
                ? "对手重连中"
                : partner
                  ? "对手已准备"
                  : "对手选车中"
              : (side2 ? "我方　" : "对手　") + modelTitle(draft[1 - side2]),
        ),
        text(
          "benchHint",
          team
            ? "确认后保存四席阵容"
            : lost
              ? "正在恢复连接"
              : expired
                ? "已到时，等待重连"
                : net
                  ? locked
                    ? "已锁定，等待对手"
                    : "可选同款，超时锁定当前车辆"
                  : side2
                    ? "将保存双方阵容"
                    : cur2() === 4
                      ? "实物参考款 · 非官方设定"
                      : "",
        ));
    }
    function setup(remote2, index) {
      ((active = !0),
        (net = remote2),
        (team = !remote2 && mode === "squad"),
        $("workshop").classList.toggle("teamPick", team));
      for (const b of qAll("#benchSide button")) {
        const seat = +b.dataset.side;
        ((b.hidden = !team && seat >= 2), (b.textContent = team ? names[seat] : seat ? "电脑对手" : "我方出战"));
      }
      ((locked = mapOnly = partner = lost = partnerLost = expired = !1),
        (side2 = index),
        clearInputSources(),
        driveControls.clear(),
        insertShot.stop(),
        setMaterial(0),
        (state = "garage"),
        (garage.i = 0),
        (garage.a = 0.78),
        (garage.p = 0.28),
        (garage.dist = 10),
        (garage.drag = null),
        (skins = roster.map((_, id) => selectedSlot(id))),
        menuViews(),
        show("garage", !1),
        show("workshop", !0),
        show("selection", !0),
        show("reveal", !1),
        show("benchSide", !net),
        show("benchClock", net),
        $("workshop").classList.toggle("network", net),
        text("benchBack", net ? "‹　退出对局" : "‹　返回村口"),
        text("benchMode", net ? "赛前整备" : "单机整备"),
        text("benchMap", venueNames[venueId] + "　/　直径 " + COURSES[venueId].radius * 2 + " 米"));
    }
    function open(index = 0) {
      if (!window.ready || state !== "home" || active) return;
      const list = mode === "squad" ? squadView.slots() : [selectedSlot(driverId), selectedSlot(rivals[driverId])];
      list[index] == null ||
        platformLoader?.needCars([list[index]], () => open(index)) ||
        ((draft = list), setup(!1, index), preview());
    }
    function remote(m, kind, send, exit) {
      (!active || !net) &&
        (setup(!0, 0),
        platformLoader?.prefetchScore(),
        (act = send),
        (leave = exit),
        (roomTick = null),
        (draft = [m.models[m.seat]]),
        (skins[onlineVehicles[cur2()]] = cur2()),
        text("benchMode", kind + "　/　" + (m.seat ? "客席" : "主场")),
        text("revealName", venueNames[venueId]),
        text("revealKind", kind + "　 /　 本场赛地"),
        text("revealDetail", "直径 " + COURSES[venueId].radius * 2 + " 米　·　" + maps2[venueId]),
        show("lobby", !1));
      const reveal = m.phase === "reveal",
        switched = roomTick !== m.phase;
      if (
        ((partnerLost = m.online?.[1 - m.seat] === !1),
        (expired = !reveal && m.left === 0),
        (roomTick = m.phase),
        (mapOnly = reveal),
        (locked = m.ready[m.seat]),
        (partner = m.ready[1 - m.seat]),
        show("selection", !reveal),
        show("reveal", reveal),
        reveal)
      ) {
        models.forEach((car2) => (car2.root.visible = !1));
        return;
      }
      ((locked || switched) && ((draft[0] = m.models[m.seat]), (skins[onlineVehicles[cur2()]] = cur2())),
        (switched || ($("benchGrid").dataset.lockedSlot !== String(cur2()) && locked)) &&
          (preview(), ($("benchGrid").dataset.lockedSlot = cur2())),
        text("benchClock", fmt(m.left) + " s"),
        $("benchClock").classList.toggle("low", m.left <= 5),
        (lost = !1),
        status());
    }
    function close() {
      active &&
        (net && platformLoader?.clearPick(),
        (team = active = net = mapOnly = locked = lost = !1),
        (roomTick = act = leave = null),
        (garage.drag = null),
        document.activeElement?.blur(),
        show("workshop", !1));
    }
    function cancel() {
      net ? leave() : (close(), home());
    }
    function confirm() {
      if (!(mapOnly || lost || expired || !active)) {
        if (net) {
          (locked || platformLoader?.preparePick(cur2(), 0), act("lock", cur2(), !locked));
          return;
        }
        ((driverId = onlineVehicles[draft[0]]),
          (rivals[driverId] = onlineVehicles[draft[1]]),
          skins.forEach((s, i) => (outfits[i] = onlineKits[s])),
          team && squadView.saveTeam(draft),
          close(),
          saveLineup(),
          home());
      }
    }
    function key2(k) {
      if (!active) return !1;
      if (k === "Escape") cancel();
      else if (!mapOnly) {
        if (k === "Enter") confirm();
        else if (/^Digit[1-8]$/.test(k)) choose(+k.slice(-1) - 1);
        else if (/^Arrow/.test(k)) {
          const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -2, ArrowDown: 2 }[k];
          choose((onlineVehicles[cur2()] + step + roster.length) % roster.length);
        }
      }
      return !0;
    }
    return {
      bind,
      open,
      remote,
      close,
      key: key2,
      connection(v) {
        net && ((lost = v), status());
      },
      get active() {
        return active;
      },
      get net() {
        return net;
      },
      get map() {
        return mapOnly;
      },
    };
  })();
let controls;
function bindControls() {
  const storeName = "blade.controls.v1",
    editor = $("controlEditor"),
    list = $("controlList"),
    groups = [
      [
        "驾驶",
        {
          KeyW: "油门 / 双击加速",
          KeyS: "刹车 / 倒车",
          KeyA: "向左转",
          KeyD: "向右转",
          KeyE: "对准 / 摆头",
          ShiftLeft: "漂移",
        },
      ],
      [
        "对战与视角",
        {
          KeyJ: "突击 / 加力",
          KeyL: "回拉 / 救车",
          KeyU: "气刃开关",
          KeyQ: "绝招",
          Space: "绝招 / 加力",
          KeyF: "团战换敌 / 练习补给",
          KeyC: "切换视角",
          KeyH: "显示或隐藏界面",
        },
      ],
      [
        "练习场",
        {
          KeyR: "复位",
          KeyP: "机动训练",
          KeyI: "飞跃",
          KeyT: "贴边反击",
          KeyX: "正面对顶",
          KeyZ: "剩余 3%",
          KeyM: "卸力",
          KeyG: "对拼",
          Digit1: "硬扛",
          KeyV: "侧咬",
          KeyN: "脱身",
          KeyB: "濒危救车",
          KeyY: "高速侧撞",
          KeyO: "侧翻救车",
        },
      ],
    ],
    names = Object.assign({}, ...groups.map((g) => g[1])),
    codes = Object.keys(names),
    defaults = Object.fromEntries(codes.map((k) => [k, k])),
    special = {
      Space: "空格",
      ShiftLeft: "Shift",
      ArrowLeft: "←",
      ArrowRight: "→",
      ArrowUp: "↑",
      ArrowDown: "↓",
      Minus: "-",
      Equal: "=",
      Backquote: "~",
      BracketLeft: "[",
      BracketRight: "]",
      Backslash: "\\",
      Semicolon: ";",
      Quote: "'",
      Comma: ",",
      Period: ".",
      Slash: "/",
      NumpadAdd: "小键盘 +",
      NumpadSubtract: "小键盘 -",
      NumpadMultiply: "小键盘 ×",
      NumpadDivide: "小键盘 ÷",
      NumpadDecimal: "小键盘 .",
    },
    label = (k) => special[k] || k.replace(/^(Key|Digit)/, "").replace("Numpad", "小键盘 "),
    valid = (k) => typeof k == "string" && (Object.hasOwn(special, k) || /^(?:Key[A-Z]|Digit\d|Numpad\d)$/.test(k)),
    phys = (k) => (k === "ShiftRight" ? "ShiftLeft" : k),
    pad2 = $("touch"),
    base = pad2.parentNode,
    preview = $("controlPad"),
    items = [$("stick"), ...qAll("#actions [data-key]")],
    itemId = (el) => el.dataset.key || "stick",
    held = /* @__PURE__ */ new Map(),
    buttons = /* @__PURE__ */ new Map(),
    originals = /* @__PURE__ */ new Map(),
    dynamic = /* @__PURE__ */ new Map(),
    helpIds = /* @__PURE__ */ new Set([
      "actionText",
      "flashmsg",
      "cause",
      "gameCamera",
      "cameraMode",
      "motionHint",
      "resetPrompt",
      "edgeGlyph",
      "driftState",
      "pressKey",
      "pullKey",
      "hint",
      "braceBtn",
      "counterBtn",
      "counter",
      "prepareClash",
      "lockNext",
      "roundDetail",
    ]);
  let bindings = { ...defaults },
    layout = {},
    reverse,
    modified = !1,
    editingPad = !1,
    draft,
    waiting = "",
    swap = "",
    drag = null;
  try {
    const saved = JSON.parse(localStorage.getItem(storeName));
    if (
      saved?.keys &&
      codes.every((k) => valid(saved.keys[k])) &&
      new Set(codes.map((k) => saved.keys[k])).size === codes.length
    )
      for (const k of codes) bindings[k] = saved.keys[k];
    for (const el of items) {
      const id = itemId(el),
        pt = saved?.pad?.[id];
      Array.isArray(pt) &&
        pt.length === 2 &&
        pt.every((x) => Number.isFinite(x) && x >= 0 && x <= 1) &&
        (layout[id] = pt);
    }
  } catch {}
  function substitute(s, training2 = !1) {
    return modified
      ? s.replace(/\b(?:Shift|SHIFT|[A-Z])\b|空格|\b1(?= (?:硬扛|重试)|$)/g, (m) => {
          if (m === "1" && !training2) return m;
          const k = m === "空格" ? "Space" : m === "1" ? "Digit1" : m.length > 1 ? "ShiftLeft" : "Key" + m;
          return bindings[k] && bindings[k] !== k ? label(bindings[k]) : m;
        })
      : s;
  }
  function hint(id, s) {
    return helpIds.has(id) ? (dynamic.set(id, s), substitute(s, id === "motionHint" || id === "resetPrompt")) : s;
  }
  function refresh() {
    ((reverse = new Map(codes.map((k) => [bindings[k], k]))), (modified = codes.some((k) => bindings[k] !== k)));
    for (const [node, original] of originals) node.nodeValue = substitute(original, !0);
    if (!touch) for (const [id, s] of dynamic) $(id).textContent = hint(id, s);
  }
  const staticHints =
    "#guideBox,#chargeBox kbd,#pauseBox p,#helpTurn,#counterBtn,#prepareClash,#edgeBrake b,#edgeRush b,#practice button:not(#aiMode):not(#cameraMode)";
  for (const node of qAll(staticHints)) {
    if (touch && !node.closest("#guideBox")) continue;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (; walker.nextNode();) originals.set(walker.currentNode, walker.currentNode.nodeValue);
  }
  refresh();
  function touchMode() {
    for (const [node, s] of originals)
      node.parentElement?.closest("#guideBox") || ((node.nodeValue = s), originals.delete(node));
  }
  const explain = (msg) => {
    $("controlHint").textContent = msg;
  };
  function redraw(msg) {
    for (const [k, b] of buttons)
      ((b.lastChild.textContent = waiting === k ? "请按键" : label(draft[k])),
        b.classList.toggle("listening", waiting === k),
        b.classList.toggle("changed", draft[k] !== k),
        b.setAttribute("aria-pressed", String(waiting === k)));
    (($("controlSwap").hidden = !swap),
      ($("controlSave").disabled = !!waiting),
      explain(msg || "点选动作后按下新键。Esc 取消录入，左右 Shift 共用一个键位。"));
  }
  for (const [title, entries] of groups) {
    const head = document.createElement("h3"),
      row = document.createElement("div");
    ((head.textContent = title), (row.className = "controlGroup"), list.append(head, row));
    for (const [key2, title2] of Object.entries(entries)) {
      const b = document.createElement("button"),
        cap = document.createElement("kbd");
      ((b.dataset.bind = key2),
        b.append(title2, cap),
        row.append(b),
        buttons.set(key2, b),
        (b.onclick = () => {
          ((waiting = waiting === key2 ? "" : key2),
            (swap = ""),
            redraw(waiting ? "正在设置「" + title2 + "」，请按下新键。" : ""));
        }));
    }
  }
  function bind(code) {
    const k = waiting;
    if (((swap = codes.find((other) => other !== k && draft[other] === code) || ""), swap)) {
      redraw(label(code) + " 已用于「" + names[swap] + "」，要与「" + names[k] + "」交换吗？");
      return;
    }
    ((draft[k] = code), (waiting = ""), redraw("「" + names[k] + "」已设为 " + label(code) + "，保存后生效。"));
  }
  click("controlSwap", () => {
    !swap ||
      !waiting ||
      (([draft[swap], draft[waiting]] = [draft[waiting], draft[swap]]),
      (waiting = swap = ""),
      redraw("两个动作的按键已交换，保存后生效。"));
  });
  const padHelp = "拖动摇杆和七个按钮调整位置。上方留给比赛信息。",
    point = (x, y, { r, extra }, w, h) => [
      Math.max(r + extra + 5, Math.min(w - r - extra - 5, x)),
      Math.max(Math.min(106, h * 0.3) + r, Math.min(h - r - 5, y)),
    ],
    collides = (pt, o, other) =>
      Math.hypot(Math.max(0, Math.abs(pt[0] - other.pt[0]) - o.extra - other.extra), pt[1] - other.pt[1]) <
      o.r + other.r + 3;
  function offset(o, pt) {
    ((o.el.style.left = pt[0] - o.x + "px"), (o.el.style.top = pt[1] - o.y + "px"), (o.pt = pt));
  }
  let metrics = [];
  function position() {
    const editing = editor.open && editingPad,
      positions = editing ? draft : layout;
    if (!editing && !touch) return;
    for (const el of items) (el.style.removeProperty("left"), el.style.removeProperty("top"));
    if (!editing && !Object.keys(positions).length) return;
    const box2 = pad2.parentNode.getBoundingClientRect(),
      w = box2.width,
      h = box2.height;
    if (!w || !h || !pad2.offsetWidth) return;
    metrics = items.map((el) => {
      const b = el.getBoundingClientRect(),
        x = b.x - box2.x + b.width / 2,
        y = b.y - box2.y + b.height / 2;
      return {
        el,
        id: itemId(el),
        x,
        y,
        r: el.offsetHeight / 2,
        extra: Math.max(0, (el.offsetWidth - el.offsetHeight) / 2),
        pt: [x, y],
      };
    });
    const fixed = metrics.filter((o) => !positions[o.id]),
      moved = metrics.filter((o) => positions[o.id]).sort((a, b) => b.r - a.r);
    for (const o of moved) {
      const [u, v] = positions[o.id],
        pt = point(u * w, v * h, o, w, h);
      let best = pt;
      if (fixed.some((other) => collides(pt, o, other))) {
        let distance = 1 / 0;
        for (let x = o.r + o.extra + 5; x <= w - o.r - o.extra - 5; x += 6)
          for (let y = h - o.r - 5; y >= Math.min(106, h * 0.3) + o.r; y -= 6) {
            const d = (x - pt[0]) ** 2 + (y - pt[1]) ** 2;
            d < distance && !fixed.some((other) => collides([x, y], o, other)) && ((distance = d), (best = [x, y]));
          }
        if (!Number.isFinite(distance)) {
          for (const c of metrics) offset(c, [c.x, c.y]);
          editing && explain("当前屏幕放不下这套布局，已临时使用默认位置。");
          return;
        }
      }
      (offset(o, best), fixed.push(o));
    }
  }
  const watch2 = new ResizeObserver(() => {
    drag || position();
  });
  (watch2.observe(pad2), watch2.observe(base));
  function finishDrag(accept) {
    if (!drag) return;
    const { o, invalid } = drag;
    if (((drag = null), o.el.classList.remove("movingKey", "collided"), accept && !invalid)) {
      const b = preview.getBoundingClientRect();
      draft[o.id] = [o.pt[0] / b.width, o.pt[1] / b.height];
    }
    (position(), explain(accept && invalid ? "按钮不能重叠，已退回原位。" : padHelp), ($("controlSave").disabled = !1));
  }
  function slide(e) {
    const { o, dx, dy } = drag,
      b = preview.getBoundingClientRect(),
      p = point(e.clientX - b.x - dx, e.clientY - b.y - dy, o, b.width, b.height);
    (offset(o, p),
      (drag.invalid = metrics.some((other) => o !== other && collides(p, o, other))),
      o.el.classList.toggle("collided", drag.invalid),
      explain(drag.invalid ? "与其他按钮重叠，请移到空白处。" : padHelp));
  }
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"])
    preview.addEventListener(
      type,
      (e) => {
        if ((e.stopPropagation(), e.cancelable && e.preventDefault(), type === "pointerdown")) {
          if (drag || e.button !== 0) return;
          const el = e.target.closest("#stick,[data-key]"),
            o = metrics.find((m) => m.el === el);
          if (!o) return;
          const b = preview.getBoundingClientRect();
          ((drag = { o, id: e.pointerId, dx: e.clientX - b.x - o.pt[0], dy: e.clientY - b.y - o.pt[1] }),
            el.setPointerCapture(e.pointerId),
            el.classList.add("movingKey"),
            ($("controlSave").disabled = !0));
        } else
          drag?.id === e.pointerId &&
            (type === "pointermove" ? slide(e) : (type === "pointerup" && slide(e), finishDrag(type === "pointerup")));
      },
      !0,
    );
  (window.addEventListener("resize", () => {
    (finishDrag(!1), requestAnimationFrame(position));
  }),
    window.addEventListener("blur", () => finishDrag(!1)));
  const bar = editor.querySelector(".configActions");
  let tapped = null;
  (bar.addEventListener(
    "touchstart",
    (e) => {
      const b = e.target.closest("button");
      tapped = b && !b.disabled && e.touches.length === 1 ? b : null;
    },
    { passive: !0 },
  ),
    bar.addEventListener("touchcancel", () => {
      tapped = null;
    }),
    bar.addEventListener(
      "touchend",
      (e) => {
        const b = tapped;
        if (((tapped = null), !b || e.touches.length || !e.cancelable)) return;
        e.preventDefault();
        const { clientX, clientY } = e.changedTouches[0];
        !b.disabled && b.contains(document.elementFromPoint(clientX, clientY)) && b.click();
      },
      { passive: !1 },
    ));
  function open(move) {
    editor.open ||
      !hasPanel() ||
      (driveControls.clear(),
      clearInputSources(),
      keys.clear(),
      edges.clear(),
      (editingPad = move),
      (waiting = swap = ""),
      (draft = { ...(move ? layout : bindings) }),
      ($("controlTitle").textContent = move ? "触屏布局" : "键盘改键"),
      ($("controlStatus").hidden = !0),
      editor.classList.toggle("moving", move),
      editor.classList.toggle("phone", move),
      (list.hidden = move),
      (preview.hidden = !move),
      ($("controlSwap").hidden = !0),
      ($("controlSave").disabled = !1),
      move ? (preview.append(pad2), (pad2.hidden = !1), (pad2.inert = !1), explain(padHelp)) : redraw(),
      editor.showModal(),
      ($("modal").style.visibility = "hidden"),
      (list.scrollTop = 0),
      move && position(),
      $("controlCancel").focus({ preventScroll: !0 }));
  }
  function close(save) {
    if (((tapped = null), !!editor.open)) {
      if ((finishDrag(!1), save)) {
        editingPad ? (layout = draft) : (bindings = draft);
        const status = $("controlStatus");
        status.hidden = !1;
        try {
          (localStorage.setItem(storeName, JSON.stringify({ keys: bindings, pad: layout })),
            (status.textContent = (editingPad ? "触屏布局" : "键盘按键") + "已保存在本机"));
        } catch {
          status.textContent = "本机存储不可用，改动仅本次生效。";
        }
        refresh();
      }
      (editingPad && (base.append(pad2), (pad2.hidden = !touch)),
        $("modal").style.removeProperty("visibility"),
        (waiting = swap = ""),
        editor.close(),
        (editingPad = !1),
        clearInputSources(),
        position());
    }
  }
  function back() {
    waiting ? ((waiting = swap = ""), redraw()) : close(!1);
  }
  ((editor.oncancel = (e) => {
    (e.preventDefault(), back());
  }),
    click("editKeys", () => open(!1)),
    click("editLayout", () => open(!0)),
    click("controlCancel", () => close(!1)),
    click("controlSave", () => close(!0)),
    click("controlReset", () => {
      ((waiting = swap = ""),
        editingPad
          ? (finishDrag(!1), (draft = {}), position(), explain("已恢复默认位置，保存后生效。"))
          : ((draft = { ...defaults }), redraw("已恢复默认键位，保存后生效。")));
    }));
  function keydown(e) {
    if (!editor.open) return !1;
    if (e.code === "Escape") (e.preventDefault(), e.repeat || back());
    else if (waiting && (e.preventDefault(), !e.repeat)) {
      const k = phys(e.code);
      e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !valid(k)
        ? ((swap = ""), redraw("此键保留给系统或菜单，请使用字母、数字、方向键、Shift、空格或标点。"))
        : bind(k);
    }
    return !0;
  }
  function press(e) {
    const key2 = phys(e.code),
      enabled = !hasPanel() && !workshop.active && (racing() || (state === "score" && mode === "practice")),
      code = enabled && valid(key2) ? reverse.get(key2) : key2;
    code &&
      (enabled && reverse.has(key2) && e.preventDefault(), held.set(e.code, code), down(code, e.code, e.timeStamp));
  }
  function release(e) {
    const code = held.get(e.code);
    (held.delete(e.code), code && upKey(code, e.code));
  }
  return {
    hint,
    touchMode,
    keydown,
    press,
    release,
    position,
    clear: () => held.clear(),
    back,
    get open() {
      return editor.open;
    },
  };
}
const twinEntry = (() => {
    const waveEnd = liftFilm.end + liftFilm.delay,
      depth = liftFilm.depth,
      inset = 0.081,
      buffer = () => liftFilm.path[0].slice(),
      path = [buffer(), buffer()],
      u = (a, b, t) => clamp((t - a) / (b - a)),
      standOff = 8.6,
      bend = 1.72,
      line = standOff - bend,
      run = line + (bend * PI) / 2,
      crowdAt = 12.02,
      crowdTo = 13.58,
      crowd = (t) => t >= crowdAt && t < crowdTo,
      view = {
        seat: 0,
        shot: -1,
        first: !0,
        pass: 0,
        returning: !1,
        height: [0, 0],
        yaw: [0, 0],
        phase: [0, 0],
        open: 0,
      };
    function frame2(t) {
      const v = view,
        first = t < 12.24,
        pass = first ? t : t - 12.24;
      ((v.first = first), (v.pass = pass), (v.returning = t >= 12.24 && t < 13.54));
      const flight = liftFilm.start + (waveEnd - liftFilm.start) * u(5, 9.6, pass),
        reseat = smooth(12.24, 13.54, t);
      for (let i = 0; i < 2; i++) {
        const local = pass < 5 ? max(0, pass) : flight + (first ? 0 : (i ? 1 : -1) * liftFilm.delay),
          clip = path[i];
        (readLift(local, clip), (v.phase[i] = local), (v.height[i] = v.returning ? -depth * reseat : clip[9 + 2 * i]));
        const turn = PI * 0.5 * (1 - smooth(3.22, 4.996, pass)),
          angle2 = clip[10 + 2 * i],
          aim = first ? (i ? 1 : -1) * PI * 0.5 * smooth(9.6, 10.47, t) : 0;
        v.yaw[i] = v.returning ? mix((i ? 1 : -1) * PI * 0.5, PI * 0.5, reseat) : turn + angle2 + aim;
      }
      return (
        (v.open = first
          ? smooth(4.54, 5.65, pass)
          : t < 12.74
            ? 1 - smooth(12.29, 12.74, t)
            : smooth(4.54, 5.65, pass)),
        (v.shot = -1),
        (v.seat = 0),
        t >= 0 &&
          !crowd(t) &&
          pass < 10.47 &&
          t < 22.38 &&
          (pass < (first ? 1.52 : 2.22)
            ? ((v.shot = 0), (v.seat = first ? 0 : 1))
            : pass < 3.15
              ? ((v.shot = 1), (v.seat = first ? 1 : 0))
              : pass < 4.08
                ? ((v.shot = 2), (v.seat = first ? 0 : 1))
                : pass < (first ? 5.02 : 5.62)
                  ? ((v.shot = 3), (v.seat = first ? 1 : 0))
                  : pass < (first ? 6.36 : 6.55)
                    ? ((v.shot = 6), (v.seat = first ? 0 : 1))
                    : pass < (first ? 7.61 : 7.74)
                      ? ((v.shot = 7), (v.seat = first ? 1 : 0))
                      : pass < 8.94
                        ? ((v.shot = 8), (v.seat = first ? 0 : 1))
                        : ((v.shot = 9), (v.seat = first ? 1 : 0))),
        v
      );
    }
    function pose(c, m, t, road) {
      const v = view,
        id = c.id,
        i = id % 2,
        first = id > 1,
        side2 = i ? 1 : -1,
        r = m.root,
        moving = first ? t < 10.47 : t >= 12.24 && t < 24.18;
      if (
        ((r.visible = (first || t >= 12.24) && (!gantry.inTunnel || (first === v.first && v.seat === i))),
        (m.under.visible = r.visible),
        !r.visible)
      )
        return;
      if (moving) {
        (r.position.set(-side2 * road, v.height[i] + inset, side2 * pitGrid()),
          r.rotation.set(0, v.yaw[i] + i * PI, 0, "YXZ"));
        const travel2 = road + 17.2,
          leg = v.pass,
          contact2 = leg - (9.6 - ((first ? 1 - i : i) * liftFilm.delay * (9.6 - 5)) / (waveEnd - liftFilm.start));
        (contact2 >= 0 &&
          contact2 < 0.84 &&
          (m.chassis.position.y -= 0.068 * sin(25 * contact2) * Math.exp(-5.7 * contact2)),
          (m.chassis.rotation.x += 0.045 * sin(PI * clamp((leg - 2.48) / 0.69))));
        for (const w of m.wheels) w.w.rotation.x = travel2 / w.radius;
        return;
      }
      let x = 0,
        z = pitGrid(),
        yaw = c.a,
        travel = 17.2,
        steer = 0;
      if (first) {
        const d = run * smooth(10.47, 12.24, t),
          a = max(0, d - line) / bend,
          k = clamp(d / line);
        ((travel += d),
          (x = -min(d, line) - bend * sin(a)),
          (z += bend * (ease(k) - (1 - cos(a)))),
          (yaw = -PI / 2 + side2 * (Math.atan((6 * bend * k * (1 - k)) / line) - a)),
          (steer = -side2 * 0.35 * smooth(line - 0.9, line + 0.8, d) * (1 - smooth(run - 0.7, run, d))));
      }
      if (t >= 24.18) {
        const k = smooth(24.18, 26.57, t),
          dx = x - c.p.x,
          dz = abs(c.p.z) - z;
        ((x -= dx * ease(k)),
          (z += dz * k),
          (yaw = c.a - side2 * atan2(6 * k * (1 - k) * dx, dz)),
          (travel -= hypot(dx * ease(k), dz * k)),
          (steer = side2 * 0.32 * sin(TAU * k)));
      }
      (r.position.set(x, 0, side2 * z), r.rotation.set(0, yaw, 0, "YXZ"), bankPose(c, m, 1));
      for (const w of m.wheels) ((w.w.rotation.x = travel / w.radius), w.steer && (w.steer.rotation.y = steer));
    }
    function cameraAt(t) {
      const { first, pass: a, shot, seat: i, height } = view,
        dir = i ? -1 : 1,
        level = height[i] + inset,
        road = gantry.road,
        cam = (x, y, z, tx, ty, tz, fov) => (
          goal.set(dir * x, level + y, dir * (z - pitGrid())),
          watch.set(dir * tx, level + ty, dir * (tz - pitGrid())),
          fov
        ),
        pad2 = (angle2, r, y, aim, offset, fov) => cam(r * sin(angle2), y, r * cos(angle2), 0, aim, offset, fov);
      if (crowd(t)) {
        const k2 = smooth(crowdAt, crowdTo, t),
          f = broadcastBox.cameraShot(0.94 - 0.83 * k2).fov;
        return ((goal.x += 1.38), (goal.y += 0.33), (watch.x += 0.72), f - 1);
      }
      if (shot === 0) {
        if (first) {
          const k3 = u(0, 1.52, a);
          return cam(road + 7.56 - k3 * 0.6, 1.17 + k3 * 0.94, 2.38 - 1.24 * k3, road + 0.33, 1.15, 0, 49.5);
        }
        const k2 = u(crowdTo - 12.24, 2.22, a);
        return cam(road + 6.75, 1.31 + 0.27 * k2, -2.13 + 1.25 * k2, road + 0.22, 1.03, 0, 55);
      }
      if (shot === 1) {
        const k2 = smooth(first ? 1.52 : 2.22, 3.15, a);
        return first
          ? cam(road - 7.7, 2.48 + 1.03 * k2, -2.17 + 1.47 * k2, road + 0.26, 1.01, 0, 55.2)
          : cam(road + 6.34, 2.07 - 0.78 * k2, 1.69 + 0.72 * k2, road + 0.22, 1.04, 0, 56);
      }
      if (shot === 2) {
        const k2 = smooth(3.15, 4.08, a);
        return first
          ? pad2(2.12 - 0.57 * k2, 3.24, 8.33 - 0.49 * k2, 0.54, 0, 64)
          : pad2(1.35 - 0.68 * k2, 5.85, 2.87 - 0.95 * k2, 1.13, 0, 56);
      }
      if (shot === 3) {
        const k2 = u(4.08, first ? 5.02 : 5.62, a);
        if (first) return pad2(0.96 - 0.58 * k2, 6.04, 1.58 + 1.13 * k2, 1.19, 0.03, 63);
        const lift = smooth(4.16, 5.22, a);
        return pad2(0.55 + 0.92 * k2, 6.04, 0.86 + 0.31 * (1 - k2), 1.23 + 3.37 * lift, 0.02, 62 + 13 * lift);
      }
      if (shot === 6) {
        const k2 = first ? u(5.02, 6.36, a) : u(5.62, 6.55, a);
        return first
          ? pad2(0.73 - 1.08 * k2, 5.94, 1.58 + 0.66 * k2, 1.16, 0, 62)
          : pad2(-0.4 + 1.29 * k2, 4.75 + 1.16 * k2, 5.69 - 2.18 * k2, 0.81, 0, 61);
      }
      if (shot === 7) {
        const k2 = first ? u(6.36, 7.61, a) : u(6.55, 7.74, a);
        return first
          ? pad2(1.63 - 0.72 * k2, 6.03, 4.95 - 2.31 * k2, 0.83, 0, 64)
          : pad2(1.49 - 1.22 * k2, 5.84, 2.08 + 1.56 * k2, 1.12, 0, 65);
      }
      if (shot === 8 || shot === 9) {
        const early = shot === 8,
          k2 = early ? u(first ? 7.61 : 7.74, 8.94, a) : u(8.94, first ? 10.47 : 22.38 - 12.24, a),
          pan = first ? (early ? -0.74 + 0.53 * k2 : 0.26 + 0.81 * k2) : early ? 0.73 - 0.98 * k2 : -0.93 + 0.73 * k2,
          base = first ? (early ? 6.9 : 7.61) : early ? 7.81 : 7.29,
          y = early ? mix(5.69, 1.86, k2) : mix(2.2, 3.86, k2);
        return pad2(pan, base + 0.44 * k2, max(1.25 - level, y), 1.08 + 0.17 * k2, 0.19, 49);
      }
      if (t < 12.24) {
        const k2 = smooth(10.47, crowdAt, t);
        return (
          goal.set(-24.3 - 3.4 * k2, 10.8 + 5.4 * k2, 3.8 - 3.8 * k2),
          watch.set(-1.2 - 4 * k2, 0.32, 0),
          W / H < 1.52 ? 52 : 44
        );
      }
      if (t < 24.18) {
        const k2 = smooth(22.38, 24.18, t);
        return (
          goal.set(6.6 - 5.4 * k2, 25.85 + 1.35 * k2, 0.55 * (1 - k2)),
          watch.set(-standOff / 2, 0.46, 0),
          W / H < 1.56 ? 51 : 45
        );
      }
      if (t < 27.1) {
        const k2 = smooth(24.18, 26.8, t),
          x = -standOff * 0.5 * (1 - k2);
        return (goal.set(x, 49 + 20 * k2, 9 - 5.3 * k2), watch.set(x, 0.25, 0), 47);
      }
      const k = smooth(27.1, 28.32, t);
      return (goal.set(-69 + 5 * k, 13.4 - 2.8 * k, 1.8 * (1 - k)), watch.set(0, 2.4, 0), W / H < 1.56 ? 48 : 42);
    }
    function audio(last2, t) {
      if (t < 0 || t - last2 > 0.4) return;
      const mark = (x) => last2 < x && t >= x;
      for (const start of [0, 12.24]) {
        const flip = start === 0 ? 1 : -1;
        (mark(start + 0.03) && sound.sample("rev", 0.25, 1.02, -0.31 * flip),
          mark(start + 1.49) && sound.sample("rev", 0.204, 0.88, 0.32 * flip),
          mark(start + 2.57) && sound.sample("slide", 0.195, 0.91),
          mark(start + 3.13) && (sound.sample("clink", 0.36, 0.76), sound.note(65, 42, 0.32, 0.32, "sine")),
          mark(start + 3.34) && (sound.sample("slide", 0.146, 0.72), sound.note(52, 162, 1.28, 0.13, "triangle")),
          mark(start + 4.76) && (sound.sample("clink", 0.26, 0.7), sound.sample("toll", 0.17, 1.08)),
          mark(start + 5.1) &&
            (sound.sample("slide", 0.2, 0.59),
            sound.note(67, 151, 3.51, 0.102, "triangle"),
            sound.note(82, 196, 3.31, 0.051, "sine")));
        for (const gear of [6.19, 7.21, 7.82]) mark(start + gear) && sound.sample("clink", 0.125, 1.03, 0.17 * flip);
        for (const side2 of [0, 1]) {
          const hit = start + 9.6 - ((1 - side2) * liftFilm.delay * 4.6) / (waveEnd - liftFilm.start);
          mark(hit) &&
            (sound.sample("clink", 0.34, 0.89, (side2 ? 0.37 : -0.37) * flip),
            sound.note(98, 34, 0.44, 0.22, "triangle"),
            sound.sample("toll", 0.16, 0.93));
        }
      }
      ((mark(10.47) || mark(24.18)) && sound.sample("rev", 0.288, 0.9),
        (mark(crowdAt - 0.22) || mark(22.38 - 0.16) || mark(26.57)) && sound.sample("crowd", 0.3, 1),
        mark(12.49) && sound.sample("slide", 0.15, 0.69),
        mark(26.57) && sound.sample("clink", 0.18, 0.81));
    }
    return {
      frame: frame2,
      pose,
      cameraAt,
      audio,
      crowd,
      crowdAt,
      secondAt: 12.24,
      lineupAt: 22.38,
      retreatAt: 24.18,
      gridAt: 26.57,
      end: 28.32,
    };
  })(),
  squadView = (() => {
    const labels = ["我方", "AI 对手 1", "AI 队友", "AI 对手 2"];
    let selection = [];
    function restoreTeam(ids) {
      selection =
        Array.isArray(ids) &&
        ids.length === 4 &&
        new Set(ids).size === 4 &&
        ids.every((id) => Number.isInteger(id) && roster[id])
          ? [...ids]
          : [];
    }
    const savedTeam = () => (selection.length ? [...selection] : void 0);
    function lineup() {
      const candidates = [...[driverId, rivals[driverId]], ...selection.slice(2), 0, 5, 2, 1, 3, 4];
      selection = [...new Set(candidates)].slice(0, 4);
      for (const b of document.querySelectorAll("[data-member]")) {
        const i = +b.dataset.member,
          slot = selectedSlot(selection[i]);
        ((b.innerHTML = "<small>" + labels[i] + "</small><b>" + roster[selection[i]].name + "</b><span>›</span>"),
          (b.title = labels[i] + " · " + modelTitle(slot)),
          b.setAttribute("aria-label", "选择" + b.title),
          (b.onclick = () => workshop.open(i)));
      }
    }
    function saveTeam(slots2) {
      selection = slots2.map((slot) => onlineVehicles[slot]);
    }
    function menu(m) {
      const team = m === "squad";
      (($("teamRoster").hidden = !team),
        $("hero").classList.toggle("teamMenu", team),
        team && lineup(),
        $("venuePick").setAttribute(
          "aria-label",
          "当前" +
            venueNames[venueId] +
            "，切换至" +
            venueNames[team ? (venueId === 4 ? 5 : 4) : (venueId + 1) % venueNames.length],
        ));
    }
    function slots() {
      return (lineup(), selection.map(selectedSlot));
    }
    function begin2() {
      const h = $("hud");
      (h.style.setProperty("--sideA", "#73e8ff"),
        h.style.setProperty("--sideB", "#ffad6c"),
        ($("lockNext").onclick = () => {
          A.rim || teams.cycleTarget();
        }),
        controls?.position(),
        camera.position.set(0, 114, -75),
        look.set(0, 0, 0));
    }
    const crowdLead = 2.6,
      lead = 0.06 + 3.52 + crowdLead,
      cheering = (t) => t >= -crowdLead && t < 0;
    function advanceIntro(dt) {
      const last2 = arrival.t,
        t = (arrival.t += dt);
      if ((last2 < 0 && t >= 0 && sound.muteVoice(), t >= (isPetal() ? twinEntry.end : 0) || config.short)) {
        endEntrance(!!config.short);
        return;
      }
      const mark = (s) => t >= s && last2 < s;
      (mark(-lead + 0.06) && booth.cue("pairs"),
        mark(-crowdLead) && booth.cue("cheer"),
        mark(-0.67) && sound.sample("crowd", 0.35, 0.99),
        isPetal() &&
          (twinEntry.audio(last2, t),
          $("entry").style.setProperty("--bars", 4.3 * (1 - smooth(twinEntry.gridAt, twinEntry.end, t)) + "%")));
    }
    function introCamera(t) {
      if (cheering(t)) return broadcastBox.cameraShot(smooth(-crowdLead, 0, t)).fov;
      if (t < 0) {
        const k = smooth(-lead, -crowdLead, t);
        return (
          isPetal()
            ? (goal.set(22 + 11 * k, 23 - 5 * k, -20 + 26 * k), watch.set(93, 25, 0))
            : (goal.set(-R * (1.32 - 0.19 * k), R * (1.55 - 0.23 * k), R * (0.14 + 0.36 * k)), watch.set(0, 8, 0)),
          45
        );
      }
      return twinEntry.cameraAt(t);
    }
    function wide(ratio) {
      const visible = cars.filter((c) => !c.out && !c.falling);
      if (!visible.length) return 48;
      const center = V();
      for (const c of visible) center.add(c.p);
      (center.multiplyScalar(1 / visible.length), (center.y = 1.8));
      let d =
          (max(12, ...visible.map((c) => center.distanceTo(c.p) + 5)) * (touch ? 2.54 : 2.21)) /
          max(0.7, min(1, ratio)),
        angle2 = 0;
      if (state === "count") {
        if (isPetal()) {
          if (gateShot()) return (goal.set(-38 - 3 * (3 - countdown), 13.2, 1.7), watch.set(-84, 18.5, 0), 49);
          const fly = smooth(0.78, 2.78, 3 - countdown),
            arc = 1.31 * (1 - fly);
          return (
            watch.copy(center).lerp(A.p.clone().add(V(0, 1.2, 4)), fly),
            goal
              .copy(center)
              .add(V(-sin(arc) * 49, 29, -cos(arc) * 49))
              .lerp(A.p.clone().add(V(0, 5.86, -11.75)), fly),
            mix(45, 49, fly)
          );
        }
        const t = smooth(0, 2.65, 3 - countdown);
        ((d = mix(222, 49, t)), (angle2 = (1 - t) * PI * 0.5));
        const close = 1 - smooth(0.28, 1.27, countdown);
        (watch
          .copy(center)
          .addScaledVector(up, 10 * (1 - t))
          .lerp(A.p.clone().add(V(0, 1.2, 4)), close),
          goal
            .copy(center)
            .add(V(-sin(angle2) * d * 0.69, d * 0.765, -cos(angle2) * d * 0.69))
            .lerp(A.p.clone().add(V(0, 5.86, -11.75)), close));
      } else (goal.copy(center).add(V(0, d * 0.81, -d * 0.66)), watch.copy(center));
      return state === "count" ? mix(49, 44, smooth(0.6, 2.68, countdown)) : 49;
    }
    function pairedCamera(ratio) {
      if (state !== "fight" || !inSquad() || cin || arrival || config.short || !exchange || exchange.kind !== "duel")
        return 0;
      const far = teams.pairs.find((q) => q.a === 2 && q.beat?.kind === "duel");
      if (!far) return 0;
      const focus = teams.focus(),
        victim = teams.watched(),
        first = focus.p.clone().lerp(victim.p, 0.5),
        second = cars[far.a].p.clone().lerp(cars[far.b].p, 0.5),
        diff = second.clone().sub(first),
        span = diff.length();
      if (span < 5.4 || span > 32) return 0;
      const axis = V(diff.z, 0, -diff.x).normalize();
      axis.dot(victim.p.clone().sub(focus.p)) > 0 && axis.negate();
      const p = smooth(0.04, max(0.06, exchange.duration), exchange.t),
        dist = (20.2 + 0.82 * span) / clamp(ratio / 1.56, 0.63, 1);
      return (
        watch.copy(first).lerp(second, 0.5).setY(1.31),
        goal
          .copy(watch)
          .addScaledVector(axis, dist * (0.66 + 0.12 * p))
          .addScaledVector(diff.normalize(), dist * (-0.133 + 0.235 * p)),
        (goal.y = dist * (0.79 - 0.21 * p)),
        46
      );
    }
    function hud() {
      const enabled = inSquad();
      if ((show("teamPanel", enabled), show("carPins", enabled), !enabled)) return;
      const watch2 = viewingCar(),
        enemy = viewingEnemy(),
        ally = cars[watch2.id ^ 2],
        other = cars[enemy.id ^ 2];
      $("hud").classList.toggle("observer", A.out);
      for (const [id, c, title] of [
        ["wingMate", ally, ally.id === 0 ? "你" : "友"],
        ["wingEnemy", other, "敌"],
      ]) {
        const el = $(id),
          out = c.out || c.falling,
          watchingMate = c === ally && !A.out && !out && state === "fight" && !cin && !teams.busy(c);
        let intent = "";
        watchingMate &&
          (chargedSkill(A) && !ultimateBlock(A) && teams.linkLane(A, enemy)
            ? (intent = "合击就位")
            : c.lastSave != null && teams.elapsed - c.lastSave < 0.78
              ? (intent = "接应成功")
              : c.strategy === "catch"
                ? (intent = "接应")
                : c.protecting != null && c.protecting === c.mark && c.strategy === "intercept"
                  ? (intent = "回防")
                  : c.strategy === "wing" && teams.elapsed < c.waitWingUntil && (intent = "等你合击"));
        const value = (intent || title) + "　" + c.s.name + "　" + (out ? "退场" : Math.ceil(c.hp) + "%");
        (el.textContent !== value && (el.textContent = value),
          el.style.setProperty("--life", out ? "0%" : Math.ceil(c.hp) + "%"),
          el.classList.toggle("out", !!out));
      }
      (show("spectating", A.out),
        show("lockNext", !touch && !A.out && state === "fight" && !exchange && !peril),
        text("lockNext", other.out ? "仅剩一敌" : "F　换敌"),
        ($("lockNext").disabled = !!other.out),
        ($("switchKey").disabled = !!(A.out || other.out || other.falling)));
      const vis = visiblePins(),
        occupied = [],
        font = touch ? clamp(W * 0.0121, 9, 14) : clamp(H * 0.018, 11, 19);
      for (const c of [enemy, ally, other, watch2]) {
        const tag = $("carPins").children[c.id],
          tracked = c === enemy;
        if (c.out || c.falling || !vis || (c === watch2 && !dualView && state !== "count")) {
          tag.hidden = !0;
          continue;
        }
        const p = c.p
          .clone()
          .setY(3.16 + bankAbove(c))
          .project(camera);
        if (((tag.hidden = p.z < 0 || p.z > 1 || abs(p.x) > 0.94 || p.y > 0.68 || p.y < -0.85), tag.hidden)) continue;
        const label =
          (tracked ? "◆ " : c.id === 0 ? "我 " : c.id === 2 ? "友 " : "敌 ") +
          c.s.name +
          (tracked ? "  " + Math.round(watch2.p.distanceTo(c.p)) + " m" : "");
        tag.textContent !== label && (tag.textContent = label);
        const half = font * (tracked ? 4.65 : 2.65),
          height = font * 2.15,
          x = clamp(W * (0.5 + p.x * 0.5), half + 4, W - half - 4);
        let y = H * (0.5 - p.y * 0.5);
        const rowMin = H * (touch ? 0.205 : 0.175) + height;
        (x < W * 0.33 || x > W * 0.67) && (y = max(y, rowMin));
        for (let i = 0; i < 3; i++) {
          const hit = occupied.find((o) => abs(x - o.x) < half + o.half + 2 && abs(y - o.y) < height);
          if (!hit) break;
          y = hit.y - height;
        }
        if (y < H * 0.136 + height) {
          tag.hidden = !0;
          continue;
        }
        (occupied.push({ x, y, half }),
          (tag.style.left = x + "px"),
          (tag.style.top = y + "px"),
          tag.style.setProperty(
            "--tint",
            tracked ? "#ffce77" : c.id & 1 ? "#ff9484" : c.id === 0 ? "#89eeff" : "#82ffc7",
          ),
          tag.classList.toggle("tracked", tracked));
      }
    }
    function gateShot() {
      return inSquad() && isPetal() && state === "count" && !arrival && !config.short && countdown > 2.22;
    }
    function visiblePins() {
      return !arrival && !cin && !peril && !exchange && !finish && !gateShot();
    }
    const showWinner = (c) => (finish.winner < 0 ? c.seat < 2 : (c.seat & 1) === finish.winner);
    function podium(c, m) {
      if (!showWinner(c)) {
        m.root.visible = !1;
        return;
      }
      const left = finish.winner < 0 ? c.id === 0 : c.id < 2;
      ((m.root.visible = m.chassis.visible = m.carrier.visible = !0),
        m.root.position.set(left ? -2.61 : 2.61, 0, left ? 0 : 1.38),
        m.root.rotation.set(0, left ? 0.33 : -0.28, 0, "YXZ"),
        (m.under.visible = !0));
    }
    function result() {
      const f = finish,
        w = f.winner;
      (text("conclusion", w < 0 ? "团战平局" : w === 0 ? "团战胜利" : "团战惜败"),
        text(
          "cause",
          f.label + "　·　存活 " + f.teamIds[0].length + " 比 " + f.teamIds[1].length + "　·　" + f.record.time + " 秒",
        ),
        text("restart", "再战一局"),
        text("roundBadge", venueNames[venueId] + "　/　2V2 测试　·　个人战报"));
    }
    return {
      lineup,
      menu,
      slots,
      saveTeam,
      restoreTeam,
      savedTeam,
      begin: begin2,
      wide,
      pairedCamera,
      lead,
      crowdLead,
      cheering,
      gateShot,
      hud,
      result,
      showWinner,
      podium,
      advanceIntro,
      introCamera,
    };
  })(),
  qAll = (s) => [...document.querySelectorAll(s)],
  show = (id, v) => ($(id).hidden = !v),
  text = (id, t) => {
    (typeof t == "string" && (t = touch ? touchLabel(id, t) : controls ? controls.hint(id, t) : t),
      $(id).textContent !== String(t) && ($(id).textContent = t));
  },
  click = (id, fn) => ($(id).onclick = fn),
  gizmo = group(scene);
gizmo.visible = !1;
const debugShapes = [];
for (let i = 0; i < 12; i++) {
  let obj = ring(
    gizmo,
    basic([16741942, 7798768, 9632337][i % 3], { depthTest: !1, transparent: !0, opacity: 0.9 }),
    1,
    0.012,
    0,
    0,
    0,
    36,
  );
  ((obj.renderOrder = 30), debugShapes.push(obj));
}
const normalGuide = new T.ArrowHelper(V(0, 0, 1), V(), 2.7, 4456397, 0.48, 0.21);
gizmo.add(normalGuide);
const look = V(),
  goal = V(),
  watch = V(),
  garage = { a: 0.77, p: 0.21, dist: 9.7, i: 0, mat: 0, freeze: !1, drag: null },
  gray = std(9473933, 0.18, 0.61),
  silhouette = basic(920850),
  racing = () => ["fight", "count", "finish"].includes(state),
  hasPanel = () => !$("modal").hidden;
let touch = mobileRender,
  frameTime = 0,
  last = 0,
  volume = 0.52;
function menuViews() {
  (document.body.classList.toggle("squadFight", inSquad() && racing()),
    document.body.classList.toggle("teamResult", inSquad() && state === "score"),
    (shadowAge = 1 / 0),
    state !== "score" && victory.active && victory.reset(),
    show("home", state === "home"),
    show("tools", state === "home"),
    show("garage", state === "garage"),
    show("filmUI", demo && racing()),
    show("score", state === "score"),
    show("entry", !!arrival && showHUD),
    show("hud", !arrival && racing() && showHUD && !demo && state !== "finish"),
    show("practice", mode === "practice"),
    show("gameCamera", mode !== "practice" && state === "fight"),
    $("hud").classList.toggle("training", mode === "practice"),
    show("touch", touch),
    show("drillMenu", touch && mode === "practice"),
    $("hud").hidden && driveControls.clear(),
    show("cut", !1),
    show("modal", !1),
    show("debug", debug),
    (fence.visible = !openArena() && racing()),
    camera.view && camera.clearViewOffset());
}
const originalMaterial = /* @__PURE__ */ new WeakMap();
function setMaterial(n) {
  ((garage.mat = n), text("material", ["灰模", "剪影", "恢复材质"][n]));
  for (let m of models)
    m.root.traverse((o) => {
      if (o.isMesh && !o.material.transparent) {
        originalMaterial.has(o) || originalMaterial.set(o, o.material);
        const old = originalMaterial.get(o);
        o.material = n === 0 ? old : n === 1 ? gray : silhouette;
      }
    });
}
function resetShowroomCars() {
  resetCars();
  const seat = state === "garage" ? garage.i : 0;
  for (const c of cars)
    ((models[c.id].root.visible = c.id === seat), c.p.set(0, 0, 0), c.prev.copy(c.p), (c.a = c.pa = 0));
}
const inRelayTrial = () => typeof relayTrial < "u" && relayTrial.active && mode === "squad" && !0 && !demo;
let pairReturnMode = null;
function home() {
  (typeof relayTrial < "u" && (relayTrial.active = !1),
    workshop.close(),
    clearInputSources(),
    (arrival = null),
    insertShot.stop(),
    sound.resetSamples(),
    demo && (mode = modeBefore),
    pairReturnMode && ((mode = pairReturnMode), (pairReturnMode = null)),
    (demo = !1),
    (state = "home"),
    mountLineup(driverId),
    syncLineup(),
    (debug = !1),
    (paused = !1),
    setMaterial(0),
    resetShowroomCars(),
    setDualView(!1),
    modePick(mode),
    (garage.drag = null),
    menuViews(),
    sound.engine(0, 0, 0),
    sound.set(volume),
    (camYaw = 0));
}
const lineupStorage = "wuling.lineup.v1";
function saveLineup() {
  try {
    localStorage.setItem(
      lineupStorage,
      JSON.stringify({ driver: driverId, outfits, rivals, team: squadView.savedTeam() }),
    );
  } catch {}
}
function loadLineup() {
  try {
    const pref = JSON.parse(localStorage.getItem(lineupStorage));
    if (pref) {
      (squadView.restoreTeam(pref.team),
        Number.isInteger(pref.driver) && roster[pref.driver] && (driverId = pref.driver));
      for (const id of roster.keys()) {
        const rival = pref.rivals?.[id];
        Number.isInteger(rival) && roster[rival] && rival !== id && (rivals[id] = rival);
        const index = pref.outfits?.[id];
        Number.isInteger(index) && fleets[index]?.[id] && (outfits[id] = index);
      }
    }
  } catch {}
  state === "home" && home();
}
function mountLineup(first, slots = null, opponent = rivals[first], preview = !1) {
  const next = slots ? slots.map(modelBySlot) : [first, opponent].map((id) => fleets[outfits[id]]?.[id]);
  if (!next.every(Boolean)) {
    if (!restDone) pendingMount = [first, slots, opponent, preview];
    return;
  }
  if (
    (next[0] === next[1] && (next[1] = secondBody(next[0].slot)),
    next.length === models.length && next.every((car2, i) => models[i] === car2))
  ) {
    window.ready && !preview && insertShot.prime();
    return;
  }
  const mat = garage.mat;
  (insertShot.stop(), setMaterial(0));
  for (const car2 of models)
    (car2.mantle.reset?.(),
      car2.root.removeFromParent(),
      car2.light.removeFromParent(),
      (car2.breakup.root.visible = car2.floorShade.visible = !1));
  (models.splice(0, models.length, ...next),
    spec.splice(0, spec.length, ...next.map((car2) => car2.s)),
    insertShot.assign(next),
    resetPowers(),
    phoneApp ? phoneApp.clips(insertShot) : window.ready && !preview && insertShot.prime());
  for (const [i, car2] of models.entries()) (scene.add(car2.root, car2.light), (car2.root.visible = i === 0));
  (setMaterial(mat), (shadowAge = 1 / 0));
}
function syncLineup() {
  const id = state === "garage" ? spec[garage.i].vehicle : driverId;
  for (const b of qAll("[data-kit]")) {
    const option = +b.dataset.kit;
    ((b.hidden = !fleets[option]?.[id]),
      b.hidden || (b.textContent = modelLabel[fleets[option][id].slot]),
      b.setAttribute("aria-pressed", String(option === outfits[id])));
  }
  (text("homeDriver", roster[driverId].name),
    text("homeCoat", modelLabel[selectedSlot(driverId)] + "　/　" + roster[driverId].skill),
    $("openWorkshop").style.setProperty("--paint", cardColors[driverId]),
    text("matchup", roster[driverId].name + "　VS　" + roster[rivals[driverId]].name),
    mode === "squad" && squadView.lineup(),
    ($("cycleRival").ariaLabel = "切换单机对手，当前为" + roster[rivals[driverId]].name));
  for (const note of qAll(".refNote")) note.hidden = id !== 0 || outfits[id] !== 2;
}
function selectKit(next) {
  if (state !== "home" && state !== "garage") return;
  const id = state === "garage" ? spec[garage.i].vehicle : driverId;
  next === outfits[id] ||
    !fleets[next]?.[id] ||
    platformLoader?.needCars([fleets[next][id].slot], () => selectKit(next)) ||
    ((outfits[id] = next),
    mountLineup(driverId, null, spec[1].vehicle),
    resetShowroomCars(),
    state === "garage" ? garageUI() : syncLineup(),
    saveLineup());
}
qAll("[data-kit]").forEach((b) => (b.onclick = () => selectKit(+b.dataset.kit)));
function nextPreview(seat) {
  const first = [driverId, rivals[driverId]],
    order = first.concat(roster.map((s) => s.vehicle).filter((id) => !first.includes(id)));
  return order[(order.indexOf(spec[seat].vehicle) + 1) % order.length];
}
function previewSeat(seat) {
  const id = nextPreview(seat);
  return id === driverId ? 0 : (mountLineup(driverId, null, id), 1);
}
function inspect() {
  (home(),
    (state = "garage"),
    (garage.i = 0),
    (garage.a = 0.75),
    (garage.p = 0.23),
    (garage.dist = 9.7),
    (garage.mat = 0),
    (garage.freeze = !1),
    text("spin", "停转"),
    menuViews(),
    garageUI());
}
function garageUI() {
  (syncLineup(),
    (shadowAge = 1 / 0),
    models.forEach((m, i) => (m.root.visible = i === garage.i)),
    text("modelName", spec[garage.i].name + "　/　" + spec[garage.i].tag));
}
function modePick(m) {
  if (((mode = m), m === "squad" && !largeCourse() && state === "home")) {
    ((chosenVenue = 5), displayVenue(5));
    return;
  }
  (squadView.menu(m),
    qAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === m)),
    text("hint", formats[m].goal),
    isFalls() &&
      ($("hint").textContent = {
        duel: "三局两胜。直径 100 米，沿外圈迂回，找准角度切入。",
        ring: "把对手逼出金线。留意外圈亮起的红色警示。",
        hp: "护栏升起。拉开距离蓄力，再加速切入。",
        practice: "百米大场。练习长距离加速、摆头和贴边反击。",
      }[m]),
    isBowl() &&
      ($("hint").textContent = {
        duel: "直径 84 米。顺弧壁回切，沿箭头冲坡腾空。",
        ring: "越过外沿落地判负。借弧壁回切反击。",
        hp: "围栏升起。利用双坡越过对手，落地回击。",
        practice: "选「机动」练摆头和气刃，选「飞跃」练冲坡。",
      }[m]),
    isCrown() &&
      ($("hint").textContent = {
        duel: "直径 160 米。黄灯预告起桩，沿四向坡台加速飞跃。",
        ring: "碗壁外沿出界。利用铁桩截断追击，借坡回切。",
        hp: "护栏升起。撞桩会打断冲刺和绝招，注意灯环。",
        practice: "自由驾驶可练绕桩。选「飞跃」练冲坡越车，专项训练时暂停起桩。",
      }[m]),
    venueId === 1 &&
      ($("hint").textContent = {
        duel: "直径 92 米。黄灯预警，红板绕行或降至 30 km/h。",
        ring: "仅落台判负。借升板逼对手侧滑出界。",
        hp: "护栏升起。高速压板会失衡，抓住机会侧撞。",
        practice: "自由驾驶可练升板，专项练习会暂停升板。",
      }[m]),
    isPetal() &&
      text(
        "hint",
        m === "practice"
          ? "沿金线切上两翼，顺坡回切。"
          : m === "ring"
            ? "利用侧坡变向，将对手撞出金线。"
            : m === "hp"
              ? "护栏升起，沿双翼坡面迂回出击。"
              : "直径 160 米。中心平道交锋，沿两侧高坡回切。",
      ),
    m === "squad" &&
      text("hint", touch ? "与 AI 组队，点车名换阵容。换敌后点对准。" : "与 AI 组队，点车名换阵容。F 换敌，E 对准。"),
    m === "dungeon" && text("hint", formats.dungeon.goal),
    show("matchConfig", m !== "practice" && m !== "dungeon"),
    ($("start").firstChild.nodeValue =
      m === "practice" ? "进入练习" : m === "squad" ? "开始团战" : m === "dungeon" ? "开始试炼" : "开始对决"));
}
let dualView = !1,
  driveZoom = 0;
function setDualView(value) {
  ((dualView = value),
    text("cameraMode", value ? "跟车视角 C" : "双车同框 C"),
    text("gameCamera", value ? "C　跟车" : "C　全景"),
    (quick = 0));
}
function faceOff() {
  for (let c of cars) ((c.p.z = c.id ? 4.72 : -4.72), c.prev.copy(c.p));
  (A.target.copy(B.p), B.target.copy(A.p));
}
function begin(film = !1, id = 0, carry = !1, prepared = !1) {
  if ((pierceLens?.clear(), !film && mode === "squad")) {
    if (!largeCourse()) return;
    const slots = inRelayTrial() ? relayTrial.slots : squadView.slots();
    if (!prepared && platformLoader?.needCars(slots, () => begin(!1, id, carry))) return;
    mountLineup(0, slots);
  }
  if (!prepared && platformLoader?.play(() => begin(film, id, carry, !0), film)) return;
  (clearInputSources(),
    driveControls.clear(),
    insertShot.stop(),
    insertShot.prime(),
    sound.resetSamples(),
    demo || (modeBefore = mode),
    (mode = film ? "hp" : modeBefore),
    (demo = film),
    (demoId = id),
    film && text("demoSwap", "切换至" + roster[nextPreview(id)].skill),
    !carry && !film && (series = blankSeries()),
    (demoT = 0),
    (paused = !1),
    (showHUD = !0),
    (training = 0),
    setMaterial(0),
    (state = film || mode === "practice" ? "fight" : "count"),
    resetCars(),
    $("hud").classList.toggle("seatB", vehicleId(cars[localSeat()]) === 1),
    $("points").classList.toggle("reversed", spec[0].vehicle === 1));
  const colours = [
      "#ffbb64",
      "#e3a2ff",
      "#fff1a2",
      "#ffae54",
      "#9fbcff",
      "#77e2ff",
      "#81d9ff",
      "#dca2ff",
      "#ff9355",
      "#ed9aff",
      "#6fdfea",
      "#f495ea",
      "#fb7066",
    ],
    ink2 = (i) => (sameVehicle() ? (i === localSeat() ? "#61ecff" : "#ff8050") : colours[spec[i].vehicle]);
  for (const [i, side2] of ["A", "B"].entries())
    ($("points").style.setProperty("--side" + side2, ink2(i)),
      $("hud").style.setProperty("--side" + side2, ink2(i ^ localSeat())));
  ($("hud").classList.toggle("specialDuel", sameVehicle() || spec.some((s) => s.vehicle >= 2)),
    $("hud").classList.toggle("mirror", sameVehicle()),
    setDualView(mode === "practice"),
    dualView && faceOff(),
    inRelayTrial() && relayTrial.prepare());
  const opening = !carry && !config.short && !inRelayTrial();
  ((arrival =
    state === "count" && opening
      ? { t: inSquad() ? -squadView.lead : 0, take: -1, sync: 0, votes: 0, team: inSquad() }
      : null),
    arrival && broadcastBox.prepare(),
    arrival &&
      (show("opening", !1), ($("entryID").style.opacity = "0"), $("entry").style.setProperty("--bars", "4.3%")),
    arrival &&
      (document.querySelector("#opening span").textContent = inSeries()
        ? "三 局 两 胜　　◆　　巅 峰 对 决"
        : mode === "ring"
          ? "一 击 出 界　　◆　　擂 台 赛"
          : "全 力 以 赴　　◆　　耐 久 赛"),
    menuViews(),
    (countdown = state === "count" ? (inSquad() || inSeries() ? 3 : 2.45) : 0),
    inSquad() && squadView.begin(),
    text("retry", inSeries() ? "整场重开" : "重新开始"),
    navigator.userActivation?.hasBeenActive !== !1 &&
      (sound.init(), sound.set(volume), sound.note(329, 244, 0.26, 0.35, "triangle")),
    sound.beginScore(),
    booth.reset(),
    (quick = 0),
    setAI(),
    (camYaw = 0),
    (driveZoom = 0),
    look.set(0, 0.75, -1),
    camera.position.set(0, 5.7, -17),
    camera.lookAt(look),
    (camera.fov = 48),
    camera.updateProjectionMatrix());
}
function panel(kind) {
  (show("controlStatus", !1),
    show("modal", !0),
    (document.querySelector("#modal .panel").scrollTop = 0),
    text("heading", ["操作指南", "显示与操控", "对决暂停"][kind]),
    show("guideBox", kind === 0),
    show("options", kind > 0),
    show("pauseBox", kind === 2),
    show("timeCtl", kind === 1),
    ($("difficulty").disabled = kind === 2 && inSeries()));
}
function pause() {
  platformLoader?.busy ||
    !window.ready ||
    !racing() ||
    paused ||
    ((paused = !0),
    clearInputSources(),
    driveControls.clear(),
    cancelRush(A),
    cancelDrift(A),
    stopMotor(A, !0),
    insertShot.pause(),
    sound.ctx?.state === "running" && sound.ctx.suspend(),
    keys.clear(),
    edges.clear(),
    sound.set(0),
    panel(2));
}
function resume() {
  (show("modal", !1),
    paused &&
      ((paused = !1),
      (last = performance.now()),
      insertShot.resume(),
      sound.ctx?.state === "suspended" && sound.ctx.resume(),
      sound.set(volume)));
}
function setAI() {
  text("aiMode", drill === "air" && training === 0 ? "靶车 · 迎击" : "靶车 · " + ["静止", "巡航", "对战"][training]);
}
function practice(code) {
  paused ||
    demo ||
    mode !== "practice" ||
    (code === "KeyI" && (!isBanked() || isPetal())) ||
    (["finish", "score"].includes(state) && code !== "KeyF" && ((state = "fight"), menuViews()),
    live() &&
      (code !== "KeyF" && (clearInputSources(), (shadowAge = 1 / 0), insertShot.stop(), sound.resetSamples()),
      Object.hasOwn(drillKeys, code)
        ? ((quick = 0), setupDrill(code), setDualView(code !== "KeyP"), setAI())
        : code === "KeyF"
          ? ((A.cell = A.en = 100), (A.stalled = 0), say("已更换能量棒 · 绝招就绪", 0.74))
          : code === "KeyR" &&
            (resetCars(), code === "KeyR" && dualView && faceOff(), setAI(), (cin = null), (quick = 0))));
}
(qAll("[data-mode]").forEach((b) => (b.onclick = () => modePick(b.dataset.mode))),
  click("venuePick", () => {
    ((chosenVenue = mode === "squad" ? (venueId === 4 ? 5 : 4) : (chosenVenue + 1) % venueNames.length),
      displayVenue(chosenVenue));
  }),
  click("start", () => begin()),
  click("help", () => panel(0)),
  click("settings", () => panel(1)),
  click("closePanel", resume),
  click("resume", resume),
  click("quit", home),
  click("back", () => home()),
  click("leave", home),
  click("inspect", inspect),
  click("demo", () => begin(!0)),
  click("demoSwap", () => {
    if (!demo || paused) return;
    const swap = () => begin(!0, previewSeat(demoId));
    platformLoader?.needCars([selectedSlot(nextPreview(demoId))], swap) || swap();
  }),
  click("demoExit", home),
  click("retry", () => begin(demo, demoId)),
  click("restart", progressMatch),
  click("garageDemo", () => begin(!0, garage.i)),
  click("switchCar", () => {
    platformLoader?.needCars([selectedSlot(nextPreview(garage.i))], () => $("switchCar").click()) ||
      ((garage.i = previewSeat(garage.i)), resetShowroomCars(), garageUI());
  }),
  click("spin", () => {
    ((garage.freeze = !garage.freeze), text("spin", garage.freeze ? "启动旋转" : "停转"));
  }),
  click("material", () => setMaterial((garage.mat + 1) % 3)),
  qAll("#views button").forEach(
    (b, i) =>
      (b.onclick = () => {
        ((garage.a = [0.75, 0, PI / 2, PI, 0][i]), (garage.p = [0.25, 0.055, 0.06, 0.1, 1.566][i]));
      }),
  ),
  ($("pic").onchange = () => {
    let file = $("pic").files[0];
    if (!file) return;
    let url = URL.createObjectURL(file);
    (($("ref").onload = () => URL.revokeObjectURL(url)), ($("ref").src = url), show("ref", !0), show("blendCtl", !0));
  }),
  ($("opacity").oninput = (e) => ($("ref").style.opacity = e.target.value * 0.01)),
  click("cameraMode", () => down("KeyC")),
  click("gameCamera", () => down("KeyC")),
  click("helpTurn", () => {
    live() && (down("KeyE", "align"), upKey("KeyE", "align"));
  }),
  click("fillEnergy", () => practice("KeyF")),
  click("clashDemo", () => practice("KeyG")),
  click("braceDemo", () => practice("Digit1")),
  click("rollAttackDemo", () => practice("KeyY")),
  click("rollSaveDemo", () => practice("KeyO")),
  click("sideDemo", () => practice("KeyV")),
  click("escapeDemo", () => practice("KeyN")),
  click("tipDemo", () => practice("KeyB")),
  click("middle", () => practice("KeyR")),
  click("motionDemo", () => practice("KeyP")),
  click("jumpDemo", () => practice("KeyI")),
  click("edge", () => practice("KeyT")),
  click("airDemo", () => practice("KeyX")),
  click("reserveDemo", () => practice("KeyZ")),
  click("slipDemo", () => practice("KeyM")),
  click("aiMode", () => {
    ((training = (training + 1) % 3), setAI());
  }),
  click("pauseIcon", pause),
  click("cutPause", pause));
function pickLevel(index) {
  ((config.level = index),
    ($("difficulty").selectedIndex = index),
    qAll("[data-level]").forEach((b, i) => {
      (b.classList.toggle("chosen", i === index), b.setAttribute("aria-pressed", String(i === index)));
    }));
}
(qAll("[data-level]").forEach((b, i) => (b.onclick = () => pickLevel(i))),
  ($("difficulty").onchange = (e) => pickLevel(e.target.selectedIndex)),
  ($("quality").selectedIndex = quality),
  ($("quality").onchange = (e) => {
    if (((quality = e.target.selectedIndex), phoneApp)) phoneApp.change(quality);
    else
      try {
        localStorage.setItem(graphicsKey, String(quality));
      } catch {}
    resize();
  }),
  ($("length").onchange = (e) => (config.seconds = +e.target.value)),
  ($("outro").onchange = () => {
    config.breakApart = $("outro").value === "break";
  }),
  ($("music").onchange = () => {
    ((config.music = $("music").checked), sound.mixScore(!0));
  }),
  ($("commentary").onchange = () => {
    ((sound.voiceOn = $("commentary").checked), sound.voiceOn || sound.muteVoice());
  }));
for (let id of ["assist", "flash", "shake", "short"]) $(id).onchange = (e) => (config[id] = e.target.checked);
(($("loudness").oninput = (e) => {
  ((volume = e.target.value * 0.01), paused || sound.set(volume));
}),
  click("audioBtn", () => {
    ((!platformLoader || platformLoader.active) && sound.init(),
      (audioOn = !audioOn),
      sound.set(volume),
      sound.mixScore(!0),
      $("audioPath").setAttribute("d", audioOn ? "M16 9q3 3 0 6m3-9q6 6 0 12" : "M17 9l5 6m0-6-5 6"));
  }),
  click("expand", async () => {
    try {
      document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen();
    } catch {
      (panel(0), text("heading", touch ? "当前浏览器未开启全屏" : "可用浏览器全屏键 F11"));
    }
  }),
  click("skipEntry", () => {
    paused || !arrival || endEntrance(!0);
  }));
const inputSources = new Map(
  ["KeyJ", "ShiftLeft", "KeyW", "KeyS", "KeyA", "KeyD", "KeyE", "KeyU", "KeyL", "KeyQ", "Space"].map((k) => [
    k,
    /* @__PURE__ */ new Set(),
  ]),
);
function ownersFor(code) {
  return inputSources.get(code);
}
function clearInputSources() {
  controls?.clear();
  for (const owners of inputSources.values()) owners.clear();
}
function down(code, source = "keyboard", pressedAt) {
  const owners = ownersFor(code);
  if (!owners) return pressCode(code, pressedAt);
  (!owners.size && (pressCode(code, pressedAt), !keys.has(code))) || owners.add(source);
}
function pressCode(code, pressedAt) {
  if (platformLoader?.busy) {
    code === "Escape" && platformLoader.cancel();
    return;
  }
  if (controls?.open) {
    code === "Escape" && controls.back();
    return;
  }
  if (!(!window.ready || state === "boot") && !workshop.key(code)) {
    if (code === "Escape") {
      hasPanel() ? resume() : demo || state === "garage" || state === "score" ? home() : pause();
      return;
    }
    if (!hasPanel()) {
      if (arrival && code === "Enter") {
        endEntrance(!0);
        return;
      }
      if (code === "F3") {
        ((debug = !debug), show("debug", debug));
        return;
      }
      if (code === "Enter" && state === "score") {
        progressMatch();
        return;
      }
      if (code === "Enter" && state === "home") {
        begin();
        return;
      }
      if (
        mode === "practice" &&
        !demo &&
        ["score", "finish"].includes(state) &&
        (["KeyR", "KeyT", "KeyG"].includes(code) || Object.hasOwn(drillKeys, code))
      ) {
        practice(code);
        return;
      }
      if (!(demo || paused || !racing())) {
        if (code === "KeyC" && !cin && state === "fight") {
          setDualView(!dualView);
          return;
        }
        if (code === "KeyH") {
          ((showHUD = !showHUD), menuViews());
          return;
        }
        if (inSquad()) {
          if (A.out) return;
          if (code === "KeyF") {
            A.rim || teams.cycleTarget();
            return;
          }
        }
        (state === "count" && !allowedDuringCount(code)) ||
          keys.has(code) ||
          (keys.add(code),
          !(live() && contestInput(code)) &&
            (edges.add(code),
            (live() || code === "KeyU") && driverPress(A, code),
            (code === "KeyQ" || code === "Space") &&
              live() &&
              (A.en >= 100
                ? A.stun > 0
                  ? say("失衡中 · 稳住后再放", 0.45)
                  : castingTarget(A).ult > 0
                    ? say("已过对拼时机", 0.43)
                    : startUlt(A)
                : cin || say("绝招蓄势不足", 0.47)),
            (["KeyR", "KeyF", "KeyT", "KeyG"].includes(code) || Object.hasOwn(drillKeys, code)) && practice(code)));
      }
    }
  }
}
window.addEventListener("keydown", (e) => {
  controls?.keydown(e) ||
    e.isComposing ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target?.matches?.("[data-compose],textarea,[contenteditable=true]") ||
    (e.target?.matches?.("input,select") && !["Enter", "Escape"].includes(e.code)) ||
    (hasPanel() && e.code !== "Escape") ||
    (workshop.active && e.target?.tagName === "BUTTON" && ["Enter", "Space"].includes(e.code)) ||
    (e.code === "Enter" && (arrival || state === "home" || state === "score") && !hasPanel() && e.preventDefault(),
    ["Space", "F3"].includes(e.code) && !hasPanel() && e.preventDefault(),
    !e.repeat && controls.press(e));
});
const upKey = (code, source = "keyboard", cancelled = !1) => {
  const owners = ownersFor(code);
  if (owners) {
    if (!owners.delete(source) || owners.size) return;
    cancelled && (code === "ShiftLeft" ? cancelDrift(A) : code === "KeyJ" && cancelRush(A));
  }
  (keys.delete(code), code === "AirHold" && !A.waveLatch && cutWave(A));
};
(window.addEventListener("keyup", (e) => controls.release(e)),
  window.addEventListener("blur", () => {
    (racing() && !demo && pause(), keys.clear(), edges.clear());
  }),
  document.addEventListener("visibilitychange", () => {
    document.hidden && pause();
  }),
  (canvas.oncontextmenu = (e) => e.preventDefault()),
  (canvas.onpointerdown = (e) => {
    (canvas.setPointerCapture(e.pointerId), state === "garage" && (garage.drag = [e.clientX, e.clientY]));
  }),
  (canvas.onmousedown = (e) => {
    !live() ||
      e.sourceCapabilities?.firesTouchEvents ||
      (e.button === 2 ? down("AirHold") : e.button === 0 && down("KeyJ", "mouse", e.timeStamp));
  }),
  (canvas.onpointermove = (e) => {
    garage.drag &&
      ((garage.a -= (e.clientX - garage.drag[0]) * 0.01),
      (garage.p = clamp(garage.p + (e.clientY - garage.drag[1]) * 0.01, 0.014, 1.566)),
      (garage.drag = [e.clientX, e.clientY]));
  }),
  (canvas.onpointerup = () => {
    garage.drag = null;
  }),
  (canvas.onpointercancel = (e) => {
    ((garage.drag = null), e.pointerType === "mouse" && (upKey("AirHold"), upKey("KeyJ", "mouse", !0)));
  }),
  (canvas.onmouseup = (e) => {
    e.sourceCapabilities?.firesTouchEvents ||
      (e.button === 2 && upKey("AirHold"), e.button === 0 && upKey("KeyJ", "mouse"));
  }),
  (canvas.onwheel = (e) => {
    state === "garage" && (garage.dist = clamp(garage.dist + e.deltaY * 6e-3, 4.5, 16));
  }));
const driveControls = bindDriveControls();
controls = bindControls();
const pairAxis = V(-0.91, 0.35, -0.175).normalize(),
  pairRight = V(pairAxis.z, 0, -pairAxis.x).normalize();
function framePair(ratio, fov) {
  const A2 = viewingCar(),
    B2 = viewingEnemy(),
    span = A2.p.distanceTo(B2.p),
    width = touch && ratio > 1 ? mix(0.84, 0.595, smooth(1.12, 1.67, ratio)) : 0.88,
    k = Math.tan((fov * PI) / 360) * clamp(ratio, 1.25, 1.94) * width;
  watch.copy(A2.p).lerp(B2.p, 0.5).setY(1.22);
  let left = 1 / 0,
    right = -1 / 0;
  for (let c of cars) {
    const f = front(c.a),
      d = side(c.a),
      ends =
        vehicleId(c) === 1
          ? [
              [-3.59, 1.23],
              [1.35, 1.75],
              [3.8, 0.79],
            ]
          : [
              [-2.95, 1.21],
              [1.2, 1.93],
              [3.13, 1.1],
            ];
    for (const [z, width2] of ends)
      for (const x of [-width2, width2]) {
        const v = c.p.clone().sub(watch).addScaledVector(f, z).addScaledVector(d, x),
          pos = v.dot(pairRight),
          depth = v.dot(pairAxis) + 0.82;
        ((left = min(left, pos - k * depth)), (right = max(right, pos + k * depth)));
      }
  }
  watch.addScaledVector(pairRight, (left + right) * 0.5);
  let clearance = 0;
  if (isBanked()) {
    const gap = abs(bankAbove(A2) - bankAbove(B2)),
      vault = max(vaultClear(A2), vaultClear(B2)),
      approach = isCrown()
        ? max(
            ...cars.map((c) => {
              const a = abs(c.p.x) > abs(c.p.z) ? "x" : "z",
                d = c.p[a] - Math.sign(c.p[a]) * CROWN.shoulder;
              return min(abs(c.p.x), abs(c.p.z)) < 4.5 && c.v[a] * d < 0
                ? smooth(14, 4, abs(d)) * smooth(7, 14, abs(c.v[a]))
                : 0;
            }),
          )
        : max(
            ...cars.map((c) =>
              c.v.z * c.p.z < 0 && abs(abs(c.p.x) - BOWL.shoulder) < 4.5
                ? smooth(12, 4, abs(c.p.z)) * smooth(7, 14, abs(c.v.z))
                : 0,
            ),
          );
    clearance = max(11 + gap * 1.98, 13 + vault * 1.86, 20 * approach);
  }
  const reach = max(clearance, 9.5 + span * 0.4, (right - left) / (2 * k));
  goal.copy(watch).addScaledVector(pairAxis, reach);
}
function setCamera(dt) {
  const A2 = viewingCar(),
    B2 = viewingEnemy();
  let fov = 44,
    snap = !1,
    ox = 0,
    oy = 0,
    ratio = W / H;
  if (((U.intro.value = state === "home" ? 1 : 0), arrival?.team))
    ((fov = squadView.introCamera(arrival.t)), (snap = !0));
  else if (gantry.presenting) (({ fov, ox, oy } = entryCamera(ratio)), (snap = !0));
  else if (workshop.map) {
    const a = 0.55 + 0.15 * sin(realT * 0.8);
    (goal
      .copy(front(a))
      .multiplyScalar(R * 1.35)
      .setY(R * 1.02),
      watch.set(0, 1, 0),
      (fov = 53),
      (oy = -0.04),
      (snap = !0));
  } else if (workshop.active) {
    const { a, p, dist } = garage,
      size = dist * (models[0].pro || models[0].s.vehicle === 1 || models[0].slot >= 7 ? 1.2 : 1.06),
      angle2 = a + 0.055 * sin(realT * 0.56);
    (goal
      .copy(front(angle2))
      .multiplyScalar(size * cos(p))
      .setY(1.19 + size * sin(p)),
      watch.set(0, 1.19, 0),
      (fov = clamp((2 * Math.atan(0.84 / ratio) * 180) / PI, 39, 84)),
      (ox = ratio >= 1 ? -0.181 : 0),
      (oy = ratio >= 1 ? 0.076 : 0.173),
      (snap = !0));
  } else if (state === "garage") {
    let { a, p, dist } = garage;
    const longGuard = models[garage.i].pro;
    ((dist *= 1.06 + (spec[garage.i].vehicle === 1 || longGuard ? 0.52 : 0.24) * smooth(0.25, 1.48, p)),
      (oy = ratio < 1 ? 0.025 : longGuard ? 0.128 : 0.074),
      goal
        .copy(front(a))
        .multiplyScalar(dist * cos(p))
        .setY(1.24 + dist * sin(p)),
      watch.set(0, 1.24, 0),
      (snap = !0),
      (fov = max(41, (2 * Math.atan(0.49 / ratio) * 180) / PI)));
  } else if (state === "home") {
    let a = 0.697 + 0.088 * sin(realT * 0.149);
    const room = spec[0].vehicle === 1 ? 0.83 : models[0].pro ? (touch ? 0.92 : 0.65) : models[0].slot === 4 ? 0.18 : 0;
    (goal.copy(front(a)).multiplyScalar(8.55 + room + clamp(ratio - 1.78, 0, 0.7) * 0.74),
      (goal.y = 3.28 + room * 0.26 + 0.143 * cos(realT * 0.224)),
      watch.set(0, 1.32, 0.16),
      ratio < 1
        ? ((fov = (2 * Math.atan(0.47 / ratio) * 180) / PI), (oy = H <= 740 ? 0.13 : 0.085))
        : ((fov = clamp((2 * Math.atan(0.74 / ratio) * 180) / PI, 33, 68)),
          (ox = touch && W < 770 ? -0.225 : -0.18),
          (oy = models[0].pro ? (touch ? 0.073 : 0.042) : -0.048)),
      (snap = !0));
  } else if (state === "score" && victory.active) (({ fov, ox, oy } = victory.cameraPose(ratio)), (snap = !0));
  else if (state === "score" && finish && inSquad())
    (goal.set(1.8, 4.76, 14.9), watch.set(0, 1.01, 0), (fov = 39), (ox = -0.19), (oy = 0), (snap = !0));
  else if (state === "score" && finish && !demo && finish.winner < 0)
    (goal.set(0, 5.4, ratio < 1 ? 25.6 : 18.4),
      watch.set(0, 1.3, 0),
      (ox = ratio < 1 ? 0 : -0.19),
      (oy = ratio < 1 ? 0.22 : 0),
      (fov = ratio < 1 ? 55 : 38),
      (snap = !0));
  else if (state === "score" && finish && finish.winner >= 0)
    (verdictCamera(ratio),
      (fov = ratio < 1 ? 57 : 40),
      (ox = ratio < 1 ? 0 : -0.203),
      (oy = ratio < 1 ? 0.23 : 0),
      (snap = !0));
  else if (finish?.fallen && !finish.rolls.length) ((fov = ledgeCamera(finish.fallen)), (snap = !0));
  else if (finish?.rolls.length) ((fov = throwCamera()), (snap = !0));
  else if (finish) {
    let t = smooth(0, 2.44, finish.t),
      p = finish.focus;
    (goal.copy(finish.from).lerp(
      p
        .clone()
        .add(front(camYaw + PI - 0.42).multiplyScalar(finish.explode ? 11 : 15))
        .add(V(0, finish.explode ? 4.5 : 9, 0)),
      t,
    ),
      watch.copy(finish.at).lerp(p.clone().add(V(0, finish.explode ? 1 : 0, 0)), t),
      (fov = 47 + 6 * t),
      (snap = !0));
  } else if (A2.rim && !config.short && !B2.falling) {
    const s = A2.rim,
      turn = s.phase === "turn" ? ease(s.t / 0.36) : 0;
    (watch
      .copy(A2.p)
      .addScaledVector(s.n, -1.05 - turn * 1.32)
      .setY(1.12),
      goal
        .copy(watch)
        .addScaledVector(s.n, -5.6 + 3.25 * turn)
        .addScaledVector(s.tangent, -s.sign * (9.2 + 1.5 * turn)),
      (goal.y = 6.85 + turn * 1.9),
      (fov = 46 + turn * 6),
      (camYaw = A2.a));
  } else if (exchange && !config.short) {
    const s = exchange,
      sideHit = s.kind === "side";
    watch.copy(A2.p).lerp(B2.p, 0.5).setY(0.89);
    const distance = sideHit ? 11.8 : 12.6 - 0.92 * smooth(0, s.duration, s.t);
    (goal
      .copy(watch)
      .addScaledVector(s.view, localSeat() && !sideHit ? -distance : distance)
      .addScaledVector(s.e.n, sideHit ? (s.striker ? 1 : -1) * 3.1 : -1.6 + (1.9 * s.t) / s.duration),
      (goal.y = sideHit ? 7.4 : 4.32 - 0.61 * smooth(0, s.duration, s.t)),
      (fov = sideHit ? 46 : 43.5));
  } else if (peril && !config.short) {
    const s = peril,
      focus = s.car.p;
    watch.copy(focus).setY(1.31);
    const arm = s.car.tip.axis.clone();
    (arm.dot(camera.position.clone().sub(focus)) < 0 && arm.negate(),
      goal.copy(watch).addScaledVector(arm, 10.5).addScaledVector(s.dir, -4.7),
      (goal.y = 5.12),
      (fov = 46));
  } else if (cin && cin.t < config.cinema && !config.short) {
    let u = cin,
      t = u.t,
      car2 = u.list[0],
      a = car2.a;
    if (u.list.length === 2) {
      watch.copy(A2.p).lerp(B2.p, 0.5).add(up);
      const gap = A2.p.distanceTo(B2.p),
        wings = u.list.some((c) => vehicleId(c) === 2) ? smooth(0.19, 0.66, t) * (1 - smooth(1.4, 1.94, t)) : 0,
        rise = wings * (2.62 + 0.59 * (1 - smooth(6, 17, gap)));
      (goal
        .copy(watch)
        .addScaledVector(side(A2.a), -9.1 - gap * 0.65 - wings * (2.78 - 1.53 * smooth(6, 21, gap)))
        .addScaledVector(up, 5 + 0.4 * rise),
        (watch.y += rise),
        (fov = 49));
    } else {
      let phase = smooth(0, 1.78, t),
        y = a + (vehicleId(car2) === 1 ? -1.81 + 2.46 * phase : -2.13 + 2.03 * phase),
        dist = 7.15 + 3.88 * smooth(0.19, 1.24, t);
      (goal.copy(car2.p).addScaledVector(front(y), dist),
        (goal.y = 1.18 + 2.42 * phase + 1.54 * sin(phase * PI)),
        watch.copy(car2.p).addScaledVector(front(a), 0.46),
        (watch.y = 1.17 + 1.47 * smooth(0.16, 1.06, t)),
        (fov = 47 + 5 * sin(phase * PI)),
        (vehicleId(car2) === 0 || vehicleId(car2) === 2) &&
          (fov = (vehicleId(car2) === 2 ? windFX.cameraCue : ember.frameCamera)(t, car2, goal, watch, ratio)),
        vehicleId(car2) === 10 && (fov = xiangLens(t, car2, goal, watch, ratio)));
      let end = smooth(vehicleId(car2) === 1 ? 1.74 : 1.87, 2.32, t),
        mid = A2.p.clone().lerp(B2.p, 0.5);
      (goal.lerp(
        mid
          .clone()
          .addScaledVector(side(a), 10 + A2.p.distanceTo(B2.p) * 0.6)
          .addScaledVector(up, 5.7),
        end,
      ),
        watch.lerp(mid.add(up), end),
        (fov = vehicleId(car2) === 1 ? fov + end * 5 : mix(fov, 52, end)));
    }
    let k = smooth(0, 0.34, t);
    if ((demo && (k = 1), k < 1)) {
      let start = u.from.clone().sub(car2.p),
        end = goal.clone().sub(car2.p),
        a0 = atan2(start.x, start.z),
        a1 = atan2(end.x, end.z),
        arc = a0 + angle(a1 - a0) * k,
        radius = max(5.65, mix(hypot(start.x, start.z), hypot(end.x, end.z), k));
      (goal.copy(car2.p).addScaledVector(front(arc), radius),
        (goal.y = car2.p.y + mix(start.y, end.y, k)),
        watch.lerp(u.at, 1 - k),
        (fov = mix(u.fov, fov, k)));
    }
    snap = !0;
  } else if (demo && demoT < 1.13) {
    let c = cars[demoId];
    (goal.copy(c.p).addScaledVector(front(c.a + 1.17 - demoT * 0.68), 9 - demoT * 1.16),
      (goal.y = 2.37),
      watch.copy(c.p).addScaledVector(front(c.a), 0.6),
      (watch.y = 1.14),
      (snap = !0));
  } else {
    const mine = A2.p,
      theirs = B2.p;
    let a = A2.a,
      dist = mine.distanceTo(theirs),
      near = 1 - smooth(5, 15, dist);
    const facing = theirs.clone().sub(mine),
      targetAngle = angle(atan2(facing.x, facing.z) - a),
      follow = a + clamp(targetAngle, -0.77, 0.77) * (near * 0.41 + 0.17) * (1 - smooth(1.64, 2.91, abs(targetAngle)));
    ((camYaw += angle(follow - camYaw) * (1 - Math.exp(-dt * (A2.pivotLeft ? 12.4 : A2.skid ? 6.4 : 10.1)))),
      (driveZoom = mix(driveZoom, A2.surge ? clamp(A2.speed / 24) : 0, 1 - Math.exp(-dt * 7))));
    let behind = front(camYaw),
      chase = 10.65 + 0.048 * A2.speed + near * 0.76 + driveZoom * 0.61 + (A2.pivotLeft ? 1.36 : 0);
    if (
      (goal.copy(mine).addScaledVector(behind, -chase),
      (goal.y = 5.84 + near * 2.85 + smooth(R - 8, R, A2.p.length()) * 1.48),
      watch
        .copy(mine)
        .addScaledVector(behind, 2.65)
        .lerp(theirs, min(0.255 + near * 0.33, 4.1 / max(1, dist)) * (1 - smooth(1.04, 2.52, abs(targetAngle)))),
      (watch.y = 1.04),
      dualView && !A2.falling && !B2.falling && !inSquad() && ((fov = 38), framePair(ratio, fov)),
      A2.falling || B2.falling
        ? (fov = ledgeCamera(A2.falling ? A2 : B2))
        : dualView || (fov = 47 + near * 4 + clamp(A2.speed / 24) * 7 + 4.5 * driveZoom),
      state === "count")
    ) {
      const reveal = smooth(0.34, 3, countdown);
      ((goal.y += reveal * 6.54),
        goal.addScaledVector(side(camYaw), reveal * 7.14),
        goal.addScaledVector(behind, -reveal * 2.4),
        watch.lerp(V(0, 1.2, 0), reveal * 0.53),
        (fov += 4 * reveal));
    }
    if (
      (!dualView &&
        !cin &&
        !demo &&
        !A2.ult &&
        !B2.ult &&
        !A2.falling &&
        !B2.falling &&
        (oy = (0.041 + countdown * 0.01) * smooth(0.76, 1.23, ratio)),
      touch &&
        ratio < 1 &&
        !dualView &&
        !cin &&
        !demo &&
        !A2.ult &&
        !B2.ult &&
        !A2.falling &&
        !B2.falling &&
        (oy = 0.056 * (1 - smooth(0.64, 1, ratio))),
      (A2.ult || B2.ult || cin || demo) && !config.short)
    ) {
      let c = cin ? cin.list[0] : A2.ult ? A2 : B2.ult ? B2 : cars[demoId],
        mid = A2.p.clone().lerp(B2.p, 0.5);
      (goal
        .copy(mid)
        .addScaledVector(
          cin?.list.length === 2 || (A2.ult && B2.ult) ? side(A2.a).negate() : side(c.a),
          10 + dist * 0.56,
        )
        .addScaledVector(up, 4.8),
        watch.copy(mid).add(up),
        (fov = 49));
    }
    quick || ((snap = !0), (quick = 1));
  }
  if (demo && racing() && !finish && !cin && demoT > 3.35) {
    let sidePos = cars[demoId];
    (watch.copy(A2.p).lerp(B2.p, 0.5).addScaledVector(up, 1.12),
      goal
        .copy(watch)
        .addScaledVector(side(sidePos.a), 11 + A2.p.distanceTo(B2.p) * 0.55)
        .addScaledVector(up, 4.4));
  }
  if ((state === "finish" && (fov = victory.followWinner(fov, ratio)), arrival && arrival.t < prologueSeconds))
    ratio < 1 && (fov += min(19, (1 - ratio) * 32));
  else if (arrival && arrival.t < entranceSeconds) {
    const scale = max(1, 1.57 / ratio);
    ((fov = min(112, (2 * Math.atan(Math.tan((fov * PI) / 360) * scale) * 180) / PI)),
      ratio < 0.42 &&
        goal
          .sub(watch)
          .multiplyScalar(0.42 / ratio)
          .add(watch));
  } else if (A2.rim && !config.short && ratio < 1.28)
    fov = min(109, (2 * Math.atan((Math.tan((fov * PI) / 360) * 1.28) / ratio) * 180) / PI);
  else if (exchange && !config.short && ratio < 1.62)
    fov = min(118, (2 * Math.atan((Math.tan((fov * PI) / 360) * 1.62) / ratio) * 180) / PI);
  else if (!["garage", "home", "score"].includes(state) && ratio < 1.25) {
    let scale = 1.25 / ratio;
    if ((state === "finish" && finish?.rolls.length) || A2.falling || B2.falling)
      fov = min(99, (2 * Math.atan(Math.tan((fov * PI) / 360) * max(1, 1.06 / ratio)) * 180) / PI);
    else if (dualView && !cin && !finish && !A2.ult && !B2.ult && !A2.falling && !B2.falling)
      fov = (2 * Math.atan(Math.tan((fov * PI) / 360) * scale) * 180) / PI;
    else if (ratio < 0.8 && (cin || demo || finish)) {
      if (
        (cin && cin.t < 0.34 && !demo && (fov = mix(46, 48, smooth(0, 0.34, cin.t))),
        !finish && (cin?.t > 1.79 || demoT > 3.33 || A2.ult || B2.ult))
      ) {
        let factor = cin ? smooth(1.78, 2.3, cin.t) : 1,
          wide = goal
            .clone()
            .sub(watch)
            .applyAxisAngle(up, -0.55 * factor);
        goal.copy(watch).add(wide);
      }
      ((fov = (2 * Math.atan(Math.tan((fov * PI) / 360) * scale) * 180) / PI), (fov = min(110, fov)));
    } else fov = min(101, fov + (1.25 - ratio) * 49);
  }
  if (
    (inSquad() &&
      !arrival &&
      !cin &&
      !exchange &&
      !peril &&
      !finish &&
      (state === "count" || dualView) &&
      ((fov = squadView.wide(ratio)),
      state === "count" && (countdown > 2.84 || (isPetal() && countdown > 2.13)) && (snap = !0),
      (ox = oy = touch && state === "fight" ? 0.034 : 0)),
    inSquad() && exchange)
  ) {
    const together = squadView.pairedCamera(ratio);
    together && ((fov = together), (oy = 0.081), (ox = 0), (snap = !0));
  }
  if (
    (hitGlow > 0 && !finish && (fov -= hitGlow * (dualView ? 1.15 : 2.4)), isBanked() && racing() && !gantry.presenting)
  ) {
    if (!A2.falling && !B2.falling) {
      const local = bankAbove(A2),
        other = bankAbove(B2),
        y =
          dualView || exchange || cin?.list?.length === 2
            ? (local + other) * 0.5
            : cin?.list?.length
              ? bankAbove(cin.list[0])
              : state === "finish"
                ? groundY(watch)
                : local,
        headroom = dualView ? 0.64 * smooth(0.5, 3.4, max(vaultClear(A2), vaultClear(B2))) : 0;
      ((watch.y += y + headroom), (goal.y += y * 0.86 + vaultClear(A2) * 0.16 + headroom));
    }
    goal.y = max(goal.y, groundY(goal) + 1.28);
  }
  const horizontal = hypot(goal.x, goal.z);
  horizontal > R + 6.2 && goal.y < 13 && racing() && (goal.y += smooth(R + 6.2, R + 13, horizontal) * (13 - goal.y));
  let l = snap ? 1 : 1 - Math.exp(-dt * (hitGlow > 0.4 ? 13 : 8.3));
  (camera.position.lerp(goal, l),
    look.lerp(watch, l),
    largeCourse() &&
      racing() &&
      !gantry.presenting &&
      (camera.position.y = max(camera.position.y, groundY(camera.position) + 1.26)),
    config.shake &&
      hitGlow > 0.01 &&
      !victory.active &&
      (camera.position.addScaledVector(shakeDir, sin(realT * 118) * hitGlow * 0.17),
      (camera.position.y += cos(realT * 72) * hitGlow * 0.085)),
    (camera.fov = fov),
    ox || oy ? camera.setViewOffset(W, H, W * ox, H * oy, W, H) : camera.view?.enabled && camera.clearViewOffset(),
    camera.lookAt(look),
    camera.updateProjectionMatrix(),
    camera.updateMatrixWorld(),
    sky.position.copy(camera.position));
  let m = collisionPoint.clone().project(camera);
  U.focus.value.set(clamp(m.x * 0.5 + 0.5), clamp(m.y * 0.5 + 0.5));
}
function renderCar(c, dt, sub) {
  let m = models[c.id],
    preview = state === "home" || state === "garage" || state === "score",
    charged = cin?.list.includes(c),
    ulti = c.ult > 0,
    hold = charged
      ? vehicleId(c) === 1
        ? clamp(cin.t * 2)
        : ember.charge(cin.t)
      : carExchange(c)?.striker === strikerIndex(c)
        ? 0.85
        : c.hold,
    p = m.root.position;
  if (c.out && state !== "score" && !(state === "fight" ? c.exitRoll : finish?.rolls?.some((r) => r.id === c.id))) {
    (m.mantle.reset?.(),
      (m.root.visible = !1),
      (m.light.intensity = 0),
      (m.floorShade.visible = !1),
      (m.breakup.root.visible = !1));
    return;
  }
  (p.lerpVectors(c.prev, c.p, sub), m.root.rotation.set(0, mix(c.pa, c.a, sub), 0, "YXZ"));
  const idle = state === "finish" && !c.dead ? 1 - smooth(0.03, 0.71, finish.t) : 1;
  let power = preview ? 0 : (ulti ? 1 : hold) * idle,
    load = preview ? 0 : clamp(c.speed / 20) * idle;
  const turnArc = c.rim?.phase === "turn" ? sin(PI * clamp(c.rim.t / 0.36)) : 0;
  if (
    (state === "score" &&
      !demo &&
      finish?.winner < 0 &&
      (p.set(c.id ? 2.88 : -2.88, 0, c.id ? -0.35 : 0.35), m.root.rotation.set(0, c.id ? -0.48 : 0.48, 0)),
    inSquad() && state === "score" && squadView.podium(c, m),
    (m.under.visible = !c.falling || state === "score"),
    (m.chassis.rotation.z =
      c.turn * load * (c.pivotLeft ? 0.076 : c.skid ? 0.045 : 0.022) + c.hit * 0.065 * idle + c.turn * turnArc * 0.087),
    (m.chassis.rotation.x = c.brake * 0.19 * idle + sin(worldTime * 32) * 3e-3 * load),
    (m.chassis.position.y = -c.hit * 0.09 * idle + 6e-3 * load * sin(worldTime * 20)),
    charged && vehicleId(c) !== 1)
  ) {
    const loadUp = smooth(0.02, 0.65, cin.t) * (1 - smooth(1.59, 1.75, cin.t));
    ((m.chassis.position.y -= 0.069 * loadUp + 0.082 * smooth(1.64, 1.76, cin.t) * (1 - smooth(1.76, 1.95, cin.t))),
      (m.chassis.rotation.x += 0.022 * loadUp));
  }
  if (
    (m.wheels.forEach(({ w, steer, radius }) => {
      const runoff = c.dead && state === "finish" ? (1 - Math.exp(-finish.t * 2.65)) * c.v.dot(front(c.a)) * 0.18 : 0;
      ((w.rotation.x = (c.wheel + runoff) / radius), steer && (steer.rotation.y = c.turn * 0.29 * idle));
    }),
    (!preview || state !== "garage" || !garage.freeze) &&
      (c.spin +=
        dt *
        (preview
          ? 0.47
          : ((idle * revs(c) * TAU) / 60) *
            (charged && vehicleId(c) !== 1 ? 0.32 + 0.68 * smooth(0, 0.69, cin.t) : 1)) *
        (c.dead && finish ? Math.exp(-finish.t * 2.1) : 1)),
    (m.carrier.rotation.y = c.spin),
    liftPose(c, m),
    poseFlight(c, m, mix(c.pa, c.a, sub)),
    isBanked() && racing() && !gantry.presenting && !arrival?.team && bankPose(c, m, sub),
    gantry.pose(c, m),
    m.shortTravel)
  ) {
    const { rotation: r, position: p2 } = m.chassis,
      travel = abs(p2.y) + 2.18 * abs(r.x) + 1.54 * abs(r.z);
    if (travel > 1e-6) {
      const k = (Math.tanh(travel / 0.034) * 0.034) / travel;
      ((r.x *= k), (r.z *= k), (p2.y *= k));
    }
  }
  (m.mantle.update(c, dt),
    m.edge(c, m.mantle.power),
    (m.light.intensity =
      preview || !m.root.visible || c.dead
        ? 0
        : power * 16 + (c.boost > 0 || c.surge ? 7 * idle : 0) + c.waveLevel * 5 * idle),
    m.light.intensity && m.lamp.getWorldPosition(m.light.position),
    m.mantle.afterLight?.(c));
  const [ex, ey, ez] = m.exhaust;
  let jet = preview
    ? 0.04
    : c.rim || (!c.cell && !c.drive && !ulti)
      ? 0
      : c.boost > 0 || ulti
        ? 2.15 * idle
        : c.surge
          ? (1.05 + load * 0.68) * idle
          : load * 0.54 + power * 0.57;
  for (let i = 0; i < 2; i++) {
    let j = m.jets[i],
      len = jet * (0.89 + 0.11 * sin(60 * realT));
    if (
      ((j.visible = !c.dead && !c.falling && len > 0.13),
      (j.material.uniforms.phase.value = filmTime + i * 0.137),
      (j.scale.y = len),
      (j.position.z = ez - len * 0.5),
      dt > 0 && !preview && !c.falling && !c.dead && idle > 0)
    ) {
      let d = side(c.a).multiplyScalar(i ? 1 : -1),
        f = front(c.a);
      if (
        (jet > 0.28 &&
          emit(
            isBanked()
              ? V(i ? ex : -ex, ey, ez)
                  .applyQuaternion(m.root.quaternion)
                  .add(p)
              : c.p.clone().addScaledVector(d, ex).addScaledVector(f, ez).setY(ey),
            f.clone().multiplyScalar(-ran(4, 11)).addScaledVector(d, ran(-1, 1)),
            c.s.hot,
            0.083 + 0.091 * jet,
            0.128,
            1,
          ),
        ((c.skid || c.pivotLeft) && load > 0.24) || turnArc > 0.1 || c.rim?.step >= 1)
      ) {
        const rear = m.wheels[i + 2];
        let pt = c.p.clone().addScaledVector(d, abs(rear.x)).addScaledVector(f, rear.z).setY(0.085);
        !c.vault &&
          pt.length() < R &&
          ((pt.y += groundY(pt)),
          skid(pt, c.rim || c.pivotLeft ? atan2(c.v.x, c.v.z) : c.a),
          rnd() < 0.81 && burst(pt, c.rim ? 5 : 3, 16750100, c.rim ? 0.46 : 0.31));
      }
      if (ulti || (power > 0.49 && (!charged || vehicleId(c) === 1 || cin.t > 1.68))) {
        let a = realT * 19 + i * PI;
        emit(
          c.p
            .clone()
            .addScaledVector(f, c.s.hub)
            .add(V(sin(a) * c.s.blade, m.height + bankAbove(c), cos(a) * c.s.blade)),
          V(cos(a) * 5, ran(1, 5), -sin(a) * 5),
          c.s.hot,
          0.27,
          0.058,
          6,
        );
      }
    }
  }
}
function renderPower(c) {
  const charged = cin?.list.includes(c),
    twin = c.id === 1 && sameVehicle(),
    power = twin ? twinEmber : ember;
  vehicleId(c) === 2
    ? (twin ? twinWind : windFX).update(c, charged ? cin.t : -1, filmTime)
    : vehicleId(c) === 0
      ? power.update(c, charged ? cin.t : -1, filmTime)
      : vehicleId(c) === 1 &&
        (power.jet(c, charged ? cin.t : -1, filmTime),
        (twin ? twinGaze : eclipse)(
          c,
          charged ? clamp((cin.t - 0.32) / 1.65) : 1,
          filmTime,
          !!(charged && cin.t > 0.32 && cin.t < 2.26) && !c.dead,
        ));
}
function HUD() {
  const A2 = viewingCar(),
    B2 = viewingEnemy();
  let cut = cin && !0 && cin.t < config.cinema && !config.short && (showHUD || demo);
  if ((show("cut", !!cut), show("hud", !arrival && showHUD && !demo && racing() && state !== "finish" && !cut), cut)) {
    let c = cin.list[0];
    const counter =
      (!inSquad() || !cars[0].out) && c === B2 && cin.list.length === 1 && chargedSkill(A2) && cin.t < 0.7 && !demo;
    if ((show("prepareClash", cin.list.length === 2), show("counterBtn", !!counter), counter)) {
      const left = 0.7 - cin.t,
        hint = left > 0 ? Math.ceil(left * 10) / 10 + "s" : "抢拍";
      text("counterBtn", (touch ? "迎击" : "Q 迎击") + " · " + hint);
    }
    const incoming = (!inSquad() || !cars[0].out) && c === B2 && cin.list.length === 1 && !demo && !A2.falling;
    (show("braceBtn", incoming),
      show("cutAir", incoming && touch),
      text("braceBtn", touch ? "按住前进" : "按住 W 正面硬扛"),
      text("cutAir", A2.waveLatch ? "气刃 · 开" : "气刃 · 关"),
      $("cutAir").setAttribute("aria-pressed", String(!!A2.waveLatch)),
      show("cutPause", !demo),
      $("cut").style.setProperty(
        "--col",
        cin.list.length > 1
          ? "#ffcd85"
          : [
              "#ff9939",
              "#ff5634",
              "#ffdf86",
              "#ffba62",
              "#8bafff",
              "#83eaff",
              "#91e6ff",
              "#df8bff",
              "#ff9355",
              "#ed9aff",
              "#6fdfea",
              "#f495ea",
              "#fb7066",
            ][vehicleId(c)],
      ),
      $("cut").classList.toggle("paired", cin.list.length > 1));
    let el = $("sname"),
      label = cin.list.length > 1 ? duelTitle() : (c.enhanced ? "强化 · " : "") + c.s.skill;
    const identity = label + ":" + cin.list.map(vehicleId).join("-");
    if (el.dataset.label !== identity) {
      el.dataset.label = identity;
      const tag = cin.list.length > 1 ? cin.list[0].s.name + "　×　" + cin.list[1].s.name : c.s.tag;
      el.innerHTML = "<small>秘技　 /　 " + tag + "</small>" + label;
    }
    ((el.style.opacity = smooth(0.29, 0.68, cin.t) * (1 - smooth(1.64, 2.23, cin.t))),
      (el.style.transform = "translateX(" + -64 * (1 - smooth(0.22, 0.74, cin.t)) + "px) skew(-7deg)"));
  }
  if ($("hud").hidden) {
    driveControls.screen(cut ? "cut" : "off");
    return;
  }
  let seconds = Math.ceil(clock);
  (text(
    "timer",
    mode === "practice"
      ? "∞"
      : String(floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0"),
  ),
    squadView.hud(),
    roundHUD(),
    contestHUD(),
    driveHUD(),
    liftHUD(),
    driverHUD(A2),
    driveControls.screen($("contest").hidden ? (A2.rim ? "rim" : "drive") : "contest"));
  const meter = (n, k) => ($(n).style.transform = "scaleX(" + clamp(k) + ")");
  for (const [slot, c] of [A2, B2].entries()) {
    text("hp" + slot, Math.ceil(c.hp) + "%");
    const stable = Math.round(c.balance);
    text("balPct" + slot, stable + "%");
    const balance = $("balance" + slot);
    (balance.classList.toggle("strained", stable < 70),
      balance.classList.toggle("unstable", stable < 44),
      meter("health" + slot, c.hp / 100));
  }
  (text("km", Math.round(A2.speed * 3.6)),
    meter("rpm", bladeRate(A2)),
    meter("nitro", A2.no / 100),
    text("nit", floor(A2.no) + "%"),
    meter("power", A2.en / 100),
    text("charge", floor(A2.en) + "%"));
  const canCast = chargedSkill(A2);
  ($("chargeBox").classList.toggle("charged", canCast),
    touch && $("special").classList.toggle("ready", canCast && A2.p.distanceTo(B2.p) <= ULT_RANGE));
  let r = R - A2.p.length();
  (text("safety", openArena() ? (r < 7 ? "小心台边" : "距台边") + "　" + max(0, r).toFixed(1) + " m" : "护栏已升起"),
    $("safety").classList.toggle("alert", openArena() && r < 7));
  const gateShot = squadView.gateShot();
  (text("counter", !gateShot && countdown > 0 ? Math.ceil(countdown) : ""),
    text("combo", A2.comb >= 2 ? A2.comb + " ×" : ""),
    $("flashmsg").classList.toggle("inFlight", !!A2.vault),
    text(
      "flashmsg",
      exchange || peril || A2.rim
        ? ""
        : B2.rim?.phase === "turn"
          ? "对手回转　·　迎面顶住"
          : cin?.list.length === 2
            ? "接触后连点 J"
            : cin?.list[0] === B2 && cin.list.length === 1
              ? cin.t < 0.7 && canCast
                ? "按 Q 迎击对拼"
                : touch
                  ? "向前迎击 · 正面硬扛"
                  : "按住 W · 正面硬扛"
              : callTime > 0
                ? callout
                : B2.hold > 0.22
                  ? "对手蓄力"
                  : chargedSkill(B2)
                    ? "对手绝招就绪"
                    : "",
    ));
  let pt = B2.p.clone().project(camera);
  text(
    "offscreen",
    !gateShot && !gantry.presenting && (pt.z > 1 || abs(pt.x) > 0.98 || abs(pt.y) > 1)
      ? side(camYaw).dot(B2.p.clone().sub(A2.p)) > 0
        ? "◀ " + B2.s.name
        : B2.s.name + " ▶"
      : "",
  );
}
const plumePoint = V(),
  plumeVelocity = V();
function update(dt) {
  if (
    (paused || booth.observe(),
    (realT += dt),
    (filmTime += dt),
    (hitGlow *= Math.exp(-dt * 6.25)),
    (whiteTime = max(0, whiteTime - dt)),
    (callTime = max(0, callTime - dt)),
    arrival)
  )
    advanceEntrance(dt);
  else if (state === "count") {
    (countdown === 3 && dt > 0 && inSeries() && booth.beginRound(),
      (inSeries() || inSquad()) && countdown > 0.46 && countdown - dt <= 0.46 && booth.cue("go"));
    let old = Math.ceil(countdown);
    ((countdown = max(0, countdown - dt)),
      Math.ceil(countdown) !== old && sound.note(countdown ? 465 : 956, 423, 0.42, 0.29, "sine"),
      countdown ||
        ((state = "fight"),
        show("gameCamera", mode !== "practice"),
        inRelayTrial() ? say("合击练习　·　发动绝招，接触后连按攻击", 2.65) : say("开赛", 0.48)));
  }
  if (demo && state === "fight") {
    let old = demoT;
    ((demoT += dt), old < 1.1 && demoT >= 1.1 && startUlt(cars[demoId]));
  }
  if (((slow = 1), finish)) {
    if (
      ((slow = mix(0.38, 0.78, smooth(0.18, 1.5, finish.t))),
      (finish.t += dt),
      updateThrows(dt),
      state === "finish" && finish.explode && finish.t < 1.56)
    ) {
      let c = finish.focus;
      const count = min(24, floor(finish.t * 480) - floor((finish.t - dt) * 480));
      for (let i = 0; i < count; i++)
        emit(
          plumePoint.set(c.x + ran(-1.36, 1.36), c.y + 0.38, c.z + ran(-1, 1)),
          plumeVelocity.set(ran(-4, 4), ran(8, 27), ran(-4, 4)),
          i % 5 ? 16730372 : 16757802,
          ran(0.22, 0.62),
          ran(0.12, 0.41),
          7,
        );
      hotSpot.intensity += dt * 100;
    }
    if (finish.t >= finish.duration && state === "finish") {
      ((state = "score"), (impactFX = null), cleanFx());
      for (const c of cars)
        models[c.id].root.visible = inSquad() ? squadView.showWinner(c) : finish.winner < 0 || finish.winner === c.id;
      (displayResult(), menuViews());
    }
  } else cin && (slow = timeline(dt));
  if (((slow = impactRate(dt, slow)), live())) {
    dtAccum += dt * slow;
    let loops = 0;
    for (; dtAccum >= DT && loops++ < 14 && live();)
      if (((dtAccum -= DT), physics(), stop > 0)) {
        dtAccum = 0;
        break;
      }
  }
  ((worldTime += dt * slow), gantry.update(dt));
  let sub = live() ? clamp(dtAccum / DT) : 1;
  for (let c of cars) renderCar(c, stop > 0 ? 0 : dt * (cin?.list.includes(c) ? 1 : slow), sub);
  contactView.update(dt);
  for (const c of cars) renderPower(c);
  victory.update(dt);
  let cinematic = cin ? smooth(0, 0.45, cin.t) * (1 - smooth(1.8, 2.45, cin.t)) : 0;
  const soulTime = !config.short && cin?.list.some((c) => vehicleId(c) === 1) ? cin.t : 0,
    weight = cin?.list.length === 2 ? 0.43 : 1,
    pressure2 = weight * smooth(0, 0.22, soulTime) * (1 - smooth(1.51, 2.39, soulTime)),
    release = smooth(1.53, 2.12, soulTime) * (1 - smooth(2.23, 2.56, soulTime));
  ((U.pressure.value = pressure2),
    (cinematic = max(cinematic, 0.97 * pressure2)),
    (U.dark.value = cinematic * (cin && vehicleId(cin.list[0]) === 1 ? 0.97 : 0.88)));
  const eclipsePower = max(...models.map((m) => (m.s.vehicle === 1 ? m.mantle.power : 0))) * (1 - cinematic),
    warmPower = max(...models.map((m) => (m.s.vehicle === 1 ? 0 : m.mantle.power))) * (1 - cinematic);
  if (
    ((U.eclipse.value = eclipsePower),
    (U.hit.value = hitGlow * (impactFX?.pierced ? 0.51 : 1)),
    (U.flash.value = config.flash
      ? (impactFX?.pierced ? 0.063 : inSquad() ? 0.1 : 0.16) * smooth(0, 0.071, whiteTime)
      : 0),
    (bloom.strength = state === "home" || state === "garage" ? 0.076 : config.flash ? 0.286 : 0.146),
    (key.intensity = 4.31 - cinematic * 3.28 - eclipsePower * 1.81 - warmPower * 0.68 - 0.51 * pressure2),
    (fill.intensity = 0.68 - 0.34 * cinematic - 0.16 * eclipsePower - 0.18 * pressure2),
    (scene.environmentIntensity = 0.82 - cinematic * 0.44 - 0.26 * eclipsePower - 0.21 * pressure2),
    rim.color.set(cin ? cin.list[0].s.hot : 16770763),
    (rim.intensity = 1.16 + cinematic * 2.1 - 1.24 * pressure2 + release * weight * 1.56),
    soulTime)
  )
    for (const m of models)
      m.s.vehicle === 1 &&
        m.light.intensity > 0 &&
        (m.light.intensity = m.light.intensity * (1 - 0.63 * pressure2) + release * 19);
  if (
    ((warning.opacity =
      !arrival && openArena() && racing()
        ? smooth(R - 8, R, max(A.p.length(), B.p.length())) * (0.5 + 0.21 * sin(realT * 8))
        : 0),
    (boundary.opacity = 0.13 + 0.061 * sin(worldTime * 3)),
    windLight(),
    venueId === 1
      ? steelCity.render(cinematic)
      : isBowl()
        ? dunes.render(cinematic)
        : isFalls()
          ? waterfall.render(cinematic)
          : largeCourse() || drift(dt * slow, worldTime),
    particles(dt * (cin?.t ? max(0.54, slow) : max(0.26, slow))),
    steelContact.step(dt),
    updateAuras(dt),
    pierceLens?.restore(),
    setCamera(dt),
    cars[localSeat()]?.s.vehicle >= 7 && (pierceLens ?? (pierceLens = makePierceLens())).frame(),
    isCrown() && stadium.render(),
    isPetal() && petalArena.render(),
    gantry.light(),
    venueId === 1 && steelCity.evening.position.copy(camera.position),
    HUD(),
    arrival)
  )
    sound.engine(
      gantry.roadSpeed,
      0.134 + gantry.roadSpeed * 0.052,
      gantry.inTunnel ? 0.34 + 0.25 * clamp(gantry.roadSpeed / 8) : 0.14,
    );
  else {
    const vehicle = viewingCar();
    sound.engine(
      vehicle.speed,
      bladeRate(vehicle),
      state === "fight" ? (cin ? 0.23 : vehicle.drive || vehicle.ult || vehicle.surge ? 1 : motorPower(vehicle)) : 0,
    );
  }
}
let nextCoveredDraw = 0;
function draw(dt) {
  const hiddenScene = insertShot.sync() === 1 && !debug && location.hash !== "#studio";
  if (hiddenScene) {
    const dragonCut = cin.list.some((c) => vehicleId(c) === 10);
    renderer.info.reset();
    return;
  } else nextCoveredDraw = 0;
  ((gizmo.visible = debug && racing()),
    gizmo.visible &&
      (cars.forEach((c, i) =>
        zones(c).forEach(([v, r], j) => {
          let o = debugShapes[i * 3 + j];
          (o.position.copy(v), (o.position.y += 0.41), o.scale.setScalar(r));
        }),
      ),
      (normalGuide.visible = overlap || hitGlow > 0.12),
      normalGuide.visible &&
        (normalGuide.position.copy(collisionPoint).setY(1.75), normalGuide.setDirection(shakeDir))),
    (shadowAge += dt));
  const shadowFPS = phoneApp
    ? racing()
      ? quality === 2
        ? 30
        : phoneApp.step
          ? 12
          : 20
      : 10
    : racing()
      ? quality === 2 || (!mobileRender && max(A.speed, B.speed) > 20)
        ? 60
        : 30
      : 15;
  ((renderer.shadowMap.needsUpdate =
    quality > 0 && shadowAge + 1e-5 >= 1 / shadowFPS && (!hiddenScene || cin.t >= 1.74)),
    renderer.shadowMap.needsUpdate && (shadowAge = 0),
    renderer.info.reset());
  const hero =
    cin?.list.length === 1 && cin.t >= 0.34 && cin.t < 1.839 && !config.short && vehicleId(cin.list[0]) === 10
      ? cin.list[0]
      : null;
  if (hero) {
    const hidden = [];
    for (const c of cars)
      if (c !== hero) {
        const m = models[c.id];
        for (const obj of [m.root, m.floorShade]) obj.visible && (hidden.push(obj), (obj.visible = !1));
      }
    try {
      composer.render(dt);
    } finally {
      for (const obj of hidden) obj.visible = !0;
    }
  } else composer.render(dt);
  debug &&
    text(
      "debug",
      "帧间隔 " +
        frameTime.toFixed(1) +
        " ms   × " +
        slow.toFixed(2) +
        `
Draw ` +
        renderer.info.render.calls +
        "  Tri " +
        renderer.info.render.triangles +
        `
AI ` +
        B.strategy +
        "　转速 " +
        revs(A) +
        ` RPM
接触 ` +
        (overlap ? "是" : "否") +
        "　耐久 " +
        floor(A.hp) +
        " / " +
        floor(B.hp),
    );
}
function animate(now) {
  if (platformLoader?.busy) {
    ((last = now), requestAnimationFrame(animate));
    return;
  }
  if (phoneApp && !phoneApp.tick(now)) {
    requestAnimationFrame(animate);
    return;
  }
  frameTime = last ? now - last : 16;
  let dt = clamp(frameTime / 1e3, 0, 0.09);
  ((last = now),
    !paused && !document.hidden && (phoneApp && phoneApp.observe(frameTime), update(dt), draw(dt)),
    requestAnimationFrame(animate));
}
async function loadingStage(message, fraction) {
  (text("progress", message),
    ($("warmBar").style.transform = "scaleX(" + fraction + ")"),
    await new Promise((done) => {
      const timer = setTimeout(done, 100);
      requestAnimationFrame(() => {
        (clearTimeout(timer), done());
      });
    }));
}
async function warmBattle(online = !1) {
  const initialMode = mode,
    initialSeed = seed;
  ((mode = "hp"),
    (state = "fight"),
    resetCars(),
    faceOff(),
    menuViews(),
    (A.rpm = B.rpm = 0.84),
    skid(A.p, A.a),
    update(0),
    await loadingStage("正在准备赛场光影…", 0.36));
  const target = renderer.getRenderTarget();
  try {
    (renderer.setRenderTarget(composer.readBuffer), await renderer.compileAsync(scene, camera));
  } finally {
    renderer.setRenderTarget(target);
  }
  if (
    (draw(0),
    await loadingStage("正在准备战车绝招…", 0.68),
    (A.en = B.en = 100),
    startUlt(A),
    startUlt(B),
    (cin.t = 1.36),
    victory.warm(!0),
    update(0),
    draw(0),
    victory.warm(!1),
    (cin.t = config.cinema + config.wind),
    update(0),
    draw(0),
    mountLineup(2, platformLoader ? [6, 1] : null),
    resetCars(),
    faceOff(),
    (A.en = 100),
    startUlt(A),
    (cin.t = 1.28),
    update(0),
    draw(0),
    (cin.t = config.cinema + config.wind),
    update(0),
    draw(0),
    (online || !platformLoader) &&
    [15, 16].every((s) => fleets[onlineKits[s]]?.[onlineVehicles[s]]))
  ) {
    (mountLineup(0, [15, 16], void 0, !0), resetCars(), faceOff(), (A.en = B.en = 100), startUlt(A), startUlt(B));
    for (const phase of [0.16, 1.13, 1.755, 1.93])
      ((cin.t = phase), update(0), draw(0), await loadingStage("正在准备战车绝招…", 0.71));
    const cold = impactFX;
    ((impactFX = {
      p: V(0, 1, 0),
      axis: V(0, 0, 1),
      t: 0.36,
      source: 0,
      id: 10,
      big: !0,
      dual: !1,
      pierced: !0,
      colour: 3575295,
    }),
      update(0),
      draw(0),
      (impactFX = cold));
  }
  if (
    [21, 23].every((slot) => {
      const model = modelBySlot(slot);
      return model && !model.deferred;
    })
  ) {
    (mountLineup(0, [21, 23], void 0, !0), resetCars(), faceOff(), (A.en = B.en = 100), startUlt(A), startUlt(B));
    for (const phase of [0.18, 2.42])
      ((cin.t = phase), update(0), draw(0), await loadingStage("正在准备战车绝招…", 0.74));
  }
  if (online)
    for (const slots of [
      [8, 10],
      [9, 0],
      [11, 12],
      [13, 14],
    ]) {
      (mountLineup(0, slots, void 0, !0), resetCars(), faceOff(), (A.en = B.en = 100), startUlt(A), startUlt(B));
      for (const phase of [0.085, 1.99, 2.54])
        ((cin.t = phase),
          update(0),
          draw(0),
          await loadingStage("正在准备战车绝招…", slots[0] === 8 ? 0.76 : slots[0] === 9 ? 0.8 : 0.84));
    }
  (mountLineup(0, platformLoader ? [0, 1] : null),
    resetCars(),
    faceOff(),
    await loadingStage("正在准备碰撞与解体…", 0.88),
    (A.hp = B.hp = 0),
    (config.breakApart = !0),
    checkResult(),
    (config.breakApart = !1),
    (impactFX = { p: V(0, 1, 0), axis: V(0, 0, 1), t: 0.12, colour: 16742163, big: !0, dual: !0, id: 0 }),
    update(0),
    draw(0));
  const cover = $("load");
  ((state = "count"), (mode = initialMode), resetCars(), (countdown = 3), menuViews());
  try {
    cover.style.backgroundColor = "#0d0b0efe";
    try {
      arrival = { t: 0, take: -1, sync: 0, votes: 0 };
      for (const t of [0.76, 5.68, 9.06]) {
        ((arrival.t = t), gantry.update(0));
        for (const c of cars) renderCar(c, 0, 1);
        (setCamera(0), gantry.light(), draw(0), await loadingStage("正在准备发车通道与升降井…", 0.887 + t * 2e-3));
      }
    } finally {
      ((arrival = null), gantry.update(0));
    }
    (update(0),
      show("edgeBeat", !0),
      $("edgeBrake").classList.add("done"),
      $("edgeDir").classList.add("next"),
      $("chargeBox").classList.add("charged"),
      text("edgeSeconds", "1.60 s"));
    for (let k = 0; k < 5; k++)
      (drawRadar(), k === 0 && draw(0), await loadingStage("正在准备发车倒数…", 0.91 + 5e-3 * k));
  } finally {
    (cover.style.removeProperty("background-color"),
      show("edgeBeat", !1),
      $("edgeBrake").classList.remove("done"),
      $("edgeDir").classList.remove("next"),
      $("chargeBox").classList.remove("charged"),
      (countdown = 0),
      (seed = initialSeed),
      home());
  }
}
async function warmPresentation() {
  const card = $("score"),
    wipe = $("sweep"),
    cover = $("load"),
    cut = $("cut"),
    entry = $("entry"),
    opening = $("opening"),
    clip = insertShot.clips[0] || insertShot.bySlot[0],
    title = $("sname"),
    original = [...title.childNodes];
  try {
    ((cover.style.backgroundColor = "#0d0b0efe"),
      card.classList.add("won"),
      (card.hidden = cut.hidden = wipe.hidden = !1),
      (entry.hidden = opening.hidden = !1),
      (opening.style.opacity = ".72"),
      (opening.style.transform = "translate(-50%,-50%) scale(1.09)"),
      text("conclusion", "本局胜利"),
      text("winCaption", spec[0].name + "　/　ROUND WIN"),
      text("sname", spec[0].skill),
      (title.style.opacity = ".73"));
    for (const key2 of ["shade", "badge", "type", "stats", "buttons", "shine", "pulse"])
      card.style.setProperty("--" + key2, ".76");
    (wipe.style.setProperty("--tone", "#ffb853"),
      (insertShot.screen.style.opacity = ".36"),
      (clip.style.opacity = ".36"),
      (clip.style.clipPath = "polygon(0 0,55% 0,35% 100%,0 100%)"),
      await loadingStage("正在准备胜利镜头…", 0.94),
      card.style.setProperty("--type", "1"),
      (opening.style.transform = "translate(-50%,-50%) scale(1.05)"),
      (title.style.opacity = "1"),
      (clip.style.opacity = "1"),
      await loadingStage("正在准备赛场音效…", 0.95));
  } finally {
    ((insertShot.screen.style.opacity = "0"),
      (clip.style.opacity = "0"),
      (clip.style.clipPath = "none"),
      (card.hidden = cut.hidden = wipe.hidden = !0),
      (entry.hidden = opening.hidden = !0),
      opening.removeAttribute("style"),
      title.replaceChildren(...original),
      (title.style.opacity = "0"),
      text("conclusion", ""),
      text("winCaption", ""),
      victory.reset(),
      cover.style.removeProperty("background-color"));
  }
}
async function boot() {
  const controls2 = qAll("body > div:not(#load)");
  for (const el of controls2) el.inert = !0;
  if ((insertShot.prepare(), platformLoader)) await platformLoader.startup();
  else {
    const bank = typeof soundBank > "u" ? Promise.resolve() : Engine.loadSoundBank(soundBank, mediaBytes, vehicleAO);
    (await Promise.all([
      bank.then(() => loadModels([0, 1, 2, 6])),
      ember.load(),
      windFX.load(),
      bank.then(() => lightValley()),
      gantry.load(),
      stadium.load(),
    ]),
      steelCity.light());
    for (const m of fleets.flat()) (m.hull || prepareHull(m), m.breakup || prepareDebris(m));
    (phoneApp && !quality && setShadowQuality(),
      pickLevel(config.level),
      displayVenue(chosenVenue),
      await warmBattle(),
      await warmPresentation(),
      loadLineup(),
      workshop.bind(),
      insertShot.prime(),
      await sound.prepare(),
      await loadingStage("赛场就绪", 1));
    bank
      .then(() => loadModels(vehicleBytes.map((_, i) => i).filter((i) => i > 2 && i !== 6)))
      .then(() => {
        vehicleBytes.length = vehicleAO.length = 0;
        restDone = true;
        if (pendingMount) {
          const [a, b, c, d] = pendingMount;
          pendingMount = null;
          if (state === "home" || state === "garage") {
            mountLineup(a, b, c, d);
            if (state === "garage") garageUI();
          }
        }
        if (state === "home") syncLineup();
      })
      .catch((e) => { restDone = true; console.error(e); });
  }
  const linkedTrial = location.hash === "#relay" && typeof relayTrial < "u";
  if (
    (location.hash === "#duo" || linkedTrial) &&
    (linkedTrial ? relayTrial.open() : (modePick("practice"), begin()), !sound.ctx || sound.ctx.state === "suspended")
  ) {
    const startAudio = () => {
      (sound.init(),
        sound.set(paused ? 0 : volume),
        window.removeEventListener("keydown", startAudio, !0),
        window.removeEventListener("pointerdown", startAudio, !0));
    };
    (window.addEventListener("keydown", startAudio, !0), window.addEventListener("pointerdown", startAudio, !0));
  }
  (update(0), draw(0.01));
  for (const el of controls2) el.inert = !1;
  (show("load", !1), (window.ready = 1), location.hash !== "#studio" && requestAnimationFrame(animate));
}
boot().catch((e) => {
  (console.error(e), problem("战车或场景加载失败。" + e.message));
});

// ===================== [本地娱乐] 内置外挂面板 =====================
(() => {
  const cheats = { energy: false, ult: false, god: false, onehit: false, speed: false, slow: false, freeze: false };
  window.__cheats = cheats;

  const isTouch = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
  const style = document.createElement('style');
  style.id = '__cheatStyle';
  style.textContent = [
    '#__cheatPanel{position:fixed;z-index:91;box-sizing:border-box;background:#120d14f0;border:1px solid #ffb84a99;border-radius:12px;padding:10px 12px 12px;font:13px/1.5 "Microsoft YaHei",sans-serif;color:#ffe6bd;user-select:none;-webkit-user-select:none;touch-action:manipulation;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 10px 34px #000a}',
    '#__cheatPanel.__touch{left:50%;top:50%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(560px,88vw);max-height:86vh;overflow-y:auto}',
    '#__cheatPanel:not(.__touch){right:10px;bottom:10px;width:186px}',
    '#__cheatHead{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '#__cheatTitle{letter-spacing:.1em;color:#ffb84a;font-size:13px}',
    '#__cheatClose{background:none;border:0;color:#ffb84a;font-size:20px;line-height:1;padding:2px 6px;cursor:pointer;touch-action:manipulation}',
    '#__cheatPanel.__touch #__cheatClose{font-size:24px;padding:2px 8px;min-width:40px;min-height:36px}',
    '#__cheatGrid{display:grid;grid-template-columns:1fr;gap:1px;margin-top:4px}',
    '#__cheatPanel.__touch #__cheatGrid{grid-template-columns:1fr 1fr;gap:6px 10px}',
    '.__cheatRow{display:flex;align-items:center;gap:7px;padding:3px 2px;cursor:pointer;border-radius:6px;touch-action:manipulation}',
    '#__cheatPanel.__touch .__cheatRow{padding:8px 6px;background:#ffffff08;font-size:14px;min-height:38px}',
    '.__cheatRow:active{background:#ffffff14}',
    '.__cheatRow input{width:16px;height:16px;margin:0;accent-color:#ffa42e;flex:none}',
    '#__cheatPanel.__touch .__cheatRow input{width:20px;height:20px}',
    '#__cheatAll{margin-top:8px;width:100%;background:#ffa42e;color:#251205;border:0;border-radius:8px;padding:5px;font:bold 13px "Microsoft YaHei",sans-serif;cursor:pointer;touch-action:manipulation}',
    '#__cheatPanel.__touch #__cheatAll{padding:10px;font-size:15px;margin-top:10px}',
    '#__cheatTip{margin-top:5px;color:#9c8f85;font-size:10px;text-align:center}',
    '#__cheatPill{position:fixed;z-index:90;box-sizing:border-box;background:#ffa42e;color:#251205;border:0;border-radius:14px;padding:0;font:bold 13px "Microsoft YaHei",sans-serif;cursor:pointer;display:none;box-shadow:0 3px 12px #0009;touch-action:none;user-select:none;-webkit-user-select:none}',
    '#__cheatPill.__touch{width:52px;height:40px;font-size:13px}',
    '#__cheatPill:not(.__touch){right:10px;bottom:10px;padding:6px 13px;font-size:12px}',
  ].join('\n');
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = '__cheatPanel';
  panel.classList.toggle('__touch', isTouch);
  const rows = [
    ['energy', '无限能源'], ['ult', '绝招常满'], ['god', '不死之身'],
    ['onehit', '一击必杀'], ['speed', '极速'], ['slow', '子弹时间'], ['freeze', '冻结对手'],
  ];
  panel.innerHTML =
    '<div id="__cheatHead"><b id="__cheatTitle">本地娱乐 · 外挂</b><button type="button" id="__cheatClose" aria-label="关闭外挂面板">×</button></div>' +
    '<div id="__cheatGrid">' +
    rows.map(([k, label]) => `<label class="__cheatRow"><input type="checkbox" data-c="${k}">${label}</label>`).join('') +
    '</div>' +
    '<button type="button" id="__cheatAll">全部开启</button>' +
    `<div id="__cheatTip">${isTouch ? '按住「外挂」悬浮按钮可拖动 · 点面板外收起' : '点击「外挂」或按 F4 开关 · 点面板外收起'}</div>`;
  document.body.appendChild(panel);
  panel.addEventListener('keydown', (e) => e.stopPropagation());
  panel.addEventListener('keyup', (e) => e.stopPropagation());

  const inputs = [...panel.querySelectorAll('input[data-c]')];
  const allBtn = document.getElementById('__cheatAll');
  const sync = () => {
    inputs.forEach((el) => { cheats[el.dataset.c] = el.checked; });
    allBtn.textContent = inputs.every((el) => el.checked) ? '全部关闭' : '全部开启';
  };
  inputs.forEach((el) => (el.onchange = sync));
  allBtn.onclick = () => {
    const target = !inputs.every((el) => el.checked);
    inputs.forEach((el) => (el.checked = target));
    sync();
  };

  const pill = document.createElement('button');
  pill.id = '__cheatPill';
  pill.type = 'button';
  pill.textContent = '外挂';
  pill.classList.toggle('__touch', isTouch);
  document.body.appendChild(pill);
  if (isTouch) {
    pill.style.right = '8px';
    pill.style.top = (window.innerHeight > window.innerWidth ? 40 : 28) + '%';
  }
  const placePill = (x, y) => {
    const r = pill.getBoundingClientRect();
    const maxX = Math.max(4, window.innerWidth - r.width - 4);
    const maxY = Math.max(4, window.innerHeight - r.height - 4);
    pill.style.left = Math.min(Math.max(4, x), maxX) + 'px';
    pill.style.top = Math.min(Math.max(4, y), maxY) + 'px';
    pill.style.right = 'auto';
    pill.style.bottom = 'auto';
  };
  const keepPillInView = () => {
    if (pill.style.display === 'none') return;
    const r = pill.getBoundingClientRect();
    if (r.left < 4 || r.top < 4 || r.right > window.innerWidth - 4 || r.bottom > window.innerHeight - 4) placePill(r.left, r.top);
  };
  const scheduleKeep = () => {
    keepPillInView();
    requestAnimationFrame(keepPillInView);
    setTimeout(keepPillInView, 150);
  };
  window.addEventListener('resize', scheduleKeep);
  window.addEventListener('orientationchange', scheduleKeep);
  window.visualViewport?.addEventListener('resize', scheduleKeep);

  let panelOpen = false;
  const setPanel = (open) => {
    panelOpen = open;
    panel.style.display = open ? 'block' : 'none';
    pill.style.display = open ? 'none' : 'block';
    if (!open) keepPillInView();
  };
  document.getElementById('__cheatClose').onclick = () => setPanel(false);
  document.addEventListener('pointerdown', (e) => {
    if (panelOpen && !panel.contains(e.target) && e.target !== pill && !pill.contains(e.target)) setPanel(false);
  }, true);

  let drag = null;
  pill.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { pill.setPointerCapture(e.pointerId); } catch {}
    const r = pill.getBoundingClientRect();
    drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
  });
  pill.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 10) return;
    drag.moved = true;
    placePill(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  const endDrag = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const moved = drag.moved;
    drag = null;
    if (moved) keepPillInView();
    else setPanel(true);
  };
  pill.addEventListener('pointerup', endDrag);
  pill.addEventListener('pointercancel', () => { drag = null; });
  pill.addEventListener('click', (e) => e.preventDefault());

  setPanel(false);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F4') {
      e.preventDefault(); e.stopPropagation();
      setPanel(panel.style.display === 'none');
    }
  }, true);

  let pillCheck = 0;
  const origUpdate = update;
  update = function (dt) {
    origUpdate(cheats.slow ? dt * 0.35 : dt);
    if ((pillCheck += dt) > 0.5) { pillCheck = 0; keepPillInView(); }
    if (!live()) return;
    const me = cars[localSeat()] || A;
    const foe = opponentOf(me) || B;
    if (cheats.energy) me.cell = 100;
    if (cheats.ult) me.en = 100;
    if (cheats.god) { me.hp = 100; me.balance = 100; me.unsettled = 0; }
    if (cheats.onehit) foe.hp = Math.min(foe.hp, 1);
    if (cheats.freeze) { foe.think = 1e9; foe.delay = 1e9; foe.v.set(0, 0, 0); foe.drive = 0; foe.hold = 0; }
    if (cheats.speed) { const sp = me.v.length(); if (sp < 52) me.v.multiplyScalar(1 + 1.1 * dt); }
  };
  window.__cheatDebug = () => ({ state, mode, hpA: A.hp, cellA: A.cell, hpB: B.hp, live: live(), quality, dpr: DPR, shadowSize, fleetCount: fleets.flat().filter(Boolean).length, restDone });
  console.log('[外挂面板] 已加载：F4 显示/隐藏');
})();

// ===================== [本地娱乐] 副本模式：无尽试炼 =====================
(() => {
  const dungeon = {
    active: false, wave: 0, hp: 100, reward: 0, mutators: [], best: Number(localStorage.getItem('blade.dungeon.best') || 0),
  };
  window.__dungeon = dungeon;

  const MUTATORS = [
    { id: 'overdrive', name: '狂飙', apply: (dt) => { if (B.v.length() < 46) B.v.multiplyScalar(1 + 0.55 * dt); } },
    { id: 'ironwall', name: '铁壁', onBegin: () => { B.hp = Math.min(170, B.hp + 40); } },
    { id: 'famine', name: '贫瘠', apply: (dt) => { A.cell = Math.max(0, A.cell - 1.6 * dt); } },
    { id: 'headwind', name: '逆风', apply: (dt) => { A.en = Math.max(0, A.en - 2.2 * dt); } },
    { id: 'shadow', name: '疾影', level: 1 },
    { id: 'bullet', name: '时缓', slow: !0 },
    { id: 'heavy', name: '重压', apply: (dt) => { A.balance = Math.max(0, A.balance - 2.2 * dt); A.unsettled = Math.max(A.unsettled, 0.1); } },
    { id: 'bless', name: '回春', reward: 25 },
    { id: 'glass', name: '薄冰', onBegin: () => { A.hp = Math.min(A.hp, 70); } },
  ];
  const has = (id) => dungeon.mutators.some((m) => m.id === id);
  const isBoss = () => dungeon.active && dungeon.wave % 5 === 0;

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.id = '__dungeonHUD';
  hud.style.cssText = 'position:fixed;left:50%;top:max(15%,62px);transform:translateX(-50%);z-index:45;pointer-events:none;text-align:center;font:12px/1.5 "Microsoft YaHei",sans-serif;color:#ffe6bd;text-shadow:0 1px 4px #000;display:none;white-space:nowrap';
  document.body.appendChild(hud);
  function paintHUD(note = '') {
    if (!dungeon.active) { hud.style.display = 'none'; return; }
    hud.style.display = 'block';
    hud.innerHTML =
      `<b style="letter-spacing:.14em;color:#ffb84a">副本 · 第 ${dungeon.wave} 层${isBoss() ? ' · BOSS' : ''}</b>` +
      `<div style="color:#d9c9ff">${dungeon.mutators.map((m) => m.name).join(' · ')}</div>` +
      `<div style="font-size:10px;color:#9c8f85">最远 ${Math.max(dungeon.best, dungeon.wave)} 层${note ? ' · ' + note : ''}</div>`;
  }
  function pickMutators() {
    const count = Math.min(3, 1 + Math.floor((dungeon.wave - 1) / 3));
    const pool = MUTATORS.slice();
    dungeon.mutators = [];
    dungeon.reward = 0;
    for (let i = 0; i < count; i++) {
      const m = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      dungeon.mutators.push(m);
      if (m.reward) dungeon.reward += m.reward;
    }
    dungeon.reward += isBoss() ? 40 : 0;
  }
  function startDungeon() {
    if (dungeon.active) return;
    (dungeon.active = true), (dungeon.wave = 1), (dungeon.hp = 100);
    pending = false; scoreWait = 0;
    pickMutators();
    if (state === 'home') modePick('dungeon');
    begin();
    paintHUD();
  }
  function endDungeon() {
    if (!dungeon.active) return;
    dungeon.active = false; pending = false; scoreWait = 0;
    dungeon.best = Math.max(dungeon.best, dungeon.wave);
    try { localStorage.setItem('blade.dungeon.best', String(dungeon.best)); } catch {}
    paintHUD();
    say(`副本结束 · 到达第 ${dungeon.wave} 层`, 2.2);
  }

  // ---------- 流程挂钩 ----------
  let pending = false, scoreWait = 0;

  const origBegin = begin;
  begin = function (...args) {
    if (dungeon.active) config.level = isBoss() ? 2 : Math.min(2, Math.floor((dungeon.wave - 1) / 2) + (has('shadow') ? 1 : 0));
    origBegin(...args);
    if (!dungeon.active) return;
    A.hp = Math.min(100, dungeon.hp);
    A.cell = 100;
    A.en = 25;
    A.balance = 100;
    for (const m of dungeon.mutators) m.onBegin && m.onBegin();
    if (isBoss()) B.hp = 170;
    paintHUD();
  };

  const origSettle = settle;
  settle = function (winner, label) {
    if (finish) return origSettle(winner, label);
    origSettle(winner, label);
    if (!dungeon.active || demo) return;
    if (winner !== localSeat()) { pending = false; endDungeon(); return; }
    pending = true;
    scoreWait = 0;
    paintHUD('已通过 · 即将进入下一层');
  };

  const origProgress = progressMatch;
  progressMatch = function () {
    if (dungeon.active && pending && state === 'score') {
      pending = false;
      dungeon.wave++;
      dungeon.hp = Math.min(100, A.hp + 18 + dungeon.reward);
      pickMutators();
      begin(false, 0, true);
      return;
    }
    origProgress();
  };

  const origHome = home;
  home = function () {
    if (dungeon.active) endDungeon();
    return origHome();
  };

  const origUpdate = update;
  update = function (dt) {
    origUpdate(has('bullet') && live() ? dt * 0.55 : dt);
    if (pending && state === 'score') {
      scoreWait += dt;
      if (scoreWait > 2.5) { scoreWait = 0; progressMatch(); }
    } else scoreWait = 0;
    if (!dungeon.active || !live()) return;
    for (const m of dungeon.mutators) m.apply && m.apply(dt);
  };

  // ---------- 首页「副本」模式入口 ----------
  const startBtn = document.getElementById('start');
  const mainStart = startBtn?.onclick;
  if (startBtn) startBtn.onclick = () => (mode === 'dungeon' ? startDungeon() : mainStart?.());

  for (const [id, action] of [
    ['restart', () => (mode === 'dungeon' && !dungeon.active ? startDungeon() : progressMatch())],
    ['quit', () => home()],
    ['leave', () => home()],
  ]) {
    const el = document.getElementById(id);
    if (el) el.onclick = action;
  }

  // 测试用（本地娱乐版）
  window.__dungeonTest = { win: () => settle(0, '测试胜利'), lose: () => settle(1, '测试失败'), start: startDungeon, config, get pending() { return pending; }, get scoreWait() { return scoreWait; } };
  console.log('[副本模式] 已加载');
})();
