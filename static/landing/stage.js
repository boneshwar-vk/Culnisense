// The stage of a dish page: photographs with a depth map, bent into relief and moved through space with WebGL 2. No library.
// Each piece is one picture in a sheet (rgb + alpha) and the same place in a second sheet (depth). Stage.draw(list) paints them back to front.
const Stage = (() => {
  const N = 22;                                             // the relief of a piece is a net of N x N squares
  const VERT = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 g;
  uniform sampler2D depth;
  uniform vec4 cell;                                        // where the piece is in the sheet: x, y, w, h (0 to 1)
  uniform vec3 at, turn;                                    // place; turn round x, y, z
  uniform vec3 size;                                        // width, height, how deep the relief is
  uniform vec4 cam;                                         // distance of the eye, 1/tan(half angle), aspect, how far the picture is moved sideways
  uniform vec2 rise;                                        // how far the whole view is lifted, tilt of the eye
  out vec2 uv; out vec2 own; out vec3 world;
  mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);}
  mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s, 0.,1.,0., s,0.,c);}
  mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0., -s,c,0., 0.,0.,1.);}
  void main(){
    uv=cell.xy+g*cell.zw; own=g-.5;
    float d=textureLod(depth,uv,1.).r-.5;
    vec3 p=vec3((g.x-.5)*size.x,(.5-g.y)*size.y,d*size.z);
    p=rz(turn.z)*ry(turn.y)*rx(turn.x)*p+at;
    world=p;
    p.y+=rise.x; p=rx(rise.y)*p;
    float z=cam.x-p.z;
    gl_Position=vec4(p.x*cam.y/cam.z+cam.w*z,p.y*cam.y,(z-6.)*.02*z,z);
  }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 uv; in vec3 world;
  uniform sampler2D sheet;
  uniform vec4 look;                                        // alpha, blur, shade, how much sauce still clings to it
  uniform vec4 edge;                                        // the sauce line: height, softness, on or off, time
  uniform vec3 ground;
  uniform vec4 cell;
  uniform vec4 tone;                                        // the colour of the sauce, and how wet it leaves the steel
  uniform vec4 bowl;                                        // the food in it, seen from above: its middle and half its width and height, as parts of the picture
  uniform vec2 level;                                       // food going down in the bowl: how much of it is left, on or off
  in vec2 own;
  out vec4 o;
  void main(){
    vec4 c=texture(sheet,uv,look.y);
    if(look.y>.6){ float r=exp2(look.y)*.00035; c=(c*2.+texture(sheet,uv+vec2(r,r),look.y)+texture(sheet,uv+vec2(-r,r),look.y)+texture(sheet,uv+vec2(r,-r),look.y)+texture(sheet,uv-vec2(r,r),look.y))/6.; }
    if(level.y>.5){                                         // seen from above the food is an oval that sinks and shrinks; under it is the empty bowl
      vec2 mid=bowl.xy, oval=bowl.zw;
      vec2 now=mid+vec2(0.,(1.-level.x)*.085), q=(own-now)/oval; float sink=mix(.6,1.,level.x);
      c=texture(sheet,cell.xy+(mid+(own-now)/sink+.5)*cell.zw,look.y);
      if(level.x>.995) c=texture(sheet,uv,look.y);
      float a=atan(q.y,q.x), rim=level.x*1.12*(1.+.022*sin(a*3.+1.)+.012*sin(a*7.)), far=length(q);
      float food=1.-smoothstep(rim-.09,rim+.02,far);
      c.rgb*=mix(1.,.62+.38*(1.-smoothstep(rim-.3,rim,far)),smoothstep(1.,.85,level.x));      // thinner and darker towards its edge
      // the steel it has left is still wet with it for a moment
      float wall=length((own-mid)/oval), film=tone.a*(1.-smoothstep(.0,.42,far-rim))*(1.-smoothstep(.9,1.,wall))*smoothstep(0.,.3,level.x)*smoothstep(1.,.93,level.x);
      c=c*food+vec4(tone.rgb*.74*film,film)*(1.-food);
    }
    float l=dot(c.rgb,vec3(.3,.6,.1));
    vec3 sauce=tone.rgb*(l*1.15+.05*c.a);          // rising out of the gravy: the sauce runs off from the top down
    float cling=look.w;
    if(edge.z>.5){
      float wave=sin(world.x*7.+edge.w*2.)*.02+sin(world.x*17.-edge.w)*.008, h=world.y-edge.x+wave;
      c*=smoothstep(0.,edge.y,h); sauce*=smoothstep(0.,edge.y,h);
      if(edge.z>.9) cling=max(cling,1.-smoothstep(0.,.14,h));   // into onions nothing is orange yet
    }
    c.rgb=mix(c.rgb,sauce,clamp(cling,0.,1.)*.92);
    c.rgb=mix(c.rgb,ground*c.a,look.z);                     // further away: closer to the colour of the page
    o=c*look.x;
  }`;
  let gl, prog, loc = {}, sheets = {}, count = 0, canvas, ratio = 1;

  function shader(kind, text) {
    const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function start(node) {
    canvas = node; gl = node.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    for (const n of ['depth', 'cell', 'at', 'turn', 'size', 'cam', 'rise', 'sheet', 'look', 'edge', 'ground', 'level', 'tone', 'bowl']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(loc.sheet, 0); gl.uniform1i(loc.depth, 1);
    const pts = [], idx = [];
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) pts.push(x / N, y / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    count = idx.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  function texture(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    return t;
  }
  const picture = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
  async function load(name, src) {                          // the colour sheet and its depth sheet
    const [a, b] = await Promise.all([picture(src + '.webp'), picture(src + '-depth.webp')]);
    sheets[name] = { w: a.naturalWidth, h: a.naturalHeight, colour: texture(a), depth: texture(b) };
  }
  function fit() {
    ratio = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 2 : 1.6);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    return w / h;
  }
  // list: [{sheet, cell:[x,y,w,h] in pixels, at:[x,y,z], turn, w, deep, alpha, blur, shade, cling, line}]; view: {dist, lens, shift, rise, tilt, ground, tone, time}
  function draw(list, view) {
    const aspect = fit(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(loc.cam, view.dist, view.lens, aspect, view.shift || 0); gl.uniform2f(loc.rise, view.rise || 0, view.tilt || 0); gl.uniform3fv(loc.ground, view.ground); gl.uniform4fv(loc.tone, view.tone); gl.uniform4fv(loc.bowl, view.bowl);
    let bound = '';
    for (const p of list.filter(p => p.alpha > .004).sort((a, b) => a.at[2] + (a.over || 0) - b.at[2] - (b.over || 0))) {
      const s = sheets[p.sheet]; if (!s) continue;
      if (bound !== p.sheet) { bound = p.sheet; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.depth); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.colour); }
      const [x, y, w, h] = p.cell;
      gl.uniform4f(loc.cell, x / s.w, y / s.h, w / s.w, h / s.h);
      gl.uniform3f(loc.at, ...p.at); gl.uniform3f(loc.turn, ...(p.turn || [0, 0, 0])); gl.uniform3f(loc.size, p.w, p.w * h / w, p.deep ?? p.w * .3);
      gl.uniform2f(loc.level, p.level ?? 1, p.level === undefined ? 0 : 1);
      gl.uniform4f(loc.look, p.alpha, p.blur || 0, p.shade || 0, p.cling || 0);
      gl.uniform4f(loc.edge, p.line ?? 0, .13, p.line === undefined ? 0 : p.dry ? .7 : 1, view.time || 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
  }
  // where a point of the stage is on the screen, in CSS pixels: the labels follow the pieces
  function screen([x, y, z], view) {
    const aspect = canvas.clientWidth / canvas.clientHeight; y += view.rise || 0;
    const c = Math.cos(view.tilt || 0), s = Math.sin(view.tilt || 0), Y = c * y - s * z, Z = s * y + c * z, d = view.dist - Z;
    return [((x * view.lens / aspect / d + (view.shift || 0)) + 1) / 2 * canvas.clientWidth, (1 - Y * view.lens / d) / 2 * canvas.clientHeight, view.lens / d * canvas.clientHeight / 2];
  }
  return { start, load, draw, screen, get lost() { return !gl || gl.isContextLost(); } };
})();
