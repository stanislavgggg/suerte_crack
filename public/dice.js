// Две прозрачные кости на WebGL, без библиотек.
// createDice(canvas) -> {draw(angle, tilt, face)}; face 0..1: первая кость выходит вперёд и закрывает кадр
window.createDice = canvas => {
  const gl = canvas.getContext("webgl", {alpha:true, premultipliedAlpha:true, antialias:false, preserveDrawingBuffer:true});
  if (!gl) return null;
  const vs = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
  const fs = `
precision highp float;
varying vec2 v; uniform mat3 A,B; uniform vec4 pa,pb; uniform float px;
// Пересечение луча со скруглённым кубом (Inigo Quilez)
float rbox(vec3 ro,vec3 rd,float s,float r){
  vec3 sz=vec3(s-r),m=1./rd,n=m*ro,k=abs(m)*(sz+r),t1=-n-k,t2=-n+k;
  float tN=max(max(t1.x,t1.y),t1.z),tF=min(min(t2.x,t2.y),t2.z);
  if(tN>tF||tF<0.)return -1.;
  float t=tN;vec3 p=ro+t*rd,sg=sign(p);ro*=sg;rd*=sg;p*=sg;p-=sz;p=max(p.xyz,p.yzx);
  if(min(min(p.x,p.y),p.z)<0.)return t;
  vec3 oc=ro-sz,dd=rd*rd,oo=oc*oc,od=oc*rd;float ra2=r*r;t=1e20;
  {float b=od.x+od.y+od.z,c=oo.x+oo.y+oo.z-ra2,h=b*b-c;if(h>0.)t=-b-sqrt(h);}
  {float a=dd.y+dd.z,b=od.y+od.z,c=oo.y+oo.z-ra2,h=b*b-a*c;if(h>0.){h=(-b-sqrt(h))/a;if(h>0.&&h<t&&abs(ro.x+rd.x*h)<sz.x)t=h;}}
  {float a=dd.z+dd.x,b=od.z+od.x,c=oo.z+oo.x-ra2,h=b*b-a*c;if(h>0.){h=(-b-sqrt(h))/a;if(h>0.&&h<t&&abs(ro.y+rd.y*h)<sz.y)t=h;}}
  {float a=dd.x+dd.y,b=od.x+od.y,c=oo.x+oo.y-ra2,h=b*b-a*c;if(h>0.){h=(-b-sqrt(h))/a;if(h>0.&&h<t&&abs(ro.z+rd.z*h)<sz.z)t=h;}}
  return t>1e19?-1.:t;
}
float seg(float x,float c,float w){return exp(-(x-c)*(x-c)/(w*w));}
// Неоновая улица вокруг: полосы света
vec3 env(vec3 d){
  float a=atan(d.x,d.z);
  vec3 c=mix(vec3(.02,.01,.07),vec3(.10,.03,.22),d.y*.5+.5);
  c+=vec3(.12,.30,1.)*2.6*seg(a,-1.35,.13)*smoothstep(-.5,.1,d.y);
  c+=vec3(1.,.12,.78)*2.4*seg(a,1.25,.15)*smoothstep(-.6,.1,d.y);
  c+=vec3(1.,.93,.95)*3.4*seg(a,-.45,.22)*seg(d.y,.62,.16);
  c+=vec3(1.,.9,.95)*2.2*seg(a,.75,.12)*seg(d.y,.45,.25);
  c+=vec3(1.,.20,.15)*1.8*seg(d.y,-.12,.05);
  c+=vec3(.1,.8,1.)*1.7*seg(abs(a),2.6,.2);
  return c;
}
// Точки: x = маска, yz = наклон лунки
vec3 pip(vec2 u,float n,float w){
  vec3 o=vec3(0.);float q=.52,r=.185;vec2 a=abs(u),c;float d;
  if(n==1.||n==3.||n==5.){d=length(u);if(d<r*1.12)o=vec3(1.-smoothstep(r*1.12-w,r*1.12,d),u/r);}
  if(n>=4.){c=u-sign(u)*q;d=length(c);if(d<r)o=vec3(1.-smoothstep(r-w,r,d),c/r);}
  if(n==2.||n==3.){float s=u.x*u.y>0.?1.:0.;if(s>0.){c=u-sign(u)*q;d=length(c);if(d<r)o=vec3(1.-smoothstep(r-w,r,d),c/r);}}
  if(n==6.){c=vec2(u.x-sign(u.x)*q,u.y);d=length(c);if(d<r)o=vec3(1.-smoothstep(r-w,r,d),c/r);}
  return o;
}
vec4 face(vec3 p,out vec3 fn){ // uv грани и её число
  vec3 a=abs(p);
  if(a.x>a.y&&a.x>a.z){fn=vec3(sign(p.x),0,0);return vec4(p.yz,p.x>0.?1.:6.,0.);}
  if(a.y>a.z){fn=vec3(0,sign(p.y),0);return vec4(p.xz,p.y>0.?2.:5.,1.);}
  fn=vec3(0,0,sign(p.z));return vec4(p.xy,p.z>0.?3.:4.,2.);
}
vec4 die(mat3 M,vec4 P,vec2 uv){
  vec3 ro=(vec3(uv,3.6)-vec3(P.xyz)),rd=normalize(vec3(uv*.16,-1.));ro.xy-=uv*.16*3.6;
  if(length(uv-P.xy)>P.w*1.95)return vec4(0.);
  vec3 o=ro*M/P.w,d=rd*M;float R=.235,t=rbox(o,d,1.,R);if(t<0.)return vec4(0.,0.,0.,0.);
  vec3 p=o+d*t,n=normalize(sign(p)*max(abs(p)-(1.-R),0.)+1e-5),fn;
  vec4 f=face(p,fn);float w=px*2.4/P.w;vec3 k=pip(f.xy,f.z,w);
  vec3 nn=n;if(k.x>0.){vec3 tg=f.w<.5?vec3(0,k.yz):f.w<1.5?vec3(k.y,0,k.z):vec3(k.yz,0);nn=normalize(n-tg*.75*k.x);}
  float c=max(dot(-d,nn),0.),F=.045+.955*pow(1.-c,5.);
  vec3 wr=M*reflect(d,nn),col=env(wr)*(F+.03)*1.35;
  // внутрь стекла: преломление, дальняя грань, её точки, поглощение
  vec3 q=refract(d,n,1./1.45),m=1./q,tt=max((vec3(.985)-p)*m,(-vec3(.985)-p)*m);float T=min(min(tt.x,tt.y),tt.z);
  vec3 e=p+q*T,gn;vec4 g=face(e,gn);float bk=pip(g.xy,g.z,w*2.).x;
  vec3 outd=refract(q,-gn,1.45);if(dot(outd,outd)<.01)outd=reflect(q,-gn);
  vec3 ab=exp(-T*vec3(.14,3.6,2.9));
  vec3 inn=env(M*outd)*.85*ab+vec3(.80,.0,.03)*(.20+.26*exp(-T*.7));
  float edge=smoothstep(.70,1.,max(max(min(abs(e.x),abs(e.y)),min(abs(e.y),abs(e.z))),min(abs(e.x),abs(e.z))));
  inn+=vec3(1.,.10,.14)*edge*.55*ab.x; inn=mix(inn,vec3(1.,.42,.46)*.75*ab.x,bk*.75);
  col+=inn*(1.-F);
  float bev=1.-smoothstep(.9,1.,max(max(abs(n.x),abs(n.y)),abs(n.z)));col+=vec3(1.,.16,.22)*bev*.16;
  vec3 wn=M*nn;float df=.55+.45*max(dot(wn,normalize(vec3(-.4,.7,.6))),0.);
  vec3 white=vec3(.98,.96,1.)*df+env(wr)*.10-.10*dot(k.yz,k.yz);
  col=mix(col,white,k.x);
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));
  return vec4(col,1.);
}
void main(){
  vec4 s=vec4(0.);
  for(int i=0;i<2;i++){                       // сглаживание краёв
    vec2 o=vec2(i==1?.5:0.,i==1?.5:0.)*px;vec4 c=die(A,pa,v+o);
    if(c.a<.5)c=die(B,pb,v+o);
    s+=c;
  }
  gl_FragColor=s*.5;
}`;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {console.warn(gl.getShaderInfoLog(o)); return null}
    gl.attachShader(pr, o);
  }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uA = U("A"), uB = U("B"), ua = U("pa"), ub = U("pb"), up = U("px");
  // Поворот Rz·Rx·Ry, по столбцам
  const rot = (y, x, z) => {
    const cy=Math.cos(y), sy=Math.sin(y), cx=Math.cos(x), sx=Math.sin(x), cz=Math.cos(z), sz=Math.sin(z);
    const r0=[cy,0,sy], r1=[sx*sy,cx,-sx*cy], r2=[-cx*sy,sx,cx*cy], R=[r0.map((q,i)=>cz*q-sz*r1[i]), r0.map((q,i)=>sz*q+cz*r1[i]), r2];
    return [R[0][0],R[1][0],R[2][0],R[0][1],R[1][1],R[2][1],R[0][2],R[1][2],R[2][2]];
  };
  const mix = (p, q, t) => p + (q - p)*t;
  return {draw(y, x, f = 0) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniformMatrix3fv(uA, false, rot(y, x + .25, .30)); gl.uniformMatrix3fv(uB, false, rot(-y*1.15 + 2.1, x*.8 + .75, -.42));
    gl.uniform4f(ua, mix(-.36, 0, f), mix(.13, 0, f), 0, mix(.365, .60, f)); gl.uniform4f(ub, mix(.42, .95, f), mix(-.24, -.8, f), -.4, mix(.315, .22, f));
    gl.uniform1f(up, 2/canvas.width); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }};
};
