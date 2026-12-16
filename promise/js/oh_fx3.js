// 3D の光と色調・濡れた床（oh_3d.js の続き）
// ・濡れた床：床の下に「さかさまのカメラ」を置き、小さな画面に一度描いて、それを床に映す（水たまりは強く、乾いたところは弱く）
// ・光と色調：一度ふつうの画面でなく「下書き」に描き、明るい光だけをぼかして重ねる（ブルーム）。
//   暗いところを少し青く、明るいところを少しあたたかく、色を少しだけ落ち着かせ、まわりを暗くする（ビネット）
// 比べたいとき：アドレスに ?fx=0 をつけると、映りこみと色調なし（前の見た目に近い）
'use strict';
function r3dFxInit() {
  const T = THREE, rd = R3D.rd;
  let off = false; try { off = new URLSearchParams(location.search).get('fx') === '0'; } catch (e) { }
  R3D.fx = { refl: !off, post: !off };
  // ---- 映りこみ用 ----
  const rf = R3D.rf = {
    rt: new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }),
    cam: new T.PerspectiveCamera(), scale: 0.5, sky: new T.Color(0x5d6676),
    mirror: new T.Matrix4().makeScale(1, -1, 1),   // 床（高さ 0）でうら返す
    flip: new T.Matrix4().makeScale(-1, 1, 1),     // 画面の左右も反転して、面の表と裏がおかしくならないように
    bias: new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
  };
  rf.cam.matrixAutoUpdate = false; rf.cam.matrixWorldAutoUpdate = false;
  // ---- 下書きとブルーム用 ----
  const hdr = rd.extensions.has('EXT_color_buffer_float') || rd.extensions.has('EXT_color_buffer_half_float');
  const ty = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const P = R3D.post = {
    main: new T.WebGLRenderTarget(1, 1, { type: ty, samples: 4 }),
    a: new T.WebGLRenderTarget(1, 1, { type: ty }), b: new T.WebGLRenderTarget(1, 1, { type: ty }),
    cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: new T.Scene(), w: 0, h: 0,
  };
  if (!hdr) R3D.fx.post = false;   // 明るさの幅を持てない端末では、にじみは使わない
  P.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); P.quad.frustumCulled = false; P.scene.add(P.quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const sh = (u, fs, tone) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: !!tone });
  // 明るいところだけ取り出す（光る線・刃・赤い目・水たまりに映った光）
  P.bright = sh({ t: { value: null }, px: { value: new T.Vector2() } }, `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    vec3 f(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.25, 2.6, l); }
    void main(){ gl_FragColor = vec4((f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * 0.25, 1.0); }`);
  P.blur = sh({ t: { value: null }, d: { value: new T.Vector2() } }, `
    uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(t, vUv).rgb * 0.227;
      c += (texture2D(t, vUv + d * 1.38).rgb + texture2D(t, vUv - d * 1.38).rgb) * 0.316;
      c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * 0.070;
      gl_FragColor = vec4(c, 1.0);
    }`);
  // 仕上げ：にじみを足し、色調を整え、まわりを暗くしてから、ふつうの画面の色に直す
  P.final = sh({ t: { value: null }, bl: { value: null } }, `
    uniform sampler2D t; uniform sampler2D bl; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(t, vUv).rgb + texture2D(bl, vUv).rgb * 0.6;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 0.9);                                                      // 色を少しだけ落ち着かせる
      c *= mix(vec3(0.92, 0.97, 1.07), vec3(1.03, 1.0, 0.96), smoothstep(0.04, 0.7, l)); // 暗部は青く、明部は少しあたたかく
      float v = distance(vUv * vec2(1.0, 1.25), vec2(0.5, 0.42 * 1.25));
      c *= 1.0 - smoothstep(0.32, 1.0, v) * 0.38;                                    // ビネット（レオのまわりは明るいまま）
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, true);
}

// 床の材質に「濡れ」を足す。水たまりの形は、乾いたところに少しずつ点々と（いつも同じ形になるよう、乱数は固定）
function wetFloor(m) {
  const T = THREE, k = 0.25, W = ARENA.w * k, Hh = ARENA.h * k;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh);
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const blob = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.85})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {   // 水たまり：大小の丸をいくつか重ねて、いびつな形に
    const x = rnd() * W, y = rnd() * Hh, R = (14 + rnd() * 30) * k * 4;
    for (let j = 0; j < 6; j++) blob(x + (rnd() - 0.5) * R * 1.6, y + (rnd() - 0.5) * R * 0.9, R * (0.35 + rnd() * 0.5), 0.32);
  }
  for (let i = 0; i < 140; i++) blob(rnd() * W, rnd() * Hh, (2 + rnd() * 6) * k * 4, 0.18);   // 小さな濡れ跡
  const wt = new T.CanvasTexture(c); wt.colorSpace = T.NoColorSpace;
  const U = R3D.wetU = {
    tRefl: { value: R3D.rf ? R3D.rf.rt.texture : null }, rTexMat: { value: new T.Matrix4() }, tWet: { value: wt },
    rOn: { value: 1 }, rPx: { value: new T.Vector2(1 / 256, 1 / 256) }, uT: { value: 0 }, aSize: { value: new T.Vector2(ARENA.w, ARENA.h) },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 rTexMat; varying vec4 vRUv; varying vec2 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rwp = modelMatrix * vec4(transformed, 1.0); vRUv = rTexMat * rwp; vWp = rwp.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform sampler2D tWet; uniform float rOn; uniform vec2 rPx; uniform float uT; uniform vec2 aSize; varying vec4 vRUv; varying vec2 vWp; float wet;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat wm = texture2D(tWet, vWp / aSize).r; wet = max(smoothstep(0.34, 0.42, wm), smoothstep(0.04, 0.34, wm) * 0.3);   // 水たまりはふちをはっきり、まわりはしっとり\ndiffuseColor.rgb *= mix(1.0, 0.64, wet);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.06, wet);')
      .replace('#include <opaque_fragment>', `
        if (rOn > 0.5) {
          vec2 ruv = vRUv.xy / vRUv.w;
          ruv += vec2(sin(vWp.y * 0.11 + uT * 1.3), cos(vWp.x * 0.09 + uT * 1.1)) * 0.0016 * wet;   // ゆれる水面
          vec2 o = rPx * mix(3.0, 0.8, wet);                                                          // 乾いたところはぼんやり
          vec3 rc = texture2D(tRefl, ruv).rgb * 0.4 + (texture2D(tRefl, ruv + vec2(o.x, 0.0)).rgb + texture2D(tRefl, ruv - vec2(o.x, 0.0)).rgb
                  + texture2D(tRefl, ruv + vec2(0.0, o.y)).rgb + texture2D(tRefl, ruv - vec2(0.0, o.y)).rgb) * 0.15;
          float rk = mix(0.09, 0.62, wet);
          outgoingLight = outgoingLight * (1.0 - rk * 0.55) + rc * rk;
        }
        #include <opaque_fragment>`);
  };
}

