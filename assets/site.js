// 01 — ตั้งค่าระบบ (แก้ข้อความในเครื่องหมายคำพูดได้)
const CONFIG = {
    latestNews: 3, // จำนวนข่าวหน้าแรก
    searchPlaceholder: 'ค้นหาข้อมูล…', // ข้อความช่องค้นหา
    allCategories: 'ทุกหมวด', // ตัวเลือกหมวดหมู่
    emptyMessage: 'ไม่พบข้อมูล', // เมื่อค้นหาไม่พบ
    footnoteHeading: 'เชิงอรรถ', // หัวข้อเชิงอรรถ
    readMore: 'อ่านเพิ่มเติม →' // ข้อความลิงก์
};
const app=document.querySelector('#app'), page=document.body.dataset.page;
const labels={about:'เกี่ยวกับศูนย์',team:'บุคลากร',research:'งานวิจัย',publications:'ผลงานวิชาการ',news:'ข่าวสารและกิจกรรม',knowledge:'คลังความรู้',contact:'ติดต่อเรา'};

// 02 — เครื่องมือสร้างองค์ประกอบและโหลด JSON
function el(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function safe(url){try{const u=new URL(url,location.href);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
async function load(k){const r=await fetch('data/'+k+'.json',{cache:'no-cache'});if(!r.ok)throw Error('data/'+k+'.json: '+r.status);const d=await r.json();if(!Array.isArray(d))throw Error('JSON ต้องเป็นรายการ []');return d}

// 03 — ระบบตัวหนา ตัวเอียง หมายเหตุ และเชิงอรรถ
let serial=0;
function rich(text,notes={}){const root=el('div','','rich');const prefix='fn-'+(++serial)+'-';const used=new Map();let occurrence=0;
function inline(parent,str,depth=0){if(depth>8){parent.append(document.createTextNode(str));return}const re=/(\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[\^([\w-]+)\]|\[([^\]\n]+)\]\(([^)\n]+)\))/g;let last=0;for(const m of str.matchAll(re)){parent.append(document.createTextNode(str.slice(last,m.index)));let n;if(m[2]||m[3]||m[4]){n=el(m[4]?'em':'strong');if(m[2]){const em=el('em',m[2]);n.append(em)}else n.textContent=m[3]||m[4]}else if(m[5]){const k=m[5];if(!Object.prototype.hasOwnProperty.call(notes,k)){n=el('span',m[0]);n.title='ไม่พบเชิงอรรถ'}else{n=el('sup');const a=el('a',k);a.href='#'+prefix+k;a.id=prefix+'ref-'+(++occurrence);if(!used.has(k))used.set(k,[]);used.get(k).push(a.id);n.append(a)}}else{const url=safe(m[7]);n=el(url?'a':'span',m[6]);if(url)n.href=url}parent.append(n);last=m.index+m[0].length}parent.append(document.createTextNode(str.slice(last)))}
for(const part of String(text||'').split(/(\[note\][\s\S]*?\[\/note\])/g)){if(!part.trim())continue;if(part.startsWith('[note]')&&part.endsWith('[/note]')){const n=el('aside','','note');inline(n,part.slice(6,-7));root.append(n)}else for(const para of part.trim().split(/\n\s*\n/)){const n=el('p');inline(n,para);root.append(n)}}
if(used.size){const section=el('section','','footnotes');section.append(el('h4',CONFIG.footnoteHeading));for(const [k,refs] of used){const n=el('p');n.id=prefix+k;n.append(el('strong',k+'. '));inline(n,String(notes[k]),1);for(const [i,ref] of refs.entries()){const a=el('a',' ↩'+(refs.length>1?i+1:''));a.href='#'+ref;a.setAttribute('aria-label','กลับไปยังข้อความอ้างอิง');n.append(a)}section.append(n)}root.append(section)}return root}

// 04 — สร้างการ์ดข้อมูล
function card(d){const c=el('article','','card');if(d.image&&safe(d.image)){const i=el('img');i.src=safe(d.image);i.alt=d.title||'';i.loading='lazy';c.append(i)}c.append(el('small',[d.category,d.date].filter(Boolean).join(' · ')),el('h3',d.title),el('p',d.name_en),rich(d.description,d.footnotes||{}));if(d.email)c.append(el('p',d.email));if(d.url&&safe(d.url)){const a=el('a',CONFIG.readMore);a.href=safe(d.url);c.append(a)}return c}

// 05 — ระบบค้นหาและกรอง
function renderList(data){const f=el('div','','filters'),q=el('input'),s=el('select'),g=el('div','','grid');q.placeholder=CONFIG.searchPlaceholder;q.setAttribute('aria-label','ค้นหาข้อมูล');s.setAttribute('aria-label','หมวดหมู่');for(const cat of ['',...new Set(data.map(d=>d.category).filter(Boolean))]){const o=el('option',cat||CONFIG.allCategories);o.value=cat;s.append(o)}f.append(q,s);app.append(f,g);function update(){g.replaceChildren();const items=data.filter(d=>(!s.value||d.category===s.value)&&JSON.stringify(d).toLowerCase().includes(q.value.toLowerCase()));for(const d of items)g.append(card(d));if(!items.length)g.append(el('p',CONFIG.emptyMessage))}q.oninput=s.onchange=update;update()}

// 06 — เริ่มต้นแสดงหน้าเว็บ
(async()=>{try{if(page==='index'){app.replaceChildren(el('h2','ข่าวสารล่าสุด'));const g=el('div','','grid');app.append(g);try{const news=await load('news');news.sort((a,b)=>(b.date||'').localeCompare(a.date||''));news.slice(0,CONFIG.latestNews).forEach(d=>g.append(card(d)))}catch(e){g.append(el('p','โหลดข่าวไม่สำเร็จ: '+e.message))}app.append(el('h2','สำรวจเว็บไซต์'));const links=el('div','','grid');for(const [k,v] of Object.entries(labels)){const a=el('a',v,'card');a.href=k+'.html';links.append(a)}app.append(links)}else{const data=await load(page);app.replaceChildren();renderList(data)}}catch(e){app.replaceChildren(el('p','โหลดข้อมูลไม่สำเร็จ: '+e.message+' — ตรวจสอบชื่อไฟล์และรูปแบบ JSON'))}})();