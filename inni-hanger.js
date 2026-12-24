/* INNI hanger — textured relief mesh with a rendered 360° fallback. */
(()=>{
  const section=document.querySelector('.inni-hanger');if(!section)return;
  const view=section.querySelector('.inni-hanger-view'),canvas=view.querySelector('canvas'),fallback=view.querySelector('.hanger-fallback');
  const header=document.querySelector('.cv-header');const resizeHeader=()=>section.style.setProperty('--hanger-header-height',header.getBoundingClientRect().height+'px');resizeHeader();if('ResizeObserver'in window)new ResizeObserver(resizeHeader).observe(header);else addEventListener('resize',resizeHeader);
  const TAU=2*Math.PI, COUNT=120, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,target=0,raf=0,visible=true,last=0,drag=null,mode='frames',renderGL=null,frame=-1;
  const sheets=Array.from({length:6},(_,i)=>{const img=new Image();img.src=`images/inni-hanger-turn-${i}.webp?v=4`;return img;});
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const wrap=a=>((a%TAU)+TAU)%TAU;
  function drawFrames(){const i=Math.round(wrap(angle)/TAU*COUNT)%COUNT, sheet=Math.floor(i/20), j=i%20;if(i===frame)return;if(!sheets[sheet].complete||!sheets[sheet].naturalWidth)return;frame=i;fallback.style.backgroundImage=`url("${sheets[sheet].src}")`;fallback.style.backgroundPosition=`${(j%5)*25}% ${Math.floor(j/5)*100/3}%`;section.dataset.hangerFrame=String(i);}
  sheets.forEach(img=>img.addEventListener('load',()=>{if(mode==='frames')drawFrames();}));
  function draw(){const wa=wrap(angle), side=Math.pow(Math.abs(Math.sin(wa)),1.55), thickness=1+side*0.24;section.dataset.hangerAngle=(wa*180/Math.PI).toFixed(2);section.style.setProperty('--hanger-thickness-scale',thickness.toFixed(4));if(mode==='webgl'&&renderGL)renderGL(angle);else drawFrames();}
  function tick(now){raf=0;if(!visible||document.hidden)return;let dt=last?Math.min(50,now-last):16;last=now;const diff=target-angle;angle+=diff*(reduced.matches?1:1-Math.exp(-dt/95));if(Math.abs(target-angle)<.001)angle=target;draw();if(angle!==target)raf=requestAnimationFrame(tick);else last=0;}
  function wake(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(tick);}
  function to(a){target=a;wake();}
  // The cursor position around the center controls a full 360° turn.
  function pointerAngle(clientX,clientY){
    const r=section.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
    return Math.atan2(clientX-cx, cy-clientY);
  }
  section.addEventListener('pointermove',e=>{
    const r=section.getBoundingClientRect();
    if(e.pointerType==='touch'){
      if(drag&&drag.id===e.pointerId){
        const current=pointerAngle(e.clientX,e.clientY);
        to(drag.angle+(current-drag.pointerAngle));
      }
      return;
    }
    if(drag&&drag.id===e.pointerId){
      const current=pointerAngle(e.clientX,e.clientY);
      to(drag.angle+(current-drag.pointerAngle));
      return;
    }
    const a=pointerAngle(e.clientX,e.clientY);
    to(a+Math.round((target-a)/TAU)*TAU);
  });
  section.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;drag={id:e.pointerId,angle:target,pointerAngle:pointerAngle(e.clientX,e.clientY)};try{section.setPointerCapture(e.pointerId)}catch{}section.classList.add('hanger-dragging');});
  function stop(e){if(drag&&drag.id===e.pointerId){drag=null;section.classList.remove('hanger-dragging');}}
  section.addEventListener('pointerup',stop);section.addEventListener('pointercancel',stop);section.addEventListener('lostpointercapture',stop);
  section.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();to(target+(e.key==='ArrowRight'?1:-1)*Math.PI/12);}else if(e.key==='Home'){e.preventDefault();to(Math.round(target/TAU)*TAU);}});
  if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){draw();wake();}else if(raf){cancelAnimationFrame(raf);raf=0;last=0;}},{rootMargin:'100px'}).observe(section);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){draw();wake();}});
  function initGL(){
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});if(!gl||!window.INNI_HANGER_DATA)return;
    function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
    const vs=shader(gl.VERTEX_SHADER,`attribute vec3 aPos,aNormal;attribute vec2 aUV;attribute float aSide;uniform float uAngle;uniform vec2 uScale;varying vec3 vN;varying vec2 vUV;varying float vSide;void main(){float c=cos(uAngle),s=sin(uAngle);vec3 p=vec3(c*aPos.x+s*aPos.z,aPos.y,-s*aPos.x+c*aPos.z);vN=vec3(c*aNormal.x+s*aNormal.z,aNormal.y,-s*aNormal.x+c*aNormal.z);vUV=aUV;vSide=aSide;gl_Position=vec4(p.xy*uScale,-p.z*.45,1.);}`);
    const fs=shader(gl.FRAGMENT_SHADER,`precision highp float;uniform sampler2D uTex;uniform float uAngle;varying vec3 vN;varying vec2 vUV;varying float vSide;void main(){vec3 n=normalize(vN);vec2 uv=clamp(vUV,vec2(.001),vec2(.999));vec3 f=texture2D(uTex,vec2(uv.x,uv.y*.5)).rgb;vec3 b=texture2D(uTex,vec2(uv.x,.5+uv.y*.5)).rgb;vec3 col=mix(f,b,vSide);float localz=sin(uAngle)*n.x+cos(uAngle)*n.z;float face=smoothstep(.28,.85,abs(localz))*(.84+.16*abs(cos(uAngle)));vec3 r=reflect(vec3(0.,0.,-1.),n);float lum=(.64+.22*(r.y*.5+.5)+.37*exp(-pow(abs((r.x+.38)/.32),2.))+.18*exp(-pow(abs((r.x-.65)/.18),2.))-.18*exp(-pow(abs((r.x-.15)/.23),2.)))*(.87+.13*max(0.,n.z));vec3 metal=vec3(205.,198.,191.)/255.*lum;gl_FragColor=vec4(mix(metal,col,face),1.);}`);
    const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
    const raw=Uint8Array.from(atob(window.INNI_HANGER_DATA.mesh),c=>c.charCodeAt(0)),head=new DataView(raw.buffer),n=head.getUint32(0,true),count=head.getUint32(4,true),v=new Float32Array(raw.buffer,8,n*9),ix=new Uint16Array(raw.buffer,8+n*36,count);
    const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
    for(const [name,size,offset] of [['aPos',3,0],['aNormal',3,12],['aUV',2,24],['aSide',1,32]]){const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,36,offset);}
    const ua=gl.getUniformLocation(program,'uAngle'),us=gl.getUniformLocation(program,'uScale');const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.uniform1i(gl.getUniformLocation(program,'uTex'),0);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    const texImg=new Image();texImg.onload=()=>{try{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texImg);if(gl.getError()!==gl.NO_ERROR)return;renderGL=a=>{const r=view.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,3),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(ua,a);gl.uniform2f(us,.92,.92*w/h);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);};mode='webgl';section.classList.add('hanger-webgl');section.dataset.hangerMode=mode;draw();}catch(e){mode='frames';}};texImg.src=window.INNI_HANGER_DATA.texture;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();mode='frames';section.dataset.hangerMode=mode;section.classList.remove('hanger-webgl');frame=-1;drawFrames();});canvas.addEventListener('webglcontextrestored',()=>{try{initGL()}catch{}});
  }
  section.dataset.hangerMode=mode; // frame-only mode: clean blank back side and more stable rendering
  if('ResizeObserver'in window)new ResizeObserver(draw).observe(view);else addEventListener('resize',draw);draw();
})();