const _fxv = () => R3D._fxv || (R3D._fxv = new THREE.Vector2());
// 毎フレームの描画：映りこみ → 本番（下書きへ）→ にじみ → 仕上げ
function r3dDraw() {
  const { rd, sc, cam, fx, rf, post: P } = R3D, U = R3D.wetU;
  const sz = rd.getDrawingBufferSize(_fxv()), w = sz.x, h = sz.y;
  U.uT.value = H.t;
  if (fx.refl) {
    const rw = Math.max(2, Math.round(w * rf.scale)), rh = Math.max(2, Math.round(h * rf.scale));
    if (rf.rt.width !== rw || rf.rt.height !== rh) { rf.rt.setSize(rw, rh); U.rPx.value.set(1 / rw, 1 / rh); }
    rf.cam.projectionMatrix.copy(cam.projectionMatrix).premultiply(rf.flip); rf.cam.projectionMatrixInverse.copy(rf.cam.projectionMatrix).invert();
    rf.cam.matrixWorld.copy(rf.mirror).multiply(cam.matrixWorld); rf.cam.matrixWorldInverse.copy(rf.cam.matrixWorld).invert();
    U.rTexMat.value.copy(rf.bias).multiply(rf.cam.projectionMatrix).multiply(rf.cam.matrixWorldInverse);
    R3D.floor.visible = false; R3D.outer.visible = false;
    const au = rd.shadowMap.autoUpdate; rd.shadowMap.autoUpdate = false;   // 影は本番で作ったものを使いまわす
    // 床に映る「空」は暗めの青灰色に（白い空が映ると、水たまりが見えなくなるため）。近くのものや光る線がくっきり映る
    const bg = sc.background, fc = sc.fog.color.getHex(); sc.background = rf.sky; sc.fog.color.copy(rf.sky);
    rd.setRenderTarget(rf.rt); rd.render(sc, rf.cam);
    sc.background = bg; sc.fog.color.setHex(fc);
    rd.shadowMap.autoUpdate = au; R3D.floor.visible = true; R3D.outer.visible = true;
  }
  U.rOn.value = fx.refl ? 1 : 0;
  if (!fx.post) { rd.setRenderTarget(null); rd.render(sc, cam); return; }
  if (P.w !== w || P.h !== h) {
    P.w = w; P.h = h; P.main.setSize(w, h);
    const qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2); P.a.setSize(qw, qh); P.b.setSize(qw, qh);
    P.bright.uniforms.px.value.set(1 / w, 1 / h); P.qx = 1 / qw; P.qy = 1 / qh;
  }
  rd.setRenderTarget(P.main); rd.render(sc, cam);
  const pass = (m, out) => { P.quad.material = m; rd.setRenderTarget(out); rd.render(P.scene, P.cam); };
  P.bright.uniforms.t.value = P.main.texture; pass(P.bright, P.a);
  P.blur.uniforms.t.value = P.a.texture; P.blur.uniforms.d.value.set(P.qx, 0); pass(P.blur, P.b);
  P.blur.uniforms.t.value = P.b.texture; P.blur.uniforms.d.value.set(0, P.qy); pass(P.blur, P.a);
  P.final.uniforms.t.value = P.main.texture; P.final.uniforms.bl.value = P.a.texture; pass(P.final, null);
}
