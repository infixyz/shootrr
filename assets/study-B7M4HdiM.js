const y=document.getElementById("download-pdf");function x(l){return l.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,"-").replace(/→/g," -> ").replace(/×/g," x ").replace(/[^\x20-\x7E]/g," ")}function E(l,r){const n=[];let e="";for(const t of x(l).split(/\s+/))t&&(e&&e.length+1+t.length>r?(n.push(e),e=t):e+=(e?" ":"")+t);return e&&n.push(e),n}function F(l){const r=l.dataset.title,n=[];let e=[],t=785;const m=(o,s,p,u=44)=>{t<52&&(n.push(e),e=[],t=785),e.push({s:o,size:s,bold:p,x:u,y:t}),t-=s+4},a=(o,s=10,p=!1,u=44,h=88)=>E(o,h).forEach(c=>m(c,s,p,u));a(r,21,!0,44,46),t-=9,a("English revision notes",11,!1);for(const o of l.querySelectorAll(".chapter")){t<115&&(n.push(e),e=[],t=785),t-=12,a(o.querySelector("h2").textContent,14,!0,44,65),t-=5;for(const s of o.querySelectorAll("li"))t<88&&(n.push(e),e=[],t=785),a(s.querySelector("strong").textContent,11,!0,44,80),a(s.querySelector("p").textContent,10,!1,54,87),t-=5}t-=9,a(l.querySelector(".source").textContent,9,!1,44,98),e.length&&n.push(e);const i=["","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"],d=[],T=o=>o.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");n.forEach((o,s)=>{const p=i.length+1,u=p+1;d.push(p+" 0 R");const h=o.map(c=>"BT /F"+(c.bold?2:1)+" "+c.size+" Tf 1 0 0 1 "+c.x+" "+c.y+" Tm ("+T(c.s)+") Tj ET").join(`
`)+`
BT /F1 9 Tf 1 0 0 1 44 27 Tm (Revision notes | Page `+(s+1)+" of "+n.length+`) Tj ET
`;i.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+u+" 0 R >>","<< /Length "+h.length+` >>
stream
`+h+"endstream")}),i[0]="<< /Type /Catalog /Pages 2 0 R >>",i[1]="<< /Type /Pages /Kids ["+d.join(" ")+"] /Count "+n.length+" >>";let f=`%PDF-1.4
`;const g=[0];i.forEach((o,s)=>{g.push(f.length),f+=s+1+` 0 obj
`+o+`
endobj
`});const R=f.length;return f+=`xref
0 `+g.length+`
0000000000 65535 f 
`+g.slice(1).map(o=>String(o).padStart(10,"0")+` 00000 n 
`).join("")+`trailer
<< /Size `+g.length+` /Root 1 0 R >>
startxref
`+R+`
%%EOF
`,new Blob([f],{type:"application/pdf"})}y&&y.addEventListener("click",()=>{const l=document.getElementById("notes"),r=URL.createObjectURL(F(l)),n=document.createElement("a");n.href=r,n.download=location.pathname.split("/").pop().replace(/\.html$/,"")+"-revision-notes.pdf",document.body.appendChild(n),n.click(),n.remove(),setTimeout(()=>URL.revokeObjectURL(r),1e3)});
