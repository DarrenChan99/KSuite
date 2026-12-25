/* Copy to agent button. <button class="k-copy" data-k-copy></button> then kCopy(button, () => text).
   The Claude, Codex and Gemini logos are files in logos/, next to this script. */
{const base=new URL('logos/',document.currentScript.src).href;
const who='<span class="who" aria-hidden="true">'+['claude','codex','gemini'].map(n=>`<span><img src="${base+n}.svg" alt=""></span>`).join('')+'</span>';
const cp='<svg class="cp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9.2" y="8" width="13.3" height="14.8" rx="2.2"/><path d="M5.6 15.6H3.7a2.2 2.2 0 0 1-2.2-2.2V3.4a2.2 2.2 0 0 1 2.2-2.2h8.9a2.2 2.2 0 0 1 2.2 2.2v1"/></svg>';
self.kCopy=(b,text,label='Copy to agent')=>{b.innerHTML=who+'<span class="t"></span>'+cp;const t=b.querySelector('.t');t.textContent=label;
 if(text)b.onclick=async()=>{const s=text();let ok=true;try{await navigator.clipboard.writeText(s)}catch{ok=false}
  if(!ok){let d=document.createElement('dialog');d.style.cssText='background:#212121;color:#ededed;border:1px solid #4a4a4a;border-radius:14px;max-width:min(700px,92vw);padding:18px';d.innerHTML='<p>Copying was blocked. Select the text and copy it.</p><textarea style="width:100%;height:300px;margin:12px 0;background:#191919;border:1px solid #303030;border-radius:10px;padding:10px;font:13px/1.5 monospace"></textarea><form method="dialog"><button class="btn">Close</button></form>';d.querySelector('textarea').value=s;document.body.append(d);d.onclose=()=>d.remove();d.showModal();return}
  t.textContent='Copied';clearTimeout(b._t);b._t=setTimeout(()=>t.textContent=label,1600)}}
document.querySelectorAll('[data-k-copy]').forEach(b=>kCopy(b,b.dataset.kCopy?()=>b.dataset.kCopy:null))}
