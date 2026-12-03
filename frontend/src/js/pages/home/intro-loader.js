(function(){
 const loader=document.getElementById("loader"),viewer=document.getElementById("dragonMascot"),home=document.getElementById("dragonHome");
 if(!loader||!viewer||!home)return;
 let loaderFinished=false;
 /* KV core v2: floating crystals, ink-brush enso ring, energy portal + camera dolly. Pure canvas 2D. */
var KVCore=(function(){
 var PI=Math.PI,TAU=PI*2;
 function clamp(x,a,b){return x<a?a:x>b?b:x}
 function sm(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 function easeIO(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
 function easeO(t){return 1-Math.pow(1-t,3)}
 function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 /* ---- quaternions [x,y,z,w] ---- */
 function qmul(a,b){return[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
 function qaxis(ax,ay,az,ang){var n=Math.hypot(ax,ay,az)||1,s=Math.sin(ang/2)/n;return[ax*s,ay*s,az*s,Math.cos(ang/2)]}
 function qnorm(q){var n=Math.hypot(q[0],q[1],q[2],q[3])||1;return[q[0]/n,q[1]/n,q[2]/n,q[3]/n]}
 function qslerp(a,b,t){var d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=[-b[0],-b[1],-b[2],-b[3]];d=-d}
  if(d>.9995)return qnorm([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]);
  var th=Math.acos(d),s=Math.sin(th),w1=Math.sin((1-t)*th)/s,w2=Math.sin(t*th)/s;return[a[0]*w1+b[0]*w2,a[1]*w1+b[1]*w2,a[2]*w1+b[2]*w2,a[3]*w1+b[3]*w2]}
 function qmat(q,m){var x=q[0],y=q[1],z=q[2],w=q[3];m[0]=1-2*(y*y+z*z);m[1]=2*(x*y-z*w);m[2]=2*(x*z+y*w);m[3]=2*(x*y+z*w);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z-x*w);m[6]=2*(x*z-y*w);m[7]=2*(y*z+x*w);m[8]=1-2*(x*x+y*y)}
 function qfromto(v){ /* rotation taking +Z to unit v */
  var x=v[0],y=v[1],z=v[2];if(z<-.9999)return[1,0,0,0];var s=Math.sqrt(2*(1+z));return qnorm([-y/s,x/s,0,s/2])}
 /* ---- crystal template: 5-sided elongated bipyramid along local Z, length 1 ---- */
 var SIDES=5,V=[],FACES=[];
 (function(){V.push([0,0,.5]);V.push([0,0,-.5]);var r=.27,zu=.2,zl=-.22;
  for(var i=0;i<SIDES;i++){var a=i/SIDES*TAU;V.push([r*Math.cos(a),r*Math.sin(a),zu]);}
  for(var i=0;i<SIDES;i++){var a=i/SIDES*TAU+.12;V.push([r*Math.cos(a),r*Math.sin(a),zl]);}
  for(var i=0;i<SIDES;i++){var j=(i+1)%SIDES;FACES.push([0,2+i,2+j]);FACES.push([2+i,2+SIDES+i,2+SIDES+j,2+j]);FACES.push([1,2+SIDES+j,2+SIDES+i]);}
  FACES.forEach(function(f){var a=V[f[0]],b=V[f[1]],c=V[f[2]],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(n[0],n[1],n[2])||1;
   var cx=0,cy=0,cz=0;f.forEach(function(k){cx+=V[k][0];cy+=V[k][1];cz+=V[k][2]});if(n[0]*cx+n[1]*cy+n[2]*cz<0){n=[-n[0],-n[1],-n[2]]}f.n=[n[0]/l,n[1]/l,n[2]/l]})})();
 /* ---- palettes: dragon colours (mint jade, crimson, obsidian black) ---- */
 var PAL=[{d:[22,112,88],l:[196,255,230],glow:'rgba(120,235,185,',edge:'rgba(210,255,238,'},
          {d:[70,6,12],l:[255,96,96],glow:'rgba(255,70,70,',edge:'rgba(255,170,160,'},
          {d:[7,10,12],l:[86,112,120],glow:'rgba(110,200,170,',edge:'rgba(140,235,205,'}];
 var LIGHT=(function(){var l=[-.42,-.62,-.66],n=Math.hypot(l[0],l[1],l[2]);return[l[0]/n,l[1]/n,l[2]/n]})();
 var HALF=(function(){var h=[LIGHT[0],LIGHT[1],LIGHT[2]-1],n=Math.hypot(h[0],h[1],h[2]);return[h[0]/n,h[1]/n,h[2]/n]})();
 function glowSprite(cl){var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,PAL[cl].glow+'0.55)');gr.addColorStop(.35,PAL[cl].glow+'0.18)');gr.addColorStop(1,PAL[cl].glow+'0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return c}

 /* ---- build the field ---- */
 var FOC=700;
 function create(o){
  var rnd=mulberry(o.seed||11),W=o.W,H=o.H,S=Math.min(W,H),N=o.N||300;
  var self={W:W,H:H,crystals:[],sprites:[glowSprite(0),glowSprite(1),glowSprite(2)],mat:new Array(9),ringR:o.ringR,ringCx:W/2,ringCy:H*(o.ringCy||.5),dpr:1};
  for(var i=0;i<N;i++){
   var q=rnd(),cr={cls:q<.37?0:q<.56?1:2};
   var ang=rnd()*TAU,hole=self.ringR*1.12,rad=hole+Math.pow(rnd(),.7)*(Math.max(W,H)*.62),k0=.55+rnd()*1.45;
   cr.fX=Math.cos(ang)*rad*k0*.9;cr.fY=Math.sin(ang)*rad*k0*.8;cr.fK=k0;
   cr.fS=(S*.03+rnd()*S*.05)*(rnd()<.07?1.6:1);
   cr.bob=[rnd()*TAU,rnd()*TAU,rnd()*TAU];cr.bw=[.4+rnd()*.5,.3+rnd()*.5,.2+rnd()*.4];cr.amp=6+rnd()*16;
   cr.q0=qnorm([rnd()-.5,rnd()-.5,rnd()-.5,rnd()-.5]);cr.ax=[rnd()-.5,rnd()-.5,rnd()-.5];cr.w=(.25+rnd()*.7)*(rnd()<.5?-1:1);
   self.crystals.push(cr)}
  var tmp={};
  self.floatPose=function(c,t,px,py,out){
   var a=.035*t/c.fK,ca=Math.cos(a),sa=Math.sin(a),X=c.fX*ca-c.fY*sa,Y=c.fX*sa+c.fY*ca;
   X+=Math.sin(t*c.bw[0]+c.bob[0])*c.amp+px*38/c.fK;Y+=Math.sin(t*c.bw[1]+c.bob[1])*c.amp+py*28/c.fK;
   out.X=X;out.Y=Y;out.K=c.fK+Math.sin(t*c.bw[2]+c.bob[2])*.06;out.S=c.fS;
   out.q=qmul(c.q0,qaxis(c.ax[0],c.ax[1],c.ax[2],t*c.w));return out};
  var M=self.mat,pv=[];for(var i=0;i<2+2*SIDES;i++)pv.push([0,0]);
  function drawCrystal(g,c,X,Y,K,S,q,cxc,cyc,boost,alpha){
   var sc=1/K,size=S*sc;if(size<2||alpha<.01)return;
   var sx=cxc+X*sc,sy=cyc+Y*sc;if(sx<-120||sy<-120||sx>W+120||sy>H+120)return;
   var P=PAL[c.cls];
   g.globalCompositeOperation='lighter';g.globalAlpha=alpha*(.34+.3*boost)*(c.cls===2?.4:1);var gs=size*2.2;g.drawImage(self.sprites[c.cls],sx-gs/2,sy-gs/2,gs,gs);
   g.globalCompositeOperation='source-over';g.globalAlpha=alpha;
   qmat(q,M);
   for(var i=0;i<V.length;i++){var v=V[i],x=(M[0]*v[0]+M[1]*v[1]+M[2]*v[2])*S,y=(M[3]*v[0]+M[4]*v[1]+M[5]*v[2])*S,z=(M[6]*v[0]+M[7]*v[1]+M[8]*v[2])*S;
    var k=K+z/FOC,s2=1/(k>.1?k:.1);pv[i][0]=cxc+(X+x)*s2;pv[i][1]=cyc+(Y+y)*s2}
   var edge=size>7;
   for(var fI=0;fI<FACES.length;fI++){var f=FACES[fI],n=f.n,nx=M[0]*n[0]+M[1]*n[1]+M[2]*n[2],ny=M[3]*n[0]+M[4]*n[1]+M[5]*n[2],nz=M[6]*n[0]+M[7]*n[1]+M[8]*n[2];
    if(nz>=-.02)continue;
    var df=Math.max(nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2],0),sp=Math.pow(Math.max(nx*HALF[0]+ny*HALF[1]+nz*HALF[2],0),22),
        sh=clamp(.10+df*.95+boost*.16,0,1),r=P.d[0]+(P.l[0]-P.d[0])*sh,gg=P.d[1]+(P.l[1]-P.d[1])*sh,b=P.d[2]+(P.l[2]-P.d[2])*sh;
    var s3=clamp(sp*(c.cls===2?.9:.75)*(1+boost),0,1);r+=(255-r)*s3;gg+=(255-gg)*s3;b+=(255-b)*s3;
    g.fillStyle='rgb('+(r|0)+','+(gg|0)+','+(b|0)+')';g.beginPath();g.moveTo(pv[f[0]][0],pv[f[0]][1]);for(var j=1;j<f.length;j++)g.lineTo(pv[f[j]][0],pv[f[j]][1]);g.closePath();g.fill();
    if(edge){g.strokeStyle=P.edge+(.30+.35*df)+')';g.lineWidth=size>20?1:.7;g.stroke()}}}
  /* ---- ink-brush enso ring (radius Rr, stroke scale ks) ---- */
  var br=mulberry(99),NB=7,JIT=[],GAP=[];for(var j=0;j<NB;j++){JIT.push([]);GAP.push([]);for(var a=0;a<260;a++){JIT[j].push((br()-.5));GAP[j].push(br())}}
  function drawRing(g,prog,t,alpha,Rr,ks,pu){
   var cx=self.ringCx,cy=self.ringCy,R=Rr,sw=TAU*.978,a0=-PI/2-.05;
   g.save();g.globalAlpha=alpha;g.lineCap='round';
   if(pu<.02){g.strokeStyle='rgba(180,240,215,.10)';g.lineWidth=1.2;g.beginPath();g.arc(cx,cy,R,0,TAU);g.stroke();
    g.setLineDash([1.5,R*TAU/120-1.5]);g.strokeStyle='rgba(180,240,215,.22)';g.lineWidth=5;g.beginPath();g.arc(cx,cy,R*1.09,0,TAU);g.stroke();g.setLineDash([])}
   var A=Math.min(1,prog)*sw;if(A>.004){
    var Wb=Math.max(5,self.ringR*.07)*ks,steps=Math.ceil(A/(TAU/240));
    g.globalCompositeOperation='lighter';g.strokeStyle='rgba(120,235,185,'+(.10+.16*pu)+')';g.lineWidth=Wb*(2.6+5*pu);g.beginPath();g.arc(cx,cy,R,a0,a0+A);g.stroke();g.globalCompositeOperation='source-over';
    for(var j=0;j<NB;j++){
     var off=(j/(NB-1)-.5);
     for(var s0=0;s0<steps;s0+=2){
      var s1=Math.min(steps,s0+2),fr=(s0+1)/Math.max(steps,1),taper=Math.min(1,.3+fr*18)*(1-.42*sm(.72,1,fr)*(1-pu)),
          wj=Wb*(.30+.22*Math.abs(GAP[j][s0%260]-.5)*2)*taper,rj=R+off*Wb*taper*1.45+JIT[j][s0%260]*Wb*.12;
      var dry=(.02+.62*sm(.80,1,fr)+(j===0||j===NB-1?.10:0))*(1-pu);
      if(GAP[j][(s0*7+j*13)%260]<dry)continue;
      g.strokeStyle=j%3===0?'rgba(150,240,205,.95)':'rgba(240,255,249,.96)';g.lineWidth=Math.max(.9,wj);
      g.beginPath();g.arc(cx,cy,rj,a0+s0*TAU/240,a0+(s1+.6)*TAU/240);g.stroke()}}
    if(pu<.98){var ha=a0+A,hx=cx+Math.cos(ha)*R,hy=cy+Math.sin(ha)*R,fl=1+.18*Math.sin(t*9),hw=Wb*(1-pu);
     g.globalCompositeOperation='lighter';var gr=g.createRadialGradient(hx,hy,0,hx,hy,hw*3.6*fl+1);gr.addColorStop(0,'rgba(255,120,110,.85)');gr.addColorStop(.3,'rgba(255,70,70,.35)');gr.addColorStop(1,'rgba(255,60,60,0)');g.globalAlpha=alpha*(1-pu);g.fillStyle=gr;g.fillRect(hx-hw*4,hy-hw*4,hw*8,hw*8);
     g.strokeStyle='rgba(255,235,225,.8)';g.lineWidth=1.4;g.beginPath();g.moveTo(hx-hw*1.8*fl,hy);g.lineTo(hx+hw*1.8*fl,hy);g.moveTo(hx,hy-hw*1.8*fl);g.lineTo(hx,hy+hw*1.8*fl);g.stroke();g.globalCompositeOperation='source-over'}}
   g.restore()}
  /* ---- energy portal inside / around the ring ---- */
  var pr=mulberry(5),ARCS=[];for(var i=0;i<16;i++)ARCS.push({f:.14+pr()*.84,a:pr()*TAU,L:.5+pr()*1.6,w:(1+pr()*2.2)*(pr()<.5?-1:1),lw:1+pr()*2.2,tint:pr()<.3});
  function drawPortal(g,t,pu,Rr,ks,flash,alpha){
   if(pu<.01&&flash<.01)return;var cx=self.ringCx,cy=self.ringCy;g.save();g.globalCompositeOperation='lighter';
   var gr=g.createRadialGradient(cx,cy,0,cx,cy,Rr);gr.addColorStop(0,'rgba(140,255,215,'+(.16*pu)+')');gr.addColorStop(.55,'rgba(130,255,210,'+(.22*pu)+')');gr.addColorStop(.9,'rgba(185,255,230,'+(.5*pu)+')');gr.addColorStop(1,'rgba(230,255,244,'+(.75*pu)+')');
   g.globalAlpha=alpha;g.fillStyle=gr;g.beginPath();g.arc(cx,cy,Rr,0,TAU);g.fill();
   var go=g.createRadialGradient(cx,cy,Rr*.96,cx,cy,Rr*1.6);go.addColorStop(0,'rgba(150,255,215,'+(.30*pu)+')');go.addColorStop(1,'rgba(150,255,215,0)');g.fillStyle=go;g.fillRect(cx-Rr*1.7,cy-Rr*1.7,Rr*3.4,Rr*3.4);
   /* swirling energy arcs */
   g.lineCap='round';
   for(var i=0;i<ARCS.length;i++){var A=ARCS[i],r=Rr*A.f,a=A.a+t*A.w*(1.2-A.f*.5);g.strokeStyle=A.tint?'rgba(255,140,130,'+(.34*pu)+')':'rgba(200,255,235,'+(.42*pu)+')';g.lineWidth=A.lw*ks;g.beginPath();g.arc(cx,cy,r,a,a+A.L);g.stroke()}
   /* radial sparks on the rim */
   g.strokeStyle='rgba(215,255,240,'+(.55*pu)+')';g.lineWidth=1.4*ks;g.beginPath();
   for(var k=0;k<44;k++){var ang=k/44*TAU+t*.35,l=(6+10*((k*7)%5)/4)*ks*pu,r0=Rr*1.04+Math.sin(t*3+k)*2*ks;g.moveTo(cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0);g.lineTo(cx+Math.cos(ang)*(r0+l),cy+Math.sin(ang)*(r0+l))}g.stroke();
   /* breakthrough flash: the gate floods the screen */
   if(flash>.002){var R2=Math.max(W,H)*1.2,g2=g.createRadialGradient(cx,cy,0,cx,cy,R2);g2.addColorStop(0,'rgba(235,255,248,'+(.95*flash)+')');g2.addColorStop(.45,'rgba(150,245,205,'+(.55*flash)+')');g2.addColorStop(1,'rgba(60,160,130,0)');g.globalAlpha=1;g.fillStyle=g2;g.fillRect(0,0,W,H)}
   g.restore()}
  /* ---- one frame ---- */
  var draw=[];
  self.frame=function(g,t,st){
   var px=st.px||0,py=st.py||0,D=st.D||0,pu=st.pu||0,flash=st.flash||0,fade=st.fade===undefined?1:st.fade,cx0=W/2,cy0=H/2;
   g.setTransform(self.dpr||1,0,0,self.dpr||1,0,0);g.clearRect(0,0,W,H);
   var Kr=Math.max(.1,1-D),ks=1/Kr,Rr=self.ringR*(1+.5*pu)/Kr;
   draw.length=0;
   for(var i=0;i<self.crystals.length;i++){var c=self.crystals[i];self.floatPose(c,t+D*2.5,px,py,tmp);
    var X=tmp.X,Y=tmp.Y,K=tmp.K-D*.8,al=clamp((K-.1)/.2,0,1);
    X+=(X<0?-1:1)*D*D*W*.85*tmp.K;Y+=Y*D*.3;
    if(al<=0)continue;draw.push([K,c,X,Y,K,tmp.S,tmp.q,al*(.55+.45*clamp((t-.2)/1.4,0,1))*fade,D>0?.25*D:0])}
   draw.sort(function(a,b){return b[0]-a[0]});
   var dRing=false,di=0;
   for(di=0;di<draw.length&&draw[di][0]>Kr;di++){var r=draw[di];drawCrystal(g,r[1],r[2],r[3],r[4],r[5],r[6],cx0,cy0,r[8],r[7])}
   g.globalAlpha=1;g.globalCompositeOperation='source-over';
   var ra=(st.ringAlpha===undefined?1:st.ringAlpha)*fade;
   if(ra>.003){drawPortal(g,t,pu,Rr,ks,flash,ra);drawRing(g,st.prog,t,ra,Rr,ks,pu)}else if(flash>.002)drawPortal(g,t,0,Rr,ks,flash,1);
   for(;di<draw.length;di++){var r2=draw[di];drawCrystal(g,r2[1],r2[2],r2[3],r2[4],r2[5],r2[6],cx0,cy0,r2[8],r2[7])}
   g.globalAlpha=1;g.globalCompositeOperation='source-over'};
  return self}
 return{create:create,sm:sm,clamp:clamp}
})();


 const G=window.gsap,root=document.documentElement,$=s=>loader.querySelector(s);
 const cv=$("#kvCanvas"),g=cv.getContext("2d"),pctEl=$("#kvPct"),pctWrap=$("#kvPctWrap"),stEl=$("#kvStatus"),seal=$(".kv-seal"),title=$(".kv-title"),zh=$(".kv-zh"),bgEl=$(".kv-bg"),skipBtn=$("#skip");
 const brand=document.querySelector("header .brand"),brandMark=brand&&brand.querySelector(".mark"),navItems=[].slice.call(document.querySelectorAll("header .links a, header .nav-login-mob, header .navbtn"));
 const hero=document.getElementById("home"),heroText=hero?[].slice.call(hero.querySelectorAll(".kicker,h1,.intro,.actions .btn,.caption")):[],heroGrid=hero&&hero.querySelector(".hero-grid"),beastLabel=hero&&hero.querySelector(".beast-label"),downEl=hero&&hero.querySelector(".down");
 const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 let core=null,W=0,H=0,R=0,modelLoaded=!!viewer.loaded,prog=0,shown=-1,phase=-1,ptrX=0,ptrY=0,tx=0,ty=0,scrId=0,raf=0,bt=false,heroOn=false,master=null,out=false,pctTimer=0;
 const P={pu:0,D:0,flash:0,fade:1},t0=performance.now();let last=t0;
 viewer.style.opacity="0";root.style.overflow="hidden";
 /* the page behind the loader waits in its "before" state; GSAP brings it in after the gate opens */
 if(G){G.set(heroText,{opacity:0,y:38,filter:"blur(8px)"});G.set([home,beastLabel,downEl].filter(Boolean),{opacity:0});if(brand)G.set(brand,{opacity:0});G.set(navItems,{opacity:0,y:-14})}
 const wakeButton = document.getElementById("wakeDragon");
 function restDragon(){
  viewer.animationName="AnYen_Life";
  viewer.play();
  wakeButton.disabled=false;
  wakeButton.textContent="Đánh thức Linh Long";
 }
 wakeButton.addEventListener("click",()=>{
  if(!viewer.loaded || wakeButton.disabled)return;
  wakeButton.disabled=true;
  wakeButton.textContent="Linh Long đang thức giấc";
  viewer.pause();
  viewer.animationName="AnYen_Roar";
  viewer.play();
  viewer.pause();
  const duration=viewer.duration;
  if(!(duration>0)){restDragon();return}
  viewer.currentTime=0;
  const start=performance.now();
  function pose(){
   const elapsed=(performance.now()-start)/1000;
   viewer.currentTime=Math.min(duration,elapsed);
   if(elapsed<duration)setTimeout(pose,1000/30);
   else restDragon();
  }
  pose();
 });
 viewer.addEventListener("error",()=>{wakeButton.textContent="Chưa tải được Linh Long";wakeButton.disabled=true});
 let dragonRevealed=false;
 function revealDragon(){if(dragonRevealed)return;dragonRevealed=true;if(G)G.to(viewer,{opacity:1,duration:1.2,ease:"power2.out",onComplete:function(){viewer.style.opacity=""}});else{viewer.style.transition="opacity 1s";viewer.style.opacity=""}restDragon()}
 viewer.addEventListener("load",function(){modelLoaded=true;if(heroOn)revealDragon()},{once:true});
 function build(){W=innerWidth;H=innerHeight;const dpr=Math.min(window.devicePixelRatio||1,2);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  R=Math.min(W,H)*(W<H?.30:.31);const cyf=.47;loader.style.setProperty("--R",R+"px");loader.style.setProperty("--cy",(H*cyf)+"px");
  core=KVCore.create({W:W,H:H,ringR:R,ringCy:cyf,seed:11,N:W<700?220:300});core.dpr=dpr}
 build();
 addEventListener("resize",function(){if(!loaderFinished&&!bt)build()});
 loader.addEventListener("pointermove",function(e){tx=e.clientX/W-.5;ty=e.clientY/H-.5});
 /* ---- text effects while loading ---- */
 const PHR=[[0,"ĐANG TRIỆU HỒI PHA LÊ"],[.22,"TỤ LINH QUANG"],[.5,"KHẮC LINH CỐT"],[.8,"MỞ CỔNG LINH LONG"],[1,"CỔNG NĂNG LƯỢNG ĐÃ MỞ"],[9,"ĐANG GIẢI NÉN LINH CỐT"]];
 function scramble(el,text){const gl="▓▒░#/<>+*安寧靈龍",n=text.length,id=++scrId;let f=0;(function step(){if(id!==scrId)return;f++;let o="";for(let i=0;i<n;i++)o+=(i<f*.9||text[i]===" ")?text[i]:gl[Math.floor(Math.random()*gl.length)];el.textContent=o;if(f*.9<n)setTimeout(step,38);else el.textContent=text})()}
 const KEYS=[[0,0],[.5,.05],[1.1,.17],[1.5,.2],[2.3,.49],[2.65,.55],[3.4,.83],[3.75,.88],[4.25,1]];
 function base(t){if(t<=0)return 0;for(let i=1;i<KEYS.length;i++){if(t<=KEYS[i][0]){const a=KEYS[i-1],b=KEYS[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*(k*k*(3-2*k))}}return 1}
 /* progress follows the real model but never freezes: it creeps, and gives up waiting at 7s */
 function target(t){const b=base(t);if(modelLoaded||t>=6.5)return b;return Math.min(b,.9+.09*sm((t-3.8)/2.7))}
 /* ---- helpers for the breakthrough ---- */
 function stop(el){el.style.animation="none";el.style.opacity="1"}
 function splitPct(){const txt=pctEl.textContent,o=[];pctEl.textContent="";for(const ch of txt){const s=document.createElement("span");s.textContent=ch;s.style.display="inline-block";pctEl.appendChild(s);o.push(s)}const i=pctWrap.querySelector("i");if(i){i.style.display="inline-block";o.push(i)}return o}
 function logoFlight(){
  const tl=G.timeline();
  if(!brand||!brandMark){tl.to([seal,title],{opacity:0,duration:.6},0);return tl}
  const rect=function(el){return el.getBoundingClientRect()},c=function(r){return{x:r.left+r.width/2,y:r.top+r.height/2}};
  const s=rect(seal),tt=rect(title),m=rect(brandMark);let b=null;
  try{const tn=[].slice.call(brand.childNodes).filter(function(n){return n.nodeType===3&&n.textContent.trim()})[0];if(tn){const rg=document.createRange();rg.selectNodeContents(tn);b=rg.getBoundingClientRect()}}catch(e){}
  if(!b||!b.width)b=rect(brand);
  loader.classList.add("kv-calm");
  stop(seal);seal.style.filter="none";seal.style.transform="rotate(-7deg)";stop(title);title.style.transform="none";
  tl.to(seal,{x:c(m).x-c(s).x,y:c(m).y-c(s).y,scale:m.width/s.width,rotation:0,duration:1.15,ease:"power3.inOut"},0)
    .to(title,{x:c(b).x-c(tt).x,y:c(b).y-c(tt).y,scale:b.width/tt.width,duration:1.15,ease:"power3.inOut"},.05)
    .to(brand,{opacity:1,duration:.35,ease:"power1.out"},1.0)
    .to([seal,title],{opacity:0,duration:.3,ease:"power1.in"},1.05);
  return tl}
 function heroReveal(){
  const tl=G.timeline({defaults:{ease:"power3.out"}});
  tl.to(navItems,{opacity:1,y:0,duration:.7,stagger:.08},0)
    .to(heroText,{opacity:1,y:0,filter:"blur(0px)",duration:1,stagger:.12},.1)
    .to([home,beastLabel].filter(Boolean),{opacity:1,duration:1.1},.35);
  if(downEl)tl.to(downEl,{opacity:1,duration:.8},1.2);
  tl.call(function(){heroOn=true;if(modelLoaded)revealDragon()},null,.45);
  return tl}
 function finalize(){if(loaderFinished)return;loaderFinished=true;try{sessionStorage.setItem("anyen.introSeen","1")}catch(e){}cancelAnimationFrame(raf);loader.remove();root.style.overflow="";
  if(G)G.set([].concat(heroText,[home,beastLabel,downEl,brand,heroGrid],navItems).filter(Boolean),{clearProps:"all"});
  heroOn=true;if(modelLoaded)revealDragon();
  }
 function quickOut(){if(loaderFinished||out)return;out=true;root.style.overflow="";loader.classList.add("kv-out");setTimeout(finalize,600)}
 function skip(){if(loaderFinished)return;if(master){master.progress(1);return}bt=true;if(!G){quickOut();return}finalize()}
 if(skipBtn)skipBtn.addEventListener("click",skip);
 /* ---- the breakthrough: 100% dissolves -> ring becomes an energy gate -> camera passes through -> crystals part -> logo docks -> hero enters ---- */
 function breakthrough(){
  if(bt)return;bt=true;loader.classList.add("kv-go");scramble(stEl,PHR[4][1]);
  if(!G){quickOut();return}
  stop(zh);stop(stEl);
  const chars=splitPct(),tl=master=G.timeline({onComplete:finalize});
  tl.to(chars,{opacity:0,y:function(){return G.utils.random(-46,-8)},x:function(){return G.utils.random(-34,34)},rotation:function(){return G.utils.random(-28,28)},scale:1.5,filter:"blur(10px)",duration:.95,ease:"power2.out",stagger:{each:.06,from:"random"}},0)
    .to([zh,stEl],{opacity:0,filter:"blur(6px)",duration:.6},.1)
    .to(P,{pu:1,duration:1.3,ease:"power2.inOut"},.35)
    .to(P,{D:.9,duration:2.1,ease:"power3.in"},1.4)
    .to(P,{flash:1,duration:.5,ease:"power2.in"},2.55).to(P,{flash:0,duration:.8,ease:"power2.out"},3.05)
    .to(bgEl,{opacity:0,duration:1,ease:"power1.inOut"},2.45)
    .to(P,{fade:0,duration:.7,ease:"power1.in"},3.0)
    .add(logoFlight(),1.9)
    .add(heroReveal(),2.7)}
 const fastReturn=(function(){try{return sessionStorage.getItem("anyen.introSeen")==="1"||!!location.hash}catch(e){return false}})();
 if(fastReturn){setTimeout(function(){if(!bt&&!loaderFinished){bt=true;prog=1;pctEl.textContent="100";quickOut();if(G){G.set([].concat(heroText,[home,beastLabel,downEl,brand,heroGrid],navItems).filter(Boolean),{clearProps:"all"});}heroOn=true;if(modelLoaded)revealDragon()}},280)}
 setTimeout(function(){if(!loaderFinished)skip()},30000);
 /* ---- main loop ---- */
 function frame(now){
  if(loaderFinished)return;
  const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-t0)/1000;
  if(!bt){const tgt=target(t);prog+=(tgt-prog)*Math.min(1,dt*4);if(tgt>=1&&prog>.997)prog=1;
   const pct=Math.round(prog*100);if(pct!==shown){shown=pct;pctEl.textContent=pct;pctWrap.classList.add("g");clearTimeout(pctTimer);pctTimer=setTimeout(function(){pctWrap.classList.remove("g")},130)}
   let ph=0;for(let i=0;i<4;i++)if(prog>=PHR[i][0])ph=i;if(!modelLoaded&&prog>=.88&&prog<1)ph=5;
   if(ph!==phase&&prog<1){phase=ph;scramble(stEl,PHR[ph][1])}
   if(prog>=1&&t>2)breakthrough()}
  ptrX+=(tx-ptrX)*.06;ptrY+=(ty-ptrY)*.06;
  core.frame(g,t,{prog:prog,px:ptrX,py:ptrY,ringAlpha:1,pu:P.pu,D:P.D,flash:P.flash,fade:P.fade});
  raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame);
})();
