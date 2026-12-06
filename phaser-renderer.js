/* Planet Defense — Phaser graphics bridge. The game keeps its simulation and
 * procedural artwork, but every on-screen primitive is a Phaser display object.
 * Offscreen canvases are used only to bake reusable textures. */
class PlanetRenderer {
  constructor(scene){
    this.scene=scene;this.graphics=[];this.images=[];this.texts=[];this.gradients=new Map();
    this.serial=0;this.frameNumber=0;this.depth=0;this.stack=[];this.reset();
  }
  reset(){
    this.state={m:[1,0,0,1,0,0],globalAlpha:1,fillStyle:'#000',strokeStyle:'#000',lineWidth:1,lineCap:'butt',lineJoin:'miter',shadowBlur:0,shadowColor:'#00000000',font:'13px system-ui',textAlign:'start',dash:[],clip:null};
    this.beginPath();this.stack.length=0;this.pendingText=null;
  }
  start(){
    this.frameNumber++;this.depth=0;this.gIndex=0;this.iIndex=0;this.tIndex=0;this.current=null;this.reset();
    for(const g of this.graphics){g.clear();g.setVisible(false);}
    for(const i of this.images)i.setVisible(false);
    for(const t of this.texts)t.setVisible(false);
  }
  end(){
    if(this.gradients.size>192){
      for(const [key,entry] of this.gradients){
        if(this.gradients.size<=160)break;
        if(entry.last===this.frameNumber)continue;
        // A hidden pooled image may still reference the texture. Detach first.
        for(const img of this.images)if(img.texture?.key===entry.texture)img.setTexture('__WHITE');
        this.scene.textures.remove(entry.texture);this.gradients.delete(key);
      }
    }
  }
  nextDepth(){this.current=null;return this.depth++;}
  g(){
    if(this.current)return this.current;
    const i=this.gIndex++;
    const g=this.graphics[i]||(this.graphics[i]=this.scene.add.graphics());
    g.setDepth(this.depth++).setVisible(true);this.current=g;return g;
  }
  save(){this.stack.push({...this.state,m:this.state.m.slice(),dash:this.state.dash.slice()});}
  restore(){if(this.stack.length)this.state=this.stack.pop();}
  multiply(a,b,c,d,e,f){
    const [A,B,C,D,E,F]=this.state.m;this.state.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
  }
  translate(x,y){this.multiply(1,0,0,1,x,y);}
  scale(x,y){this.multiply(x,0,0,y,0,0);}
  rotate(a){const c=Math.cos(a),s=Math.sin(a);this.multiply(c,s,-s,c,0,0);}
  point(x,y){const [a,b,c,d,e,f]=this.state.m;return {x:a*x+c*y+e,y:b*x+d*y+f};}
  weight(){const [a,b,c,d]=this.state.m;return (Math.hypot(a,b)+Math.hypot(c,d))/2;}
  beginPath(){this.paths=[];this.path=null;}
  moveTo(x,y){this.path={p:[this.point(x,y)],closed:false};this.paths.push(this.path);}
  appendPoint(p){
    if(!this.path){this.path={p:[p],closed:false};this.paths.push(this.path);}
    else this.path.p.push(p);
  }
  lineTo(x,y){this.appendPoint(this.point(x,y));}
  closePath(){if(this.path)this.path.closed=true;}
  bezierCurveTo(x1,y1,x2,y2,x3,y3){
    const a=this.path?.p.at(-1)||this.point(0,0),b=this.point(x1,y1),c=this.point(x2,y2),d=this.point(x3,y3);
    const n=Math.max(5,Math.min(16,Math.ceil((Math.hypot(b.x-a.x,b.y-a.y)+Math.hypot(c.x-b.x,c.y-b.y)+Math.hypot(d.x-c.x,d.y-c.y))/12)));
    for(let i=1;i<=n;i++){const t=i/n,u=1-t;this.appendPoint({x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y});}
  }
  ellipse(x,y,rx,ry,rotation,start,end,ccw=false){
    let delta=end-start;
    if(ccw){while(delta>0)delta-=Math.PI*2;delta=Math.max(-Math.PI*2,delta);}
    else{while(delta<0)delta+=Math.PI*2;delta=Math.min(Math.PI*2,delta);}
    if(!delta)return;
    const n=Math.max(5,Math.min(64,Math.ceil(Math.abs(delta)*Math.max(3,Math.sqrt(Math.max(rx,ry)*this.weight()))*.85)));
    const c=Math.cos(rotation),s=Math.sin(rotation);
    for(let i=0;i<=n;i++){const a=start+delta*i/n,px=Math.cos(a)*rx,py=Math.sin(a)*ry;this.appendPoint(this.point(x+px*c-py*s,y+px*s+py*c));}
  }
  arc(x,y,r,start,end,ccw=false){if(r>0)this.ellipse(x,y,r,r,0,start,end,ccw);}
  setLineDash(dash){this.state.dash=dash.filter(x=>x>0);if(this.state.dash.length%2)this.state.dash=this.state.dash.concat(this.state.dash);}
  clip(){
    const polygon=this.paths[0]?.p;if(!polygon||polygon.length<3)return;
    // Both existing clip regions (mortar range and shield surface) are convex.
    this.state.clip=polygon;
  }
  static polygonArea(p){let a=0;for(let i=0;i<p.length;i++){const j=(i+1)%p.length;a+=p[i].x*p[j].y-p[j].x*p[i].y;}return a;}
  static halfPlane(poly,distance){
    if(poly.length<3)return [];
    const out=[];let a=poly.at(-1),da=distance(a);
    for(const b of poly){const db=distance(b);
      if((da>=-1e-7)!==(db>=-1e-7)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
      if(db>=-1e-7)out.push(b);a=b;da=db;
    }return out;
  }
  clipPolygon(poly){
    const clip=this.state.clip;if(!clip)return poly;
    const sign=PlanetRenderer.polygonArea(clip)>=0?1:-1;
    for(let i=0;i<clip.length&&poly.length;i++){const a=clip[i],b=clip[(i+1)%clip.length];poly=PlanetRenderer.halfPlane(poly,p=>sign*((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)));}
    return poly;
  }
  clipLine(a,b){
    const clip=this.state.clip;if(!clip)return [a,b];
    const sign=PlanetRenderer.polygonArea(clip)>=0?1:-1;let lo=0,hi=1;
    for(let i=0;i<clip.length;i++){
      const p=clip[i],q=clip[(i+1)%clip.length],dist=r=>sign*((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x));
      const d0=dist(a),d1=dist(b);
      if(d0<0&&d1<0)return null;
      if(d0<0)lo=Math.max(lo,d0/(d0-d1));else if(d1<0)hi=Math.min(hi,d0/(d0-d1));
      if(lo>hi)return null;
    }
    const at=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});return [at(lo),at(hi)];
  }
  static color(value){
    const s=String(value).trim();let r=0,g=0,b=0,a=1;
    if(s[0]==='#'){
      let h=s.slice(1);if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');
      if(h.length===6||h.length===8){r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16);if(h.length===8)a=parseInt(h.slice(6,8),16)/255;}
    }else{
      const m=s.match(/^rgba?\(([^)]+)\)$/);
      if(m){const v=m[1].split(',').map(Number);[r,g,b]=v;if(v.length>3)a=v[3];}
      else if(s==='white')r=g=b=255;else if(s==='transparent')a=0;
    }
    const clamp=n=>Math.max(0,Math.min(255,Math.round(Number.isFinite(n)?n:0)));
    return {r:clamp(r),g:clamp(g),b:clamp(b),a:Math.max(0,Math.min(1,Number.isFinite(a)?a:0))};
  }
  static rgb(c){return (c.r<<16)|(c.g<<8)|c.b;}
  static css(c){return 'rgba('+c.r+','+c.g+','+c.b+','+c.a+')';}
  static gradient(kind,coords){return {kind,coords,stops:[],addColorStop(t,color){this.stops.push({t,c:PlanetRenderer.color(color)});this.stops.sort((a,b)=>a.t-b.t);}};}
  createLinearGradient(x0,y0,x1,y1){return PlanetRenderer.gradient('linear',[this.point(x0,y0),this.point(x1,y1)]);}
  createRadialGradient(x0,y0,r0,x1,y1,r1){return PlanetRenderer.gradient('radial',[this.point(x1,y1),r1*this.weight()]);}
  sample(gradient,t){
    const s=gradient.stops;if(!s.length)return PlanetRenderer.color('#00000000');
    if(t<=s[0].t)return s[0].c;if(t>=s.at(-1).t)return s.at(-1).c;
    for(let i=1;i<s.length;i++)if(t<=s[i].t){const a=s[i-1],b=s[i],f=(t-a.t)/(b.t-a.t||1);return {r:Math.round(a.c.r+(b.c.r-a.c.r)*f),g:Math.round(a.c.g+(b.c.g-a.c.g)*f),b:Math.round(a.c.b+(b.c.b-a.c.b)*f),a:a.c.a+(b.c.a-a.c.a)*f};}
    return s.at(-1).c;
  }
  solid(poly,c){if(poly.length<3||c.a<=0||this.state.globalAlpha<=0)return;this.g().fillStyle(PlanetRenderer.rgb(c),c.a*this.state.globalAlpha).fillPoints(poly,true);}
  radial(gradient){
    const [center,r]=gradient.coords;if(!(r>0))return;
    // Fade the pooled sprite rather than generating a new texture on every
    // explosion frame. Only the normalized color/opacity shape is cached.
    const peak=Math.max(0,...gradient.stops.map(s=>s.c.a));
    if(peak<=0||this.state.globalAlpha<=0)return;
    const stops=gradient.stops.map(s=>({t:s.t,c:{...s.c,a:Math.round(s.c.a/peak*32)/32}}));
    const key=JSON.stringify(stops);let entry=this.gradients.get(key);
    if(!entry){
      // A tiny cached texture gives both WebGL and Phaser Canvas a smooth glow.
      const art=document.createElement('canvas');art.width=art.height=96;
      const p=art.getContext('2d'),g=p.createRadialGradient(48,48,0,48,48,47);
      for(const stop of stops)g.addColorStop(stop.t,PlanetRenderer.css(stop.c));
      p.fillStyle=g;p.fillRect(0,0,96,96);
      const texture='pd-gradient-'+(++this.serial);this.scene.textures.addCanvas(texture,art);
      entry={texture,last:this.frameNumber};this.gradients.set(key,entry);
    }
    entry.last=this.frameNumber;
    const i=this.iIndex++,img=this.images[i]||(this.images[i]=this.scene.add.image(0,0,entry.texture));
    if(img.texture.key!==entry.texture)img.setTexture(entry.texture);
    img.setDepth(this.nextDepth()).setPosition(center.x,center.y).setDisplaySize(r*2,r*2).setAlpha(this.state.globalAlpha*peak).setVisible(true);
  }
  fill(){
    const style=this.state.fillStyle;
    if(style?.kind==='radial'&&!this.state.clip){this.radial(style);return;}
    for(const path of this.paths){
      let poly=this.clipPolygon(path.p);if(poly.length<3)continue;
      if(style?.kind==='linear'){
        const [a,b]=style.coords,dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy||1;
        const t=p=>((p.x-a.x)*dx+(p.y-a.y)*dy)/den;
        // More samples on long gradients; retain a bounded cost on mobile.
        const steps=Math.max(16,Math.min(32,Math.ceil(Math.sqrt(den)/8)));
        for(let i=0;i<steps;i++){
          let part=poly;if(i>0)part=PlanetRenderer.halfPlane(part,p=>t(p)-i/steps);
          if(i<steps-1)part=PlanetRenderer.halfPlane(part,p=>(i+1)/steps-t(p));
          this.solid(part,this.sample(style,(i+.5)/steps));
        }
      }else this.solid(poly,style?.kind?this.sample(style,.5):PlanetRenderer.color(style));
    }
  }
  strokePath(path,color,width){
    if(path.p.length<2||color.a<=0||width<=0||this.state.globalAlpha<=0)return;
    const g=this.g();g.lineStyle(width,PlanetRenderer.rgb(color),color.a*this.state.globalAlpha);
    const p=path.closed?[...path.p,path.p[0]]:path.p;
    const dash=this.state.dash.map(n=>n*this.weight());
    if(!dash.length&&!this.state.clip){g.strokePoints(p,false);return;}
    let di=0,left=dash[0]||Infinity;
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],dist=Math.hypot(b.x-a.x,b.y-a.y);if(dist<1e-7)continue;
      if(!dash.length){const pair=this.clipLine(a,b);if(pair)g.lineBetween(pair[0].x,pair[0].y,pair[1].x,pair[1].y);continue;}
      let at=0;
      while(at<dist-1e-7){
        const len=Math.min(left,dist-at),point=t=>({x:a.x+(b.x-a.x)*t/dist,y:a.y+(b.y-a.y)*t/dist});
        if(di%2===0){const pair=this.clipLine(point(at),point(at+len));if(pair)g.lineBetween(pair[0].x,pair[0].y,pair[1].x,pair[1].y);}
        at+=len;left-=len;if(left<1e-7){di=(di+1)%dash.length;left=dash[di];}
      }
    }
  }
  stroke(){
    const color=PlanetRenderer.color(this.state.strokeStyle),w=this.state.lineWidth*this.weight();
    if(this.state.shadowBlur>0){const glow=PlanetRenderer.color(this.state.shadowColor);glow.a*=.16;for(const p of this.paths)this.strokePath(p,glow,w+Math.min(8,this.state.shadowBlur*.6));}
    for(const p of this.paths)this.strokePath(p,color,w);
  }
  rectPath(x,y,w,h){return {p:[this.point(x,y),this.point(x+w,y),this.point(x+w,y+h),this.point(x,y+h)],closed:true};}
  fillRect(x,y,w,h){if(w&&h)this.solid(this.clipPolygon(this.rectPath(x,y,w,h).p),PlanetRenderer.color(this.state.fillStyle));}
  strokeRect(x,y,w,h){this.strokePath(this.rectPath(x,y,w,h),PlanetRenderer.color(this.state.strokeStyle),this.state.lineWidth*this.weight());}
  strokeText(text,x,y){this.pendingText={text,x,y,color:this.state.strokeStyle,width:this.state.lineWidth};}
  fillText(text,x,y){
    const p=this.point(x,y),i=this.tIndex++,t=this.texts[i]||(this.texts[i]=this.scene.add.text(0,0,'',{fontFamily:'system-ui, sans-serif',fontSize:'13px',fontStyle:'bold'}));
    const outline=this.pendingText?.text===text?this.pendingText:null;this.pendingText=null;
    const align=this.state.textAlign==='center'?.5:this.state.textAlign==='right'?1:0;
    t.setText(text).setColor(this.state.fillStyle).setStroke(outline?.color||'#000000',outline?.width||0).setOrigin(align,1).setPosition(p.x,p.y).setDepth(this.nextDepth()).setAlpha(this.state.globalAlpha).setVisible(true);
  }
}
for(const property of ['globalAlpha','fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','shadowBlur','shadowColor','font','textAlign']){
  Object.defineProperty(PlanetRenderer.prototype,property,{get(){return this.state[property]},set(v){this.state[property]=v}});
}
