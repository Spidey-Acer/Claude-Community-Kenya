/**
 * Living dunes for the auth panel (round 11). A small WebGL1 fragment shader written for this site:
 * layered value-noise ridges in Claude clay, rust, cream and ink, a sun that follows the pointer,
 * brightness that rises while typing, a darker turbulent shift on error, and a warm flare on success.
 * No three.js, no template code. The caller owns the loop so it can pause off screen.
 */

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uSun;      // 0..1, panel space, y up
uniform float uEnergy;  // typing, 0..1
uniform float uStorm;   // error, 0..1
uniform float uFlare;   // success, 0..1
uniform float uNight;   // dark theme, 0..1

float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}

const vec3 CREAM=vec3(.984,.969,.941);
const vec3 CLAY=vec3(.851,.467,.341);
const vec3 RUST=vec3(.659,.306,.176);
const vec3 DEEP=vec3(.42,.19,.11);
const vec3 INK=vec3(.137,.125,.106);

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 q=vec2(uv.x*asp,uv.y);
  float t=uTime*(.035+.05*uStorm);

  // sky: rust at the top for legible cream type, clay towards the horizon
  vec3 sky=mix(CLAY,RUST,smoothstep(.3,.95,uv.y)*.92);
  vec2 sun=vec2(uSun.x*asp,uSun.y);
  float d=length(q-sun);
  float glow=exp(-d*3.2)*(.55+.45*uEnergy)+exp(-d*12.)*.35;
  sky=mix(sky,CREAM,clamp(glow*(.42+.25*uEnergy+.6*uFlare),0.,.85));
  // storm: churned, darker sky
  float churn=fbm(q*3.+vec2(t*6.,-t*4.));
  sky=mix(sky,mix(DEEP,INK,.35),uStorm*(.45+.35*churn));

  vec3 col=sky;
  // four dune layers, back to front
  for(int i=0;i<4;i++){
    float fi=float(i);
    float base=.56-fi*.12;
    float amp=.07+fi*.025+uStorm*.05;
    float x=q.x*(1.1+fi*.45)+fi*7.3;
    float warp=fbm(vec2(x*.6,fi*3.1+t*.6))*(1.+uStorm*2.);
    float ridge=base+amp*(fbm(vec2(x+t*(.6+fi*.35)+warp,fi*5.7))-.5)*2.;
    float m=smoothstep(ridge+.0025,ridge-.0025,uv.y);
    // lit side faces the sun
    float slope=fbm(vec2(x+t*(.6+fi*.35)+warp+.02,fi*5.7))-fbm(vec2(x+t*(.6+fi*.35)+warp-.02,fi*5.7));
    float lit=clamp(.5+slope*6.*sign(sun.x-q.x),0.,1.);
    vec3 layer=mix(CLAY,DEEP,fi/3.);
    layer=mix(layer,mix(layer,CREAM,.42),lit*(1.-fi*.18)*(.55+.45*uEnergy));
    float rim=smoothstep(.018,0.,abs(uv.y-ridge))*(1.-fi*.2);
    layer+=rim*.15*(1.+uEnergy+uFlare*2.)*vec3(1.,.85,.7);
    layer*=1.-.25*(ridge-uv.y)/max(ridge,.01)*(fi/3.);
    layer=mix(layer,INK,uStorm*.25*(1.-fi*.15));
    col=mix(col,layer,m);
  }
  // success flare: warm bloom and soft rays from the sun
  float ang=atan(q.y-sun.y,q.x-sun.x);
  float rays=pow(max(0.,sin(ang*9.+uTime*.4)),6.)*exp(-d*1.6);
  col+=uFlare*(vec3(1.,.82,.6)*exp(-d*2.2)*.55+rays*.22);
  col+=uEnergy*.03;
  // night theme: a touch deeper, never black
  col=mix(col,col*.82,uNight*.6);
  // film grain so gradients do not band
  col+=(h21(gl_FragCoord.xy+fract(uTime))-.5)*.025;
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;

export interface DuneUniforms { sunX: number; sunY: number; energy: number; storm: number; flare: number; night: number }

export interface DuneField { render: (time: number, u: DuneUniforms) => void; resize: () => void; destroy: () => void }

export function createDuneField(canvas: HTMLCanvasElement, maxDpr = 1.5): DuneField | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power", preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = U("uRes"), uTime = U("uTime"), uSun = U("uSun"), uEnergy = U("uEnergy"), uStorm = U("uStorm"), uFlare = U("uFlare"), uNight = U("uNight");

  const resize = () => {
    // Capped pixel ratio, rendered a little under native: the scene is soft, so nobody sees it.
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * 0.75;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };
  resize();
  return {
    resize,
    render(time, u) {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform2f(uSun, u.sunX, u.sunY);
      gl.uniform1f(uEnergy, u.energy);
      gl.uniform1f(uStorm, u.storm);
      gl.uniform1f(uFlare, u.flare);
      gl.uniform1f(uNight, u.night);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() { gl.deleteProgram(prog); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteBuffer(buf); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
