/* Blue smoke on every [data-smoke] block (> canvas.smoke__canvas): the sign-up / login panel
   and the home page's sign-up banner (data-smoke="banner": it rises only from the bottom).
   Drawn transparent, so it lies on the block's own background in either theme.
   After the reference's pixel smoke, drawn smooth on the GPU instead: fractal noise whose own
   coordinates are bent by more noise (domain warp), so it curls instead of scrolling; it rises
   from the bottom edge and thins out towards the top, with a bright rim where the plume crosses
   the middle. Runs only while the panel is on screen and the tab is visible; reduced motion
   gets one still frame. Without WebGL the panel keeps its CSS gradient. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-smoke]'), mount);

function mount(host) {
  var canvas = host.querySelector('.smoke__canvas');
  if (!canvas) return;
  var banner = host.getAttribute('data-smoke') === 'banner';
  var gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 res;uniform float t;uniform float cell;uniform float top;uniform float curve;',
    'vec3 perm(vec3 x){return mod(((x*34.)+1.)*x,289.);}',
    'float sn(vec2 v){const vec4 C=vec4(.211324865,.366025404,-.577350269,.024390244);',
    ' vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);',
    ' vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;',
    ' i=mod(i,289.);vec3 p=perm(perm(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));',
    ' vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;',
    ' vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;vec3 ox=floor(x+.5);vec3 a0=x-ox;',
    ' m*=1.79284291-.85373472*(a0*a0+h*h);',
    ' vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}',
    'float n(vec2 p){return sn(p)*.5+.5;}',
    'float fbm(vec2 p,float oct){float s=0.,w=.5,m=0.;',
    ' for(int i=0;i<4;i++){if(float(i)>=oct)break;s+=n(p)*w;m+=w;p=p*1.9+vec2(17.3,9.1);w*=.5;}return s/m;}',
    'void main(){',
    ' float y=(res.y-gl_FragCoord.y)/res.y;',                       /* 0 top, 1 bottom */
    ' vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/cell;',
    ' p.y+=t*.05;float turn=t*.03;',
    ' float wx=fbm(p*.7+vec2(turn,0.),2.)-.5;',
    ' float wy=fbm(p*.7+vec2(5.2,-turn),2.)-.5;',
    ' float raw=fbm(p+vec2(wx,wy)*2.4,3.);raw=clamp((raw-.5)*1.6+.5,0.,1.);',
    ' float plume=smoothstep(.2,.85,raw);',
    ' float rim=exp(-pow((raw-.5)/.09,2.))*.35;',
    ' float d=clamp((plume+rim)*mix(top,1.05,pow(y,curve)),0.,1.);',
    ' d=clamp((d-.26)/.74,0.,1.);',
    ' vec3 c=vec3(.03,.05,.22);',                                     /* deep cobalt */
    ' c=mix(c,vec3(.1,.17,.7),smoothstep(.35,.8,d));',              /* brand blue */
    ' c=mix(c,vec3(.3,.42,1.),smoothstep(.8,1.,d));',                /* light blue */
    ' c+=vec3(.2,.27,.55)*rim*smoothstep(.25,.7,d);',                  /* bright rim */
    ' float a=smoothstep(0.,.4,d);',
    ' gl_FragColor=vec4(c*a,a);',                                     /* premultiplied */
    '}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(prog, 'res');
  var uT = gl.getUniformLocation(prog, 't');
  var uCell = gl.getUniformLocation(prog, 'cell');
  gl.uniform1f(gl.getUniformLocation(prog, 'top'), banner ? 0. : .22);
  gl.uniform1f(gl.getUniformLocation(prog, 'curve'), banner ? 2.2 : 1.3);

  /* Full screen sharpness (up to 2x) so the edges stay smooth. */
  var SCALE = Math.min(window.devicePixelRatio || 1, 2), CELL_CSS = 300, FPS = 30, STILL_AT = 12;
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var seconds = STILL_AT, onScreen = true, raf = 0, last = 0;

  function layout() {
    var w = Math.max(1, Math.round(host.clientWidth * SCALE));
    var hgt = Math.max(1, Math.round(host.clientHeight * SCALE));
    if (canvas.width !== w || canvas.height !== hgt) {
      canvas.width = w; canvas.height = hgt;
      gl.viewport(0, 0, w, hgt);
    }
  }
  function draw() {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uT, seconds);
    gl.uniform1f(uCell, CELL_CSS * SCALE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function running() { return onScreen && !document.hidden && !reduce.matches; }
  function tick(now) {
    raf = 0;
    if (!running()) return;
    var dt = now - last;
    if (dt >= 1000 / FPS) {
      seconds += Math.min(dt, 2000 / FPS) / 1000;
      last = now;
      draw();
    }
    raf = requestAnimationFrame(tick);
  }
  function play() {
    if (raf || !running()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  layout(); draw();
  host.classList.add('has-smoke');
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); draw(); }).observe(host);
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; play(); }).observe(host);
  }
  document.addEventListener('visibilitychange', play);
  if (reduce.addEventListener) reduce.addEventListener('change', function () { seconds = STILL_AT; draw(); play(); });
  play();
}
})();
