(() => {
 'use strict';
 const section=document.getElementById('before-after');if(!section)return;
 const viewer=section.querySelector('.comparison-viewer'),range=section.querySelector('.comparison-range');
 const previous=section.querySelector('.comparison-prev'),next=section.querySelector('.comparison-next');
 const count=section.querySelector('.comparison-count'),status=section.querySelector('.comparison-status');
 const pairs=JSON.parse(document.getElementById('comparison-data').textContent);
 if(!Array.isArray(pairs)||!pairs.length)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let index=0,target=0,request=0,ready=false,visible=false,interacted=false,demonstrated=false,frame=0,introRunning=false;
 let before=viewer.querySelector('.comparison-before'),after=viewer.querySelector('.comparison-after');
 let slide=viewer.querySelector('.comparison-slide'),transitioning=false,swipes=[];
 const sizes=before.sizes;
 function setPosition(value){const position=Math.min(100,Math.max(0,Number(value)||0));range.value=String(position);viewer.style.setProperty('--split',position+'%');range.setAttribute('aria-valuetext',`${Math.round(position)}% Before, ${Math.round(100-position)}% After`);}
 function cancelIntro(reset=false){if(frame)cancelAnimationFrame(frame);frame=0;introRunning=false;if(reset)setPosition(50);}
 function engage(){interacted=true;cancelIntro();}
 const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
 function demonstrate(){
  if(!ready||!visible||interacted||demonstrated||document.hidden)return;
  demonstrated=true;if(motion.matches)return;
  introRunning=true;let start;
  const stops=[{time:0,value:50},{time:.3,value:23},{time:.72,value:77},{time:1,value:50}];
  function tick(now){if(start===undefined)start=now;const progress=Math.min(1,(now-start)/1950);const end=stops.findIndex(stop=>stop.time>=progress&&stop.time>0);const a=stops[end-1],b=stops[end];setPosition(a.value+(b.value-a.value)*ease((progress-a.time)/(b.time-a.time)));if(progress<1)frame=requestAnimationFrame(tick);else{frame=0;introRunning=false;setPosition(50);}}
  frame=requestAnimationFrame(tick);
 }
 function imageReady(image){return new Promise((resolve,reject)=>{
  const cleanup=()=>{image.removeEventListener('load',loaded);image.removeEventListener('error',failed);};
  const loaded=()=>{cleanup();if(image.decode)image.decode().catch(()=>{}).then(()=>resolve(image));else resolve(image);};
  const failed=()=>{cleanup();reject(new Error('Image unavailable'));};
  if(image.complete){if(image.naturalWidth)loaded();else failed();}else{image.addEventListener('load',loaded,{once:true});image.addEventListener('error',failed,{once:true});}
 });}
 function makeImage(data,side){const image=new Image();image.className='comparison-image comparison-'+side;image.width=1920;image.height=1080;image.alt=data.alt;image.decoding='async';image.draggable=false;image.sizes=sizes;image.srcset=data.srcset;image.src=data.src;return imageReady(image);}
 async function change(delta){
  if(transitioning)return;
  engage();target=(target+delta+pairs.length)%pairs.length;const selected=target,turn=++request,pair=pairs[selected];
  viewer.setAttribute('aria-busy','true');range.disabled=true;status.classList.remove('error');status.textContent='';
  try{
   // Only this requested pair is loaded; no hidden carousel images are mounted or prefetched.
   const images=await Promise.all([makeImage(pair.before,'before'),makeImage(pair.after,'after')]);
   if(turn!==request)return;
   // Keep the current pair visible until both incoming images have decoded.
   // Each slide moves as one composed before/after image, including its divider.
   transitioning=true;previous.disabled=next.disabled=true;
   const outgoing=slide,incoming=document.createElement('div'),direction=delta<0?-1:1;
   incoming.className='comparison-slide';incoming.style.setProperty('--split','50%');
   incoming.append(...images,...[...outgoing.querySelectorAll('.comparison-label,.comparison-divider')].map(node=>node.cloneNode(true)));
   outgoing.style.setProperty('--split',range.value+'%');outgoing.setAttribute('aria-hidden','true');
   incoming.style.transform=`translateX(${direction*100}%)`;viewer.append(incoming);
   if(!motion.matches){
    const timing={duration:480,easing:'cubic-bezier(.22,.61,.36,1)',fill:'forwards'};
    swipes=[outgoing.animate([{transform:'translateX(0)'},{transform:`translateX(${-direction*100}%)`}],timing),incoming.animate([{transform:`translateX(${direction*100}%)`},{transform:'translateX(0)'}],timing)];
    await Promise.allSettled(swipes.map(animation=>animation.finished));
   }
   outgoing.remove();incoming.style.transform='';swipes.forEach(animation=>animation.cancel());swipes=[];
   slide=incoming;[before,after]=images;index=selected;ready=true;
   viewer.setAttribute('aria-label',pair.title);count.innerHTML=`${index+1} <span>/</span> ${pairs.length}`;count.setAttribute('aria-label',`Comparison ${index+1} of ${pairs.length}`);
   setPosition(50);incoming.style.removeProperty('--split');
  }catch{if(turn===request){target=index;status.textContent='This comparison couldn’t load. Try another example or tap an arrow to retry.';status.classList.add('error');}}
  finally{if(turn===request){transitioning=false;previous.disabled=next.disabled=pairs.length<2;viewer.setAttribute('aria-busy','false');range.disabled=!ready;}}
 }
 range.addEventListener('input',()=>{engage();setPosition(range.value);});
 range.addEventListener('pointerdown',engage);range.addEventListener('keydown',engage);range.addEventListener('focus',engage);
 previous.addEventListener('click',()=>void change(-1));next.addEventListener('click',()=>void change(1));
 previous.disabled=next.disabled=pairs.length<2;
 const initialRequest=request;
 Promise.all([imageReady(before),imageReady(after)]).then(()=>{if(request!==initialRequest)return;ready=true;range.disabled=false;demonstrate();}).catch(()=>{if(request===initialRequest){status.textContent='The comparison images couldn’t load. Try another example using the arrows.';status.classList.add('error');}});
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)demonstrate();else if(introRunning)cancelIntro(true);},{threshold:.35});observer.observe(viewer);addEventListener('pagehide',()=>observer.disconnect(),{once:true});}
 else{visible=true;demonstrate();}
 motion.addEventListener('change',()=>{if(motion.matches){if(introRunning)cancelIntro(true);swipes.forEach(animation=>animation.finish());}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&introRunning)cancelIntro(true);else demonstrate();});
 addEventListener('pagehide',()=>{cancelIntro();swipes.forEach(animation=>animation.finish());},{once:true});
})();
