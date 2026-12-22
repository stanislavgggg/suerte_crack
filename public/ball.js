// 3D-мяч: один квадрат и фрагментный шейдер, без библиотек и текстур.
// createBall(canvas) -> {draw(angle, tilt)} или null, если WebGL недоступен.
window.createBall = canvas => {
  const gl = canvas.getContext("webgl", {alpha:true, premultipliedAlpha:true, antialias:false, preserveDrawingBuffer:true});
  if (!gl) return null;
  const vs = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
  const fs = `
precision highp float;
varying vec2 v; uniform mat3 R; uniform float px;
const float G=1.618034;
// Усечённый икосаэдр: x = расстояние до шва, y = 1 для пятиугольника
vec2 panel(vec3 d){
  vec3 a=abs(d);
  float p=max(max(a.y+G*a.z,a.z+G*a.x),a.x+G*a.y)/1.902113/2.3274;
  float h1=-9.,h2=-9.,s; const float k=1./1.7320508/2.2673;
  s=(a.x+a.y+a.z)*k; h1=s;
  vec3 q=vec3(a.x/G+G*a.z,a.y/G+G*a.x,a.z/G+G*a.y)*k;
  vec3 m=vec3(-a.x/G+G*a.z,-a.y/G+G*a.x,-a.z/G+G*a.y)*k;
  s=q.x; h2=max(h2,min(h1,s)); h1=max(h1,s);
  s=q.y; h2=max(h2,min(h1,s)); h1=max(h1,s);
  s=q.z; h2=max(h2,min(h1,s)); h1=max(h1,s);
  s=m.x; h2=max(h2,min(h1,s)); h1=max(h1,s);
  s=m.y; h2=max(h2,min(h1,s)); h1=max(h1,s);
  s=m.z; h2=max(h2,min(h1,s)); h1=max(h1,s);
  if(p>h1) return vec2((p-h1)*2.35,1.);
  return vec2((h1-max(h2,p))*2.35,(h2>p)?0.:.5);
}
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float height(vec3 d){
  float s=panel(d).x;
  return .030*smoothstep(0.,.050,s)+.022*smoothstep(0.,.34,s)+.0016*noise(d*46.);
}
float D(float nh,float a){float t=nh*nh*(a-1.)+1.;return a/(3.14159*t*t);}
vec3 light(vec3 n,vec3 e,vec3 l,vec3 c,vec3 alb,float r,float f0){
  l=normalize(l);float nl=max(dot(n,l),0.);vec3 h=normalize(l+e);
  float F=f0+(1.-f0)*pow(1.-max(dot(e,h),0.),5.);
  return c*nl*(alb/3.14159+D(max(dot(n,h),0.),r)*F*.25);
}
void main(){
  float r2=dot(v,v)*1.02; float rad=sqrt(r2);
  float cov=1.-smoothstep(1.-2.2*px,1.,rad); if(cov<=0.){gl_FragColor=vec4(0.);return;}
  vec3 N=vec3(v*1.01,sqrt(max(1.-r2,0.0004))), d=N*R;
  vec3 t1=normalize(cross(N,vec3(.0,1.,.02))),t2=cross(N,t1);
  float e=.006,h0=height(d);
  vec3 n=normalize(N-t1*(height(normalize(d+t1*R*e))-h0)/e-t2*(height(normalize(d+t2*R*e))-h0)/e);
  vec2 P=panel(d); float g=noise(d*9.);
  vec3 alb=mix(vec3(.020,.017,.020),vec3(.66,.006,.022),step(.75,P.y));
  if(P.y>.25&&P.y<.75) alb=mix(vec3(.80,.76,.76),alb,smoothstep(.026,.031,P.x));  // белая кромка
  float seam=smoothstep(0.,.020,P.x); alb*=mix(.04,1.,seam)*(.85+.3*g);
  vec3 E=vec3(0.,0.,1.),c=vec3(0.); float ro=.045+.05*g,f0=.05;
  // прожекторы дугой, как на стадионе
  for(int i=0;i<6;i++){float x=float(i)-2.5;
    c+=light(n,E,vec3(x*.42,1.05-.05*x*x,.62),vec3(1.,.95,.93)*1.55,alb,ro*.35,f0);}
  c+=light(n,E,vec3(-.5,.35,1.),vec3(1.,.90,.90)*1.5,alb,.16,.03);          // мягкий фронт
  c+=light(n,E,vec3(-1.,.10,-.62),vec3(1.,.05,.11)*6.,alb+.01,.035,.05);       // красный контур слева
  c+=light(n,E,vec3(1.,-.12,-.55),vec3(1.,.05,.11)*7.,alb+.01,.035,.05);      // и справа
  c+=light(n,E,vec3(0.,-1.,.12),vec3(.9,.04,.09)*1.5,alb,.12,.03);
  float fr=pow(1.-max(n.z,0.),5.); c+=fr*vec3(.50,.03,.06)*(.35+.65*abs(N.x))*seam;
  c*=.45+.55*smoothstep(0.,.05,P.x);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  gl_FragColor=vec4(c*cov,cov);
}`;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; }
    gl.attachShader(pr, o);
  }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, "R"), uP = gl.getUniformLocation(pr, "px");
  return {draw(y, x) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    const cy=Math.cos(y), sy=Math.sin(y), cx=Math.cos(x), sx=Math.sin(x), z=.38, cz=Math.cos(z), sz=Math.sin(z);
    // Rz * Rx * Ry, по столбцам
    const A=[[cy,0,sy],[sx*sy,cx,-sx*cy],[-cx*sy,sx,cx*cy]];
    const M=[[cz*A[0][0]-sz*A[1][0],cz*A[0][1]-sz*A[1][1],cz*A[0][2]-sz*A[1][2]],[sz*A[0][0]+cz*A[1][0],sz*A[0][1]+cz*A[1][1],sz*A[0][2]+cz*A[1][2]],A[2]];
    gl.uniformMatrix3fv(uR, false, [M[0][0],M[1][0],M[2][0],M[0][1],M[1][1],M[2][1],M[0][2],M[1][2],M[2][2]]);
    gl.uniform1f(uP, 2/canvas.width); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }};
};
