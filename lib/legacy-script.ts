/**
 * Inline script for old browsers (iPad mini 2 = iOS 12 / Safari 12, wish of the user on 11.12.2026).
 * Runs in <head> before the app and does nothing in current browsers. Plain ES5 on purpose.
 *
 * - html.no-flexgap when flex boxes ignore `gap` (Safari < 14.1) – the CSS then uses margins
 * - crypto.randomUUID (Safari < 15.4), navigator.clipboard.writeText (Safari < 13.1)
 * - a small ResizeObserver (Safari < 13.1): checks sizes on resize and every 400 ms
 * - pointer events from touch/mouse (Safari < 13): map dragging, taps, chess board
 * - String#replaceAll, Array#at, Object.hasOwn, Promise.allSettled for libraries
 */
export const LEGACY_SCRIPT = `(function(){try{
var d=document,w=window,h=d.documentElement;
try{var f=d.createElement("div");f.style.cssText="display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";f.appendChild(d.createElement("div"));f.appendChild(d.createElement("div"));h.appendChild(f);var g=f.scrollHeight===1;h.removeChild(f);if(!g)h.className+=" no-flexgap"}catch(e){}
var c=w.crypto||w.msCrypto;if(c&&!c.randomUUID&&c.getRandomValues){c.randomUUID=function(){var b=new Uint8Array(16);c.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;var s="";for(var i=0;i<16;i++){s+=(b[i]+256).toString(16).slice(1);if(i==3||i==5||i==7||i==9)s+="-"}return s}}
if(!navigator.clipboard){try{navigator.clipboard={}}catch(e){}}
if(navigator.clipboard&&!navigator.clipboard.writeText){navigator.clipboard.writeText=function(t){return new Promise(function(ok,no){var a=d.createElement("textarea");a.value=t;a.setAttribute("readonly","");a.style.cssText="position:fixed;top:0;left:0;opacity:0";d.body.appendChild(a);a.select();a.setSelectionRange(0,t.length);var r=false;try{r=d.execCommand("copy")}catch(e){}d.body.removeChild(a);r?ok():no(new Error("copy"))})}}
if(!String.prototype.replaceAll){String.prototype.replaceAll=function(a,b){return typeof a==="string"?this.split(a).join(b):this.replace(a,b)}}
if(!Array.prototype.at){Object.defineProperty(Array.prototype,"at",{value:function(n){n=Math.trunc(n)||0;if(n<0)n+=this.length;return this[n]},writable:true,configurable:true})}
if(!Object.hasOwn){Object.hasOwn=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)}}
if(w.Promise&&!Promise.allSettled){Promise.allSettled=function(a){return Promise.all(Array.from(a,function(p){return Promise.resolve(p).then(function(v){return{status:"fulfilled",value:v}},function(r){return{status:"rejected",reason:r}})}))}}
if(w.Element&&!Element.prototype.animate){Element.prototype.animate=function(kf,o){var el=this,op=typeof o==="number"?{duration:o}:(o||{}),dur=op.duration||0,del=op.delay||0,fill=op.fill||"none",ease=op.easing||"linear",list=[];
if(kf&&!Array.isArray(kf)){var ks=Object.keys(kf),n=0;ks.forEach(function(k){n=Math.max(n,[].concat(kf[k]).length)});for(var i=0;i<n;i++){var f={};ks.forEach(function(k){var v=[].concat(kf[k]);f[k]=v[Math.min(i,v.length-1)]});list.push(f)}}else list=kf||[];
var css=function(f){var r={};for(var k in f){if(k!=="offset"&&k!=="easing"&&k!=="composite")r[k]=f[k]}return r};
var first=css(list[0]||{}),last=css(list[list.length-1]||{}),keep={},st=el.style;for(var k in last)keep[k]=st[k];var oldT=st.transition;
for(var k1 in first)st[k1]=first[k1];
var a={onfinish:null,oncancel:null,playState:"running",cancel:function(){done(true)},finish:function(){done(false)},play:function(){},pause:function(){},reverse:function(){}},t1,t2,over=false;
a.finished=new Promise(function(ok){a._ok=ok});
var done=function(cancel){if(over)return;over=true;clearTimeout(t1);clearTimeout(t2);st.transition=oldT;if(cancel||(fill!=="forwards"&&fill!=="both")){for(var k in keep)st[k]=keep[k]}a.playState="finished";a._ok(a);var cb=cancel?a.oncancel:a.onfinish;if(cb)cb.call(a,{})};
if(list.length>1){t1=setTimeout(function(){st.transition="all "+dur+"ms "+ease;for(var k in last)st[k]=last[k]},Math.max(16,del))}
t2=setTimeout(function(){done(false)},del+dur+20);return a}}
if(!w.ResizeObserver){var RO=function(cb){this.cb=cb;this.els=[];this.sz=[];var me=this;this.t=function(){me.check()};w.addEventListener("resize",this.t);w.addEventListener("orientationchange",this.t);this.iv=setInterval(this.t,400)};
RO.prototype.observe=function(el){if(this.els.indexOf(el)<0){this.els.push(el);this.sz.push(null);var me=this;setTimeout(function(){me.check()},0)}};
RO.prototype.unobserve=function(el){var i=this.els.indexOf(el);if(i>=0){this.els.splice(i,1);this.sz.splice(i,1)}};
RO.prototype.disconnect=function(){this.els=[];this.sz=[];clearInterval(this.iv);w.removeEventListener("resize",this.t);w.removeEventListener("orientationchange",this.t)};
RO.prototype.check=function(){var en=[];for(var i=0;i<this.els.length;i++){var el=this.els[i],r=el.getBoundingClientRect(),k=r.width+"x"+r.height;if(k!==this.sz[i]){this.sz[i]=k;en.push({target:el,contentRect:{x:0,y:0,top:0,left:0,width:el.clientWidth,height:el.clientHeight,right:el.clientWidth,bottom:el.clientHeight},borderBoxSize:[{inlineSize:r.width,blockSize:r.height}]})}}if(en.length)this.cb(en,this)};
w.ResizeObserver=RO}
if(!w.PointerEvent){
var EP=Element.prototype;EP.setPointerCapture=function(){};EP.releasePointerCapture=function(){};EP.hasPointerCapture=function(){return false};
var mk=function(type,src,id,ptype,target,btn){var e=d.createEvent("Event");e.initEvent(type,type!=="pointerenter"&&type!=="pointerleave",true);var p={pointerId:id,pointerType:ptype,isPrimary:true,clientX:src.clientX,clientY:src.clientY,pageX:src.pageX,pageY:src.pageY,screenX:src.screenX,screenY:src.screenY,button:btn,buttons:type==="pointerup"||type==="pointercancel"?0:1,width:1,height:1,pressure:type==="pointerup"?0:0.5,shiftKey:!!src.shiftKey,ctrlKey:!!src.ctrlKey,altKey:!!src.altKey,metaKey:!!src.metaKey};for(var k in p){try{Object.defineProperty(e,k,{value:p[k]})}catch(x){}}var ev=src;e.preventDefault=function(){if(ev.cancelable)ev.preventDefault()};(target||src.target).dispatchEvent(e);return e};
var lastTouch=0,down=false;
var noScroll=function(el){while(el&&el.nodeType===1){var cl=el.getAttribute("class")||"";if(cl.indexOf("touch-none")>=0||el.getAttribute("data-touch-none")!==null)return true;el=el.parentNode}return false};
d.addEventListener("touchstart",function(e){lastTouch=Date.now();for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];mk("pointerdown",t,t.identifier+2,"touch",t.target,0)}},{capture:true,passive:false});
d.addEventListener("touchmove",function(e){lastTouch=Date.now();for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];mk("pointermove",t,t.identifier+2,"touch",t.target,-1)}if(e.cancelable&&noScroll(e.target))e.preventDefault()},{capture:true,passive:false});
d.addEventListener("touchend",function(e){lastTouch=Date.now();for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];mk("pointerup",t,t.identifier+2,"touch",t.target,0)}},{capture:true,passive:false});
d.addEventListener("touchcancel",function(e){for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];mk("pointercancel",t,t.identifier+2,"touch",t.target,0)}},{capture:true,passive:false});
var mouse=function(type){return function(e){if(Date.now()-lastTouch<800)return;if(type==="pointerdown")down=true;if(type==="pointerup")down=false;mk(type,e,1,"mouse",e.target,type==="pointermove"?-1:e.button)}};
d.addEventListener("mousedown",mouse("pointerdown"),true);d.addEventListener("mousemove",mouse("pointermove"),true);d.addEventListener("mouseup",mouse("pointerup"),true);
d.addEventListener("gesturestart",function(e){if(noScroll(e.target))e.preventDefault()},{capture:true,passive:false});
w.PointerEvent=function PointerEvent(){};
}
}catch(e){}})();`;
