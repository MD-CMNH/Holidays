/* ระบบงานบุคคล ส่วนเพิ่ม: ขาดงาน/มาสาย, ผิดระเบียบ/อุบัติการณ์, สรุปรายปี (KPI), กฎระเบียบ + การรับทราบ,
   ใบสมัครออนไลน์ + ชุดเอกสาร, คลังข้อสอบ A/B, ประเมินภาคปฏิบัติ, เกียรติบัตร
   ไฟล์นี้ใช้ตัวแปรและฟังก์ชันจาก index.html (db, st, commit, openForm ฯลฯ) และลงทะเบียนผ่านตัวแปร X */
(function(){
const ETYPE={staff:'พนักงาน',intern:'นักศึกษาฝึกงาน',external:'บุคคลภายนอก'};
const ABS={absent:'ขาดงาน',late:'มาสาย',early:'กลับก่อนเวลา'};
const ACOLOR={absent:'var(--c-warn)',late:'var(--c-personal)',early:'var(--c-other)'};
const APPST={new:'ใหม่',review:'กำลังพิจารณา',interview:'นัดสัมภาษณ์',hired:'รับเข้าทำงานแล้ว',rejected:'ไม่ผ่าน'};
const APPC={new:'var(--c-swap)',review:'var(--c-personal)',interview:'var(--c-sale)',hired:'var(--c-vacation)',rejected:'var(--c-unpaid)'};
const FILEK={photo:'รูปถ่าย',idcard:'สำเนาบัตรประชาชน',education:'วุฒิการศึกษา',other:'เอกสารอื่นๆ'};
/* interns once had their own 5-question set; they now take orient_staff like everyone else */
const hasIntern=L=>(L||[]).some(x=>x.key==='orient_intern');
const exNorm=L=>!hasIntern(L)?L:L.filter(x=>x.key!=='orient_intern').map(x=>Object.assign({},x,{after:(x.after||[]).filter(k=>k!=='orient_intern')},x.key==='orient_staff'?{audience:[...new Set((x.audience||[]).concat('intern'))]}:{}));
const DEF_EXAMS=[
  {key:'orient_staff',name:'ปฐมนิเทศพนักงานใหม่',audience:['staff','intern'],count:20,passPct:100,after:[]},
  {key:'theory',name:'ภาคทฤษฎี',audience:['staff','intern','external'],count:100,passPct:80,after:['orient_staff']}];
const ST=(name,items)=>({name,points:10,items});
/* ภาคปฏิบัติ 10 ฐาน ตามที่ประชุม (กระดาน): อุปกรณ์, V/S+GCS, O2, Suction+Feed, เคลื่อนย้าย/จัดท่า, ห้ามเลือด, อาบน้ำ, บริการ, สื่อสาร, ป้องกันการติดเชื้อ */
const DEF_PRACTICAL={ver:2,passScore:80,stations:[
  ST('การเตรียมและ set อุปกรณ์ (Foley, NG, IV)',['เตรียมอุปกรณ์ครบตามหัตถการ ตรวจวันหมดอายุ','set อุปกรณ์สวนปัสสาวะ (Foley) ถูกต้อง ปราศจากเชื้อ','set อุปกรณ์ใส่สายให้อาหาร (NG) ถูกต้อง','set อุปกรณ์ให้สารน้ำ (IV) ถูกต้อง','เก็บและทำความสะอาดอุปกรณ์หลังใช้']),
  ST('V/S + GCS',['เตรียมอุปกรณ์วัดสัญญาณชีพครบ','วัด T, PR, RR, BP, O₂ sat ถูกวิธี','บอกค่าปกติทั้ง 5 ค่าได้ถูกต้อง','ประเมิน GCS (E, V, M) ได้ถูกต้อง','บันทึกและรายงานค่าผิดปกติทันที']),
  ST('การให้ออกซิเจน (O₂)',['บอกชนิดอุปกรณ์ได้: Cannula, Simple mask, Mask with bag, Collar mask','ต่ออุปกรณ์และเปิดอัตราการไหลตามแผนการรักษา','ใส่อุปกรณ์ให้ผู้ป่วยถูกวิธี','ใช้ Ambu bag ได้ถูกต้อง','ข้อควรระวังและความปลอดภัยในการใช้ O₂']),
  ST('Suction + Feed',['เตรียมอุปกรณ์ Suction และตั้งแรงดูดเหมาะสม','เทคนิคการดูดเสมหะถูกต้อง ระยะเวลาไม่เกินที่กำหนด','สังเกตอาการและข้อควรระวังระหว่างดูดเสมหะ','ทดสอบตำแหน่งสายก่อนให้อาหาร (Test สาย)','จัดท่าศีรษะสูง ให้อาหารถูกวิธี สังเกตอาการสำลัก']),
  ST('การเคลื่อนย้ายผู้ป่วย + จัดท่า / ป้องกันแผลกดทับ',['ประเมินความพร้อมก่อนเคลื่อนย้าย','ใช้หลักการยกและอุปกรณ์ช่วยอย่างปลอดภัย','จัดท่าถูกต้อง ป้องกันแผลกดทับ','พลิกตะแคงตัวตามเวลาที่กำหนด','ป้องกันการพลัดตกหกล้ม']),
  ST('การห้ามเลือด',['ประเมินบาดแผลและความรุนแรง','สวมอุปกรณ์ป้องกันก่อนสัมผัสเลือด','กดห้ามเลือดถูกวิธี','ทำแผล / พันแผลถูกต้อง','รายงานและบันทึกเหตุการณ์']),
  ST('การอาบน้ำผู้ป่วย',['เตรียมอุปกรณ์และน้ำอุณหภูมิเหมาะสม','อาบน้ำ / เช็ดตัวถูกขั้นตอน','ดูแลช่องปากและผิวหนัง','รักษาความเป็นส่วนตัวของผู้ป่วย','ป้องกันการลื่นล้มและความหนาว']),
  ST('การบริการ',['ทักทายและแนะนำตัวอย่างสุภาพ','ตอบสนองความต้องการของผู้ป่วยทันท่วงที','ดูแลด้วยความเคารพ รักษาศักดิ์ศรีผู้สูงอายุ','แต่งกายและปฏิบัติตามระเบียบ']),
  ST('การสื่อสาร',['สื่อสารกับผู้ป่วยและญาติชัดเจน สุภาพ','ส่งเวรครบถ้วนตามแบบฟอร์ม','รายงานอาการผิดปกติต่อหัวหน้าทันที','บันทึก White Note ครบถ้วน ลงชื่อทุกครั้ง']),
  ST('การป้องกันการติดเชื้อ',['ล้างมือครบ 7 ขั้นตอน ตามจังหวะที่กำหนด','สวม-ถอดอุปกรณ์ป้องกันถูกวิธี','ทิ้งขยะติดเชื้อถูกประเภท','ทำความสะอาดอุปกรณ์และพื้นที่ถูกวิธี'])]};
/* the earlier example stations; settings still holding exactly these are moved to the stations above */
const OLD_PRAC=['การล้างมือและการป้องกันการติดเชื้อ','การวัดสัญญาณชีพ','การเคลื่อนย้ายและจัดท่าผู้สูงอายุ','การดูแลความสะอาดร่างกาย','การให้อาหารทางปากและทางสายยาง','การจัดยาและให้ยาตามแผนการรักษา','การดูแลการขับถ่าย','การช่วยชีวิตขั้นพื้นฐาน (CPR)','การบันทึก White Note และการลงชื่อ','การสื่อสารและการส่งเวร'];
const DEF_RULES={version:'1',updated:'',sections:[
  {title:'วัฒนธรรมองค์กร',body:'- ดูแลผู้รับบริการด้วยความเคารพ ใส่ใจ และรักษาศักดิ์ศรีของผู้สูงอายุทุกคน\n- ทำงานเป็นทีม ช่วยเหลือกัน และส่งเวรให้ครบถ้วนทุกครั้ง\n- ตรงต่อเวลา ถ้ามาสาย ลา หรือแลกเวร ต้องแจ้งหัวหน้าล่วงหน้า'},
  {title:'การใช้อุปกรณ์',body:'- ใช้อุปกรณ์ของหน่วยงานตามวัตถุประสงค์ ดูแลรักษา และทำความสะอาดหลังใช้งาน\n- อุปกรณ์ชำรุดหรือสูญหาย ให้แจ้งหัวหน้าทันที\n- ห้ามนำอุปกรณ์หรือเวชภัณฑ์ออกนอกหน่วยงานโดยไม่ได้รับอนุญาต'},
  {title:'การสื่อสาร',body:'- พูดจาสุภาพกับผู้รับบริการ ญาติ และเพื่อนร่วมงาน\n- ข้อมูลผู้รับบริการเป็นความลับ ห้ามถ่ายรูปหรือเผยแพร่ในโซเชียลมีเดีย\n- เรื่องสำคัญให้สื่อสารผ่านช่องทางที่หน่วยงานกำหนด และบันทึกไว้ทุกครั้ง'},
  {title:'สิ่งที่ห้ามพูดและห้ามทำ',body:'- ห้ามใช้คำพูดหยาบคาย ดูถูก ตะคอก หรือข่มขู่ผู้รับบริการ\n- ห้ามทำร้ายร่างกายหรือจิตใจ และห้ามละทิ้งหน้าที่ระหว่างเวร\n- ห้ามรับเงินหรือสิ่งของจากผู้รับบริการหรือญาติโดยไม่แจ้งหน่วยงาน\n- ห้ามดื่มสุราหรือใช้สารเสพติดระหว่างปฏิบัติงาน'},
  {title:'การแต่งกาย',body:'- แต่งเครื่องแบบตามที่หน่วยงานกำหนด สะอาด เรียบร้อย\n- เล็บสั้น ไม่ทาสีเล็บ ผมยาวต้องรวบให้เรียบร้อย\n- สวมรองเท้าหุ้มส้นที่ไม่ลื่น ไม่ใส่เครื่องประดับที่อาจเป็นอันตรายต่อผู้รับบริการ'}]};
const DEF_CERT={validYears:1,topics:'ภาคทฤษฎี และภาคปฏิบัติ 10 ฐาน',signers:[{name:'นางกรรณิการ์ วิฑูรย์',title:'ผู้รับรอง'}]};
Object.assign(DEFAULT_SETTINGS,{exams:DEF_EXAMS,practical:DEF_PRACTICAL,rules:DEF_RULES,cert:DEF_CERT,
  incidentKinds:['ผิดระเบียบ','อุบัติการณ์ / ความเสี่ยง','ข้อร้องเรียน','ชมเชย / พฤติกรรมดี'],incidentLevels:['เล็กน้อย','ปานกลาง','รุนแรง'],
  positions:['ผู้ช่วยพยาบาล','พยาบาลวิชาชีพ','ผู้ดูแลผู้สูงอายุ','แม่บ้าน / ผู้ช่วยทั่วไป','ธุรการ']});
const NEW=['absences','incidents','acks','applicants','questions','attempts','practicals','certs'];
NEW.forEach(t=>{TABLES.push(t);if(!db[t])db[t]=[]});
HR_TABLES.push('absences','incidents','acks','attempts','practicals','certs');
{const ms=mergeSettings;mergeSettings=function(x){const o=ms(x),P=o.practical;
  if(P&&!P.ver&&Array.isArray(P.stations)&&P.stations.map(t=>t.name).join('|')===OLD_PRAC.join('|'))o.practical=Object.assign(JSON.parse(JSON.stringify(DEF_PRACTICAL)),{passScore:P.passScore||80});
  const Cc=o.cert;if(Cc&&Array.isArray(Cc.signers)&&Cc.signers.map(g=>(g.name||'')+'/'+(g.title||'')).join('|')==='/ผู้อำนวยการ|/หัวหน้าฝ่ายบุคคล')o.cert=Object.assign({},Cc,{signers:JSON.parse(JSON.stringify(DEF_CERT.signers))});X.exOld=!(x&&x.exams&&x.exams.length)||hasIntern(x.exams);o.exams=exNorm(o.exams);return o}}
db.settings=mergeSettings(db.settings);db.logos=db.logos||{};
REC.push(['absence','ขาด / สาย','absences'],['incident','ผิดระเบียบ / อุบัติการณ์','incidents']);
Object.assign(TBL,{absence:'absences',incident:'incidents',question:'questions',practical:'practicals',cert:'certs',applicant:'applicants',attempt:'attempts'});
Object.assign(EMPKEY,{absence:'empId',incident:'empId'});
X.multi.push('incident');
const ti=TABS.findIndex(t=>t[0]==='lookup');
TABS.splice(ti,0,['kpi','สรุปรายปี / KPI'],['exams','สอบ / ประเมิน'],['apps','ใบสมัคร'],['rules','กฎระเบียบ']);
st.exTab='status';st.bank='orient_staff';st.appSt='';

const S=()=>db.settings;
const exams=()=>(S().exams&&S().exams.length?S().exams:DEF_EXAMS);
const exOf=k=>exams().find(x=>x.key===k);
const etype=e=>(e&&e.etype)||'staff';
const yr=d=>String(d||'').slice(0,4)===String(st.year);
const coFull=code=>coName(code)||S().org||'';
const beYear=()=>new Date().getFullYear()+543;
const thLong=s=>{const d=pd(s);return isNaN(d)?'-':d.toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'})};
const lines2html=t=>{const L=String(t||'').split('\n');let h='',ul=false;L.forEach(l=>{const m=/^\s*[-•]\s*(.*)$/.exec(l);if(m){if(!ul){h+='<ul>';ul=true}h+=`<li>${esc(m[1])}</li>`}else{if(ul){h+='</ul>';ul=false}if(l.trim())h+=`<p>${esc(l)}</p>`}});if(ul)h+='</ul>';return h};
async function saveSettings(fn,msg){if(!isOwner())return toast('รหัสแอดมินแก้การตั้งค่าไม่ได้ ต้องใช้รหัสเจ้าของระบบ');const s=clone(db.settings);fn(s);if(await commit([{action:'upsert',table:'settings',row:{id:'main',json:JSON.stringify(s)}},auditOp(msg)]))toast(msg+' แล้ว');}
const rows=(t,id)=>(db[t]||[]).filter(x=>x.empId===id);
const css=document.createElement('style');css.textContent=`
.fail-row{background:#FFD6DD}.fail-row td{color:#000}
.pf{display:inline-flex;gap:4px}.pf label{white-space:nowrap;border:2px solid var(--border);border-radius:6px;padding:2px 8px;font-size:13px;font-weight:700;cursor:pointer;background:var(--surface)}
.pf input{position:absolute;opacity:0;width:1px;height:1px}
.pf label:has(input[value="1"]:checked){background:var(--c-vacation);color:#000}
.pf label:has(input[value="0"]:checked){background:var(--c-warn);color:#000}
.station{border:var(--bw) solid var(--border);border-radius:var(--radius-s);margin-bottom:12px;overflow:hidden}
.station h4{margin:0;padding:6px 10px;background:var(--sunk);border-bottom:2px solid var(--border);display:flex;justify-content:space-between;gap:8px;font-size:15px}
.station .it{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 10px;border-bottom:1px solid var(--border)}
.station[hidden]{display:none}.stimg{display:block;width:100%;aspect-ratio:16/9;max-height:380px;object-fit:cover;object-position:center 25%;background:var(--sunk)}
.sthint{display:block;margin-top:6px;font-size:13.5px;line-height:1.5;color:var(--muted)}.sthint ul{margin:0;padding:0;list-style:none}.sthint li{position:relative;padding-left:18px}.sthint li::before{content:"";position:absolute;left:3px;top:.62em;width:6px;height:6px;border-radius:50%;background:var(--brand)}
.hidehint .sthint{display:none!important}
.stmedia{position:relative;display:block;width:100%;aspect-ratio:16/9;max-height:380px;overflow:hidden;background:var(--sunk)}.stmedia img,.stmedia video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 25%}.stmedia video{opacity:0;transition:opacity .3s}.stmedia video.on{opacity:1}
.pghero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);padding:0;overflow:hidden}.pghero .bd{padding:22px;display:grid;gap:12px;align-content:center}.pghero h2{margin:0;font-size:24px}.pghero .stmedia{height:100%;min-height:230px;max-height:none}
.pgnum{display:flex;gap:20px;flex-wrap:wrap}.pgnum b{display:block;font-family:Mitr,sans-serif;font-size:26px;line-height:1.15;color:var(--brand)}.pgnum span{font-size:13px;color:var(--muted)}
.pggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(185px,1fr));gap:14px;margin:0 0 22px}
.pgcard{position:relative;display:flex;flex-direction:column;padding:0;text-align:left;border:1px solid var(--border);border-radius:16px;overflow:hidden;background:var(--surface);color:var(--ink);font:inherit;cursor:pointer;box-shadow:var(--sh);transition:transform .18s,box-shadow .18s;animation:pgin .4s both;animation-delay:calc(var(--i)*40ms)}
.pgcard:hover{transform:translateY(-4px);box-shadow:var(--sh-l);border-color:var(--brand)}.pgcard:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.pgcard .no{position:absolute;left:10px;top:10px;z-index:1;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--brand);color:var(--brand-ink);font-family:Mitr,sans-serif;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.pgcard .bd{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px;flex:1}.pgcard .bd b{line-height:1.4;flex:1}.pgcard small{color:var(--muted);font-size:13px}
.pgtag{display:inline-block;align-self:flex-start;font-size:12.5px;font-weight:600;border-radius:99px;padding:2px 10px;background:#FEF3C7;color:#78350F}.pgtag.ok{background:#D1FAE5;color:#065F46}
@keyframes pgin{from{opacity:0;transform:translateY(10px)}}
.pgi{border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:var(--surface)}.pgi.w{border-left:5px solid #F59E0B}.pgi>.h{display:flex;gap:10px;align-items:flex-start}.pgi .n{flex:none;width:28px;height:28px;border-radius:50%;background:var(--sunk);display:grid;place-items:center;font-weight:700;font-size:14px;color:var(--brand)}
.pgi .h>div{flex:1;min-width:0}.pgi .ask{margin-top:8px;padding:8px 12px;border-radius:10px;background:#FEF3C7;color:#78350F;font-size:13.5px}.pgi .ac{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.mfoot[hidden]{display:none}.pgst{margin-right:auto}.pgst:empty{display:none}.pgsteps{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 10px;margin-bottom:6px}.pgsteps button{flex:none;min-width:40px;height:40px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;font-weight:600;cursor:pointer}.pgsteps button[aria-current=true]{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}.pgsteps button.w::after{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#F59E0B;margin-left:4px;vertical-align:middle}
@media(max-width:700px){.pgst{flex:1 0 100%}.pghero{grid-template-columns:1fr}.pghero .bd{padding:16px}.pghero .stmedia{min-height:0;height:auto}.pggrid{grid-template-columns:1fr 1fr;gap:10px}.pgcard .bd{padding:10px 11px 12px}.pgcard .bd b{font-size:14.5px}.pgcard .no{width:30px;height:30px;left:7px;top:7px}.station .it:has(.pf){flex-direction:column;align-items:stretch}.station .pf{display:grid;grid-template-columns:1fr 1fr;gap:8px}.station .pf label{text-align:center;min-height:44px;display:grid;place-items:center;border-radius:10px;font-size:15px}}
@media(prefers-reduced-motion:reduce){.pgcard{animation:none;transition:none}.pgcard:hover{transform:none}}
@media print{.stmedia video{display:none}}
.stnav{display:flex;gap:4px;width:100%;margin-top:6px}.stnav button{flex:1 1 0;min-width:0;height:36px;padding:0;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:inherit;font:inherit;font-weight:600;cursor:pointer}
.stnav button[data-s=ok]{background:var(--c-vacation);color:#000}.stnav button[data-s=bad]{background:var(--c-warn);color:#000}.stnav button[data-s=part]{background:var(--c-personal);color:#000}.stnav button[aria-current=true]{outline:3px solid var(--ink);outline-offset:1px}
.station .it:last-child{border-bottom:0}.station .it.bad{background:#FFD6DD;color:#000}
.bigscore{font-family:Mitr,sans-serif;font-size:42px;font-weight:600;line-height:1}
.pg{background:#fff;color:#000;border:2px solid #000;padding:28px 32px;margin:0 0 18px;min-height:900px;position:relative}
.pg h2,.pg h3{color:#000}.pg table{width:100%;border-collapse:collapse;font-size:14px}.pg td,.pg th{border:1px solid #000;padding:5px 8px;text-align:left;vertical-align:top}
.pg img.doc{max-width:100%;max-height:820px;display:block;margin:8px auto;border:1px solid #999}
.pg .phead{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:14px}
.pg .pno{position:absolute;right:16px;bottom:10px;font-size:12px}
.cert{--ct:#0e4a55;--cg:#a8843a;position:relative;background:#fffdf7;color:#1d2b2f;aspect-ratio:277/190;container-type:inline-size;font-family:Sarabun,"IBM Plex Sans Thai",sans-serif;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;border-radius:2px;box-shadow:0 2px 12px rgba(0,0,0,.12)}
.cert svg.frame{position:absolute;inset:0;width:100%;height:100%}
.cert .ci{position:absolute;inset:6.6cqw 12.5cqw 7.4cqw;display:flex;flex-direction:column;align-items:center;text-align:center}
.cert .clogo{height:6cqw;max-width:22cqw;object-fit:contain}
.cert .cco{font-size:1.75cqw;font-weight:700;color:var(--ct);letter-spacing:.02em;margin-top:.5cqw}
.cert .ctl{font-family:Mitr,sans-serif;font-weight:600;font-size:5.6cqw;line-height:1.15;color:var(--ct);margin-top:1cqw}
.cert .cen{font-size:1.25cqw;letter-spacing:.55em;color:var(--cg);font-weight:700;margin:.2cqw 0 0 .55em}
.cert .ci>*{flex:none}.cert .orn{width:30cqw;height:2cqw;margin:.6cqw 0 .4cqw}
.cert .clead{font-size:1.75cqw}
.cert .cnm{font-family:Charmonman,Mitr,serif;font-weight:700;font-size:5cqw;line-height:1.35;color:var(--ct);padding:0 4cqw;border-bottom:.15cqw solid var(--cg);min-width:46cqw;margin:1.4cqw 0 1cqw}
.cert .ctx{font-size:1.75cqw;line-height:1.55}.cert .ctx b{color:var(--ct)}
.cert .cdate{font-size:1.6cqw;margin-top:.6cqw}
.cert .cbot{margin-top:auto;width:100%;display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:2cqw}
.cert .seal{width:10.5cqw;height:10.5cqw;justify-self:start}
.cert .csg{text-align:center;font-size:1.6cqw;min-width:28cqw}
.cert .csg img{height:7.6cqw;max-width:28cqw;object-fit:contain;display:block;margin:0 auto -1.2cqw}
.cert .csg .ln{border-top:.12cqw dotted #555;margin:0 2cqw .4cqw;height:0}.cert .csg .sp{height:6.4cqw}
.cert .csg .sn{font-weight:700}.cert .csg .stt{color:var(--ct);font-weight:700}
.cert .cmeta{justify-self:end;text-align:right;font-size:1.25cqw;line-height:1.6;color:#4a5a5e}.cert .cmeta b{color:var(--ct)}
.cert .foot{position:absolute;left:0;right:0;bottom:4.7cqw;font-size:.9cqw;color:#6b7a7e;text-align:center}
.cm{--g:#0b5a52;--g2:#127a6f;--au:#b08a35;position:relative;container-type:inline-size;overflow:hidden;background:#fbfaf4;color:#1f2a2a;font-family:Sarabun,"IBM Plex Sans Thai",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;box-shadow:0 2px 12px rgba(0,0,0,.12);line-height:1.35}
.cm.land{aspect-ratio:277/190}.cm.port{aspect-ratio:190/277;max-width:640px;margin:0 auto}
.cm svg.cmbg{position:absolute;inset:0;width:100%;height:100%}
.cm img{mix-blend-mode:multiply}
.cm .cmno{position:absolute;top:3.2cqw;right:4cqw;font-size:1.15cqw;letter-spacing:.04em;line-height:1.7;color:#333}
.cm .cml{position:absolute;left:11.5cqw;width:50cqw;top:2.4cqw;bottom:2.6cqw;display:flex;flex-direction:column;align-items:center;text-align:center}
.cm .cmbiglogo{height:8cqw}.cm .cmbiglogo.wide{height:11cqw;max-width:30cqw;object-fit:contain;margin-bottom:.6cqw}.cm .cmlogo.wide img{height:12cqw;max-width:40cqw;object-fit:contain}.cm .cmlogo.big.wide img{height:16cqw;max-width:50cqw}.cm .cmband img.wide{border-radius:.6cqw;height:6cqw;padding:.3cqw .8cqw}
.cm .cmbrand{font-family:Cinzel,serif;font-weight:700;font-size:3.5cqw;line-height:1;color:var(--g2);margin-top:-.3cqw}
.cm .cmby{font-size:1.5cqw;font-weight:700;color:var(--g2)}
.cm .cmT{font-family:Cinzel,serif;font-weight:700;font-size:5.6cqw;line-height:1.05;letter-spacing:.04em;color:#1b2422;margin-top:.8cqw}.cm .cmT.gold{color:var(--au)}
.cm .cmof{font-family:Cinzel,serif;font-size:1.9cqw;letter-spacing:.12em;display:flex;align-items:center;gap:1.4cqw;color:#1b2422;margin-top:.2cqw}
.cm .cmof i{display:block;width:6cqw;height:.12cqw;background:var(--au);position:relative}.cm .cmof i::after{content:"";position:absolute;right:-.4cqw;top:-.35cqw;width:.8cqw;height:.8cqw;background:var(--au);transform:rotate(45deg)}.cm .cmof i:first-child::after{right:auto;left:-.4cqw}
.cm .cmlead{font-size:1.55cqw;margin-top:1.4cqw}
.cm .cmname{font-family:Mitr,sans-serif;font-weight:600;font-size:3.4cqw;color:var(--g2);padding:0 3cqw .2cqw;border-bottom:.15cqw solid var(--au);min-width:36cqw;margin:.2cqw 0 .9cqw}
.cm .cmtx{font-size:1.5cqw;line-height:1.5}.cm .cmcourse{font-size:1.9cqw;color:var(--g2);font-weight:500}
.cm .cmpill{border:.15cqw solid var(--g2);border-radius:2.4cqw;padding:.4cqw 3.4cqw .5cqw;font-size:2cqw;color:var(--g2);display:flex;flex-direction:column;line-height:1.2;margin:.9cqw 0}.cm .cmpill small{font-size:1.5cqw;font-weight:700}
.cm .cmtx2{font-size:1.4cqw;line-height:1.6}
.cm .cmsigns{display:flex;gap:4cqw;margin-top:auto;justify-content:center}
.cm .cmsg{text-align:center;font-size:1.2cqw;line-height:1.45;min-width:19cqw}.cm .cmsg img{height:5cqw;max-width:20cqw;object-fit:contain;display:block;margin:0 auto -.8cqw;mix-blend-mode:normal}.cm .cmsg .sp{height:5cqw}
.cm .cmsg .ln{border-top:.1cqw solid #444;margin:0 .5cqw .3cqw}.cm .cmsg .sn{font-weight:700;font-size:1.35cqw}
.cm .cmsealpos{position:absolute;left:2.6cqw;bottom:2.4cqw;width:13cqw}
.cm svg.cmseal{width:100%;display:block}
.cm .cmpanel{position:absolute;right:3cqw;top:9cqw;width:33.5cqw;bottom:11cqw;border:.15cqw solid #d9bf7a;border-radius:1.6cqw;background:rgba(255,255,255,.55);padding:1.2cqw 1.4cqw;display:flex;flex-direction:column}
.cm .cmph{align-self:flex-start;background:var(--g);color:#fff;font-weight:700;font-size:1.35cqw;padding:.3cqw 1.2cqw;border-radius:.5cqw;margin:-2.4cqw 0 .6cqw}
.cm .cmlv{display:grid;grid-template-columns:8.8cqw 4.2cqw 1fr;gap:.7cqw;align-items:center;flex:1;border-bottom:.08cqw solid #ddd;padding:.3cqw .4cqw;border-radius:.6cqw}.cm .cmlv:last-of-type{border-bottom:0}
.cm .cmlv .a{display:flex;flex-direction:column;color:var(--lc);font-size:.85cqw;white-space:nowrap;font-weight:700;line-height:1.35}.cm .cmlv .a b{font-size:1.6cqw}
.cm .cmlv .b{display:flex;flex-direction:column;font-size:.9cqw;line-height:1.4;white-space:nowrap}.cm .cmlv .b b{color:var(--lc);font-size:1.1cqw;margin-bottom:.1cqw}
.cm .cmlv svg.lvi{width:4.2cqw;height:4.2cqw}
.cm .cmlv.on{background:color-mix(in srgb,var(--lc) 12%,transparent);outline:.15cqw solid var(--lc)}
.cm .cmpfoot{margin-top:auto;display:flex;gap:1cqw;align-items:flex-end;padding-top:.5cqw}.cm .cmnote{font-size:.85cqw;color:#667;line-height:1.4}
.cm .cmqr{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:1.3cqw;line-height:1.3;color:#334;justify-self:center}.cm .cmqr svg{width:12cqw;height:12cqw;display:block;margin-bottom:.6cqw;background:#fff;padding:.6cqw}
.cm .cmqr.sm{flex:none;font-size:.75cqw}.cm .cmqr.sm svg{width:7.6cqw;height:7.6cqw;padding:.3cqw;margin-bottom:.3cqw}.cmt .cmqr svg{width:10.5cqw;height:10.5cqw}
.cm .cmas{display:flex;justify-content:space-between;align-items:center;gap:1cqw;border-bottom:.08cqw solid #ddd;padding:.5cqw .2cqw}.cm .cmas .hd{display:flex;flex-direction:column;font-size:.95cqw;line-height:1.4}.cm .cmas .hd b{font-size:1.3cqw;color:var(--g)}.cm .cmas .sc{font-family:Mitr,sans-serif;font-weight:600;font-size:2.2cqw;color:var(--g2);white-space:nowrap}
.cm .cmst{margin:.5cqw 0 0;padding-left:2cqw;font-size:1.05cqw;line-height:1.75}.cm .cmst li{padding-right:.2cqw}.cm .cmst li span{display:inline-block;max-width:24cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom}.cm .cmst li b{float:right;color:var(--g)}
/* portrait */
.cm .cmcin{position:absolute;inset:4.6cqw 7cqw 22.5cqw;display:flex;flex-direction:column;align-items:center;text-align:center}
.cm .cmlogo{display:flex;align-items:center;gap:1.4cqw;text-align:left}.cm .cmlogo img{height:10cqw}.cm .cmlogo b{display:block;font-family:Cinzel,serif;font-size:6cqw;line-height:1;color:var(--g2)}.cm .cmlogo span{font-size:2.4cqw;font-weight:700;color:var(--g2)}
.cm .cmlogo.big img{height:13cqw}.cm .cmlogo.big b{font-size:7.6cqw}
.cmc .cmT{font-size:8.8cqw;margin-top:1.6cqw}.cmc .cmof{font-size:3.4cqw;gap:2cqw}.cmc .cmof i{width:8cqw}
.cmc .cmsubt{font-size:2.6cqw;margin-top:1.2cqw}.cmc .cmlead{font-size:2.5cqw;margin-top:2.2cqw}
.cmc .cmname{font-size:5.4cqw;min-width:60cqw;margin-bottom:2.2cqw}
.cmc .cmen{font-size:2.3cqw;line-height:1.5;max-width:78cqw}.cmc .cmtx{font-size:2.4cqw;margin-top:1.4cqw}
.cmc .cmcl{font-size:2.6cqw;letter-spacing:.08em;margin-top:2cqw}
.cm .cmbadge{display:flex;align-items:center;margin:.8cqw 0 1.8cqw}.cm .cmbadge svg.lvb{width:14.5cqw;height:14.5cqw;position:relative;z-index:1;filter:drop-shadow(0 0 0 #fff);border-radius:50%;box-shadow:0 0 0 .8cqw #fff,0 0 0 1.1cqw #c9a54e}
.cm .cmbadge>div{margin-left:-4cqw;padding:1.4cqw 5cqw 1.4cqw 7cqw;background:linear-gradient(90deg,#c9a54e,#f3e2a6 45%,#d4b25e);border-radius:0 1.4cqw 1.4cqw 0;display:flex;flex-direction:column;line-height:1.15;color:var(--g)}
.cm .cmbadge b{font-family:Cinzel,serif;font-size:5.8cqw}.cm .cmbadge span{font-size:3cqw;font-weight:700;letter-spacing:.04em}.cm .cmbadge small{font-size:2.8cqw;font-weight:700}
.cm .cminfo{font-size:2.2cqw;border-collapse:collapse;margin:0 auto;text-align:left}.cm .cminfo td{padding:.2cqw 1.2cqw;border:0}.cm .cminfo td:first-child{color:#444}
.cm .cmsigns3{display:grid;grid-template-columns:1fr 40cqw 1fr;align-items:end;gap:2cqw;margin-top:auto;width:100%}.cm .cmsigns3 svg.cmseal{width:17cqw;justify-self:center}
.cm .cmsigns3 .cmsg{font-size:1.7cqw;min-width:0;line-height:1.35}.cm .cmsigns3 .cmsg img,.cm .cmsigns3 .cmsg .sp{height:7cqw;max-width:30cqw}.cm .cmsigns3 .cmsg .sn{font-size:2cqw}
.cm .cmband{position:absolute;left:0;right:0;bottom:0;height:13cqw;display:flex;align-items:center;justify-content:space-between;gap:3cqw;padding:1.4cqw 6cqw 3.6cqw;color:#fff;font-size:1.6cqw;white-space:nowrap;line-height:1.55}
.cm .cmband>div{display:flex;align-items:center;gap:1.4cqw}.cm .cmband img{height:5cqw;background:#fff;border-radius:50%;mix-blend-mode:normal;padding:.3cqw}.cm .cmband b{font-size:2.1cqw}.cm .cmband i{font-size:1.6cqw;color:#f3e2a6}
/* transcript */
.cm .cmtin{position:absolute;inset:4.2cqw 5.5cqw 3.4cqw;display:flex;flex-direction:column}.cm .cmtin>*{flex:none}
.cm .cmth{display:flex;justify-content:space-between;align-items:center;padding-bottom:1.6cqw}.cm .cmth .r{text-align:right}.cm .cmth .r b{display:block;font-family:Mitr,sans-serif;font-weight:600;font-size:3.9cqw;color:var(--g);letter-spacing:.02em;line-height:1.1;white-space:nowrap}.cm .cmth .r span{font-size:2.2cqw;font-weight:700}
.cm .cmsec{border-top:.15cqw solid var(--g);margin:2.6cqw 0 1.6cqw;height:0;display:flex;align-items:center}.cm .cmsec span{background:var(--g);color:#fff;font-size:1.75cqw;font-weight:700;padding:.35cqw 2.4cqw;border-radius:0 2cqw 2cqw 0;line-height:1.4;white-space:nowrap}.cm .cmsec.c{justify-content:center}.cm .cmsec.c span{border-radius:2cqw}
.cm .cmpi{display:flex;gap:4cqw;align-items:center;padding:0 2cqw}.cm .cmpi .ph{width:14cqw;height:17.5cqw;border:.1cqw solid #bbb;display:flex;align-items:center;justify-content:center;font-size:1.6cqw;color:#888;background:#eee;overflow:hidden;flex:none}.cm .cmpi .ph img{width:100%;height:100%;object-fit:cover;mix-blend-mode:normal}
.cm .cmpi table{font-size:2cqw;border-collapse:collapse}.cm .cmpi td{border:0;padding:.2cqw 1.2cqw .2cqw 0}.cm .cmpi td:first-child{width:22cqw}
.cm .cmtab{width:100%;border-collapse:collapse;font-size:1.75cqw;border:.12cqw solid #9fbab6;border-radius:1cqw}.cm .cmtab th{font-weight:700;font-size:1.6cqw;padding:.6cqw .6cqw;border:.1cqw solid #b8cfcb;background:#fff;text-align:center;line-height:1.25}.cm .cmtab th small{display:block;font-weight:400}
.cm .cmtab td{border:.1cqw solid #c8d9d6;padding:.25cqw .9cqw;text-align:center}.cm .cmtab td:nth-child(2){text-align:left}.cm .cmtab td:first-child{width:4cqw}
.cm .cmtab .st{color:#d4a21f;letter-spacing:.2em;font-size:2cqw}.cm .cmtab .st0{color:#d4a21f;letter-spacing:.2em;font-size:2cqw;opacity:.75}
.cm .cmres{display:grid;grid-template-columns:27cqw 33cqw 1fr;gap:1.6cqw;margin-top:1.8cqw;height:22cqw;align-items:stretch}
.cm .cmres .bx{border:.12cqw solid #9fbab6;border-radius:1cqw;overflow:hidden;display:flex;flex-direction:column}.cm .cmres .h,.cm .cmrec .h{background:var(--g);color:#fff;font-size:1.35cqw;white-space:nowrap;font-weight:700;padding:.5cqw 1.4cqw}
.cm .cmres .ts{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:2cqw;padding:1cqw}.cm .cmres .ts b{font-size:5cqw;color:var(--g);line-height:1.1}.cm .cmres .ts span{font-size:1.5cqw}
.cm .lvbox{margin:1.4cqw;flex:1;background:linear-gradient(180deg,#127a6f,#0b5a52);color:#fff;border-radius:2cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15;border:.3cqw solid #d9bf7a}.cm .lvbox b{font-family:Cinzel,serif;font-size:4.6cqw}.cm .lvbox span{font-size:2.1cqw;font-weight:700;letter-spacing:.05em}.cm .lvbox small{font-size:1.9cqw}
.cm .cmres .rd svg{width:100%;height:100%;display:block}
.cm .cmrec{border:.12cqw solid #9fbab6;border-radius:1cqw;margin-top:1.6cqw;overflow:hidden;font-size:1.75cqw}.cm .cmrec .h{display:inline-block;border-radius:0 0 1.6cqw 0}.cm .cmrec div:not(.h){padding:.2cqw 2cqw}.cm .cmrec div:last-child{padding-bottom:1cqw}
.cmt .cmsigns3 svg.cmseal{width:15cqw}.cmt .cmsigns3 .cmsg{font-size:1.7cqw}
.cm .cmfoot{text-align:center;font-size:1.6cqw;margin-top:1.4cqw}.cm .cmfoot.cmdisc{font-size:1.25cqw;color:#556;margin-top:1cqw}.cmt .cmfoot{font-size:1.25cqw;color:#556;padding:0 10cqw 0 4cqw;line-height:1.35}
body.role-admin [data-act=del],body.role-admin [data-act=rmLogo],body.role-admin [data-act=rmSig],body.role-admin [data-act=rmAdminKey]{display:none!important}
.qrow{border-bottom:2px solid var(--border);padding:8px 12px}.qrow:last-child{border-bottom:0}
@media print{body.printing .pg{border:0;margin:0;min-height:0;break-after:page;padding:0}body.printing .pg:last-child{break-after:auto}
 body.printing .noprint{display:none!important}body.printing dialog .mbody{padding:0!important;overflow:visible}body.printing .cm{box-shadow:none;max-width:none;margin:0;break-inside:avoid}body.printing .cm.land{width:277mm;height:188mm;aspect-ratio:auto}body.printing .cm.port{width:190mm;height:275mm;aspect-ratio:auto}body.printing .cert{width:277mm;height:188mm;aspect-ratio:auto;box-shadow:none;margin:0;break-inside:avoid}}`;
document.head.appendChild(css);

/* ---------- logos are kept in their own settings rows (a sheet cell holds at most 50,000 characters) ---------- */
const realApply=applyLocal; // function declaration in index.html: reassigning the global binding wraps it
applyLocal=function(op){
  if(op.table==='settings'){const id=String(op.row?op.row.id:op.id);if(id.startsWith('logo:')){if(op.action==='upsert')db.logos[id.slice(5)]=op.row.data;else delete db.logos[id.slice(5)];return}}
  return realApply(op);
};
/* ---------- evaluation status ---------- */
function orientKey(e){const t=etype(e);const o=exams().find(x=>x.key!=='theory'&&/^orient/.test(x.key)&&(x.audience||[]).includes(t));return o?o.key:''}
function examState(e,key){
  const A=db.attempts.filter(a=>a.empId===e.id&&a.exam===key).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  const pass=A.find(a=>a.passed==='1'||a.passed===1||a.passed===true);
  const best=A.slice().sort((a,b)=>n(b.pct)-n(a.pct))[0];
  return {tries:A.length,pass,best,last:A[A.length-1]};
}
function pracState(e){const P=db.practicals.filter(p=>p.empId===e.id&&p.passed!=='draft').sort((a,b)=>String(a.date).localeCompare(String(b.date)));return {list:P,pass:P.find(p=>p.passed==='1'),last:P[P.length-1],draft:db.practicals.find(p=>p.empId===e.id&&p.passed==='draft')}}
function monthNo(start,date){if(!start||!date)return '';const t=tenure(start,pd(date));return t?t.y*12+t.m+1:''}
function evalState(e){
  const ok=orientKey(e),o=ok?examState(e,ok):null,th=examState(e,'theory'),pr=pracState(e);
  const date=th.pass&&pr.pass?[localDate(th.pass.at)||String(th.pass.at).slice(0,10),pr.pass.date].sort().pop():'';
  return {ok,o,th,pr,date,month:date?monthNo(e.startDate,date):''};
}
function exCell(s){if(!s)return '<span class="hint">ไม่ต้องสอบ</span>';if(s.pass)return `${tag('ผ่าน','var(--c-vacation)')}<span class="hint">${fd(String(s.pass.at).slice(0,10))} · ${fmt(n(s.pass.pct))}%</span>`;if(s.tries)return `${tag('ยังไม่ผ่าน','var(--c-warn)')}<span class="hint">สอบ ${s.tries} ครั้ง สูงสุด ${fmt(n(s.best.pct))}%</span>`;return '<span class="hint">ยังไม่สอบ</span>'}
const yearOld=d=>d&&new Date(String(d).slice(0,10))<new Date(Date.now()-365*864e5);
function prCell(p){if(p.pass)return `${tag('ผ่าน','var(--c-vacation)')}${yearOld(p.pass.date)?tag('ครบกำหนดสอบประจำปี','var(--c-warn)'):''}<span class="hint">${fd(p.pass.date)} · ${fmt(n(p.pass.score))}/${fmt(n(p.pass.full||100))}</span>`;if(p.last)return `${tag('ยังไม่ผ่าน','var(--c-warn)')}<span class="hint">ล่าสุด ${fmt(n(p.last.score))} คะแนน</span>`;return '<span class="hint">ยังไม่ประเมิน</span>'}
const rulesVer=()=>String((S().rules||{}).version||'');
const acked=e=>db.acks.find(a=>a.empId===e.id&&String(a.version)===rulesVer());

/* ---------- items & forms: absences, incidents ---------- */
function itemAbs(x){return item(ACOLOR[x.kind]||'var(--c-other)',`<div class="t">${tag(ABS[x.kind]||x.kind,ACOLOR[x.kind])}${esc(ename(x.empId))}</div>
  <div class="d">${fd(x.date)}${x.shift?' · เวร'+esc(x.shift):''}${n(x.minutes)?' · '+fmt(n(x.minutes))+' นาที':''}${x.note?' · '+esc(x.note):''}${x.src==='auto'?' · จากเวลาลงงาน':''}</div>`,editBtn('absence',x.id))}
function itemInc(x){const good=/ชมเชย/.test(x.kind||'');return item(good?'var(--c-vacation)':/อุบัติ/.test(x.kind||'')?'var(--c-personal)':'var(--c-warn)',`<div class="t">${tag(x.kind||'บันทึก',good?'var(--c-vacation)':'var(--c-warn)')}${x.level?tag(x.level,'var(--c-other)'):''}${esc(x.title||'')}</div>
  <div class="d">${esc(ename(x.empId))} · ${fd(x.date)}${x.owner?' · ผู้รับผิดชอบ: '+esc(x.owner):''}${x.hide==='1'?' · ไม่แสดงในแอปพนักงาน':''}</div>${x.detail?`<div class="d">${esc(x.detail)}</div>`:''}${x.action?`<div class="d"><b>การแก้ไข/ดำเนินการ:</b> ${esc(x.action)}</div>`:''}`,fileLink(x.fileUrl)+editBtn('incident',x.id))}
ITEM.absence=itemAbs;ITEM.incident=itemInc;
X.forms.absence=(r,id,t)=>[id?'แก้ไขขาดงาน / มาสาย':'บันทึกขาดงาน / มาสาย',
  empSel(r)+fld('ประเภท',`<select class="inp" name="kind">${kvOpts(ABS,r.kind)}</select>`)+fld('วันที่ *',`<input class="inp" type="date" name="date" required value="${esc(r.date||t)}">`)+
  fld('เวร',`<select class="inp" name="shift"><option value="">ไม่ระบุ</option>${opts(S().shifts,r.shift)}</select>`)+fld('จำนวนนาที (มาสาย / กลับก่อน)',`<input class="inp" type="number" min="0" name="minutes" value="${esc(r.minutes)}">`)+
  fld('สาเหตุ / หมายเหตุ',inp('note',r),'full')+fld('ผู้บันทึก',`<input class="inp" name="approver" value="${esc(r.approver??(conn.user||''))}">`)];
X.forms.incident=(r,id,t)=>{
  const who=id?empSel(r):`<div class="f full">ผู้เกี่ยวข้อง * (เลือกได้หลายคน)<div class="pickgrid">${activeEmps().filter(inCo).sort((a,b)=>(a.branch||'').localeCompare(b.branch||'','th')||a.name.localeCompare(b.name,'th')).map(e=>`<label><input type="checkbox" name="empIds" value="${e.id}" ${e.id===r.empId?'checked':''}> ${esc(e.nick||e.name)} <span class="emeta">${esc(e.branch||'')}</span></label>`).join('')}</div></div>`;
  return [id?'แก้ไขบันทึกผิดระเบียบ / อุบัติการณ์':'บันทึกผิดระเบียบ / อุบัติการณ์',who+
  fld('วันที่เกิดเหตุ *',`<input class="inp" type="date" name="date" required value="${esc(r.date||t)}">`)+fld('ประเภท',`<select class="inp" name="kind">${opts(S().incidentKinds,r.kind)}</select>`)+
  fld('ระดับความรุนแรง',`<select class="inp" name="level"><option value="">ไม่ระบุ</option>${opts(S().incidentLevels,r.level)}</select>`)+fld('ผู้รับผิดชอบ / ผู้ติดตามแก้ไข',inp('owner',r,'placeholder="เช่น หัวหน้าสาขา 1"'))+
  fld('เรื่อง *',inp('title',r,'required placeholder="เช่น ไม่ลงชื่อใน White Note, ผู้สูงอายุพลัดตกหกล้ม"'),'full')+
  fld('รายละเอียด',`<textarea class="inp" name="detail" rows="3">${esc(r.detail)}</textarea>`,'full')+
  fld('การแก้ไข / บทลงโทษ / การป้องกัน',`<textarea class="inp" name="action" rows="2">${esc(r.action)}</textarea>`,'full')+
  fld('ผู้รายงาน',`<input class="inp" name="reporter" value="${esc(r.reporter??(conn.user||''))}">`)+
  `<label class="f" style="flex-direction:row;align-items:center;gap:8px;align-self:end"><input type="checkbox" name="hideNow" value="1" ${r.hide==='1'?'checked':''}> ไม่แสดงในแอปพนักงาน</label>`+fileFld(r,'รูป / เอกสารประกอบ')]};
X.desc.absence=o=>`${ABS[o.kind]} ${ename(o.empId)} ${fd(o.date)}${n(o.minutes)?' '+o.minutes+' นาที':''}`;
X.desc.incident=(o,old)=>{o.hide=o.hideNow==='1'?'1':'';delete o.hideNow;return `${o.kind} "${o.title}" ${fd(o.date)}${old?' '+ename(o.empId):''}`};
X.labels.absence=r=>`${ABS[r.kind]} ${ename(r.empId)} ${fd(r.date)}`;
X.labels.incident=r=>`${r.kind} "${r.title}" ${ename(r.empId)} ${fd(r.date)}`;
X.labels.question=r=>`ข้อสอบ ${exOf(r.bank)?.name||r.bank}: ${String(r.text).slice(0,40)}`;
X.labels.practical=r=>`ผลประเมินภาคปฏิบัติ ${ename(r.empId)} ${fd(r.date)}`;
X.labels.cert=r=>`เกียรติบัตร ${r.no} ${r.name}`;
X.labels.applicant=r=>`ใบสมัคร ${r.code} ${r.name}`;
X.labels.attempt=r=>`ผลสอบ ${exOf(r.exam)?.name||r.exam} ${ename(r.empId)}`;
const nm=id=>emp(id)?.name||'',br=id=>{const e=emp(id);return e?[empCo(e),e.branch].filter(Boolean).join(' / '):''};
X.csv.absence=()=>[['วันที่','ชื่อ','บริษัท/สาขา','ประเภท','เวร','นาที','หมายเหตุ','ผู้บันทึก']].concat(recRows('absence').map(x=>[x.date,nm(x.empId),br(x.empId),ABS[x.kind],x.shift,x.minutes,x.note,x.approver]));
X.csv.incident=()=>[['วันที่','ชื่อ','บริษัท/สาขา','ประเภท','ระดับ','เรื่อง','รายละเอียด','การแก้ไข','ผู้รับผิดชอบ','ผู้รายงาน','ไฟล์']].concat(recRows('incident').map(x=>[x.date,nm(x.empId),br(x.empId),x.kind,x.level,x.title,x.detail,x.action,x.owner,x.reporter,fileCol(x.fileUrl)]));
X.empForm.push(r=>fld('ประเภทบุคลากร',`<select class="inp" name="etype">${kvOpts(ETYPE,r.etype||'staff')}</select><span class="hint">ใช้เลือกชุดข้อสอบในแอปพนักงาน</span>`));

/* ---------- employee profile sections ---------- */
X.detail.push((e,sec,mine)=>{
  const es=evalState(e),ex=e.id;
  const ab=mine('absences').filter(x=>yr(x.date)),inc=mine('incidents').filter(x=>yr(x.date));
  const A=db.attempts.filter(a=>a.empId===ex).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const C=db.certs.filter(c=>c.empId===ex);
  const ack=acked(e);
  return sec(`ขาดงาน / มาสาย ปี ${be(st.year)}`,'absence',ab,itemAbs,'ไม่มีขาดงานหรือมาสาย',`<p class="sub">ขาดงาน ${ab.filter(x=>x.kind==='absent').length} ครั้ง · มาสาย ${ab.filter(x=>x.kind==='late').length} ครั้ง (${fmt(ab.filter(x=>x.kind==='late').reduce((a,x)=>a+n(x.minutes),0))} นาที)</p>`)+
  sec(`ผิดระเบียบ / อุบัติการณ์ ปี ${be(st.year)}`,'incident',inc,itemInc,'ไม่มีบันทึก')+
  `<div class="sec"><div class="sec-h"><h3>การสอบและประเมิน (${esc(ETYPE[etype(e)])})</h3><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn small" data-act="pracNew" data-emp="${ex}">+ ประเมินภาคปฏิบัติ</button><button type="button" class="btn small" data-act="certNew" data-emp="${ex}">+ ออกเกียรติบัตร</button></div></div>
  <table class="mini"><tbody>
  ${es.ok?`<tr><td>${esc(exOf(es.ok).name)}</td><td>${exCell(es.o)}</td></tr>`:''}
  <tr><td>${esc(exOf('theory')?.name||'ภาคทฤษฎี')}</td><td>${exCell(es.th)}</td></tr>
  <tr><td>ภาคปฏิบัติ 10 ฐาน</td><td>${prCell(es.pr)}</td></tr>
  <tr><td><b>ผลการประเมินรวม</b></td><td>${es.date?`${tag('ผ่านทั้งทฤษฎีและปฏิบัติ','var(--c-vacation)')} เมื่อ ${fd(es.date)}${es.month?` · <b>เดือนที่ ${es.month}</b> ของการทำงาน`:''}`:'<span class="hint">ยังไม่ผ่านครบ</span>'}</td></tr>
  <tr><td>รับทราบกฎระเบียบ ฉบับ ${esc(rulesVer())}</td><td>${ack?tag('รับทราบแล้ว','var(--c-vacation)')+fdt(ack.at):tag('ยังไม่รับทราบ','var(--c-warn)')}</td></tr></tbody></table>
  ${A.length?`<div class="list" style="margin-top:10px">${A.map(a=>item(a.passed==='1'?'var(--c-vacation)':'var(--c-warn)',`<div class="t">${esc(exOf(a.exam)?.name||a.exam)} ชุด ${esc(a.set||'-')} · ${fmt(n(a.score))}/${fmt(n(a.total))} (${fmt(n(a.pct))}%) ${a.passed==='1'?tag('ผ่าน','var(--c-vacation)'):tag('ไม่ผ่าน','var(--c-warn)')}</div><div class="d">${fdt(a.at)}</div>`,`<button class="btn small" data-act="del" data-k="attempt" data-id="${a.id}">ลบ</button>`)).join('')}</div>`:''}
  ${es.pr.list.length?`<div class="list" style="margin-top:10px">${es.pr.list.slice().reverse().map(itemPrac).join('')}</div>`:''}
  ${C.length?`<div class="list" style="margin-top:10px">${C.map(itemCert).join('')}</div>`:''}</div>`;
});

/* ---------- yearly summary / KPI ---------- */
function kpiRow(e){
  const s=summary(e),ab=rows('absences',e.id).filter(x=>yr(x.date)),inc=rows('incidents',e.id).filter(x=>yr(x.date)),es=evalState(e);
  const late=ab.filter(x=>x.kind==='late');
  return {e,s,absent:ab.filter(x=>x.kind==='absent').length,late:late.length,lateMin:late.reduce((a,x)=>a+n(x.minutes),0),early:ab.filter(x=>x.kind==='early').length,
    viol:inc.filter(x=>/ผิดระเบียบ/.test(x.kind)).length,incid:inc.filter(x=>/อุบัติ/.test(x.kind)).length,good:inc.filter(x=>/ชมเชย/.test(x.kind)).length,inc:inc.length,
    trainH:db.trainings.filter(x=>x.empId===e.id&&yr(x.date)).reduce((a,x)=>a+n(x.hours),0),es,ack:!!acked(e)};
}
X.views.kpi=function(){
  if(!db.employees.length)return emptyStart();
  const R=filteredEmps().map(kpiRow);const Q=S().quota;
  const sum=f=>R.reduce((a,r)=>a+f(r),0);
  return `<h2>สรุปรายปี ${be(st.year)} สำหรับ KPI / ปรับเงินเดือน / ประเมินผล</h2><p class="sub">รวมการลา ขาดงาน มาสาย ใบเตือน ผิดระเบียบ อุบัติการณ์ และผลสอบของแต่ละคน แตะชื่อเพื่อดูแฟ้มประวัติ · พนักงานดูข้อมูลของตัวเองได้ในแอปพนักงาน แต่แก้ไขไม่ได้</p>
  <div class="bar">${searchBar()}<button class="btn" data-act="csvKpi">ส่งออก CSV</button></div>
  <div class="totals"><div><b class="num">${sum(r=>r.absent)}</b><span>ขาดงาน (ครั้ง)</span></div><div><b class="num">${sum(r=>r.late)}</b><span>มาสาย (ครั้ง)</span></div>
  <div><b class="num">${sum(r=>r.s.warns)}</b><span>ใบเตือน</span></div><div><b class="num">${sum(r=>r.viol)}</b><span>ผิดระเบียบ</span></div><div><b class="num">${sum(r=>r.incid)}</b><span>อุบัติการณ์</span></div>
  <div><b class="num">${R.filter(r=>r.es.date).length}/${R.length}</b><span>ผ่านประเมินทฤษฎี+ปฏิบัติ</span></div><div><b class="num">${R.filter(r=>r.ack).length}/${R.length}</b><span>รับทราบกฎระเบียบ</span></div></div>
  <div class="panel scroll" style="padding:0"><table class="mini" style="border:0"><thead><tr><th>ชื่อ</th><th>ป่วย</th><th>กิจ</th><th>พักร้อน ใช้/สิทธิ์ (เหลือ)</th><th>ขาด</th><th>สาย (นาที)</th><th>ใบเตือน</th><th>ผิดระเบียบ</th><th>อุบัติการณ์</th><th>ชมเชย</th><th>อบรม ชม.</th><th>ทฤษฎี</th><th>ปฏิบัติ</th><th>ผ่านประเมิน</th><th>กฎ</th></tr></thead><tbody>
  ${R.map(r=>`<tr><td><button type="button" class="btn small" data-act="detail" data-id="${r.e.id}" style="box-shadow:none">${esc(r.e.nick||r.e.name)}</button><div class="emeta">${esc(r.e.branch||'')} · ${esc(ETYPE[etype(r.e)])}</div></td>
  <td class="num ${r.s.sick>Q.sick?'over':''}">${fmt(r.s.sick)}</td><td class="num ${r.s.personal>Q.personal?'over':''}">${fmt(r.s.personal)}</td><td class="num">${fmt(r.s.vacation)}/${r.s.vacEnt} (${fmt(Math.max(r.s.vacEnt-r.s.vacation,0))})</td>
  <td class="num ${r.absent?'over':''}">${r.absent}</td><td class="num">${r.late}${r.lateMin?` (${fmt(r.lateMin)})`:''}</td><td class="num ${r.s.warns?'over':''}">${r.s.warns}</td><td class="num">${r.viol}</td><td class="num">${r.incid}</td><td class="num">${r.good}</td><td class="num">${fmt(r.trainH)}</td>
  <td>${r.es.th.pass?'✅':r.es.th.tries?'❌':'–'}</td><td>${r.es.pr.pass?'✅':r.es.pr.last?'❌':'–'}</td><td>${r.es.date?fd(r.es.date)+(r.es.month?' (เดือนที่ '+r.es.month+')':''):'–'}</td><td>${r.ack?'✅':'–'}</td></tr>`).join('')}</tbody></table></div>`;
};
X.act.csvKpi=()=>{const Q=S().quota;csv(`${coFile()}สรุปรายปี-KPI-${be(st.year)}.csv`,[['บริษัท','รหัส','ชื่อ','ชื่อเล่น','สาขา','ตำแหน่ง','ประเภท','วันเริ่มงาน','ลาป่วย',`สิทธิ์ป่วย(${Q.sick})`,'ลากิจ',`สิทธิ์กิจ(${Q.personal})`,'ลาพักร้อน','สิทธิ์พักร้อน','พักร้อนคงเหลือ','ลาอื่นๆ/ไม่รับค่าจ้าง','ขาดงาน(ครั้ง)','มาสาย(ครั้ง)','มาสาย(นาที)','กลับก่อน(ครั้ง)','ใบเตือน','ผิดระเบียบ','อุบัติการณ์','ชมเชย','ชั่วโมงอบรม','ผ่านปฐมนิเทศ','ผ่านทฤษฎี(%)','ผ่านปฏิบัติ(คะแนน)','วันที่ผ่านประเมิน','ผ่านในเดือนที่','รับทราบกฎระเบียบ']].concat(filteredEmps().map(kpiRow).map(r=>{const e=r.e,es=r.es;return [empCo(e),e.code,e.name,e.nick,e.branch,e.position,ETYPE[etype(e)],e.startDate,r.s.sick,Q.sick,r.s.personal,Q.personal,r.s.vacation,r.s.vacEnt,Math.max(r.s.vacEnt-r.s.vacation,0),r.s.other+r.s.unpaid,r.absent,r.late,r.lateMin,r.early,r.s.warns,r.viol,r.incid,r.good,r.trainH,es.o?.pass?'ผ่าน':'',es.th.pass?es.th.pass.pct:'',es.pr.pass?es.pr.pass.score:'',es.date,es.month,r.ack?'รับทราบแล้ว':'']})))};

/* ---------- rules & acknowledgements ---------- */
const rulesText=r=>(r.sections||[]).map(s=>'## '+s.title+'\n'+s.body).join('\n\n');
function parseRules(t){const out=[];let cur=null;String(t||'').split('\n').forEach(l=>{const m=/^##\s*(.+)$/.exec(l);if(m){cur={title:m[1].trim(),body:''};out.push(cur)}else{if(!cur){cur={title:'ทั่วไป',body:''};out.push(cur)}cur.body+=(cur.body?'\n':'')+l}});out.forEach(s=>s.body=s.body.trim());return out.filter(s=>s.title||s.body)}
X.views.rules=function(){
  const r=S().rules||DEF_RULES,A=activeEmps().filter(scope),yes=A.filter(acked),no=A.filter(e=>!acked(e));
  return `<div class="cols2"><form class="panel" data-form="rules"><h2>กฎระเบียบและวัฒนธรรมองค์กร</h2><p class="sub">ฉบับที่ ${esc(r.version)}${r.updated?' · ประกาศ '+fd(r.updated):''} · พนักงานต้องอ่านและกด "รับทราบ" ในแอปพนักงานก่อนใช้งานเมนูอื่น ผู้สมัครงานก็ต้องกดรับทราบในใบสมัคร</p>
  <label class="f">เนื้อหา<textarea class="inp" name="text" rows="22" style="font-size:14px" ${isOwner()?'':'readonly'}>${esc(rulesText(r))}</textarea><span class="hint">ขึ้นหัวข้อด้วย ## เช่น ## การแต่งกาย · ขึ้นข้อย่อยด้วย - (ขีด) · ค่าเริ่มต้นเป็นร่าง ปรับให้ตรงระเบียบจริงก่อนใช้</span></label>
  <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px"><input type="checkbox" name="bump" value="1" checked> ประกาศเป็นฉบับใหม่ (ทุกคนต้องกดรับทราบอีกครั้ง) · เอาเครื่องหมายออกถ้าแค่แก้คำผิด</label>
  <div class="bar" style="margin:14px 0 0">${isOwner()?'<button class="btn primary">บันทึกกฎระเบียบ</button>':'<span class="hint">แก้กฎระเบียบได้เฉพาะเจ้าของระบบ</span>'}<button type="button" class="btn" data-act="rulesPrint">พิมพ์</button></div></form>
  <div><div class="panel"><h2>ยังไม่รับทราบฉบับ ${esc(r.version)} (${no.length} คน)</h2><div class="list">${no.map(e=>`<div class="item"><span class="stripe" style="background:var(--c-warn)"></span><button type="button" class="who" data-act="detail" data-id="${e.id}" style="background:none;border:0;text-align:left;cursor:pointer">${av(e,'sm')}<div><div class="t">${esc(e.nick||e.name)}</div><div class="d">${esc(e.branch||'')}</div></div></button><div class="acts"><button class="btn small" data-act="ackManual" data-id="${e.id}">บันทึกว่าเซ็นกระดาษแล้ว</button></div></div>`).join('')||'<div class="empty">ทุกคนรับทราบแล้ว</div>'}</div></div>
  <div class="panel"><h2>รับทราบแล้ว (${yes.length} คน)</h2><div class="list">${yes.map(e=>{const a=acked(e);return `<div class="item"><span class="stripe" style="background:var(--c-vacation)"></span><div><div class="t">${esc(e.nick||e.name)}</div><div class="d">${fdt(a.at)}${a.src==='manual'?' · บันทึกโดย HR':a.src==='apply'?' · จากใบสมัคร':' · ผ่านแอป'}</div></div><div></div></div>`}).join('')||'<div class="empty">ยังไม่มี</div>'}</div></div></div></div>`;
};
X.submit.rules=async f=>{const o=readForm(f);const secs=parseRules(o.text);if(!secs.length)return toast('ใส่เนื้อหาอย่างน้อย 1 หัวข้อ');
  await saveSettings(s=>{const r=s.rules||clone(DEF_RULES);const v=o.bump?String((parseInt(r.version)||0)+1):r.version;s.rules={version:v,updated:o.bump?todayISO():(r.updated||todayISO()),sections:secs}},o.bump?'ประกาศกฎระเบียบฉบับใหม่':'แก้ไขกฎระเบียบ')};
X.act.ackManual=async b=>{const e=emp(b.dataset.id);if(!e||!confirm(`บันทึกว่า ${e.name} อ่านและเซ็นรับทราบกฎระเบียบฉบับ ${rulesVer()} บนกระดาษแล้ว?`))return;
  const at=new Date().toISOString();await commit([{action:'upsert',table:'acks',row:{id:uid(),empId:e.id,version:rulesVer(),at,src:'manual',by:conn.user||''}},auditOp(`บันทึกรับทราบกฎระเบียบฉบับ ${rulesVer()} (เซ็นกระดาษ): ${e.name}`)])};
function rulesHtml(r){return (r.sections||[]).map((s,i)=>`<h3 style="margin:14px 0 4px">${i+1}. ${esc(s.title)}</h3>${lines2html(s.body)}`).join('')}
X.act.rulesPrint=()=>{const r=S().rules||DEF_RULES;const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>กฎระเบียบ ฉบับที่ ${esc(r.version)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><div class="pg"><div class="phead"><div><b>${esc(st.co?coFull(st.co):S().org)}</b><h2 style="margin:4px 0 0">กฎระเบียบและวัฒนธรรมองค์กร</h2></div><div>ฉบับที่ ${esc(r.version)}<br>${r.updated?fd(r.updated):''}</div></div>${rulesHtml(r)}
  <p style="margin-top:30px">ข้าพเจ้าได้อ่านและรับทราบกฎระเบียบข้างต้นแล้ว</p><p style="margin-top:40px">ลงชื่อ ........................................................ พนักงาน &nbsp; วันที่ ......../......../........</p></div></div>
  <div class="mfoot"><button type="button" class="btn primary" data-act="print">พิมพ์ / บันทึก PDF</button></div>`;if(!d.open)d.showModal()};

/* ---------- exams: status, question bank, settings ---------- */
const EXTABS=[['status','ผลสอบรายคน'],['bank','คลังข้อสอบ'],['practical','ภาคปฏิบัติ'],['certs','เกียรติบัตร'],['config','ตั้งค่าการสอบ']];
X.views.exams=function(){
  if(!isOwner()&&(st.exTab==='config'||st.exTab==='bank'))st.exTab='status';
  const seg=`<div class="bar"><div class="seg" role="group">${EXTABS.filter(([k])=>isOwner()||(k!=='config'&&k!=='bank')).map(([k,l])=>`<button type="button" data-act="exTab" data-k="${k}" aria-pressed="${st.exTab===k}">${l}</button>`).join('')}</div></div>`;
  return seg+({status:vExStatus,bank:vBank,practical:vPrac,certs:vCerts,config:vExConfig}[st.exTab]||vExStatus)();
};
X.act.exTab=b=>{st.exTab=b.dataset.k;render()};
function vExStatus(){
  const E=filteredEmps().filter(e=>e.status!=='resigned');
  return `<h2>ผลการสอบและการประเมิน</h2><p class="sub">พนักงานและนักศึกษาฝึกงาน: ปฐมนิเทศ ${esc(exOf('orient_staff')?.count||20)} ข้อ ต้องผ่าน ${esc(exOf('orient_staff')?.passPct||100)}% · พนักงาน: เดือนที่ 3 สอบทฤษฎี ${esc(exOf('theory')?.count||100)} ข้อ → ภาคปฏิบัติ 10 ฐาน (ผ่าน ${esc(S().practical?.passScore||80)} คะแนน) ต้องผ่านทั้งสองส่วน · นักศึกษาฝึกงาน: ถ้าต้องการเกียรติบัตรจึงสอบทฤษฎีและปฏิบัติต่อ · ภาคปฏิบัติสอบซ้ำปีละ 1 ครั้ง (ระบบขึ้นป้าย "ครบกำหนดสอบประจำปี" เมื่อผ่านครั้งล่าสุดเกิน 1 ปี) · สอบซ่อมได้ไม่จำกัด ระบบบันทึกเดือนที่สอบผ่านไว้ใช้ประกอบการปรับเงินเดือน</p>
  <div class="bar">${searchBar()}</div>
  <div class="panel scroll" style="padding:0"><table class="mini" style="border:0"><thead><tr><th>ชื่อ</th><th>ประเภท</th><th>เริ่มงาน</th><th>ปฐมนิเทศ</th><th>ทฤษฎี</th><th>ปฏิบัติ</th><th>ผลรวม</th><th></th></tr></thead><tbody>
  ${E.map(e=>{const s=evalState(e),m3=e.startDate?addMonths(e.startDate,2):'';return `<tr><td><button type="button" class="btn small" data-act="detail" data-id="${e.id}" style="box-shadow:none">${esc(e.nick||e.name)}</button><div class="emeta">${esc(e.branch||'')}</div></td><td>${esc(ETYPE[etype(e)])}</td><td>${fd(e.startDate)}${etype(e)==='staff'&&m3&&!s.th.pass?`<div class="hint">เดือนที่ 3 เริ่ม ${fd(m3)}</div>`:''}</td>
  <td>${exCell(s.o)}</td><td>${exCell(s.th)}</td><td>${prCell(s.pr)}</td><td>${s.date?tag('ผ่าน','var(--c-vacation)')+`<div class="hint">${fd(s.date)}${s.month?' · เดือนที่ '+s.month:''}</div>`:'–'}</td>
  <td style="white-space:nowrap"><button class="btn small" data-act="pracNew" data-emp="${e.id}">ประเมินปฏิบัติ</button> ${s.date?`<button class="btn small" data-act="certNew" data-emp="${e.id}">ออกเกียรติบัตร</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="8" class="empty">ไม่มีพนักงาน</td></tr>'}</tbody></table></div>`;
}
function vBank(){
  const Ex=exams(),k=Ex.some(x=>x.key===st.bank)?st.bank:Ex[0].key,ex=exOf(k);
  const Q=db.questions.filter(q=>q.bank===k).sort((a,b)=>String(a.set||'').localeCompare(String(b.set||''))||n(a.no)-n(b.no)||String(a.createdAt).localeCompare(String(b.createdAt)));
  const cnt=s=>Q.filter(q=>q.active!=='0'&&(!q.set||String(q.set).toUpperCase().includes(s))).length;
  return `<div class="bar"><div class="seg">${Ex.map(x=>`<button type="button" data-act="bank" data-k="${x.key}" aria-pressed="${x.key===k}">${esc(x.name)}</button>`).join('')}</div></div>
  <div class="panel"><h2>${esc(ex.name)}</h2><p class="sub">ใช้ ${esc(ex.count)} ข้อต่อการสอบ ผ่านเมื่อได้ ${esc(ex.passPct)}% · ในคลัง ชุด A ${cnt('A')} ข้อ · ชุด B ${cnt('B')} ข้อ (ข้อที่ไม่ระบุชุดใช้ทั้งสองชุด) · ระบบสุ่มลำดับข้อและลำดับตัวเลือกทุกครั้ง ครั้งแรกใช้ชุด A ครั้งต่อไปสลับเป็นชุด B · ตรวจคะแนนที่เซิร์ฟเวอร์ ผู้สอบไม่เห็นเฉลย</p>
  ${(cnt('A')<ex.count||cnt('B')<ex.count)?`<p class="hint" style="color:var(--ink)">⚠️ ข้อสอบในชุดยังไม่ครบ ${esc(ex.count)} ข้อ ระบบจะใช้เท่าที่มี</p>`:''}
  <div class="bar" style="margin:0"><button class="btn primary" data-act="xFile">นำเข้าไฟล์ข้อสอบ</button><button class="btn" data-act="qNew" data-k="${k}">+ เพิ่มข้อสอบ</button><button class="btn" data-act="qImport" data-k="${k}">วางข้อสอบจาก Excel</button><button class="btn" data-act="qCsv" data-k="${k}">ส่งออก CSV</button>${!Q.length?`<button class="btn" data-act="qSample" data-k="${k}">ใส่ข้อสอบตัวอย่าง</button>`:''}</div></div>
  <div class="list">${Q.map((q,i)=>`<div class="qrow"><div style="display:flex;justify-content:space-between;gap:10px"><div><b>${i+1}.</b> ${tag('ชุด '+(q.set||'A+B'),q.set==='B'?'var(--c-sale)':'var(--c-swap)')}${q.active==='0'?tag('ปิดใช้','var(--c-unpaid)'):''}${q.year?tag('ปี '+esc(q.year),'var(--c-other)'):''} ${esc(q.text)}</div><button class="btn small" data-act="qEdit" data-id="${q.id}">แก้ไข</button></div>
  <ol type="1" style="margin:4px 0 0 18px;padding:0;font-size:14px">${['c1','c2','c3','c4','c5'].filter(c=>q[c]!==undefined&&String(q[c])!=='').map((c,j)=>`<li style="${n(q.ans)===j+1?'font-weight:700;color:var(--ink)':'color:var(--muted)'}">${esc(q[c])}${n(q.ans)===j+1?' ✓':''}</li>`).join('')}</ol></div>`).join('')||'<div class="empty">ยังไม่มีข้อสอบในคลังนี้</div>'}</div>`;
}
X.act.bank=b=>{st.bank=b.dataset.k;render()};
function qForm(q,bank){const d=$('#dlg');d.className='';q=q||{bank,set:'A'};
  d.innerHTML=`<form data-form="question" data-id="${q.id||''}"><div class="mhead"><h2>${q.id?'แก้ไขข้อสอบ':'เพิ่มข้อสอบ'}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><div class="grid2">
  <input type="hidden" name="bank" value="${esc(q.bank)}">
  ${fld('ชุดข้อสอบ',`<select class="inp" name="set">${kvOpts({A:'ชุด A',B:'ชุด B','':'ใช้ทั้งสองชุด'},q.set||'')}</select>`)}${fld('ปีที่ใช้ (เว้นว่าง = ทุกปี)',`<input class="inp" name="year" value="${esc(q.year)}" placeholder="เช่น 2570">`)}
  ${fld('คำถาม *',`<textarea class="inp" name="text" rows="3" required>${esc(q.text)}</textarea>`,'full')}
  ${[1,2,3,4,5].map(i=>fld('ตัวเลือก '+i+(i<3?' *':''),`<input class="inp" name="c${i}" value="${esc(q['c'+i])}" ${i<3?'required':''}>`,'full')).join('')}
  ${fld('คำตอบที่ถูก *',`<select class="inp" name="ans">${[1,2,3,4,5].map(i=>`<option value="${i}" ${n(q.ans)===i?'selected':''}>ตัวเลือก ${i}</option>`).join('')}</select>`)}
  ${fld('สถานะ',`<select class="inp" name="active"><option value="1">ใช้งาน</option><option value="0" ${q.active==='0'?'selected':''}>ปิดใช้ (เก็บไว้)</option></select>`)}</div></div>
  <div class="mfoot">${q.id?`<button type="button" class="btn danger" data-act="del" data-k="question" data-id="${q.id}" style="margin-right:auto">ลบ</button>`:''}<button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">บันทึก</button></div></form>`;
  if(!d.open)d.showModal()}
X.act.qNew=b=>qForm(null,b.dataset.k);
X.act.qEdit=b=>qForm(db.questions.find(q=>q.id===b.dataset.id));
X.submit.question=async f=>{const o=readForm(f),id=f.dataset.id,old=id?db.questions.find(q=>q.id===id):null;
  if(!o['c'+o.ans])return toast('คำตอบที่ถูกต้องเป็นตัวเลือกที่มีข้อความ');
  const row=Object.assign({},old||{createdAt:new Date().toISOString()},o,{id:id||uid(),updatedAt:new Date().toISOString()});$('#dlg').close();
  if(await commit([{action:'upsert',table:'questions',row},auditOp((old?'แก้ไข':'เพิ่ม')+`ข้อสอบ ${exOf(o.bank)?.name}: ${o.text.slice(0,40)}`)]))toast('บันทึกข้อสอบแล้ว')};
/* one file with question banks and the practical stations; questions already in the bank are matched by their text and updated in place */
let xF=null;const xNorm=t=>String(t||'').replace(/\s+/g,'');
X.act.xFile=()=>{if(!isOwner())return toast('ต้องใช้รหัสเจ้าของระบบ');const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.hidden=true;i.id='xFileIn';const o=$('#xFileIn');if(o)o.remove();document.body.appendChild(i);i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;
  try{xOpen(xPlan(JSON.parse(await f.text())))}catch(e){toast('อ่านไฟล์ไม่ได้: '+(e instanceof SyntaxError?'ไม่ใช่ไฟล์ข้อสอบ':e.message))}};i.click()};
function xPlan(j){if(!j||!/^cmnh-exam2?$/.test(j.type))throw new Error('ไม่ใช่ไฟล์ข้อสอบ');const now=new Date().toISOString(),out={banks:[],stations:null};
  Object.entries(j.banks||{}).forEach(([k,L])=>{const ex=exOf(k);if(!ex)throw new Error('ไม่พบชุดสอบ '+k);let add=0,upd=0,same=0;const ops=[];
    L.forEach((q,i)=>{const c=q.c.map(String),a=n(q.a);if(!q.t||c.length<2||c.length>5||!(a>=1&&a<=c.length))throw new Error(`ข้อ ${i+1} ไม่ครบ`);
      const v={text:q.t,ans:String(a)};[1,2,3,4,5].forEach(x=>v['c'+x]=c[x-1]||'');
      const M=db.questions.filter(o=>o.bank===k&&(xNorm(o.text)===xNorm(q.t)||q.was&&xNorm(o.text)===xNorm(q.was)));
      if(!M.length){add++;ops.push({action:'upsert',table:'questions',row:Object.assign({id:uid()+i,bank:k,set:'',active:'1',createdAt:now},v)});return}
      let ch=false;M.forEach(o=>{if(Object.keys(v).some(x=>String(o[x]??'')!==v[x])){ch=true;ops.push({action:'upsert',table:'questions',row:Object.assign({},o,v,{updatedAt:now})})}});ch?upd++:same++});
    const T=new Set(L.flatMap(q=>[q.t,q.was].filter(Boolean).map(xNorm)));out.banks.push({k,name:ex.name,total:L.length,add,upd,same,ops,other:db.questions.filter(o=>o.bank===k&&o.active!=='0'&&!T.has(xNorm(o.text))).length})});
  if(j.practical){const s=parsePrac(pracText(j.practical));if(!s.length)throw new Error('ไม่พบสถานีภาคปฏิบัติ');out.stations=s;out.review=rvKeep({stations:s,review:j.practical.review||{}},s)}
  if(!out.banks.length&&!out.stations)throw new Error('ไฟล์ว่าง');return out}
function xOpen(P){xF=P;const d=$('#dlg'),safe=(window.SRV_VER||0)>=31,th=exOf('theory'),B=P.banks.find(x=>x.k==='theory'),pre=B&&th?(th.after||[]).map(exOf).filter(Boolean):[],empty=pre.filter(x=>!db.questions.some(q=>q.bank===x.key&&q.active!=='0'));d.className='';
  const ck=(nm,on,dis,t,s)=>`<label class="panel" style="display:flex;gap:12px;align-items:flex-start;margin:0 0 10px"><input type="checkbox" name="${nm}" value="1" ${on?'checked':''} ${dis?'disabled':''} style="width:22px;height:22px;flex:none;margin-top:2px"><span><b>${t}</b><br><span class="hint">${s}</span></span></label>`;
  d.innerHTML=`<form data-form="xfile"><div class="mhead"><h2>นำเข้าไฟล์ข้อสอบ</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  ${P.banks.map((b,i)=>ck('b'+i,1,0,`${esc(b.name)} ${b.total} ข้อ`,`เพิ่มใหม่ ${b.add} · แก้ของเดิม ${b.upd} · เหมือนเดิม ${b.same}${b.other?`<br>ในคลังมีข้ออื่นอีก ${b.other} ข้อที่ไม่อยู่ในไฟล์นี้ ระบบจะเก็บไว้`:''}`)).join('')}
  ${P.stations?ck('prac',safe&&!PR().edited,!safe,`ภาคปฏิบัติ ${P.stations.length} สถานี ${P.stations.reduce((a,s)=>a+s.items.length,0)} ข้อ`,safe?(PR().edited?'คุณเคยแก้หรือตรวจแนวคำตอบในระบบแล้ว ถ้าติ๊ก ไฟล์นี้จะทับของที่แก้ไว้':'แทนแบบประเมินภาคปฏิบัติที่ใช้อยู่ ผลที่ประเมินไปแล้วไม่เปลี่ยน'):'ยังนำเข้าไม่ได้ ต้องอัปเดต Apps Script เป็นตัวล่าสุดก่อน เพื่อไม่ให้แนวคำตอบหลุดไปแอปพนักงาน'):''}
  ${pre.length?ck('open',0,0,'ให้สอบภาคทฤษฎีได้เลย',`ไม่ต้องสอบผ่าน ${pre.map(x=>esc(x.name)).join(' / ')} ก่อน${empty.length?`<br>ตอนนี้คลัง ${empty.map(x=>esc(x.name)).join(' / ')} ยังว่าง ถ้าไม่ติ๊ก พนักงานกลุ่มนั้นจะยังสอบภาคทฤษฎีไม่ได้`:''}`):''}</div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">นำเข้า</button></div></form>`;if(!d.open)d.showModal()}
X.submit.xfile=async f=>{const o=readForm(f),P=xF;if(!P)return;let ops=[];const log=[];P.banks.forEach((b,i)=>{if(o['b'+i]){ops=ops.concat(b.ops);log.push(`${b.name} เพิ่ม ${b.add} แก้ ${b.upd}`)}});
  if((o.prac&&P.stations)||o.open||(log.length&&X.exOld)){if(X.exOld)log.push('บันทึกเกณฑ์การสอบ');const s=clone(db.settings);if(o.prac&&P.stations){s.practical={passScore:n((s.practical||DEF_PRACTICAL).passScore)||80,review:P.review||{},stations:P.stations};log.push(`ภาคปฏิบัติ ${P.stations.length} สถานี`)}
    if(o.open){s.exams=clone(exams());s.exams.find(x=>x.key==='theory').after=[];log.push('เปิดสอบภาคทฤษฎีได้เลย')}ops.push({action:'upsert',table:'settings',row:{id:'main',json:JSON.stringify(s)}})}
  if(!log.length)return toast('เลือกอย่างน้อย 1 รายการ');if(!ops.length){$('#dlg').close();return toast('ข้อสอบในคลังตรงกับไฟล์อยู่แล้ว')}
  $('#dlg').close();if(await commit(ops.concat(auditOp('นำเข้าไฟล์ข้อสอบ: '+log.join(' · '))))){xF=null;st.bank=P.banks[0]?P.banks[0].k:st.bank;render();toast('นำเข้าแล้ว: '+log.join(' · '))}};
X.act.qImport=b=>{const d=$('#dlg');d.className='wide';
  d.innerHTML=`<form data-form="qimport"><div class="mhead"><h2>วางข้อสอบจาก Excel / Google Sheets</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <input type="hidden" name="bank" value="${esc(b.dataset.k)}"><p class="sub">คัดลอกจากตารางที่มีคอลัมน์เรียงตามนี้ แล้ววางในช่องด้านล่าง (แถวละ 1 ข้อ)<br><b>ชุด (A/B) | คำถาม | ตัวเลือก 1 | ตัวเลือก 2 | ตัวเลือก 3 | ตัวเลือก 4 | คำตอบที่ถูก (1-4 หรือ ก-ง)</b></p>
  <textarea class="inp" name="text" rows="14" placeholder="A	การล้างมือที่ถูกต้องมีกี่ขั้นตอน	5	6	7	8	3"></textarea></div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">นำเข้า</button></div></form>`;if(!d.open)d.showModal()};
X.submit.qimport=async f=>{const o=readForm(f),TH={'ก':1,'ข':2,'ค':3,'ง':4,'จ':5,'a':1,'b':2,'c':3,'d':4};const now=new Date().toISOString();const ops=[],bad=[];
  String(o.text).split(/\r?\n/).forEach((l,i)=>{if(!l.trim())return;const c=l.split('\t').map(x=>x.trim());if(c.length<5){bad.push(i+1);return}
    let set=c[0].toUpperCase();if(!/^(A|B|AB|)$/.test(set)){c.unshift('');set=''}if(set==='AB')set='';
    const ch=c.slice(2,-1).filter(Boolean).slice(0,5),a=c[c.length-1].toLowerCase(),ans=TH[a]||parseInt(a);
    if(!c[1]||ch.length<2||!(ans>=1&&ans<=ch.length)){bad.push(i+1);return}
    const row={id:uid()+i,bank:o.bank,set,text:c[1],ans:String(ans),active:'1',createdAt:now};ch.forEach((x,j)=>row['c'+(j+1)]=x);ops.push({action:'upsert',table:'questions',row})});
  if(!ops.length)return toast('ไม่พบแถวที่ถูกต้อง ตรวจคอลัมน์อีกครั้ง');
  if(bad.length&&!confirm(`มี ${bad.length} แถวที่อ่านไม่ได้ (แถวที่ ${bad.slice(0,10).join(', ')}) นำเข้าเฉพาะ ${ops.length} แถวที่ถูกต้องหรือไม่`))return;
  $('#dlg').close();if(await commit(ops.concat(auditOp(`นำเข้าข้อสอบ ${exOf(o.bank)?.name} ${ops.length} ข้อ`))))toast('นำเข้าแล้ว '+ops.length+' ข้อ')};
X.act.qCsv=b=>{const k=b.dataset.k;csv(`ข้อสอบ-${exOf(k)?.name||k}.csv`,[['ชุด','คำถาม','ตัวเลือก 1','ตัวเลือก 2','ตัวเลือก 3','ตัวเลือก 4','ตัวเลือก 5','คำตอบที่ถูก','ปี','สถานะ']].concat(db.questions.filter(q=>q.bank===k).map(q=>[q.set,q.text,q.c1,q.c2,q.c3,q.c4,q.c5,q.ans,q.year,q.active==='0'?'ปิดใช้':'ใช้งาน'])))};
X.act.qSample=async b=>{const k=b.dataset.k;const now=new Date().toISOString();
  const S5=[['(ตัวอย่าง) การบันทึกใน White Note ต้องทำอะไรทุกครั้ง','ลงชื่อ วันที่ และเวลา','เขียนด้วยดินสอ','บันทึกท้ายเวรรวดเดียว','ให้เพื่อนลงชื่อแทน',1],
    ['(ตัวอย่าง) ถ้าบันทึกผิด ควรแก้ไขอย่างไร','ใช้น้ำยาลบคำผิด','ขีดฆ่าเส้นเดียว เขียนใหม่ และลงชื่อกำกับ','ฉีกหน้านั้นทิ้ง','ปล่อยไว้',2],
    ['(ตัวอย่าง) พบผู้สูงอายุมีอาการผิดปกติ ควรทำอย่างไรเป็นอันดับแรก','รอส่งเวร','รายงานหัวหน้าเวร/พยาบาลทันที และบันทึก','โพสต์ถามในกลุ่มไลน์ส่วนตัว','ไม่ต้องทำอะไร',2],
    ['(ตัวอย่าง) ข้อมูลผู้รับบริการควรเก็บอย่างไร','เปิดเผยได้ทุกคน','เก็บเป็นความลับ ไม่ถ่ายรูปเผยแพร่','ส่งให้ญาติของเพื่อน','โพสต์ลงโซเชียล',2],
    ['(ตัวอย่าง) การลงชื่อ (Sign) ในเอกสารการดูแล หมายถึงอะไร','ยืนยันว่าเป็นผู้ปฏิบัติและรับผิดชอบงานนั้น','แค่ตกแต่งเอกสาร','ลงแทนใครก็ได้','ไม่จำเป็น',1]];
  if(!confirm('ใส่ข้อสอบตัวอย่าง 5 ข้อ (มีคำว่า "ตัวอย่าง" นำหน้า) เพื่อทดลองระบบ? ควรลบหรือแทนด้วยข้อสอบจริงก่อนใช้งาน'))return;
  await commit(S5.map((q,i)=>({action:'upsert',table:'questions',row:{id:uid()+i,bank:k,set:'',text:q[0],c1:q[1],c2:q[2],c3:q[3],c4:q[4],ans:String(q[5]),active:'1',createdAt:now}})).concat(auditOp('ใส่ข้อสอบตัวอย่าง '+(exOf(k)?.name||k))))};

/* a station line may name a picture (forms/stations/<name>.webp); an item may end with [the expected answer], shown to the assessor only */
function stImg(v){v=String(v||'').trim();return /^[\w-]{1,20}$/.test(v)?v:''}
function pItem(v){const m=/^(.*?)\s*\[([^\[\]]+)\]\s*$/.exec(String(v||''));return m&&m[1]?{t:m[1],h:m[2].trim()}:{t:String(v||''),h:''}}
/* the picture shows at once; the clip fades in over it once it really plays (it never does in low-power mode or with reduced motion) */
const stMedia=(v,alt)=>stImg(v)?`<span class="stmedia"><img src="forms/stations/${stImg(v)}.webp" alt="${esc(alt||'')}" loading="lazy" onerror="this.parentNode.remove()"><video muted loop playsinline preload="none" data-src="forms/stations/${stImg(v)}.mp4" aria-hidden="true" tabindex="-1"></video></span>`:'';
const still=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const vidIO='IntersectionObserver' in window&&!still?new IntersectionObserver(L=>L.forEach(e=>{const v=e.target;if(!v.isConnected)return vidIO.unobserve(v);if(e.isIntersecting){if(!v.src){v.muted=true;v.onplaying=()=>v.classList.add('on');v.src=v.dataset.src}const q=v.play();if(q)q.catch(()=>{})}else v.pause()}),{threshold:.25}):null;
if(vidIO)new MutationObserver(()=>document.querySelectorAll('.stmedia video:not([data-w])').forEach(v=>{v.dataset.w='1';vidIO.observe(v)})).observe(document.body,{childList:true,subtree:true});
function hintLines(h){const out=[];let c='',d=0;for(const ch of String(h||'').replace(/ [·|] /g,', ')){if(ch==='(')d++;if(ch===')')d=Math.max(0,d-1);if(ch===','&&!d){out.push(c);c=''}else c+=ch}out.push(c);return out.map(x=>x.trim()).filter(Boolean)}
const hintHtml=h=>h?`<span class="sthint"><ul>${hintLines(h).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></span>`:'';
const PR=()=>S().practical||DEF_PRACTICAL;
/* practical.review: "station|item" -> what the nurse should confirm ('' = nothing special); no entry = checked */
const rvN=(P,s)=>s.items.filter(i=>(s.name+'|'+pItem(i).t) in (P.review||{})).length;
function rvKeep(P,stations){const old={},out={};(P.stations||[]).forEach(s=>s.items.forEach(i=>old[s.name+'|'+pItem(i).t]=i));stations.forEach(s=>s.items.forEach(i=>{const k=s.name+'|'+pItem(i).t;if(k in (P.review||{})&&old[k]===i)out[k]=P.review[k]}));return out}
function pracText(p){return (p.stations||[]).map(s=>`# ${s.name} | ${s.points}${s.img?' | '+s.img:''}\n`+(s.items||[]).map(i=>'- '+i).join('\n')).join('\n\n')}
function parsePrac(t){const out=[];let cur=null;String(t||'').split('\n').forEach(l=>{l=l.trim();if(!l)return;if(l[0]==='#'){const [a,b,c]=l.slice(1).split('|');cur={name:a.trim(),points:n(b)||10,items:[]};if(stImg(c))cur.img=stImg(c);out.push(cur)}else if(cur)cur.items.push(l.replace(/^[-•]\s*/,''))});return out.filter(s=>s.name&&s.items.length)}
function vExConfig(){
  const E=exams(),P=S().practical||DEF_PRACTICAL,C=S().cert||DEF_CERT;
  return `<form class="panel" data-form="examcfg"><h2>เกณฑ์การสอบ</h2><p class="sub">ปรับจำนวนข้อและเกณฑ์ผ่านได้ ระบบจะตรวจตามค่านี้ที่เซิร์ฟเวอร์</p>
  ${E.map((x,i)=>`<div class="box" style="margin-bottom:10px"><input type="hidden" name="key${i}" value="${esc(x.key)}"><div class="grid2">
   ${fld('ชื่อแบบทดสอบ',`<input class="inp" name="name${i}" value="${esc(x.name)}">`,'full')}${fld('จำนวนข้อต่อการสอบ',`<input class="inp" type="number" min="1" name="count${i}" value="${esc(x.count)}">`)}${fld('ผ่านเมื่อได้ (%)',`<input class="inp" type="number" min="1" max="100" name="pass${i}" value="${esc(x.passPct)}">`)}
   <div class="f full">ผู้สอบ<div style="display:flex;gap:14px;flex-wrap:wrap;font-weight:500">${Object.entries(ETYPE).map(([k,l])=>`<label><input type="checkbox" name="aud${i}" value="${k}" ${(x.audience||[]).includes(k)?'checked':''}> ${l}</label>`).join('')}</div></div>
   <div class="f full">ต้องสอบผ่านก่อนจึงจะสอบชุดนี้ได้<div style="display:flex;gap:14px;flex-wrap:wrap;font-weight:500">${E.filter(y=>y.key!==x.key).map(y=>`<label><input type="checkbox" name="after${i}" value="${esc(y.key)}" ${(x.after||[]).includes(y.key)?'checked':''}> ${esc(y.name)}</label>`).join('')}</div><span class="hint">ไม่ติ๊กเลย = สอบได้ทันที · ถ้าชุดที่ต้องผ่านก่อนยังไม่มีข้อสอบ พนักงานจะสอบชุดนี้ไม่ได้</span></div></div></div>`).join('')}
  <div class="bar" style="margin:10px 0 0"><button class="btn primary">บันทึกเกณฑ์การสอบ</button></div></form>
  <form class="panel" data-form="praccfg"><h2>แบบประเมินภาคปฏิบัติ</h2><p class="sub">ขึ้นฐานด้วย # ชื่อฐาน | คะแนน แล้วตามด้วยหัวข้อประเมิน บรรทัดละข้อ ขึ้นต้นด้วย - · ใส่แนวคำตอบใน [ ] ท้ายข้อได้ ผู้ประเมินเห็นคนเดียว ไม่ติดไปกับรายงาน · ใส่ภาพสถานีด้วย | เลขภาพ 1-10 ต่อท้ายคะแนน · คะแนนฐานคิดตามสัดส่วนข้อที่ผ่าน · ค่าเริ่มต้นเป็นร่าง ปรับตามหลักสูตรจริง</p>
  <div class="grid2">${fld('คะแนนผ่าน (จากคะแนนรวม)',`<input class="inp" type="number" name="passScore" value="${esc(P.passScore)}">`)}<div class="f">คะแนนรวมตอนนี้<b style="font-size:20px">${(P.stations||[]).reduce((a,s)=>a+n(s.points),0)} คะแนน · ${(P.stations||[]).length} ฐาน</b></div>
  <div class="f full"><span class="hint" style="font-size:14px">แก้ทีละสถานีแบบเห็นภาพได้ที่แท็บ "ภาคปฏิบัติ"</span><details class="pgadv"><summary style="cursor:pointer;padding:6px 0">แก้ทั้งชุดเป็นข้อความ</summary><textarea class="inp" name="text" rows="18" style="font-size:14px;width:100%" aria-label="ฐานและหัวข้อประเมิน">${esc(pracText(P))}</textarea></details></div></div>
  <div class="bar" style="margin:14px 0 0"><button class="btn primary">บันทึกแบบประเมิน</button></div></form>
  <form class="panel" data-form="certcfg"><h2>เกียรติบัตร</h2><p class="sub">ข้อความหลักกำหนดไว้ตายตัวว่า "ผ่านการประเมินทักษะ" และทุกใบมีหมายเหตุว่าเป็นการประเมินภายในของบริษัท ไม่ใช่ใบอนุญาตประกอบวิชาชีพ และไม่ใช่วุฒิการศึกษา</p>
  <div class="grid2">${fld('อายุเกียรติบัตร (ปี)',`<input class="inp" type="number" min="1" name="validYears" value="${esc(C.validYears)}">`)}${fld('หัวข้อที่ผ่าน (ค่าเริ่มต้น)',`<input class="inp" name="topics" value="${esc(C.topics)}">`)}
  ${(C.signers||[]).concat([{},{}]).slice(0,3).map((g,i)=>fld('ผู้ลงนาม '+(i+1)+' ชื่อ',`<input class="inp" name="sn${i}" value="${esc(g.name)}">`)+fld('ตำแหน่ง',`<input class="inp" name="st${i}" value="${esc(g.title)}">`)).join('')}
  ${cos().map(c=>`<div class="f full">โลโก้ ${esc(c.code)} · ${esc(c.name)}<div class="photo-pick">${db.logos[c.code]?`<img src="${esc(db.logos[c.code])}" alt="" style="max-height:60px;border:2px solid var(--border);background:#fff">`:'<span class="hint">ยังไม่มีโลโก้</span>'}<label class="btn small" style="display:inline-flex;align-items:center">เลือกไฟล์โลโก้<input type="file" accept="image/*" data-act="logo" data-co="${esc(c.code)}" hidden></label>${db.logos[c.code]?`<button type="button" class="btn small" data-act="rmLogo" data-co="${esc(c.code)}">ลบ</button>`:''}</div></div>`).join('')}
  <div class="f full">ลายเซ็นผู้รับรอง (แบบทั่วไป / TQL)<div class="photo-pick">${db.logos.sig?`<img src="${esc(db.logos.sig)}" alt="" style="max-height:60px;border:2px solid var(--border);background:#fff">`:'<span class="hint">ยังไม่มีลายเซ็น</span>'}<label class="btn small" style="display:inline-flex;align-items:center">เลือกรูปลายเซ็น<input type="file" accept="image/*" data-act="sig" hidden></label>${db.logos.sig?`<button type="button" class="btn small" data-act="rmSig">ลบ</button>`:''}</div><span class="hint">ใช้รูปลายเซ็นบนพื้นขาว ระบบจะตัดพื้นหลังให้โปร่งใสเอง · เก็บไว้ในชีตเท่านั้น ไม่อยู่ในไฟล์เว็บ</span></div></div>
  <div class="bar" style="margin:14px 0 0"><button class="btn primary">บันทึก</button></div></form>
  <form class="panel" data-form="cmcccfg"><h2>แบบ CMCC by CMNH</h2><p class="sub">ใช้กับเกียรติบัตรที่ออกในนาม CMNH ทั้ง 3 แบบ · ข้อมูลข้อสอบ เกณฑ์ผ่าน ฐานปฏิบัติ และคะแนน ดึงจากระบบจริง · ผู้ลงนามและลายเซ็นใช้ชุดเดียวกับส่วน "เกียรติบัตร" ด้านบน</p><div class="grid2">
  ${fld('ชื่อหลักสูตร (ค่าเริ่มต้น · เว้นว่าง = ใช้ "หัวข้อที่ผ่าน")',`<input class="inp" name="course" value="${esc(CM().course)}">`,'full')}${fld('ชื่อหน่วยงานใต้ลายเซ็น',`<input class="inp" name="org" value="${esc(CM().org)}">`)}</div>
  <div class="bar" style="margin:14px 0 0"><button class="btn primary">บันทึกแบบ CMCC</button></div></form>`;
}
X.submit.examcfg=async f=>{const fd2=new FormData(f);const E=exams().map((x,i)=>Object.assign({},x,{name:String(fd2.get('name'+i)||x.name).trim(),count:Math.max(1,n(fd2.get('count'+i))||x.count),passPct:Math.min(100,Math.max(1,n(fd2.get('pass'+i))||x.passPct)),audience:fd2.getAll('aud'+i),after:fd2.getAll('after'+i)}));
  await saveSettings(s=>s.exams=E,'บันทึกเกณฑ์การสอบ')};
X.submit.praccfg=async f=>{const o=readForm(f),stn=parsePrac(o.text);if(!stn.length)return toast('ใส่อย่างน้อย 1 ฐาน');await saveSettings(s=>s.practical={passScore:n(o.passScore)||80,review:rvKeep(PR(),stn),edited:'1',stations:stn},'บันทึกแบบประเมินภาคปฏิบัติ')};
X.submit.cmcccfg=async f=>{const o=readForm(f);await saveSettings(s=>s.cmcc={course:o.course,org:o.org||'CMCC by CMNH'},'บันทึกแบบ CMCC')};
X.submit.certcfg=async f=>{const o=readForm(f);await saveSettings(s=>s.cert={validYears:n(o.validYears)||1,topics:o.topics,signers:[0,1,2].map(i=>({name:o['sn'+i]||'',title:o['st'+i]||''})).filter(g=>g.name||g.title)},'บันทึกการตั้งค่าเกียรติบัตร')};
X.change.logo=async t=>{const f=t.files[0];if(!f)return;try{const img=await loadImg(f);const s=Math.min(1,320/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);
  let u=c.toDataURL('image/png');if(u.length>45000)u=c.toDataURL('image/jpeg',.85);if(u.length>45000)return toast('ไฟล์โลโก้ใหญ่เกินไป');
  await commit([{action:'upsert',table:'settings',row:{id:'logo:'+t.dataset.co,data:u}},auditOp('ตั้งโลโก้ '+t.dataset.co)]);toast('บันทึกโลโก้แล้ว')}catch(e){toast(e.message)}t.value=''};
X.change.sig=async t=>{const f=t.files[0];if(!f)return;try{const img=await loadImg(f);const W=Math.min(1,1400/Math.max(img.width,img.height));let c=document.createElement('canvas');c.width=Math.round(img.width*W);c.height=Math.round(img.height*W);let x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);/* PNG โปร่งใส: ปูพื้นขาวก่อน ไม่งั้นส่วนโปร่งใสกลายเป็นสีดำ */
  const D=x.getImageData(0,0,c.width,c.height),p=D.data;let x0=c.width,y0=c.height,x1=-1,y1=-1;
  for(let i=0;i<p.length;i+=4){const dk=255-Math.min(p[i],p[i+1],p[i+2]);const al=Math.max(0,Math.min(255,(dk-30)*255/140));p[i+3]=al;if(al>40){const k=i/4,px=k%c.width,py=(k-px)/c.width;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py}}
  if(x1<0)return toast('ไม่พบลายเซ็นในรูป');x.putImageData(D,0,0);const m=6;x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(c.width-1,x1+m);y1=Math.min(c.height-1,y1+m);
  let w=x1-x0+1,h=y1-y0+1,sc=Math.min(1,520/w),u;for(let k=0;k<8;k++){const o=document.createElement('canvas');o.width=Math.max(1,Math.round(w*sc));o.height=Math.max(1,Math.round(h*sc));o.getContext('2d').drawImage(c,x0,y0,w,h,0,0,o.width,o.height);u=o.toDataURL('image/png');if(u.length<=45000)break;sc*=.82}
  if(u.length>45000)return toast('รูปลายเซ็นใหญ่เกินไป');
  await commit([{action:'upsert',table:'settings',row:{id:'logo:'+(t.dataset.k||'sig'),data:u}},auditOp('ตั้งลายเซ็น '+(t.dataset.k||'sig'))]);toast('บันทึกลายเซ็นแล้ว');if(t.dataset.cert)certView(t.dataset.cert,t.dataset.ck||undefined)}catch(e){toast(e.message)}if(t.isConnected)t.value=''};
/* ยังไม่มีลายเซ็น: เจ้าของอัปโหลดได้จากหน้าเกียรติบัตรเลย แล้วเกียรติบัตรทุกใบจะใส่ลายเซ็นให้อัตโนมัติ */
function sigAsk(id,k){if(db.logos.sig)return '';const g=(S().cert&&S().cert.signers&&S().cert.signers[0])||DEF_CERT.signers[0];
  return `<p class="hint noprint" style="margin-top:10px">ยังไม่มีลายเซ็นของ ${esc(g.name)} · ${isOwner()?`<label class="btn small primary">อัปโหลดลายเซ็น (ครั้งเดียว ใช้กับเกียรติบัตรทุกใบ)<input type="file" accept="image/*" data-act="sig" data-cert="${esc(id)}" data-ck="${esc(k||'')}" hidden></label>`:'ให้เจ้าของระบบอัปโหลดลายเซ็น'}</p>`}
X.act.rmSig=async b=>{const k=(b&&b.dataset.k)||'sig';if(confirm('ลบลายเซ็นนี้?'))await commit([{action:'delete',table:'settings',id:'logo:'+k},auditOp('ลบลายเซ็น '+k)])};
X.act.rmAdminKey=async()=>{if(!confirm('ยกเลิกรหัสแอดมิน? ทุกคนที่ใช้รหัสแอดมินจะเข้าระบบไม่ได้ทันที'))return;try{await apiPost({key:conn.apiKey,action:'setadminkey',newKey:''})}catch(e){return toast('ทำไม่สำเร็จ: '+e.message)}await commit([auditOp('ยกเลิกรหัสแอดมิน')]);toast('ยกเลิกรหัสแอดมินแล้ว')};
X.act.rmLogo=async b=>{if(confirm('ลบโลโก้?'))await commit([{action:'delete',table:'settings',id:'logo:'+b.dataset.co},auditOp('ลบโลโก้ '+b.dataset.co)])};

/* ---------- practical evaluation ---------- */
function itemPrac(p){if(p.passed==='draft'){const T=JSON.parse(p.results||'[]'),I=T.flatMap(s=>s.items);return item('var(--c-personal)',`<div class="t">ภาคปฏิบัติ ${esc(ename(p.empId))} ${tag('ยังประเมินไม่ครบ','var(--c-personal)')}</div><div class="d">${fd(p.date)} · ผู้ประเมิน ${esc(p.evaluator||'-')} · ทำแล้ว ${I.filter(i=>i.ok).length}/${I.length} ข้อ</div>`,`<button class="btn small primary" data-act="pracEdit" data-id="${p.id}">ประเมินต่อ</button>`)}
  return item(p.passed==='1'?'var(--c-vacation)':'var(--c-warn)',`<div class="t">ภาคปฏิบัติ ${esc(ename(p.empId))} · ${fmt(n(p.score))}/${fmt(n(p.full||100))} ${p.passed==='1'?tag('ผ่าน','var(--c-vacation)'):tag('ไม่ผ่าน','var(--c-warn)')}${p.shared==='1'?tag('ส่งให้พนักงานแล้ว','var(--c-swap)'):tag('ยังไม่ส่งให้พนักงาน','var(--c-personal)')}</div>
  <div class="d">${fd(p.date)} · ผู้ประเมิน ${esc(p.evaluator||'-')}${n(p.failCount)?' · ไม่ผ่าน '+p.failCount+' หัวข้อ':''}</div>`,`<button class="btn small" data-act="pracView" data-id="${p.id}">ดูรายงาน</button>`)}
function vPrac(){const P=db.practicals.filter(p=>yr(p.date)&&inScope(p.empId)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const D=PR(),N=D.stations.length,it=D.stations.reduce((a,s)=>a+s.items.length,0),full=D.stations.reduce((a,s)=>a+n(s.points),0),w=D.stations.reduce((a,s)=>a+rvN(D,s),0),real=D.stations.some(s=>stImg(s.img));
  return `<div class="panel pghero">${stMedia(real?(D.stations.find(s=>stImg(s.img)).img):'1','')}<div class="bd"><h2>สอบภาคปฏิบัติ</h2>
  <div class="pgnum"><div><b>${N}</b><span>สถานี</span></div><div><b>${it}</b><span>หัวข้อ</span></div><div><b>${full}</b><span>คะแนนเต็ม</span></div><div><b>${esc(D.passScore)}</b><span>คะแนนผ่าน</span></div></div>
  <label class="f">เลือกพนักงานเพื่อเริ่มหรือทำต่อ<select class="inp" data-act="pracPick">${empOpts('')}</select></label></div></div>
  ${!real&&isOwner()?`<div class="panel" style="border-left:5px solid #F59E0B"><b>ยังไม่มีข้อสอบ 10 สถานีของศูนย์</b><p class="sub">ที่เห็นด้านล่างเป็นแบบตัวอย่าง กดนำเข้าไฟล์ข้อสอบเพื่อใช้ชุดจริงพร้อมภาพเคลื่อนไหว</p><button type="button" class="btn primary" data-act="xFile">นำเข้าไฟล์ข้อสอบ</button></div>`:''}
  <div class="bar" style="justify-content:space-between"><h2 style="margin:0">สถานีสอบและแนวคำตอบ</h2><div style="display:flex;gap:8px;flex-wrap:wrap">${w?`<button type="button" class="btn small primary" data-act="pgOpen" data-i="rv">${isOwner()?'ตรวจ':'ดู'}แนวคำตอบที่รอตรวจ ${w} ข้อ</button>`:''}<button type="button" class="btn small" data-act="pgPrint">พิมพ์คู่มือผู้ประเมิน</button></div></div>
  <div class="pggrid">${D.stations.map((s,i)=>{const k=rvN(D,s);return `<button type="button" class="pgcard" style="--i:${i}" data-act="pgOpen" data-i="${i}"><span class="no">${i+1}</span>${stMedia(s.img,'')}<span class="bd" ${stImg(s.img)?'':'style="padding-top:52px"'}><b>${esc(s.name)}</b><small>${s.items.length} หัวข้อ · ${n(s.points)} คะแนน</small>${k?`<span class="pgtag">รอตรวจ ${k} ข้อ</span>`:real?'<span class="pgtag ok">พร้อมใช้</span>':''}</span></button>`}).join('')}</div>
  <h2>ผลประเมินปี ${be(st.year)}</h2>
  <div class="list">${P.map(itemPrac).join('')||'<div class="empty">ยังไม่มีผลประเมินภาคปฏิบัติปีนี้</div>'}</div>`}
/* station guide: look, check and edit the expected answers. Changes stay in pg.D until "save" writes them in one go */
let pg=null;
const clean=t=>String(t||'').replace(/\[/g,'(').replace(/\]/g,')').replace(/\s+/g,' ').trim();
const pgKey=(s,i)=>s.name+'|'+pItem(i).t;
X.act.pgOpen=b=>{const D=clone(PR());D.review=D.review||{};pg={D,v:b.dataset.i==='rv'?'rv':n(b.dataset.i),ed:null,hd:false,ok:0,chg:0};pgDraw(true)};
function pgItem(s,si,i,ii){const D=pg.D,x=pItem(i),k=pgKey(s,i),w=k in D.review,own=isOwner();
  if(pg.ed===si+'_'+ii)return `<div class="pgi" data-ed="1"><label class="f">หัวข้อ<input class="inp" id="pgT" value="${esc(x.t)}"></label><label class="f" style="margin-top:10px">แนวคำตอบ (บรรทัดละ 1 จุด)<textarea class="inp" id="pgH" rows="${Math.max(4,hintLines(x.h).length+1)}">${esc(hintLines(x.h).join('\n'))}</textarea></label>
   <div class="ac"><button type="button" class="btn small primary" data-act="pgApply">ใช้ข้อความนี้</button><button type="button" class="btn small" data-act="pgCancel">ยกเลิก</button><button type="button" class="btn small" data-act="pgDel" style="margin-left:auto">ลบข้อนี้</button></div></div>`;
  return `<div class="pgi ${w?'w':''}"><div class="h"><span class="n">${ii+1}</span><div><b>${esc(x.t)}</b>${hintHtml(x.h)||'<span class="sthint">ยังไม่มีแนวคำตอบ</span>'}${w&&D.review[k]?`<div class="ask"><b>พยาบาลช่วยยืนยัน:</b> ${esc(D.review[k])}</div>`:''}</div></div>
   ${own?`<div class="ac">${w?`<button type="button" class="btn small primary" data-act="pgOk" data-s="${si}" data-i="${ii}">ใช้ได้</button>`:''}<button type="button" class="btn small" data-act="pgEdit" data-s="${si}" data-i="${ii}">แก้ไข</button></div>`:w?'<div class="ac"><span class="pgtag">รอตรวจ</span></div>':''}</div>`}
function pgDraw(top){const d=$('#dlg'),D=pg.D,own=isOwner(),rv=pg.v==='rv',s=rv?null:D.stations[pg.v],y=d.scrollTop,w=D.stations.reduce((a,s)=>a+rvN(D,s),0);d.className='wide';ret=null;
  const pend=()=>D.stations.map((s,si)=>{const L=s.items.map((i,ii)=>pgKey(s,i) in D.review?pgItem(s,si,i,ii):'').join('');return L?`<h3 style="margin:16px 0 8px">สถานีที่ ${si+1} ${esc(s.name)}</h3>${L}`:''}).join('');
  d.innerHTML=`<div class="mhead"><h2>${rv?'แนวคำตอบที่รอตรวจ':'สถานีที่ '+(pg.v+1)}</h2><button type="button" class="btn small" data-act="pgClose">ปิด</button></div><div class="mbody">
  <div class="pgsteps" role="group" aria-label="เลือกสถานี">${w||rv?`<button type="button" style="padding:0 14px" data-act="pgNav" data-i="rv" aria-current="${rv}">รอตรวจ ${w}</button>`:''}${D.stations.map((s,i)=>`<button type="button" class="${rvN(D,s)?'w':''}" data-act="pgNav" data-i="${i}" aria-current="${i===pg.v}" aria-label="สถานีที่ ${i+1} ${esc(s.name)}">${i+1}</button>`).join('')}</div>
  ${rv?(w?`<p class="sub">แนวคำตอบเหล่านี้เป็นฉบับร่าง ให้พยาบาลอ่านแล้วกด "ใช้ได้" หรือ "แก้ไข" เสร็จแล้วกดบันทึกด้านล่าง</p>${pend()}`:'<div class="empty"><b>ตรวจครบแล้ว</b><br>แนวคำตอบทุกข้อพร้อมใช้สอบ</div>'):
  `<div class="station" style="border-radius:16px">${stMedia(s.img,'ภาพประกอบสถานี '+s.name)}<div style="padding:14px 16px">${pg.hd?`<div class="grid2">${fld('ชื่อสถานี',`<input class="inp" id="pgN" value="${esc(s.name)}">`)}${fld('คะแนน',`<input class="inp" id="pgP" type="number" min="1" value="${n(s.points)}">`)}</div><div class="bar" style="margin:10px 0 0"><button type="button" class="btn small primary" data-act="pgHead">ใช้ข้อมูลนี้</button><button type="button" class="btn small" data-act="pgCancel">ยกเลิก</button></div>`:
   `<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div><h2 style="margin:0">${esc(s.name)}</h2><p class="sub" style="margin:4px 0 0">${s.items.length} หัวข้อ · ${n(s.points)} คะแนน</p></div>${own?'<button type="button" class="btn small" data-act="pgHeadEd">แก้ชื่อ / คะแนน</button>':''}</div>`}</div></div>
   ${s.items.map((i,ii)=>pgItem(s,pg.v,i,ii)).join('')}${own?'<button type="button" class="btn" data-act="pgAdd" style="width:100%">+ เพิ่มหัวข้อ</button>':''}`}</div>
  <div class="mfoot" ${rv&&own&&!pg.ok&&!pg.chg?'hidden':''}><span class="hint pgst">${!own?'แก้ไขได้เฉพาะรหัสเจ้าของระบบ':pg.ok||pg.chg?[pg.ok?`ตรวจแล้ว ${pg.ok} ข้อ`:'',pg.chg?`แก้ ${pg.chg} จุด`:''].filter(Boolean).join(' · ')+' ยังไม่บันทึก':''}</span>${own&&(pg.ok||pg.chg)?'<button type="button" class="btn primary" data-act="pgSave">บันทึก</button>':!rv?`<button type="button" class="btn" data-act="pgNav" data-i="${pg.v-1}" ${pg.v?'':'disabled'}>← ก่อนหน้า</button><button type="button" class="btn primary" data-act="pgNav" data-i="${pg.v+1}" ${pg.v<D.stations.length-1?'':'disabled'}>ถัดไป →</button>`:''}</div>`;
  if(!d.open)d.showModal();d.scrollTop=top?0:y}
/* an open editor is applied before anything else happens, so typing is never lost */
function pgFlush(){if(!pg)return true;if(pg.ed)return pgApply();if(pg.hd)return pgHead();return true}
function pgApply(){const [si,ii]=pg.ed.split('_').map(Number),s=pg.D.stations[si],old=s.items[ii],t=clean($('#pgT').value),h=$('#pgH').value.split('\n').map(x=>clean(x).replace(/^[-•]\s*/,'')).filter(Boolean).join(', ');
  if(!t){toast('ใส่ชื่อหัวข้อก่อน');return false}if(s.items.some((x,k)=>k!==ii&&pItem(x).t===t)){toast('มีหัวข้อชื่อนี้ในสถานีแล้ว');return false}
  const v=t+(h?` [${h}]`:''),o=pItem(old);if(t!==o.t||hintLines(o.h).join(', ')!==hintLines(h).join(', ')){delete pg.D.review[pgKey(s,old)];s.items[ii]=v;pg.chg++}pg.ed=null;pg.isNew=false;return true}
function pgHead(){const s=pg.D.stations[pg.v],nm=clean($('#pgN').value).replace(/\|/g,'/'),p=n($('#pgP').value);if(!nm||!(p>0)){toast('ใส่ชื่อและคะแนนให้ครบ');return false}if(pg.D.stations.some((x,k)=>k!==pg.v&&x.name===nm)){toast('มีสถานีชื่อนี้แล้ว');return false}
  if(nm!==s.name||p!==n(s.points)){s.items.forEach(i=>{const k=pgKey(s,i);if(k in pg.D.review){pg.D.review[nm+'|'+pItem(i).t]=pg.D.review[k];if(nm!==s.name)delete pg.D.review[k]}});s.name=nm;s.points=p;pg.chg++}pg.hd=false;return true}
X.act.pgNav=b=>{if(!pgFlush())return;pg.v=b.dataset.i==='rv'?'rv':n(b.dataset.i);pgDraw(true)};
X.act.pgOk=b=>{if(!pgFlush())return;const s=pg.D.stations[n(b.dataset.s)];delete pg.D.review[pgKey(s,s.items[n(b.dataset.i)])];pg.ok++;pgDraw()};
X.act.pgEdit=b=>{if(!pgFlush())return;pg.ed=b.dataset.s+'_'+b.dataset.i;pgDraw();$('#pgH').focus()};
X.act.pgApply=()=>{if(pgApply())pgDraw()};
X.act.pgCancel=()=>{if(pg.isNew&&pg.ed){const [a,b]=pg.ed.split('_').map(Number);pg.D.stations[a].items.splice(b,1)}pg.ed=null;pg.isNew=pg.hd=false;pgDraw()};
X.act.pgDel=()=>{const [a,b]=pg.ed.split('_').map(Number),s=pg.D.stations[a];if(pg.isNew)return X.act.pgCancel();if(s.items.length<2)return toast('ต้องมีอย่างน้อย 1 หัวข้อ');if(!confirm('ลบหัวข้อนี้?'))return;delete pg.D.review[pgKey(s,s.items[b])];s.items.splice(b,1);pg.ed=null;pg.chg++;pgDraw()};
X.act.pgAdd=()=>{if(!pgFlush())return;const L=pg.D.stations[pg.v].items;L.push('');pg.ed=pg.v+'_'+(L.length-1);pg.isNew=true;pgDraw();$('#pgT').focus()};
X.act.pgHeadEd=()=>{if(!pgFlush())return;pg.hd=true;pgDraw(true)};
X.act.pgHead=()=>{if(pgHead())pgDraw()};
const pgDirty=()=>pg&&(pg.ok||pg.chg||pg.ed||pg.hd);
X.act.pgClose=()=>{if(pgDirty()&&!confirm('ยังไม่ได้บันทึก ปิดเลยไหม?'))return;pg=null;$('#dlg').close()};
$('#dlg').addEventListener('cancel',ev=>{if(pg&&$('#dlg .pgsteps')){ev.preventDefault();X.act.pgClose()}});
X.act.pgSave=async()=>{if(!pgFlush())return;const {D,ok,chg}=pg,s=clone(db.settings);s.practical=Object.assign({},D,{edited:'1'});const v=pg.v;
  if(await commit([{action:'upsert',table:'settings',row:{id:'main',json:JSON.stringify(s)}},auditOp(`ภาคปฏิบัติ: ตรวจแนวคำตอบ ${ok} ข้อ แก้ไข ${chg} จุด`)])){pg={D:clone(D),v,ed:null,hd:false,ok:0,chg:0};pgDraw();toast('บันทึกแล้ว')}};
X.act.pgPrint=()=>{const D=PR(),d=$('#dlg');d.className='wide';ret=null;pg=null;
  d.innerHTML=`<div class="mhead"><h2>คู่มือผู้ประเมินภาคปฏิบัติ</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">${D.stations.map((s,i)=>`<div class="pg" style="min-height:0"><div class="phead"><div><b>สถานีที่ ${i+1}</b><h2 style="margin:2px 0 0">${esc(s.name)}</h2></div><div style="text-align:right">${n(s.points)} คะแนน<br><small>มีแนวคำตอบ ห้ามให้ผู้เข้าสอบ</small></div></div>
  <table><thead><tr><th style="width:34px">ข้อ</th><th style="width:34%">หัวข้อ</th><th>แนวคำตอบ</th><th style="width:15%">แก้ไข / หมายเหตุ</th></tr></thead><tbody>${s.items.map((x,j)=>{const p=pItem(x),k=pgKey(s,x),w=k in (D.review||{});return `<tr style="break-inside:avoid"><td>${j+1}</td><td>${esc(p.t)}${w?'<br><b>(ร่าง รอตรวจ)</b>':''}</td><td>${hintLines(p.h).map(h=>'• '+esc(h)).join('<br>')||'-'}${w&&D.review[k]?`<br><b>ยืนยัน: ${esc(D.review[k])}</b>`:''}</td><td></td></tr>`}).join('')}</tbody></table></div>`).join('')}</div>
  <div class="mfoot"><button type="button" class="btn primary" data-act="print">พิมพ์ / PDF</button></div>`;if(!d.open)d.showModal();d.scrollTop=0};
X.change.pracPick=t=>{if(t.value)X.act.pracNew({dataset:{emp:t.value}})};
X.act.pracNew=b=>pracForm(db.practicals.find(p=>p.empId===b.dataset.emp&&p.passed==='draft')||null,b.dataset.emp);
function pracForm(p,empId){
  const T=p?JSON.parse(p.results||'[]'):(S().practical||DEF_PRACTICAL).stations.map(s=>({s:s.name,points:s.points,img:s.img||'',items:s.items.map(t=>({t:pItem(t).t,ok:''}))}));
  const hint={};(S().practical||DEF_PRACTICAL).stations.forEach(s=>s.items.forEach(t=>{const x=pItem(t);if(x.h)hint[s.name+'|'+x.t]=x.h}));
  const r=p||{empId,date:todayISO(),evaluator:conn.user||''};
  const d=$('#dlg');d.className='wide';ret=null;
  d.innerHTML=`<form data-form="practical" data-id="${p?p.id:''}"><div class="mhead"><h2>ประเมินภาคปฏิบัติ</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <div class="grid2">${empSel(r)}${fld('วันที่ประเมิน *',`<input class="inp" type="date" name="date" required value="${esc(r.date)}">`)}${fld('ผู้ประเมิน *',`<input class="inp" name="evaluator" required value="${esc(r.evaluator)}">`)}</div>
  <div class="bar" style="margin:14px 0;position:sticky;top:58px;z-index:1;background:var(--surface);padding:6px 0"><b>คะแนนรวม <span id="pScore" class="num">0</span> / <span id="pFull">0</span></b><span id="pRes"></span>
   <div class="stnav">${T.map((s,i)=>`<button type="button" data-act="pGo" data-i="${i}" aria-label="สถานีที่ ${i+1} ${esc(s.s)}">${i+1}</button>`).join('')}</div></div>
  ${T.map((s,i)=>`<div class="station" data-st="${i}" data-points="${n(s.points)}" data-img="${esc(stImg(s.img))}" ${i?'hidden':''}>${stMedia(s.img,'ภาพประกอบสถานี '+s.s)}<h4><span>สถานีที่ ${i+1} · ${esc(s.s)}</span><span class="num" data-sc>${n(s.points)} คะแนน</span></h4><input type="hidden" name="sn${i}" value="${esc(s.s)}">
   ${s.items.map((it,j)=>`<div class="it ${it.ok==='0'?'bad':''}"><span>${j+1}. ${esc(it.t)}${hintHtml(hint[s.s+'|'+it.t])}${hint[s.s+'|'+it.t]&&(s.s+'|'+it.t) in (PR().review||{})?' <span class="pgtag sthint" style="display:inline-block">ร่าง รอพยาบาลตรวจ</span>':''}<input type="hidden" name="t${i}_${j}" value="${esc(it.t)}"></span><span class="pf"><label><input type="radio" name="r${i}_${j}" value="1" ${it.ok==='1'?'checked':''}>ผ่าน</label><label><input type="radio" name="r${i}_${j}" value="0" ${it.ok==='0'?'checked':''}>ไม่ผ่าน</label></span></div>`).join('')}
   <div class="it"><input class="inp" name="note${i}" value="${esc(s.note||'')}" placeholder="ข้อสังเกตของสถานีนี้ (ถ้ามี)"></div></div>`).join('')}
  <label style="display:flex;gap:8px;align-items:center;margin:0 0 12px"><input type="checkbox" data-act="pHint" checked> แสดงแนวคำตอบ</label>
  <div class="bar" style="margin:0 0 14px"><button type="button" class="btn small" data-act="pStep" data-d="-1">← สถานีก่อนหน้า</button><button type="button" class="btn small" data-act="pAll">ผ่านทุกข้อที่เหลือในสถานีนี้</button><button type="button" class="btn small primary" data-act="pStep" data-d="1" style="margin-left:auto">สถานีถัดไป →</button></div>
  ${fld('ความเห็นของผู้ประเมิน / สิ่งที่ต้องพัฒนา',`<textarea class="inp" name="note" rows="3">${esc(r.note)}</textarea>`)}
  <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" name="shareNow" value="1" ${r.shared==='1'?'checked':''}> ส่งรายงานให้พนักงานดูในแอปพนักงาน</label></div>
  <div class="mfoot">${p?`<button type="button" class="btn danger" data-act="del" data-k="practical" data-id="${p.id}" style="margin-right:auto">ลบ</button>`:''}<button type="button" class="btn" data-act="closeAll">ยกเลิก</button>${p&&p.passed!=='draft'?'':'<button type="button" class="btn" data-act="pracDraft">บันทึกไว้ก่อน</button>'}<button class="btn primary">บันทึกผลประเมิน</button></div></form>`;
  if(!d.open)d.showModal();d.scrollTop=0;pracCalc();
  const k=p&&p.passed==='draft'?T.findIndex(s=>s.items.some(i=>!i.ok)):0;pGoTo(k>0?k:0);
}
function pGoTo(i){const f=$('#dlg form[data-form="practical"]');if(!f)return;const A=[...f.querySelectorAll('.station')];i=Math.max(0,Math.min(A.length-1,i));A.forEach((el,k)=>el.hidden=k!==i);
  f.querySelectorAll('[data-act=pGo]').forEach((b,k)=>b.setAttribute('aria-current',k===i?'true':'false'));f.querySelectorAll('[data-act=pStep]').forEach(b=>b.disabled=n(b.dataset.d)<0?i===0:i===A.length-1);$('#dlg').scrollTop=0}
const pCur=()=>[...document.querySelectorAll('#dlg .station')].findIndex(e=>!e.hidden);
X.change.pHint=t=>t.closest('form').classList.toggle('hidehint',!t.checked);
X.act.pGo=b=>pGoTo(n(b.dataset.i));
X.act.pStep=b=>pGoTo(pCur()+n(b.dataset.d));
X.act.pracDraft=()=>{const f=$('#dlg form[data-form="practical"]');f.dataset.draft='1';if(!f.reportValidity()){delete f.dataset.draft;return}f.requestSubmit()};
function pracCollect(f){const fd2=new FormData(f);const out=[];f.querySelectorAll('.station').forEach((el,i)=>{const items=[];el.querySelectorAll('.it').forEach((it,j)=>{const t=fd2.get(`t${i}_${j}`);if(t!==null)items.push({t,ok:fd2.get(`r${i}_${j}`)||''})});out.push({s:fd2.get('sn'+i),points:n(el.dataset.points),...(el.dataset.img?{img:el.dataset.img}:{}),items,note:String(fd2.get('note'+i)||'').trim()})});return out}
function pracScore(T){let sc=0,full=0,fail=0,blank=0;T.forEach(s=>{full+=n(s.points);const ok=s.items.filter(i=>i.ok==='1').length;fail+=s.items.filter(i=>i.ok==='0').length;blank+=s.items.filter(i=>!i.ok).length;s.score=s.items.length?Math.round(n(s.points)*ok/s.items.length*10)/10:0;sc+=s.score});return {score:Math.round(sc*10)/10,full,fail,blank}}
function pracCalc(){const f=$('#dlg form[data-form="practical"]');if(!f)return;const T=pracCollect(f),r=pracScore(T),pass=n((S().practical||DEF_PRACTICAL).passScore);
  f.querySelectorAll('.station').forEach((el,i)=>{el.querySelector('[data-sc]').textContent=`${fmt(T[i].score)}/${T[i].points} คะแนน`;el.querySelectorAll('.it').forEach((it,j)=>{const x=T[i].items[j];if(x)it.classList.toggle('bad',x.ok==='0')});
    const g=f.querySelector(`[data-act=pGo][data-i="${i}"]`),I=T[i].items;if(g)g.dataset.s=I.every(x=>x.ok)?(I.some(x=>x.ok==='0')?'bad':'ok'):I.some(x=>x.ok)?'part':''});
  $('#pScore').textContent=fmt(r.score);$('#pFull').textContent=r.full;$('#pRes').innerHTML=r.blank?`<span class="hint">เหลือ ${r.blank} ข้อ</span>`:r.score>=pass?tag('ผ่าน (เกณฑ์ '+pass+')','var(--c-vacation)'):tag('ไม่ผ่าน (เกณฑ์ '+pass+')','var(--c-warn)')}
document.addEventListener('change',ev=>{if(ev.target.closest('form[data-form="practical"]'))pracCalc()});
X.act.pAll=()=>{const f=$('#dlg form[data-form="practical"]');f.querySelectorAll('.station:not([hidden]) .it').forEach(it=>{const rs=it.querySelectorAll('input[type=radio]');if(rs.length&&![...rs].some(r=>r.checked))rs[0].checked=true});pracCalc()};
X.submit.practical=async f=>{const o=readForm(f),id=f.dataset.id,old=id?db.practicals.find(x=>x.id===id):null;if(!o.empId)return toast('เลือกพนักงาน');
  const T=pracCollect(f),r=pracScore(T),draft=f.dataset.draft==='1';delete f.dataset.draft;
  if(draft){const now=new Date().toISOString(),row=Object.assign({},old||{createdAt:now},{id:id||uid(),empId:o.empId,date:o.date,evaluator:o.evaluator,note:o.note,results:JSON.stringify(T),score:r.score,full:r.full,passed:'draft',shared:'',updatedAt:now});
    if(await commit([{action:'upsert',table:'practicals',row},auditOp(`บันทึกผลภาคปฏิบัติไว้ก่อน ${ename(o.empId)} ${fd(o.date)}`)])){$('#dlg').close();toast('บันทึกไว้แล้ว กลับมาประเมินต่อได้')}return}
  if(r.blank){pGoTo(T.findIndex(s=>s.items.some(i=>!i.ok)));return toast(`สถานีนี้ยังประเมินไม่ครบ (เหลือทั้งหมด ${r.blank} ข้อ)`)}
  const pass=n((S().practical||DEF_PRACTICAL).passScore),now=new Date().toISOString();
  const row=Object.assign({},old||{createdAt:now},{id:id||uid(),empId:o.empId,date:o.date,evaluator:o.evaluator,note:o.note,results:JSON.stringify(T),score:r.score,full:r.full,passScore:pass,passed:r.score>=pass?'1':'0',failCount:r.fail,
    failed:T.flatMap(s=>s.items.filter(i=>i.ok==='0').map(i=>s.s+': '+i.t)).join(' | '),shared:o.shareNow?'1':'',sharedAt:o.shareNow?(old&&old.sharedAt||now):'',updatedAt:now});
  if(await commit([{action:'upsert',table:'practicals',row},auditOp(`${old?'แก้ไข':'บันทึก'}ผลประเมินภาคปฏิบัติ ${ename(o.empId)} ${fd(o.date)} ${fmt(r.score)}/${r.full} ${row.passed==='1'?'ผ่าน':'ไม่ผ่าน'}`)]))pracView(row.id)};
function pracView(id){const p=db.practicals.find(x=>x.id===id);if(!p)return;const e=emp(p.empId)||{},T=JSON.parse(p.results||'[]');const failed=T.flatMap((s,i)=>s.items.filter(x=>x.ok==='0').map(x=>`สถานีที่ ${i+1} ${s.s}: ${x.t}`));
  const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>รายงานผลประเมินภาคปฏิบัติ</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <div class="pg" style="min-height:0"><div class="phead"><div><b>${esc(coFull(empCo(e)))}</b><h2 style="margin:4px 0 0">รายงานผลประเมินภาคปฏิบัติ</h2><div>${esc(e.name||'')}${e.nick?' ('+esc(e.nick)+')':''} · ${esc(e.position||'')} · ${esc(e.branch||'')}</div><div>วันที่ประเมิน ${thLong(p.date)} · ผู้ประเมิน ${esc(p.evaluator||'-')}</div></div>
  <div style="text-align:right"><div class="bigscore">${fmt(n(p.score))}<small style="font-size:18px">/${fmt(n(p.full))}</small></div>${p.passed==='1'?tag('ผ่าน','var(--c-vacation)'):tag('ไม่ผ่าน','var(--c-warn)')}<div style="font-size:12px">เกณฑ์ผ่าน ${esc(p.passScore)} คะแนน</div></div></div>
  ${failed.length?`<div style="border:2px solid #000;background:#FFD6DD;padding:8px 12px;margin-bottom:12px"><b>ทักษะที่ยังไม่ผ่าน (${failed.length} หัวข้อ)</b><ul style="margin:4px 0 0">${failed.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'<p><b>ผ่านทุกหัวข้อ</b></p>'}
  <table><thead><tr><th style="width:40px">#</th><th>สถานี / หัวข้อประเมิน</th><th style="width:90px">ผล</th><th style="width:90px">คะแนน</th></tr></thead><tbody>
  ${T.map((s,i)=>`<tr style="background:#F2F2F2"><td><b>${i+1}</b></td><td><b>${esc(s.s)}</b>${s.note?`<div style="font-size:13px">ข้อสังเกต: ${esc(s.note)}</div>`:''}</td><td></td><td><b>${fmt(n(s.score))}/${s.points}</b></td></tr>${s.items.map(x=>`<tr class="${x.ok==='0'?'fail-row':''}"><td></td><td>${esc(x.t)}</td><td>${x.ok==='1'?'ผ่าน':'<b>ไม่ผ่าน</b>'}</td><td></td></tr>`).join('')}`).join('')}</tbody></table>
  ${p.note?`<p><b>ความเห็นผู้ประเมิน:</b> ${esc(p.note)}</p>`:''}
  <div style="display:flex;justify-content:space-around;margin-top:40px;text-align:center"><div>ลงชื่อ ...................................<br>ผู้ประเมิน</div><div>ลงชื่อ ...................................<br>ผู้รับการประเมิน</div><div>ลงชื่อ ...................................<br>HR / หัวหน้า</div></div></div></div>
  <div class="mfoot"><span class="hint" style="margin-right:auto">${p.shared==='1'?'พนักงานเห็นรายงานนี้ในแอปแล้ว':'พนักงานยังไม่เห็นรายงานนี้'}</span><button type="button" class="btn" data-act="pracEdit" data-id="${p.id}">แก้ไข</button><button type="button" class="btn" data-act="pracShare" data-id="${p.id}">${p.shared==='1'?'ยกเลิกการส่ง':'ส่งให้พนักงาน'}</button><button type="button" class="btn primary" data-act="print">พิมพ์ / PDF</button></div>`;
  if(!d.open)d.showModal();d.scrollTop=0}
X.act.pracView=b=>pracView(b.dataset.id);
X.act.pracEdit=b=>pracForm(db.practicals.find(x=>x.id===b.dataset.id));
X.act.pracShare=async b=>{const p=db.practicals.find(x=>x.id===b.dataset.id);const on=p.shared!=='1';const row=Object.assign({},p,{shared:on?'1':'',sharedAt:on?new Date().toISOString():''});
  if(await commit([{action:'upsert',table:'practicals',row},auditOp(`${on?'ส่ง':'ยกเลิกการส่ง'}รายงานภาคปฏิบัติให้ ${ename(p.empId)}`)])){toast(on?'ส่งให้พนักงานแล้ว':'ยกเลิกแล้ว');pracView(p.id)}};

/* ---------- certificates ---------- */
function itemCert(c){const left=dayDiff(todayISO(),c.expire);return item(left<0?'var(--c-unpaid)':'var(--c-maternity)',`<div class="t">${esc(c.no)} · ${esc(c.name)} ${left<0?tag('หมดอายุ','var(--c-unpaid)'):tag('ใช้ได้ถึง '+fd(c.expire).replace(/<[^>]*>/g,''),'var(--c-vacation)')}</div><div class="d">${esc(c.company)} · ออกให้ ${fd(c.issued)} · ${esc(c.topics||'')}${c.empId?'':' · บุคคลภายนอก'}</div>`,`<button class="btn small" data-act="certView" data-id="${c.id}">ดู / พิมพ์</button>`)}
function vCerts(){const C=db.certs.slice().filter(c=>!st.co||c.company===st.co).sort((a,b)=>String(b.issued).localeCompare(String(a.issued)));
  return `<div class="panel"><h2>เกียรติบัตร</h2><p class="sub">ออกให้ผู้ที่ผ่านทั้งภาคทฤษฎีและภาคปฏิบัติ เลขที่รันอัตโนมัติ อายุ ${esc((S().cert||DEF_CERT).validYears)} ปี · บุคคลภายนอกที่สมัครสอบออกเกียรติบัตรได้ (ค่าธรรมเนียมยังรอสรุป)</p>
  <div class="bar" style="margin:0"><button class="btn primary" data-act="certNew">+ ออกเกียรติบัตร</button></div></div>
  <div class="list">${C.map(itemCert).join('')||'<div class="empty">ยังไม่มีเกียรติบัตร</div>'}</div>`}
function certForm(e,r){const C=S().cert||DEF_CERT,M=CM();r=r||{};
  const d=$('#dlg');d.className='';ret=null;const co=r.company||(e?empCo(e):(st.co||cos()[0]?.code));const P=db.practicals.filter(p=>p.passed!=='draft'&&p.empId===(r.empId||(e&&e.id))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  d.innerHTML=`<form data-form="cert" ${r.id?`data-id="${r.id}"`:''}><div class="mhead"><h2>${r.id?'แก้ไขเกียรติบัตร '+esc(r.no):'ออกเกียรติบัตร'}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><div class="grid2">
  ${fld('พนักงาน (เว้นว่างถ้าเป็นบุคคลภายนอก)',`<select class="inp" name="empId" data-act="certEmp">${empOpts(r.empId||(e?e.id:''))}</select>`,'full')}
  ${fld('ชื่อที่พิมพ์บนเกียรติบัตร *',`<input class="inp" name="name" required value="${esc(r.name||(e?e.name:''))}" placeholder="นาย/นาง/นางสาว ชื่อ นามสกุล">`,'full')}
  ${fld('ในนามหน่วยงาน',`<select class="inp" name="company" data-act="certCo">${kvOpts(Object.fromEntries(cos().map(c=>[c.code,c.code+' · '+c.name])),co)}</select>`,'full')}
  ${fld('หัวข้อที่ผ่าน',`<input class="inp" name="topics" value="${esc(r.topics!=null?r.topics:C.topics)}">`,'full')}
  ${r.id?'':fld('วันที่ออก',`<input class="inp" type="date" name="issued" value="${todayISO()}">`)+fld('อายุ (ปี)',`<input class="inp" type="number" min="1" name="years" value="${esc(C.validYears)}">`)}
  <div class="f full" data-cmcc ${CM_COS.includes(co)?'':'hidden'}><b>รายละเอียดเพิ่มเติม (ไม่บังคับ)</b><div class="grid2" style="margin-top:6px">
   ${fld('ระดับความสามารถ (Care Level · ไม่บังคับ)',`<select class="inp" name="level"><option value="">ไม่ระบุระดับ (แสดงผลผ่านการประเมิน)</option>${[1,2,3,4].map(i=>`<option value="${i}" ${String(r.level||'')===String(i)?'selected':''}>LEVEL ${i} · ${LEVELS[i].en} (${LEVELS[i].th})</option>`).join('')}</select>`,'full')}
   ${fld('หลักสูตร',`<input class="inp" name="course" value="${esc(r.course||M.course)}" placeholder="เว้นว่าง = ใช้หัวข้อที่ผ่าน · ใช้ชื่อทักษะ ไม่ใช่ชื่อหลักสูตรที่ให้วุฒิ">`,'full')}
   ${fld('ผลประเมินภาคปฏิบัติที่ใช้ใน Transcript',`<select class="inp" name="pracId"><option value="">ล่าสุดที่ผ่าน (อัตโนมัติ)</option>${P.map(p=>`<option value="${p.id}" ${p.id===r.pracId?'selected':''}>${fd(p.date)} · ${fmt(n(p.score))}/${fmt(n(p.full))} ${p.passed==='1'?'ผ่าน':'ไม่ผ่าน'}</option>`).join('')}</select>`)}
   ${fld('ข้อเสนอแนะ (บรรทัดละข้อ · เว้นว่าง = ใช้หัวข้อที่ยังไม่ผ่านจากผลประเมิน)',`<textarea class="inp" name="recommend" rows="3">${esc(r.recommend||'')}</textarea>`,'full')}</div></div></div></div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">${r.id?'บันทึก':'ออกเลขที่และบันทึก'}</button></div></form>`;if(!d.open)d.showModal()}
X.act.certNew=b=>{const e=b.dataset.emp?emp(b.dataset.emp):null;
  if(e){const s=evalState(e);if(!s.date&&!confirm(`${e.name} ยังไม่ผ่านทั้งภาคทฤษฎีและภาคปฏิบัติในระบบ ต้องการออกเกียรติบัตรต่อหรือไม่`))return}
  certForm(e)};
X.act.certEdit=b=>{const r=db.certs.find(x=>x.id===b.dataset.id);if(r)certForm(null,r)};
X.change.certCo=t=>{const f=t.form,x=f&&f.querySelector('[data-cmcc]');if(x)x.hidden=!CM_COS.includes(t.value)};
X.change.certEmp=t=>{const f=t.form;if(f&&f.dataset.form==='cert'){const e=emp(t.value);if(e){f.elements.namedItem('name').value=e.name;f.elements.namedItem('company').value=empCo(e)||f.elements.namedItem('company').value;X.change.certCo(f.elements.namedItem('company'))}}};
async function runNo(prefix){if(conn.apiUrl){const j=await apiPost({key:conn.apiKey,action:'nextNo',prefix});return j.no}
  const k='seq_'+prefix,v=(lsGet(k)||0)+1;lsSet(k,v);return prefix+'-'+String(v).padStart(4,'0')}
X.submit.cert=async f=>{const o=readForm(f),id=f.dataset.id,old=id?db.certs.find(x=>x.id===id):null;
  const ext=CM_COS.includes(o.company)?{level:o.level||'',course:o.course||'',pracId:o.pracId||'',recommend:o.recommend||''}:{};
  if(old){const row=Object.assign({},old,{empId:o.empId||'',name:o.name,company:o.company,topics:o.topics},ext,{updatedAt:new Date().toISOString()});
    if(await commit([{action:'upsert',table:'certs',row},auditOp(`แก้ไขเกียรติบัตร ${old.no}`)]))certView(row.id);return}
  const be2=be(String(o.issued||todayISO()).slice(0,4));let no;
  try{no=await runNo(`CERT-${o.company}-${be2}`)}catch(e){return toast('ออกเลขที่ไม่สำเร็จ: '+e.message+(/ไม่รู้จักคำสั่ง/.test(e.message)?' (ต้องอัปเดต Apps Script)':''))}
  const row=Object.assign({id:uid(),no,empId:o.empId||'',name:o.name,company:o.company,topics:o.topics,issued:o.issued||todayISO(),expire:addMonths(o.issued||todayISO(),12*(n(o.years)||1)),by:conn.user||'',vk:vkNew(),createdAt:new Date().toISOString()},ext);
  if(await commit([{action:'upsert',table:'certs',row},auditOp(`ออกเกียรติบัตร ${no} ให้ ${o.name}`)]))certView(row.id)};
const CERT_FRAME=`<svg class="frame" viewBox="0 0 277 190" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cgd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9a24d"/><stop offset=".5" stop-color="#e6cf8a"/><stop offset="1" stop-color="#a8843a"/></linearGradient>
<g id="ccn" fill="none" stroke="url(#cgd)" stroke-width=".7"><path d="M7 30 V7 H30"/><path d="M11 24 V11 H24"/><path d="M11 11 q9 2 13 9 q-7-4-13-9z" fill="url(#cgd)" stroke="none"/><circle cx="7" cy="7" r="2.2" fill="url(#cgd)" stroke="none"/><path d="M15 7 q4 4 0 8 q-4-4 0-8z M7 15 q4 4 8 0 q-4-4-8 0z" fill="#0e4a55" stroke="none" opacity=".85"/></g></defs>
<rect x="2.5" y="2.5" width="272" height="185" fill="none" stroke="#0e4a55" stroke-width="2.6"/><rect x="5.6" y="5.6" width="265.8" height="178.8" fill="none" stroke="url(#cgd)" stroke-width=".9"/><rect x="7.4" y="7.4" width="262.2" height="175.2" fill="none" stroke="url(#cgd)" stroke-width=".35"/>
<use href="#ccn"/><use href="#ccn" transform="translate(277 0) scale(-1 1)"/><use href="#ccn" transform="translate(0 190) scale(1 -1)"/><use href="#ccn" transform="translate(277 190) scale(-1 -1)"/>
<path d="M118 7.4 q20.5 7 41 0" fill="none" stroke="url(#cgd)" stroke-width=".6"/><circle cx="138.5" cy="9.4" r="1.3" fill="#0e4a55"/><path d="M118 182.6 q20.5 -7 41 0" fill="none" stroke="url(#cgd)" stroke-width=".6"/><circle cx="138.5" cy="180.6" r="1.3" fill="#0e4a55"/></svg>`;
const CERT_ORN=`<svg class="orn" viewBox="0 0 300 20" aria-hidden="true"><path d="M0 10 H120 M180 10 H300" stroke="#a8843a" stroke-width="1.2"/><path d="M150 2 L158 10 L150 18 L142 10z" fill="#0e4a55"/><path d="M128 10 L135 6 L135 14z M172 10 L165 6 L165 14z" fill="#a8843a"/><circle cx="124" cy="10" r="2" fill="#a8843a"/><circle cx="176" cy="10" r="2" fill="#a8843a"/></svg>`;
function certSeal(y){return `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true"><path d="M38 78 L26 116 L42 108 L50 122 L58 86z M82 78 L94 116 L78 108 L70 122 L62 86z" fill="#0e4a55"/>
<g>${Array.from({length:24},(_,i)=>`<path d="M60 4 L64.5 14 L55.5 14z" fill="#c9a24d" transform="rotate(${i*15} 60 54)"/>`).join('')}</g><circle cx="60" cy="54" r="42" fill="url(#cgd)" stroke="#a8843a"/><circle cx="60" cy="54" r="35" fill="none" stroke="#fffdf7" stroke-width="1.2" stroke-dasharray="2 2"/><circle cx="60" cy="54" r="30" fill="#0e4a55"/>
<text x="60" y="49" text-anchor="middle" font-family="Mitr,sans-serif" font-size="11" fill="#f3e3b0">ผ่าน</text><text x="60" y="62" text-anchor="middle" font-family="Mitr,sans-serif" font-size="9" fill="#f3e3b0">การประเมิน</text><text x="60" y="74" text-anchor="middle" font-family="Sarabun,sans-serif" font-weight="700" font-size="8" fill="#e6cf8a">${esc(y)}</text></svg>`}
function certHtml(c){const C=S().cert||DEF_CERT,logo=db.logos[c.company],sig=db.logos.sig,G=(C.signers&&C.signers.length?C.signers:DEF_CERT.signers);
  return `<div class="cert">${CERT_FRAME}<div class="ci">
  ${logo?`<img class="clogo" src="${esc(logo)}" alt="">`:''}<div class="cco">${esc(coFull(c.company))}</div>
  <div class="ctl">เกียรติบัตร</div><div class="cen">CERTIFICATE OF ACHIEVEMENT</div>${CERT_ORN}
  <div class="clead">ขอมอบเกียรติบัตรฉบับนี้ไว้เพื่อแสดงว่า</div><div class="cnm">${esc(c.name)}</div>
  <div class="ctx">ได้ผ่านการประเมินทักษะ${c.topics?` <b>${esc(c.topics)}</b>`:'ภาคทฤษฎีและภาคปฏิบัติ'}<br>ตามเกณฑ์การประเมินของหน่วยงาน</div>
  <div class="cdate">ให้ไว้ ณ วันที่ ${thLong(c.issued)}</div>
  <div class="cbot">${certSeal('พ.ศ. '+be(String(c.issued||todayISO()).slice(0,4)))}
   <div style="display:flex;gap:4cqw;justify-content:center">${G.map((g,i)=>`<div class="csg">${i===0&&sig?`<img src="${esc(sig)}" alt="">`:'<div class="sp"></div>'}<div class="ln"></div><div class="sn">${esc(g.name?'('+g.name+')':'(                              )')}</div><div class="stt">${esc(g.title||'')}</div></div>`).join('')}</div>
   <div class="cmeta">เลขที่ <b>${esc(c.no)}</b><br>ใช้ได้ถึงวันที่<br><b>${thLong(c.expire)}</b></div></div>
  </div><div class="foot">${esc(DISC(c))}</div></div>`}
/* ---------- CMCC by CMNH: completion certificate, competency certificate, competency transcript (real data from the system; one signer) ---------- */
const DEF_CMCC={course:'',hours:'',org:'CMCC by CMNH'};
const CM=()=>Object.assign({},DEF_CMCC,S().cmcc||{});
const CMCC_CO='CMNH',CMCC_LOGO='forms/cmcc-logo.png',CM_COS=['CMNH','TQL'],
  brandOf=c=>c.company==='TQL'?{logo:db.logos.TQL||'forms/tql-logo.jpg',wide:true,b1:'TRANQUILA',b2:'',org:'Tranquila',seal:'TRANQUILA'}:{logo:CMCC_LOGO,wide:false,b1:'CMCC',b2:'by CMNH',org:CM().org,seal:'CMCC'};
let BRD={logo:'forms/cmcc-logo.png',b1:'CMCC',b2:'by CMNH',org:'CMCC by CMNH'};
const ROMAN=['','I','II','III','IV'];
/* ระดับภายในของบริษัท: ไม่ใช้คำว่า ชำนาญการ/เชี่ยวชาญ ซึ่งเป็นระดับตำแหน่งราชการ */
const LEVELS=[null,{en:'BASIC',th:'พื้นฐาน',c:'#16938a'},{en:'INDEPENDENT',th:'ปฏิบัติงานได้ด้วยตนเอง',c:'#1f8cc0'},{en:'PROFICIENT',th:'ปฏิบัติงานได้ดีและแนะนำผู้อื่นได้',c:'#7a4f9a'},{en:'MENTOR',th:'พี่เลี้ยง / ผู้สอนงาน',c:'#f0a224'}];
const DISC=c=>`เอกสารนี้รับรองผลการประเมินทักษะภายในของ${coFull(c.company)} ตามรายการที่ระบุเท่านั้น ไม่ใช่ใบอนุญาตประกอบวิชาชีพ และไม่ใช่วุฒิการศึกษา`;
const CHECK_IC='<path d="M28 52 L44 67 L73 35" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
const lvIcon=(c,cls)=>`<svg class="${cls||'lvi'}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="${c}"/>${CHECK_IC}</svg>`;
const enDate=s=>{const d=pd(s);return isNaN(d)?'-':d.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}).toUpperCase()};
const idFmt=s=>{const x=String(s||'').replace(/\D/g,'');return x.length===13?`${x[0]}-${x.slice(1,5)}-${x.slice(5,10)}-${x.slice(10,12)}-${x[12]}`:(s||'-')};
const starStr=p=>{const k=p>=90?5:p>=80?4:p>=70?3:p>=60?2:1;return '<span class="st">'+'★'.repeat(k)+'</span><span class="st0">'+'☆'.repeat(5-k)+'</span>'};
const okImgSafe=u=>/^(data:image\/|https:\/\/)/.test(String(u||''))?u:'';
const cmSigner=()=>{const G=(S().cert||DEF_CERT).signers;return (G&&G[0]&&G[0].name)?G[0]:DEF_CERT.signers[0]};
function cmSeal(sub,big){return `<svg class="cmseal${big?' big':''}" viewBox="0 0 200 ${big?240:200}" aria-hidden="true"><defs><linearGradient id="cmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9cf7d"/><stop offset=".45" stop-color="#b8892e"/><stop offset=".7" stop-color="#f3dd95"/><stop offset="1" stop-color="#9c7425"/></linearGradient><path id="cmarc" d="M42 100 A58 58 0 0 0 158 100"/></defs>
 ${big?'<path d="M62 150 L44 236 L70 222 L84 240 L98 168z M138 150 L156 236 L130 222 L116 240 L102 168z" fill="#0b5a52" stroke="url(#cmg)" stroke-width="2"/>':''}
 <g>${Array.from({length:36},(_,i)=>`<circle cx="100" cy="9" r="7" fill="url(#cmg)" transform="rotate(${i*10} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="88" fill="url(#cmg)"/><circle cx="100" cy="100" r="76" fill="#0b5a52"/><circle cx="100" cy="100" r="71" fill="none" stroke="url(#cmg)" stroke-width="1.5"/>
 <text x="100" y="56" text-anchor="middle" font-size="12" fill="#e9cf7d">★ ★ ★ ★ ★</text><text x="100" y="96" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="${BRD.b1.length>5?20:30}" fill="#f3dd95">${esc(BRD.b1)}</text><text x="100" y="118" text-anchor="middle" font-family="Cinzel,serif" font-size="15" fill="#f3dd95">${esc(BRD.b2)}</text>
 <text font-family="Sarabun,sans-serif" font-weight="700" font-size="11" fill="#e9cf7d" letter-spacing=".3"><textPath href="#cmarc" startOffset="50%" text-anchor="middle">${esc(sub)}</textPath></text>
 <path d="M30 100 q4 -30 22 -46 M170 100 q-4 -30 -22 -46" fill="none" stroke="#e9cf7d" stroke-width="1.6" stroke-dasharray="5 4"/></svg>`}
const cmLogoRow=(cls)=>BRD.wide?`<div class="cmlogo wide ${cls||''}"><img src="${esc(BRD.logo)}" alt=""></div>`:`<div class="cmlogo ${cls||''}"><img src="${esc(BRD.logo)}" alt=""><div><b>${esc(BRD.b1)}</b><span>— ${esc(BRD.b2)} —</span></div></div>`;
function cmSign(date){const g=cmSigner(),sig=db.logos.sig;return `<div class="cmsg">${sig?`<img src="${esc(sig)}" alt="">`:'<div class="sp"></div>'}<div class="ln"></div><div class="sn">(${esc(g.name)})</div><div>${esc(g.title||'')}</div><div>${esc(BRD.org)}</div>${date?`<div>วันที่ ${thLong(date)}</div>`:''}</div>`}
function cmPrac(c){const P=db.practicals.filter(p=>p.empId===c.empId&&p.passed!=='draft').sort((a,b)=>String(a.date).localeCompare(String(b.date)));return P.find(p=>p.id===c.pracId)||P.filter(p=>p.passed==='1').pop()||P.pop()||null}
/* everything printed comes from here: the exam settings, the practical stations and the person's own results */
function cmData(c){const e=emp(c.empId),p=cmPrac(c),T=p?JSON.parse(p.results||'[]'):[],PS=S().practical||DEF_PRACTICAL;
  const ex=exams().find(x=>x.key==='theory')||DEF_EXAMS[2],th=e?examState(e,'theory'):null,ta=th&&(th.pass||th.best);
  const st=(T.length?T.map(s=>({t:s.s,score:n(s.score),points:n(s.points)})):(PS.stations||[]).map(s=>({t:s.name,score:null,points:n(s.points)})));
  return {e:e||{},p,ex,ta,st,pracPass:n(p?p.passScore:PS.passScore),pracFull:p?n(p.full):st.reduce((a,s)=>a+s.points,0),
    rows:st.filter(s=>s.score!=null).map(s=>({t:s.t,pct:Math.round(s.score/Math.max(1,s.points)*100)})).concat(ta?[{t:ex.name+' ('+ex.count+' ข้อ)',pct:Math.round(n(ta.pct))}]:[]),
    total:p?Math.round(n(p.score)/Math.max(1,n(p.full))*1000)/10:null,passed:!!(p&&p.passed==='1')&&!!(ta&&(ta.passed==='1'||ta.passed===1||ta.passed===true))}}
function cmRadar(rows){const R=rows.slice(0,12),N=R.length;if(N<3)return '';const cx=110,cy=100,r=70,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/N;return [cx+Math.cos(a)*r*v,cy+Math.sin(a)*r*v]};
  const ring=v=>R.map((_,i)=>pt(i,v).join(',')).join(' ');
  return `<svg class="radar" viewBox="0 0 220 200" aria-hidden="true">${[.25,.5,.75,1].map(v=>`<polygon points="${ring(v)}" fill="none" stroke="#9fb9b5" stroke-width=".7"/>`).join('')}${R.map((_,i)=>`<line x1="${cx}" y1="${cy}" x2="${pt(i,1)[0]}" y2="${pt(i,1)[1]}" stroke="#9fb9b5" stroke-width=".6"/>`).join('')}
  <polygon points="${R.map((x,i)=>pt(i,Math.max(.05,x.pct/100)).join(',')).join(' ')}" fill="#16938a" fill-opacity=".45" stroke="#0b5a52" stroke-width="1.4"/>${R.map((x,i)=>{const [a,b]=pt(i,Math.max(.05,x.pct/100));return `<circle cx="${a}" cy="${b}" r="2.2" fill="#0b5a52"/>`}).join('')}
  ${R.map((_,i)=>{const [a,b]=pt(i,1.16);return `<text x="${a}" y="${b+3}" text-anchor="middle" font-size="9" font-weight="700" fill="#0b5a52">${i+1}</text>`}).join('')}</svg>`}
const vkNew=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=crypto.getRandomValues(new Uint8Array(12));return Array.from(b,x=>A[x%A.length]).join('')};
const verifyUrl=c=>{try{return new URL('verify.html?no='+encodeURIComponent(c.no)+'&k='+encodeURIComponent(c.vk||''),location.href.replace(/[?#].*$/,'')).href}catch(e){return ''}};
function cmQR(c,cls){if(!c.vk||typeof qrcode!=='function')return '<div></div>';try{const q=qrcode(0,'M');q.addData(verifyUrl(c));q.make();
  return `<div class="cmqr ${cls||''}">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}<span>สแกนเพื่อตรวจสอบ<br>Scan to Verify</span></div>`}catch(e){return '<div></div>'}}
const lvOf=c=>{const k=n(c.level);return k>=1&&k<=4?k:0};

function cmCompletion(c){const C=CM(),lv=lvOf(c),L=LEVELS[lv],D=cmData(c);
  return `<div class="cm land"><svg class="cmbg" viewBox="0 0 277 190" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cmgl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c7425"/><stop offset=".5" stop-color="#f3dd95"/><stop offset="1" stop-color="#b8892e"/></linearGradient></defs>
   <path d="M0 0 H62 C40 10 16 34 0 74Z" fill="#0b5a52"/><path d="M0 0 H38 C24 8 10 22 0 44Z" fill="#127a6f"/><path d="M70 0 C44 11 18 36 0 82" fill="none" stroke="url(#cmgl)" stroke-width="2.2"/>
   <path d="M277 190 H140 C192 187 246 180 277 166Z" fill="#0b5a52"/><path d="M277 190 H200 C232 187 258 182 277 176Z" fill="#127a6f"/><path d="M128 190 C188 186 244 176 277 158" fill="none" stroke="url(#cmgl)" stroke-width="2.2"/>
   <rect x="4" y="4" width="269" height="182" fill="none" stroke="#c9a54e" stroke-width=".5"/></svg>
  <div class="cmno">CERTIFICATE NO.&nbsp; ${esc(c.no)}<br>DATE OF ISSUE :&nbsp; ${enDate(c.issued)}</div>
  <div class="cml">${BRD.wide?`<img class="cmbiglogo wide" src="${esc(BRD.logo)}" alt="">`:`<img class="cmbiglogo" src="${esc(BRD.logo)}" alt=""><div class="cmbrand">${esc(BRD.b1)}</div><div class="cmby">— ${esc(BRD.b2)} —</div>`}
   <div class="cmT">CERTIFICATE</div><div class="cmof"><i></i>OF COMPLETION<i></i></div>
   <div class="cmlead">ขอมอบเกียรติบัตรฉบับนี้ไว้เพื่อแสดงว่า</div><div class="cmname">${esc(c.name)}</div>
   <div class="cmtx">ได้ผ่านการประเมินทักษะของหน่วยงาน<div class="cmcourse">${esc(c.course||C.course||c.topics||'ภาคทฤษฎี และภาคปฏิบัติ')}</div></div>
   <div class="cmpill">${lv?`LEVEL ${lv} : ${L.en}<small>${L.th}</small>`:`ผ่านการประเมิน<small>ภาคทฤษฎี ${esc(D.ex.passPct)}% ขึ้นไป · ภาคปฏิบัติ ${esc(D.pracPass)}/${esc(D.pracFull)} คะแนนขึ้นไป</small>`}</div>
   <div class="cmtx2">ให้ไว้ ณ วันที่ ${thLong(c.issued)} · ใช้ได้ถึงวันที่ ${thLong(c.expire)}<br>โดย ${BRD.wide?'':esc(BRD.org)+' · '}${esc(coFull(c.company))}</div>
   <div class="cmsigns">${cmSign()}</div></div>
  <div class="cmsealpos">${cmSeal('ผ่านการประเมิน',true)}</div>
  <div class="cmpanel"><div class="cmph">ผลการประเมิน (ASSESSMENT RESULT)</div>
   <div class="cmas"><div class="hd"><b>ภาคทฤษฎี</b><span>${D.ex.name&&D.ex.name!=='ภาคทฤษฎี'?esc(D.ex.name)+' · ':''}${esc(D.ex.count)} ข้อ · เกณฑ์ผ่าน ${esc(D.ex.passPct)}%</span></div><div class="sc">${D.ta?fmt(n(D.ta.pct))+'%':'-'}</div></div>
   <div class="cmas"><div class="hd"><b>ภาคปฏิบัติ ${D.st.length} ฐาน</b><span>${D.p?'ประเมินวันที่ '+thLong(D.p.date)+' · ':''}เกณฑ์ผ่าน ${esc(D.pracPass)}/${esc(D.pracFull)}</span></div><div class="sc">${D.p?fmt(n(D.p.score))+'/'+fmt(n(D.p.full)):'-'}</div></div>
   <ol class="cmst">${D.st.map(s=>`<li><span>${esc(s.t)}</span><b>${s.score==null?'-':fmt(s.score)+'/'+fmt(s.points)}</b></li>`).join('')}</ol>
   <div class="cmpfoot">${cmQR(c,'sm')}<div class="cmnote">* ${esc(DISC(c))}</div></div></div></div>`}

function cmCompetency(c){const lv=lvOf(c),L=LEVELS[lv],D=cmData(c);
  return `<div class="cm port cmc"><svg class="cmbg" viewBox="0 0 190 277" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cmgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9c7425"/><stop offset=".5" stop-color="#f3dd95"/><stop offset="1" stop-color="#b8892e"/></linearGradient></defs>
   <path d="M150 0 H190 V44 C182 24 168 8 150 0Z" fill="#0b5a52"/><path d="M140 0 C162 8 182 26 190 52" fill="none" stroke="url(#cmgp)" stroke-width="1.6"/>
   <path d="M0 252 C60 244 130 244 190 250 V277 H0Z" fill="#0b5a52"/><path d="M0 249 C60 241 130 241 190 247" fill="none" stroke="url(#cmgp)" stroke-width="1.4"/>
   <rect x="5" y="5" width="180" height="267" fill="none" stroke="#c9a54e" stroke-width=".6"/><rect x="7" y="7" width="176" height="263" fill="none" stroke="#c9a54e" stroke-width=".25"/></svg>
  <div class="cmcin">${cmLogoRow('big')}
   <div class="cmT gold">CERTIFICATE</div><div class="cmof"><i></i>OF COMPETENCY<i></i></div>
   <div class="cmsubt">ใบรับรองผลการประเมินสมรรถนะ</div>
   <div class="cmlead">This is to certify that</div><div class="cmname">${esc(c.name)}</div>
   <div class="cmen">has passed the theory examination and the ${D.st.length}-station practical skills assessment of ${esc(BRD.org)}.</div>
   <div class="cmtx">ได้ผ่านการสอบภาคทฤษฎี และการประเมินทักษะภาคปฏิบัติ ${D.st.length} ฐาน<br>ตามเกณฑ์ของหน่วยงาน</div>
   <div class="cmcl">${lv?'CARE LEVEL':'ASSESSMENT RESULT'}</div><div class="cmbadge">${lvIcon(lv?L.c:'#0b5a52','lvb')}<div>${lv?`<b>LEVEL ${ROMAN[lv]}</b><span>${L.en}</span><small>${L.th}</small>`:`<b>PASSED</b><span>ผ่านการประเมิน</span><small>ภาคทฤษฎี ${D.ta?fmt(n(D.ta.pct))+'%':'-'} · ภาคปฏิบัติ ${D.p?fmt(n(D.p.score))+'/'+fmt(n(D.p.full)):'-'}</small>`}</div></div>
   <table class="cminfo"><tr><td>Certificate No.</td><td>:</td><td>${esc(c.no)}</td></tr><tr><td>Issue Date</td><td>:</td><td>${thLong(c.issued)}</td></tr><tr><td>Valid Until</td><td>:</td><td>${thLong(c.expire)}</td></tr></table>
   <div class="cmsigns3">${cmSeal('COMPETENCY CERTIFIED')}${cmSign()}${cmQR(c)}</div><div class="cmfoot cmdisc">${esc(DISC(c))}</div></div>
  <div class="cmband"><div><img src="${esc(BRD.logo)}" alt=""${BRD.wide?' class="wide"':''}><span><b>${esc(BRD.org)}</b><br>${esc(coFull(c.company))}</span></div><i>เลขที่ ${esc(c.no)}</i></div></div>`}

function cmTranscript(c){const lv=lvOf(c),L=LEVELS[lv],D=cmData(c),p=D.p,e=D.e;
  const rec=String(c.recommend||'').split('\n').map(s=>s.trim()).filter(Boolean);
  const recs=rec.length?rec:(p&&p.failed?String(p.failed).split(' | ').map(x=>'ควรฝึกเพิ่ม: '+x):[]).concat(p&&p.note?['ความเห็นผู้ประเมิน: '+p.note]:[]);
  const photo=okImgSafe(e.photo);
  return `<div class="cm port cmt"><svg class="cmbg" viewBox="0 0 190 277" preserveAspectRatio="none" aria-hidden="true"><path d="M190 254 V277 H150 C167 271 181 263 190 254Z" fill="#0b5a52"/><path d="M190 247 C180 262 164 272 142 277" fill="none" stroke="#c9a54e" stroke-width="1"/><rect x="4" y="4" width="182" height="269" fill="none" stroke="#9fc6c0" stroke-width=".5"/></svg>
  <div class="cmtin"><div class="cmth">${cmLogoRow()}<div class="r"><b>COMPETENCY TRANSCRIPT</b><span>รายงานผลการประเมินภาคทฤษฎีและภาคปฏิบัติ</span></div></div>
   <div class="cmsec c"><span>PERSONAL INFORMATION / ข้อมูลผู้เข้ารับการประเมิน</span></div>
   <div class="cmpi"><div class="ph">${photo?`<img src="${esc(photo)}" alt="">`:'รูปถ่าย'}</div><table>
    <tr><td>Name - Surname</td><td>:</td><td>${esc(c.name)}</td></tr><tr><td>ID Card</td><td>:</td><td>${esc(idFmt(e.idNo))}</td></tr><tr><td>Date of Birth</td><td>:</td><td>${e.birthDate?thLong(e.birthDate):'-'}</td></tr>
    <tr><td>Assessment Date</td><td>:</td><td>${p?thLong(p.date):'-'}</td></tr><tr><td>Certificate No.</td><td>:</td><td>${esc(c.no)}</td></tr><tr><td>Assessor</td><td>:</td><td>${esc((p&&p.evaluator)||'-')}</td></tr></table></div>
   <div class="cmsec"><span>COMPETENCY SUMMARY / สรุปผลการประเมิน</span></div>
   <table class="cmtab"><thead><tr><th colspan="2">COMPETENCY AREA<small>ฐาน / หัวข้อการประเมิน</small></th><th>SCORE (%)<small>คะแนนที่ได้</small></th><th>LEVEL ACHIEVED<small>ระดับ</small></th><th>MAX<small>SCORE</small></th></tr></thead>
   <tbody>${D.rows.length?D.rows.map((x,i)=>`<tr><td>${i+1}.</td><td>${esc(x.t)}</td><td>${x.pct}</td><td>${starStr(x.pct)}</td><td>100</td></tr>`).join(''):'<tr><td colspan="5" style="text-align:center;padding:4cqw">ยังไม่มีผลประเมินในระบบ</td></tr>'}</tbody></table>
   <div class="cmres"><div class="bx"><div class="h">OVERALL RESULT / ผลภาคปฏิบัติรวม</div><div class="ts">TOTAL SCORE<b>${D.total==null?'-':D.total+'%'}</b>${p?`<span>(${fmt(n(p.score))} / ${fmt(n(p.full))} คะแนน · เกณฑ์ผ่าน ${esc(D.pracPass)})</span>`:''}</div></div>
    <div class="bx"><div class="h">${lv?'COMPETENCY LEVEL / ระดับ':'RESULT / ผลการประเมิน'}</div><div class="lvbox">${lv?`<b>LEVEL ${ROMAN[lv]}</b><span>${L.en}</span><small>${L.th}</small>`:`<b>${D.passed?'PASSED':'NOT PASSED'}</b><span>${D.passed?'ผ่านการประเมิน':'ยังไม่ผ่านการประเมิน'}</span><small>ทฤษฎี ${D.ta?fmt(n(D.ta.pct))+'%':'-'} (เกณฑ์ ${esc(D.ex.passPct)}%)</small>`}</div></div>
    <div class="rd">${cmRadar(D.rows)}</div></div>
   <div class="cmrec"><div class="h">RECOMMENDATION / ข้อเสนอแนะ</div>${recs.length?recs.slice(0,5).map(x=>`<div>• ${esc(x)}</div>`).join(''):'<div>• ผ่านทุกหัวข้อการประเมิน</div>'}</div>
   <div class="cmsigns3">${cmSeal('COMPETENCY CERTIFIED')}${cmSign(c.issued)}${cmQR(c)}</div>
   <div class="cmfoot">${esc(DISC(c))}</div></div></div>`}
const CMDOCS={completion:['เกียรติบัตร (Completion)',cmCompletion,'landscape'],competency:['ใบรับรองสมรรถนะ (Competency)',cmCompetency,'portrait'],transcript:['ใบรายงานผล (Transcript)',cmTranscript,'portrait']};
async function cmccView(c,k){if(!c.vk){const row=Object.assign({},c,{vk:vkNew()});if(!await commit([{action:'upsert',table:'certs',row}]))return;c=db.certs.find(x=>x.id===row.id)||row}
  k=CMDOCS[k]?k:'completion';BRD=brandOf(c);const D=CMDOCS[k],d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>${esc(c.no)} · ${esc(c.name)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <div class="bar noprint" style="margin:0 0 12px"><div class="seg" role="group">${Object.entries(CMDOCS).map(([x,v])=>`<button type="button" data-act="cmDoc" data-id="${c.id}" data-k="${x}" aria-pressed="${x===k}">${v[0]}</button>`).join('')}</div></div>
  ${D[1](c)}${sigAsk(c.id,k)}</div>
  <div class="mfoot"><button type="button" class="btn danger" data-act="del" data-k="cert" data-id="${c.id}" style="margin-right:auto">ลบ</button><button type="button" class="btn" data-act="certEdit" data-id="${c.id}">แก้ไขรายละเอียด</button><button type="button" class="btn" data-act="certImg" data-id="${c.id}" data-k="${k||''}">บันทึกเป็นรูปภาพ</button><button type="button" class="btn primary" data-act="certPrint" data-o="${D[2]}">พิมพ์ / PDF (A4 ${D[2]==='portrait'?'แนวตั้ง':'แนวนอน'})</button></div>`;
  if(!d.open)d.showModal();d.scrollTop=0}
X.act.cmDoc=b=>{const c=db.certs.find(x=>x.id===b.dataset.id);if(c)cmccView(c,b.dataset.k)};
function certView(id,k){const c=db.certs.find(x=>x.id===id);if(!c)return;if(CM_COS.includes(c.company))return cmccView(c,k);
  const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>เกียรติบัตร ${esc(c.no)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">${certHtml(c)}
  ${sigAsk(c.id,k)}</div>
  <div class="mfoot"><button type="button" class="btn danger" data-act="del" data-k="cert" data-id="${c.id}" style="margin-right:auto">ลบ</button><button type="button" class="btn" data-act="certImg" data-id="${c.id}" data-k="${k||''}">บันทึกเป็นรูปภาพ</button><button type="button" class="btn primary" data-act="certPrint">พิมพ์ / PDF (A4 แนวนอน)</button></div>`;
  if(!d.open)d.showModal()}
/* บันทึกเกียรติบัตรเป็น PNG ขนาดเท่า A4 200 dpi (โหลด html2canvas เฉพาะตอนกด) */
const h2c=()=>window.html2canvas?Promise.resolve(window.html2canvas):new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/html2canvas.min.js';s.onload=()=>res(window.html2canvas);s.onerror=()=>rej(new Error('โหลดตัวแปลงรูปไม่ได้ ตรวจอินเทอร์เน็ต'));document.head.appendChild(s)});
X.act.certImg=async b=>{const c=db.certs.find(x=>x.id===b.dataset.id),el=document.querySelector('#dlg .cm,#dlg .cert');if(!c||!el)return;
  const t=b.textContent;b.disabled=true;b.textContent='กำลังสร้างรูป…';
  try{const H=await h2c();await document.fonts.ready;const land=!el.classList.contains('port');const sc=(land?2339:1654)/el.offsetWidth;
    const cv=await H(el,{scale:sc,backgroundColor:'#ffffff',useCORS:true,logging:false});
    const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const name=`${c.no}${b.dataset.k?'-'+b.dataset.k:''}.png`.replace(/[\\/:*?"<>|\s]+/g,'-');
    const file=new File([blob],name,{type:'image/png'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name})}catch(e){if(e.name!=='AbortError')throw e}}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('บันทึกรูป '+name+' แล้ว')}}
  catch(e){toast('บันทึกรูปไม่ได้: '+e.message)}finally{b.disabled=false;b.textContent=t}};
X.act.certView=b=>certView(b.dataset.id);
X.act.certPrint=b=>{const s=document.createElement('style');s.textContent='@page{size:A4 '+((b&&b.dataset.o)||'landscape')+';margin:10mm}';document.head.appendChild(s);document.body.classList.add('printing');window.print();setTimeout(()=>{document.body.classList.remove('printing');s.remove()},800)};

/* ---------- applicants ---------- */
const appFiles=a=>{try{return JSON.parse(a.files||'[]')}catch(e){return []}};
X.views.apps=function(){
  const L=db.applicants.filter(a=>(!st.co||a.company===st.co)&&(!st.appSt||a.status===st.appSt)&&(!st.q||[a.name,a.nick,a.code,a.phone,a.position].join(' ').toLowerCase().includes(st.q.trim().toLowerCase()))).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const link=new URL('apply.html',location.href).href;
  return `<div class="panel"><h2>ใบสมัครงาน / ลงทะเบียน (ระบบเดียว CMNH และ TQL)</h2><p class="sub">พนักงานใหม่ นักศึกษาฝึกงาน และบุคคลภายนอกที่สมัครสอบ กรอกข้อมูลและแนบเอกสารเองที่ลิงก์ <a href="apply.html" target="_blank" rel="noopener">${esc(link)}</a> ระบบออกรหัสเอกสารให้อัตโนมัติ HR ดาวน์โหลดชุดเอกสาร 5 หน้าเป็น PDF ได้ · ยังต้องให้เซ็นแบบฟอร์มกระดาษตามระเบียบ (พิมพ์จากชุดเอกสาร)</p>
  <div class="bar" style="margin:0"><button class="btn" data-act="copyApply">คัดลอกลิงก์ใบสมัคร</button><input class="inp" type="search" placeholder="ค้นหาชื่อ รหัส เบอร์โทร" value="${esc(st.q)}" data-act="q"><select class="inp" data-act="appSt">${kvOpts(APPST,st.appSt,'ทุกสถานะ')}</select></div></div>
  <div class="list">${L.map(a=>item(APPC[a.status]||'var(--c-other)',`<div class="who">${av({name:a.name,nick:a.nick,photo:a.photo},'sm')}<div><div class="t">${esc(a.code)} · ${esc([a.prefix,a.name].filter(Boolean).join(''))}${a.nick?' ('+esc(a.nick)+')':''} ${tag(APPST[a.status]||a.status,APPC[a.status])}</div>
   <div class="d">${esc(a.company)} · ${esc(ETYPE[a.type]||a.type)}${a.position?' · '+esc(a.position):''} · ${esc(a.phone||'')} · ส่งเมื่อ ${fdt(a.createdAt)} · ไฟล์ ${appFiles(a).length}</div></div></div>`,`<button class="btn small" data-act="appView" data-id="${a.id}">เปิด</button>`)).join('')||'<div class="empty">ยังไม่มีใบสมัคร</div>'}</div>`;
};
X.change.appSt=t=>{st.appSt=t.value;render()};
X.act.copyApply=async()=>{const u=new URL('apply.html',location.href).href;try{await navigator.clipboard.writeText(u);toast('คัดลอกลิงก์แล้ว')}catch(e){prompt('คัดลอกลิงก์นี้',u)}};
function appView(id){const a=db.applicants.find(x=>x.id===id);if(!a)return;const F=appFiles(a);const kv=(l,v)=>v?`<dt>${l}</dt><dd>${esc(v)}</dd>`:'';
  const d=$('#dlg');d.className='wide';ret=null;
  d.innerHTML=`<div class="mhead"><h2>ใบสมัคร ${esc(a.code)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <div class="prof">${av({name:a.name,photo:a.photo},'lg')}<div><h3>${esc([a.prefix,a.name].filter(Boolean).join(''))}${a.nick?' ('+esc(a.nick)+')':''}</h3><div class="sub">${esc(coFull(a.company))} · ${esc(ETYPE[a.type]||a.type)}${a.position?' · สมัครตำแหน่ง '+esc(a.position):''}</div>${tag(APPST[a.status]||a.status,APPC[a.status])}${a.empId?tag('มีแฟ้มพนักงานแล้ว','var(--c-vacation)'):''}</div></div>
  <dl class="kv">${kv('ชื่อภาษาอังกฤษ',a.nameEn)}${kv('วันเกิด',a.birthDate)}${kv('เลขบัตรประชาชน',a.idNo)}${kv('เบอร์โทร',a.phone)}${kv('อีเมล / LINE',a.contact)}${kv('อีเมล',a.email)}${kv('ที่อยู่',a.address)}${kv('ที่อยู่ตามบัตร',a.idAddress&&a.idAddress!==a.address?a.idAddress:'')}${kv('บัตรประชาชนออกให้ ณ',[a.idIssueAmphoe,a.idIssueProvince].filter(Boolean).join(' '))}${kv('วันออกบัตร / หมดอายุ',[a.idIssueDate,a.idExpire].filter(Boolean).join(' / '))}${kv('ติดต่อฉุกเฉิน',a.emergency)}${kv('เคยป่วยหนัก / โรคติดต่อร้ายแรง',a.illness==='yes'?'เคย: '+(a.illnessName||'-'):a.illness==='no'?'ไม่เคย':'')}
  ${kv('การศึกษา',[a.eduLevel,a.eduSchool,a.eduMajor,a.eduYear&&('ปีที่จบ '+a.eduYear)].filter(Boolean).join(' · '))}${kv('ใบประกอบวิชาชีพ',a.license)}${kv('ประวัติการทำงาน',a.workHistory)}${kv('สถานศึกษา (ฝึกงาน)',a.school)}${kv('ช่วงฝึกงาน',[a.internFrom,a.internTo].filter(Boolean).join(' ถึง '))}${kv('วันที่พร้อมเริ่มงาน',a.startWish)}${extraKv(a,kv)}${kv('หมายเหตุ',a.note)}
  ${kv('รับทราบกฎระเบียบ','ฉบับ '+(a.rulesVersion||'-')+' · ยินยอมให้เก็บข้อมูล · ลงชื่อ '+(a.signName||'-')+' · '+String(a.consentAt||'').slice(0,10))}</dl>
  <div class="sec"><h3>เอกสารแนบ</h3><div class="bar">${F.map(x=>`<a class="btn small" href="${esc(x.url)}" target="_blank" rel="noopener">📎 ${esc(FILEK[x.kind]||x.kind)}: ${esc(x.name)}</a>`).join('')||'<span class="hint">ไม่มีไฟล์แนบ</span>'}${a.folderUrl?`<a class="btn small" href="${esc(a.folderUrl)}" target="_blank" rel="noopener">📁 โฟลเดอร์ใน Drive</a>`:''}</div></div>
  <div class="sec"><h3>สถานะ</h3><div class="bar"><select class="inp" data-act="appStatus" data-id="${a.id}" style="max-width:260px">${kvOpts(APPST,a.status)}</select></div></div></div>
  <div class="mfoot"><button type="button" class="btn danger" data-act="del" data-k="applicant" data-id="${a.id}" style="margin-right:auto">ลบ</button>${a.empId?`<button type="button" class="btn" data-act="detail" data-id="${esc(a.empId)}">เปิดแฟ้มพนักงาน</button>`:`<button type="button" class="btn" data-act="appHire" data-id="${a.id}">รับเข้าเป็นพนักงาน</button>`}${tpl(a.company)?`<button type="button" class="btn" data-act="appForm" data-id="${a.id}">ใบสมัคร (แบบ ${esc(tpl(a.company).name)})</button>`:''}${ctrBtns('app',a.id,a.company,a)}${pdpaBtn('app',a.id,a.company)}<button type="button" class="btn primary" data-act="appSet" data-id="${a.id}">ชุดเอกสาร (PDF)</button></div>`;
  if(!d.open)d.showModal();d.scrollTop=0}
X.act.appView=b=>appView(b.dataset.id);
X.change.appStatus=async t=>{const a=db.applicants.find(x=>x.id===t.dataset.id);const row=Object.assign({},a,{status:t.value,updatedAt:new Date().toISOString()});if(await commit([{action:'upsert',table:'applicants',row},auditOp(`ใบสมัคร ${a.code} เปลี่ยนสถานะเป็น ${APPST[t.value]}`)])){toast('บันทึกสถานะแล้ว');appView(a.id)}};
X.act.appHire=async b=>{const a=db.applicants.find(x=>x.id===b.dataset.id);if(!a)return;
  const start=prompt(`วันเริ่มงานของ ${a.name} (ปปปป-ดด-วว)`,todayISO());if(start===null)return;if(start&&!/^\d{4}-\d{2}-\d{2}$/.test(start))return toast('รูปแบบวันที่ไม่ถูกต้อง');
  const now=new Date().toISOString(),eid=uid();const co=coOf(a.company);
  const e={id:eid,name:[a.prefix,a.name].filter(Boolean).join(''),nick:a.nick||'',company:a.company,branch:(co&&co.branches&&co.branches.length===1)?co.branches[0]:'',position:a.position||(a.type==='intern'?'นักศึกษาฝึกงาน':''),etype:a.type||'staff',startDate:start,status:'active',
    birthDate:a.birthDate||'',idNo:a.idNo||'',phone:a.phone||'',contact:a.contact||'',address:a.address||'',emergency:a.emergency||'',education:[a.eduLevel,a.eduSchool,a.eduMajor].filter(Boolean).join(' '),license:a.license||'',photo:a.photo||'',note:'จากใบสมัคร '+a.code,appCode:a.code,createdAt:now,updatedAt:now};
  const DK={idcard:'สำเนาบัตรประชาชน',education:'วุฒิการศึกษา',other:'อื่นๆ'};
  const ops=[{action:'upsert',table:'employees',row:e}];
  appFiles(a).filter(x=>x.kind!=='photo').forEach((x,i)=>ops.push({action:'upsert',table:'docs',row:{id:uid()+i,empId:eid,kind:DK[x.kind]||'อื่นๆ',title:x.name+' (ใบสมัคร '+a.code+')',fileUrl:x.url,issued:String(a.createdAt).slice(0,10),createdAt:now}}));
  if(a.rulesVersion)ops.push({action:'upsert',table:'acks',row:{id:uid()+'k',empId:eid,version:a.rulesVersion,at:a.consentAt||a.createdAt,src:'apply'}});
  ops.push({action:'upsert',table:'applicants',row:Object.assign({},a,{status:'hired',empId:eid,updatedAt:now})},auditOp(`รับใบสมัคร ${a.code} เข้าเป็นพนักงาน: ${e.name}`));
  if(await commit(ops)){toast('สร้างแฟ้มพนักงานแล้ว ตรวจสาขาและตั้ง PIN ต่อได้เลย');openForm('employee',eid)}};
async function fetchFile(x){
  if(!conn.apiUrl)throw new Error('ต้องเชื่อม Google Sheets');
  const j=await apiPost({key:conn.apiKey,action:'file',id:x.id});return {mime:j.mime,url:`data:${j.mime};base64,${j.data}`,data:j.data};
}
let pdfjs=null;
async function pdfImages(b64){
  if(!pdfjs){await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=res;s.onerror=()=>rej(new Error('โหลดตัวอ่าน PDF ไม่ได้'));document.head.appendChild(s)});
    pdfjs=window.pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'}
  const bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
  const doc=await pdfjs.getDocument({data:u8}).promise,out=[];
  for(let p=1;p<=Math.min(doc.numPages,10);p++){const pg=await doc.getPage(p),vp=pg.getViewport({scale:1.6}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;out.push(c.toDataURL('image/jpeg',.85))}
  return out;
}
X.act.appSet=async b=>{const a=db.applicants.find(x=>x.id===b.dataset.id);if(!a)return;const F=appFiles(a),T=tpl(a.company);const r=a.rulesSnapshot?JSON.parse(a.rulesSnapshot):(S().rules||DEF_RULES);
  const d=$('#dlg');d.className='wide';
  const head=t=>`<div class="phead"><div>${db.logos[a.company]?`<img src="${esc(db.logos[a.company])}" alt="" style="max-height:46px;display:block;margin-bottom:4px">`:''}<b>${esc(coFull(a.company))}</b><h2 style="margin:2px 0 0;font-size:20px">${t}</h2></div><div style="text-align:right">เลขที่เอกสาร<br><b style="font-size:18px">${esc(a.code)}</b></div></div>`;
  const row=(l,v)=>`<tr><th style="width:32%">${l}</th><td>${esc(v||'-')}</td></tr>`;
  const docPage=(no,title,kind)=>`<div class="pg" data-kind="${kind}">${head(title)}<div data-slot="${kind}">${F.some(x=>x.kind===kind)?'<p class="hint">กำลังโหลดไฟล์…</p>':'<p style="margin-top:40px;text-align:center">(ไม่ได้แนบไฟล์ในใบสมัครออนไลน์ แนบสำเนากระดาษแทน)</p>'}</div><div class="pno">หน้า ${no}/5 · ${esc(a.code)}</div></div>`;
  d.innerHTML=`<div class="mhead"><h2>ชุดเอกสาร ${esc(a.code)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><p class="hint noprint">กด "บันทึก PDF" แล้วเลือกเครื่องพิมพ์ "บันทึกเป็น PDF / Save as PDF" จะได้ไฟล์ PDF ไฟล์เดียว${T?' (หน้าแรกเป็นใบสมัครตามแบบฟอร์มของบริษัท)':' 5 หน้า'}</p>
  ${T?T.application(a,{logo:logoOf(a.company),code:a.code}).join('')+'<template>':''}<div class="pg">${head('ใบสมัครงาน / แบบลงทะเบียนข้อมูลบุคลากร')}<div style="display:flex;gap:18px;align-items:flex-start"><table>${row('ประเภทผู้สมัคร',ETYPE[a.type])}${row('ตำแหน่งที่สมัคร',a.position)}${row('ชื่อ-นามสกุล',[a.prefix,a.name].filter(Boolean).join(''))}${row('ชื่อภาษาอังกฤษ',a.nameEn)}${row('ชื่อเล่น',a.nick)}${row('วันเกิด',a.birthDate?thLong(a.birthDate):'')}${row('เลขบัตรประชาชน',a.idNo)}${row('เบอร์โทร',a.phone)}${row('อีเมล / LINE',a.contact)}${row('ที่อยู่',a.address)}${row('ผู้ติดต่อกรณีฉุกเฉิน',a.emergency)}${row('วุฒิการศึกษา',[a.eduLevel,a.eduSchool,a.eduMajor,a.eduYear&&('ปีที่จบ '+a.eduYear)].filter(Boolean).join(' · '))}${row('ใบประกอบวิชาชีพ',a.license)}${a.type==='intern'?row('สถานศึกษา / ช่วงฝึกงาน',[a.school,[a.internFrom,a.internTo].filter(Boolean).join(' ถึง ')].filter(Boolean).join(' · ')):''}${row('ประวัติการทำงาน',a.workHistory)}${row('วันที่พร้อมเริ่มงาน',a.startWish)}${row('วันที่ส่งใบสมัคร',fdt(a.createdAt))}</table>
   <div data-slot="photo" style="width:130px;flex:none;border:1px solid #000;min-height:160px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px">${a.photo?`<img src="${esc(a.photo)}" alt="" style="width:100%">`:'รูปถ่าย 1 นิ้ว'}</div></div><div class="pno">หน้า 1/5 · ${esc(a.code)}</div></div>${T?'</template>':''}
  <div class="pg">${head('การรับทราบกฎระเบียบ ข้อตกลง และการยินยอมให้เก็บข้อมูลส่วนบุคคล')}<p style="margin:0 0 6px">กฎระเบียบและวัฒนธรรมองค์กร ฉบับที่ ${esc(a.rulesVersion||r.version)}</p><div style="font-size:13.5px">${rulesHtml(r)}</div>
   <p style="margin-top:14px">☑ ข้าพเจ้าได้อ่านและรับทราบกฎระเบียบข้างต้น และจะปฏิบัติตามข้อตกลง/สัญญาที่ตกลงกับหน่วยงาน<br>☑ ข้าพเจ้ายินยอมให้หน่วยงานเก็บและใช้ข้อมูลส่วนบุคคลและเอกสารที่แนบ เพื่อการพิจารณารับเข้าทำงาน การบริหารงานบุคคล และการประเมินผล<br>ยืนยันทางออนไลน์โดย: <b>${esc(a.signName||'-')}</b> เมื่อ ${fdt(a.consentAt||a.createdAt)}</p>
   <div style="display:flex;justify-content:space-around;margin-top:46px;text-align:center"><div>ลงชื่อ ......................................<br>(${esc([a.prefix,a.name].filter(Boolean).join('')||'                         ')})<br>ผู้สมัคร วันที่ ....../....../......</div><div>ลงชื่อ ......................................<br>(                         )<br>เจ้าหน้าที่ฝ่ายบุคคล วันที่ ....../....../......</div></div><div class="pno">หน้า 2/5 · ${esc(a.code)}</div></div>
  ${docPage(3,'สำเนาบัตรประจำตัวประชาชน','idcard')}${docPage(4,'เอกสารอื่นๆ','other')}${docPage(5,'สำเนาวุฒิการศึกษา','education')}</div>
  <div class="mfoot"><button type="button" class="btn primary" data-act="${T?'a4Print':'print'}">บันทึก PDF / พิมพ์</button></div>`;
  if(!d.open)d.showModal();d.scrollTop=0;
  const PG=[...d.querySelectorAll('.mbody > .pg')];PG.forEach((p,i)=>{const n=p.querySelector('.pno');if(n)n.textContent=`หน้า ${i+1}/${PG.length} · ${a.code}`});
  if(T){const ph=d.querySelector('.tf .ph');if(ph)ph.dataset.slot='photo'}
  for(const x of F){const slot=d.querySelector(`[data-slot="${x.kind}"]`);if(!slot)continue;
    try{const f=await fetchFile(x);if(slot.querySelector('.hint'))slot.innerHTML='';
      const imgs=/pdf/.test(f.mime)?await pdfImages(f.data):[f.url];
      if(x.kind==='photo')slot.innerHTML=`<img src="${imgs[0]}" alt="" style="width:100%">`;else slot.insertAdjacentHTML('beforeend',`<div style="font-size:12px">${esc(x.name)}</div>`+imgs.map(u=>`<img class="doc" src="${u}" alt="">`).join(''))}
    catch(e){slot.insertAdjacentHTML('beforeend',`<p class="hint noprint">โหลด ${esc(x.name)} ไม่ได้: ${esc(e.message)} · <a href="${esc(x.url)}" target="_blank" rel="noopener">เปิดใน Drive</a></p>`)}}
};

/* ---------- company print templates (forms.js): application form + employment contract ---------- */
const FM=()=>window.FORMS||{};
const tpl=co=>{const F=FM()[co];return F&&F.application?F:null};
if(FM().css&&!document.getElementById('formsCss'))document.head.insertAdjacentHTML('beforeend',FM().css);
const logoOf=co=>db.logos[co]||'';
function a4Print(){const s=document.createElement('style');s.textContent='@page{size:A4;margin:12mm 15mm}';document.head.appendChild(s);document.body.classList.add('printing');window.print();setTimeout(()=>{document.body.classList.remove('printing');s.remove()},800)}
X.act.a4Print=a4Print;
X.act.appForm=b=>{const a=db.applicants.find(x=>x.id===b.dataset.id),T=a&&tpl(a.company);if(!T)return;const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>ใบสมัครงาน ${esc(a.code)} (แบบฟอร์ม ${esc(T.name)})</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><p class="hint noprint">ข้อมูลที่ผู้สมัครกรอกจะแสดงเป็นตัวสีน้ำเงินบนแบบฟอร์มของบริษัท · เลือก "บันทึกเป็น PDF" ได้</p>${T.application(a,{logo:logoOf(a.company),code:a.code}).join('')}</div>
  <div class="mfoot"><button type="button" class="btn" data-act="appView" data-id="${a.id}">กลับ</button><button type="button" class="btn primary" data-act="a4Print">พิมพ์ / บันทึก PDF</button></div>`;if(!d.open)d.showModal();d.scrollTop=0};
/* contract: source is an applicant (src=app) or an employee (src=emp); the values HR enters are kept on that row as JSON */
function ctrSource(src,id){
  if(src==='emp'){const e=emp(id);if(!e)return null;const a=e.appCode?db.applicants.find(x=>x.code===e.appCode):null;return {row:e,table:'employees',co:empCo(e),a,name:e.name,pos:e.position,start:e.startDate,birth:e.birthDate||a?.birthDate,idNo:e.idNo||a?.idNo,addr:e.address||a?.address}}
  const a=db.applicants.find(x=>x.id===id);if(!a)return null;const e=a.empId?emp(a.empId):null;
  return {row:a,table:'applicants',co:a.company,a,name:[a.prefix,a.name].filter(Boolean).join(''),pos:e?.position||a.position,start:e?.startDate||a.startWish,birth:a.birthDate,idNo:a.idNo,addr:a.address}}
const ctrJ=r=>{try{return JSON.parse(r.contract||'')||null}catch(e){return null}};
X.act.contract=b=>{const s=ctrSource(b.dataset.src,b.dataset.id);if(!s)return;const T=tpl(s.co);if(!T||!T.contract)return toast('ยังไม่มีแบบสัญญาของ '+s.co);
  const U=FM().util,a=s.a||{},old=ctrJ(s.row)||{},today=todayISO();
  const v=Object.assign({no:'',date:today,name:s.name,idNo:s.idNo,idAmphoe:a.idIssueAmphoe||'',idProvince:a.idIssueProvince||'',idIssue:a.idIssueDate||'',idExpire:a.idExpire||'',idAddress:a.idAddress||s.addr||'',
    pos:U.guessPos(s.pos),posOther:s.pos||'',salary:'',sal1:'',sal2:'',sal3:'',days:'26',start:s.start||'',w1:'',w2:''},old);
  if(!v.probEnd&&v.start)v.probEnd=U.addDays(v.start,89);
  const i=(k,t='text',x='')=>`<input class="inp" name="${k}" type="${t}" value="${esc(v[k]||'')}" ${x}>`;
  const d=$('#dlg');d.className='';ret=null;
  d.innerHTML=`<form data-form="contract" data-src="${esc(b.dataset.src)}" data-id="${esc(b.dataset.id)}"><div class="mhead"><h2>สัญญาว่าจ้างทำงาน (${esc(T.name)})</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <p class="hint">ข้อมูลผู้สมัครเติมให้แล้ว ตรวจและกรอกส่วนที่เหลือ ระบบเก็บค่าที่กรอกไว้ พิมพ์ซ้ำได้ · ข้อสัญญาเป็นข้อความตามต้นฉบับของบริษัท</p><div class="grid2">
  ${fld('สัญญาเลขที่',i('no'))}${fld('วันที่ทำสัญญา',i('date','date'))}
  ${fld('ชื่อ-นามสกุลพนักงาน',i('name','text','required'),'full')}
  ${fld('เลขบัตรประชาชน',i('idNo','text','inputmode="numeric"'))}${fld('อายุ (ปี) คำนวณจากวันเกิด',`<input class="inp" value="${esc(U.ageAt(s.birth,v.date)||'-')}" disabled>`)}
  ${fld('บัตรออกให้ ณ อำเภอ/เขต',i('idAmphoe'))}${fld('จังหวัด',i('idProvince'))}
  ${fld('วันออกบัตร',i('idIssue','date'))}${fld('วันบัตรหมดอายุ',i('idExpire','date'))}
  ${fld('ที่อยู่ตามบัตรประชาชน',`<textarea class="inp" name="idAddress" rows="2">${esc(v.idAddress)}</textarea>`,'full')}
  ${fld('ข้อ 1. ตำแหน่ง',`<select class="inp" name="pos"><option value="">ยังไม่เลือก</option>${T.positions.map(([k,l])=>`<option value="${k}" ${v.pos===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`)}${fld('ถ้าเลือก "อื่นๆ" ระบุตำแหน่ง',i('posOther'))}
  ${T.wageTiers?`${fld('ข้อ 2.1 ค่าจ้าง เดือนที่ 1-3 (บาท)',i('sal1','text','inputmode="decimal"'))}${fld('เดือนที่ 4-12 (บาท)',i('sal2','text','inputmode="decimal"'))}${fld('ครบ 1 ปีขึ้นไป (บาท)',i('sal3','text','inputmode="decimal"'))}<div></div>`
   :`${fld('ข้อ 2.1 ค่าจ้างเดือนละ (บาท)',i('salary','text','inputmode="decimal" data-act="ctrSal"'))}${fld('ตัวอักษร',`<input class="inp" data-out="sal" value="${esc(v.salary?U.bahtText(v.salary):'')}" disabled>`)}`}
  ${fld('ข้อ 3. เริ่มงาน / เริ่มทดลองงาน',i('start','date','data-act="ctrStart"'))}${fld('ครบกำหนดทดลองงาน (90 วัน)',i('probEnd','date'))}
  ${fld('ข้อ 5.1 ทำงานเดือนละ (วัน)',i('days','text','inputmode="numeric"'))}<div></div>
  ${fld('พยานคนที่ 1 (ถ้ามี)',i('w1'))}${fld('พยานคนที่ 2 (ถ้ามี)',i('w2'))}
  ${fld('ลายเซ็นฝั่งบริษัท ('+esc(T.co.signer)+')',`<select class="inp" name="sigOn"><option value="yes" ${v.sigOn!=='no'?'selected':''}>ใส่ลายเซ็นให้อัตโนมัติทุกหน้า</option><option value="no" ${v.sigOn==='no'?'selected':''}>ไม่ใส่ (เซ็นด้วยปากกา)</option></select>${db.logos.sig?'':'<span class="hint">ยังไม่ได้อัปโหลดลายเซ็น: ตั้งค่า → สอบและประเมิน → ลายเซ็นผู้รับรอง</span>'}`,'full')}</div></div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">บันทึกและแสดงสัญญา</button></div></form>`;if(!d.open)d.showModal();d.scrollTop=0};
X.change.ctrStart=t=>{const f=t.form;if(t.value)f.elements.namedItem('probEnd').value=FM().util.addDays(t.value,89)};
document.addEventListener('input',ev=>{const t=ev.target;if(t.dataset&&t.dataset.act==='ctrSal'){const o=t.form.querySelector('[data-out="sal"]');if(o)o.value=t.value?FM().util.bahtText(t.value):''}});
X.submit.contract=async f=>{const s=ctrSource(f.dataset.src,f.dataset.id);if(!s)return;const o=readForm(f);
  const row=Object.assign({},s.row,{contract:JSON.stringify(o),updatedAt:new Date().toISOString()});
  if(!(await commit([{action:'upsert',table:s.table,row},auditOp(`บันทึกข้อมูลสัญญาจ้าง ${o.no||''} ของ ${o.name}`)])))return;ctrView(f.dataset.src,f.dataset.id)};
function ctrView(src,id){const s=ctrSource(src,id);if(!s)return;const T=tpl(s.co),v=ctrJ(s.row);if(!T||!v)return;
  const dd=Object.assign({},v,{age:FM().util.ageAt(s.birth,v.date)});const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>สัญญาว่าจ้างทำงาน ${esc(v.no||'')} · ${esc(v.name||'')}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><p class="hint noprint">พิมพ์ 2 ฉบับ ให้บริษัทและพนักงานเซ็นท้ายทุกหน้า · เลือก "บันทึกเป็น PDF" ได้</p>${T.contract(dd,{logo:logoOf(s.co),sig:v.sigOn!=='no'?db.logos.sig:''}).join('')}</div>
  <div class="mfoot"><button type="button" class="btn" data-act="contract" data-src="${esc(src)}" data-id="${esc(id)}">แก้ไขข้อมูลสัญญา</button><button type="button" class="btn primary" data-act="a4Print">พิมพ์ / บันทึก PDF</button></div>`;if(!d.open)d.showModal();d.scrollTop=0}
X.act.ctrView=b=>ctrView(b.dataset.src,b.dataset.id);
const ctrBtns=(src,id,co,row)=>tpl(co)&&tpl(co).contract?(ctrJ(row)?`<button type="button" class="btn" data-act="ctrView" data-src="${src}" data-id="${esc(id)}">สัญญาจ้าง</button>`:`<button type="button" class="btn" data-act="contract" data-src="${src}" data-id="${esc(id)}">ทำสัญญาจ้าง</button>`):'';
/* หนังสือยินยอม PDPA ของบริษัท (ถ้ามีแบบฟอร์ม) */
const pdpaBtn=(src,id,co)=>tpl(co)&&tpl(co).consent?`<button type="button" class="btn" data-act="pdpaDoc" data-src="${src}" data-id="${esc(id)}">หนังสือยินยอม PDPA</button>`:'';
X.act.pdpaDoc=b=>{const s=ctrSource(b.dataset.src,b.dataset.id);if(!s)return;const T=tpl(s.co);if(!T||!T.consent)return;
  const at=String((s.a&&s.a.consentAt)||'').slice(0,10)||todayISO();const d=$('#dlg');d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>หนังสือยินยอม PDPA · ${esc(s.name||'')}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><p class="hint noprint">พิมพ์ให้พนักงานเซ็น 1 ฉบับ เก็บเข้าแฟ้ม · วันที่ใช้วันที่ยืนยันในใบสมัครออนไลน์ (ถ้ามี)</p>${T.consent({name:s.name,date:at},{logo:logoOf(s.co)}).join('')}</div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ปิด</button><button type="button" class="btn primary" data-act="a4Print">พิมพ์ / บันทึก PDF</button></div>`;if(!d.open)d.showModal();d.scrollTop=0};
/* ข้อมูลเพิ่มเติมตามใบสมัคร CMNH (เก็บเป็น JSON ในคอลัมน์ extra) */
const XL={pos2:'ตำแหน่งลำดับที่ 2',salaryWish:'เงินเดือนที่ต้องการ',nickEn:'ชื่อเล่นภาษาอังกฤษ',blood:'กรุ๊ปเลือด',military:['สถานภาพทางทหาร',{exempt:'ได้รับยกเว้น',not:'ยังไม่ผ่านการเกณฑ์ทหาร',rd:'เรียนรักษาดินแดน',done:'รับราชการทหารแล้ว'}],
  marital:['สถานภาพการสมรส',{single:'โสด',married:'สมรส',sep:'แยกกันอยู่',widow:'หม้าย',div:'หย่า'}],fatherPhone:'เบอร์บิดา',motherPhone:'เบอร์มารดา',spouseAddr:'ที่อยู่คู่สมรส',spousePhone:'เบอร์คู่สมรส',childAges:'อายุบุตร',
  studyLevel:'กำลังศึกษาต่อระดับ',studySchool:'สถาบันที่กำลังศึกษา',health:['สุขภาพโดยทั่วไป',{ex:'ดีเลิศ',good:'ดี',fair:'พอใช้',poor:'ไม่ดี'}],upcountry:['ไปทำงานต่างจังหวัด',{yes:'ได้',no:'ไม่ได้'}],
  disabNote:'ความบกพร่อง / โรคเรื้อรัง',hospNote:'เคยเข้ารักษาในโรงพยาบาล',relativeNote:'เพื่อน/ญาติในบริษัท'};
function extraKv(a,kv){let X;try{X=JSON.parse(a.extra||'{}')||{}}catch(e){X={}}
  return Object.entries(XL).map(([k,l])=>{const v=X[k];if(!v)return '';return Array.isArray(l)?kv(l[0],l[1][v]||v):kv(l,v)}).join('')}
X.detail.push(e=>{const co=empCo(e);if(!tpl(co))return '';const a=e.appCode?db.applicants.find(x=>x.code===e.appCode):null;
  return `<div class="sec"><div class="sec-h"><h3>แบบฟอร์มของบริษัท (${esc(co)})</h3></div><div class="bar" style="margin:0">${a?`<button type="button" class="btn small" data-act="appForm" data-id="${a.id}">ใบสมัครงาน ${esc(a.code)}</button>`:''}${ctrBtns('emp',e.id,co,e).replace('class="btn"','class="btn small"')}${pdpaBtn('emp',e.id,co).replace('class="btn"','class="btn small"')}</div></div>`});

/* ---------- extra settings ---------- */
X.settings.push(()=>`<form class="panel" data-form="xsettings"><h2>ตัวเลือกเพิ่มเติม</h2><div class="grid2">
  ${fld('ตำแหน่งที่เปิดรับสมัคร (บรรทัดละตำแหน่ง)',`<textarea class="inp" name="positions" rows="5">${lines(S().positions)}</textarea>`)}
  ${fld('ประเภทบันทึกผิดระเบียบ / อุบัติการณ์',`<textarea class="inp" name="incidentKinds" rows="5">${lines(S().incidentKinds)}</textarea>`)}
  ${fld('ระดับความรุนแรง',`<textarea class="inp" name="incidentLevels" rows="3">${lines(S().incidentLevels)}</textarea>`)}</div>
  <div class="bar" style="margin:14px 0 0"><button class="btn primary">บันทึก</button></div></form>`);
X.submit.xsettings=async f=>{const o=readForm(f);await saveSettings(s=>{['positions','incidentKinds','incidentLevels'].forEach(k=>s[k]=splitLines(o[k]))},'บันทึกตัวเลือกเพิ่มเติม')};

/* ---------- นำเข้าพนักงานหลายคน: วางข้อความ ชื่อ + วันเริ่มงาน (รูปแบบไทยหรือ ปปปป-ดด-วว) ---------- */
const TH_M=[['มกราคม','ม.ค.','มค'],['กุมภาพันธ์','ก.พ.','กพ'],['มีนาคม','มี.ค.','มีค'],['เมษายน','เม.ย.','เมย'],['พฤษภาคม','พ.ค.','พค'],['มิถุนายน','มิ.ย.','มิย'],['กรกฎาคม','ก.ค.','กค'],['สิงหาคม','ส.ค.','สค'],['กันยายน','ก.ย.','กย'],['ตุลาคม','ต.ค.','ตค'],['พฤศจิกายน','พ.ย.','พย'],['ธันวาคม','ธ.ค.','ธค']];
const TH_MRE=TH_M.flat().sort((a,b)=>b.length-a.length).map(x=>x.replace(/\./g,'\\.')).join('|');
const p2=n=>String(n).padStart(2,'0');
const ymd=(y,m,d)=>{if(y>2400)y-=543;const t=new Date(y,m-1,d);return t.getFullYear()===y&&t.getMonth()===m-1&&t.getDate()===d?`${y}-${p2(m)}-${p2(d)}`:''};
function thDateIn(l){let m;
  if((m=new RegExp(`(\\d{1,2})\\s*(${TH_MRE})\\s*(\\d{4})?`).exec(l))){const mi=TH_M.findIndex(a=>a.includes(m[2]))+1;const y=m[3]?+m[3]:new Date().getFullYear();return {d:ymd(y,mi,+m[1]),raw:m[0],noYear:!m[3]}}
  if((m=/(\d{4})-(\d{1,2})-(\d{1,2})/.exec(l)))return {d:ymd(+m[1],+m[2],+m[3]),raw:m[0]};
  if((m=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(l)))return {d:ymd(+m[3],+m[2],+m[1]),raw:m[0]};
  return null}
const TITLES=/^(นางสาว|น\.ส\.|นาง|นาย|ด\.ญ\.|ด\.ช\.|Mr\.?|Mrs\.?|Ms\.?|Miss)\s*/i;
const normName=x=>String(x||'').replace(TITLES,'').replace(/\s+/g,' ').trim();
function parseEmpText(txt){const out=[];let cur=null;
  String(txt||'').split(/\r?\n/).forEach(line=>{let l=line.replace(/อายุ(งาน)?.*$/,'').trim();if(!l)return;
    const cells=l.split('\t');const dt=thDateIn(l);
    let nm=(cells.length>1?cells[0]:dt?l.replace(dt.raw,''):l).replace(/(วันที่)?\s*เริ่ม(ทำ)?(งาน)?(วันที่)?/g,'').replace(/[,:;|]+/g,' ').trim();
    nm=normName(nm);
    if(nm&&/[ก-๙A-Za-z]{2}/.test(nm)&&!/^\d/.test(nm)){cur={name:nm,start:dt?dt.d:'',noYear:dt?.noYear};out.push(cur)}
    else if(dt&&cur&&!cur.start){cur.start=dt.d;cur.noYear=dt.noYear}});
  return out}
const ageTxt=s=>{if(!s)return '-';const a=pd(s),b=new Date();if(a>b)return 'ยังไม่เริ่มงาน';let y=b.getFullYear()-a.getFullYear(),m=b.getMonth()-a.getMonth(),d=b.getDate()-a.getDate();if(d<0){m--;d+=new Date(b.getFullYear(),b.getMonth(),0).getDate()}if(m<0){y--;m+=12}return [y?y+' ปี':'',m?m+' เดือน':'',(!y&&!m)||d?d+' วัน':''].filter(Boolean).join(' ')};
function impRows(f){const o=readForm(f),have=new Set(db.employees.map(e=>normName(e.name)));const seen=new Set();
  return parseEmpText(o.text).map(r=>{const k=normName(r.name);r.dup=have.has(k)||seen.has(k);seen.add(k);return r})}
function impPreview(f){const R=impRows(f),box=f.querySelector('[data-imp-prev]'),btn=f.querySelector('button.primary');const ok=R.filter(r=>!r.dup);
  box.innerHTML=R.length?`<p class="sub" style="margin:10px 0 6px">อ่านได้ ${R.length} คน · จะเพิ่มใหม่ ${ok.length} คน${R.length>ok.length?` · ข้าม ${R.length-ok.length} คนที่มีชื่ออยู่แล้ว`:''}</p>
   <div class="scroll"><table class="mini"><tr><th>#</th><th>ชื่อ-นามสกุล</th><th>วันเริ่มงาน</th><th>อายุงาน (วันนี้)</th><th>สถานะ</th></tr>${R.map((r,i)=>`<tr${r.dup?' style="opacity:.55"':''}><td>${i+1}</td><td>${esc(r.name)}</td><td>${r.start?fd(r.start):'<b style="color:#B91C1C">ไม่พบวันที่</b>'}${r.noYear?' <span class="hint">(ไม่ระบุปี ใช้ปีนี้)</span>':''}</td><td>${ageTxt(r.start)}</td><td>${r.dup?'มีอยู่แล้ว · ข้าม':'เพิ่มใหม่'}</td></tr>`).join('')}</table></div>`:'<p class="hint" style="margin-top:10px">วางข้อความแล้วรายชื่อจะแสดงตรงนี้ให้ตรวจก่อนบันทึก</p>';
  btn.disabled=!ok.length;btn.textContent=ok.length?`เพิ่มพนักงาน ${ok.length} คน`:'เพิ่มพนักงาน'}
X.act.empImport=()=>{const d=$('#dlg');d.className='wide';const P=(db.settings.positions||[]);
  d.innerHTML=`<form data-form="empimport"><div class="mhead"><h2>นำเข้าพนักงานหลายคน</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody"><div class="grid2">
  ${fld('บริษัท *',`<select class="inp" name="company" required>${kvOpts(Object.fromEntries(cos().map(c=>[c.code,c.code+' · '+c.name])),st.co||'','เลือกบริษัท')}</select>`)}
  ${fld('สาขา (ใส่ให้ทุกคน)',`<select class="inp" name="branch">${branchOpts('','ไม่ระบุ',true)}</select>`)}
  ${fld('ตำแหน่ง (ใส่ให้ทุกคน)',`<input class="inp" name="position" list="impPos"><datalist id="impPos">${P.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`)}
  <div class="f full">รายชื่อและวันเริ่มงาน<textarea class="inp" name="text" rows="9" data-imp placeholder="สมหญิง ใจดี วันที่เริ่มทำงาน 1 มิถุนายน 2568&#10;สมชาย ใจงาม&#10;เริ่มงาน 1 ต.ค. 2569"></textarea>
  <span class="hint">วางจาก LINE หรือ Excel ได้เลย ชื่อกับวันที่อยู่บรรทัดเดียวกันหรือบรรทัดถัดไปก็ได้ ข้อความ "อายุงาน …" จะถูกข้าม (ระบบคำนวณอายุงานจากวันเริ่มงานเอง) ตัดคำนำหน้า นาย/นาง/นางสาว ออกให้</span></div></div>
  <div data-imp-prev></div></div>
  <div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary" disabled>เพิ่มพนักงาน</button></div></form>`;if(!d.open)d.showModal();impPreview(d.querySelector('form'))};
document.addEventListener('input',ev=>{const f=ev.target.closest&&ev.target.closest('form[data-form="empimport"]');if(f)impPreview(f)});
X.submit.empimport=async f=>{const o=readForm(f);if(!o.company)return toast('เลือกบริษัทก่อน');const R=impRows(f).filter(r=>!r.dup);if(!R.length)return toast('ไม่มีรายชื่อใหม่ให้เพิ่ม');
  const now=new Date().toISOString();const ops=R.map((r,i)=>({action:'upsert',table:'employees',row:{id:uid()+'i'+i,name:r.name,company:o.company,branch:o.branch||'',position:o.position||'',startDate:r.start||'',status:'active',createdAt:now,updatedAt:now}}));
  $('#dlg').close();
  if(await commit(ops.concat(auditOp(`นำเข้าพนักงาน ${o.company} ${R.length} คน: ${R.map(r=>r.name).join(', ')}`.slice(0,480)))))toast(`เพิ่มพนักงานแล้ว ${R.length} คน`)};
X.parseEmpText=parseEmpText;

/* ---------- วันหยุดประจำปี (ตามประกาศบริษัท) เก็บใน settings.holidays = [{co,date,name}] ---------- */
TABS.splice(TABS.findIndex(t=>t[0]==='lookup')+1,0,['holidays','วันหยุดประจำปี']);
const HOL_PRESET={2027:[['2027-01-01','วันขึ้นปีใหม่'],['2027-01-02','วันขึ้นปีใหม่'],['2027-02-21','วันมาฆบูชา'],['2027-04-13','วันสงกรานต์'],['2027-04-14','วันสงกรานต์'],['2027-04-15','วันสงกรานต์'],['2027-05-01','วันแรงงานแห่งชาติ'],['2027-06-03','วันเฉลิมพระชนมพรรษาสมเด็จพระราชินี'],['2027-07-18','วันอาสาฬหบูชา'],['2027-07-28','วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว'],['2027-08-12','วันแม่แห่งชาติ'],['2027-12-05','วันพ่อแห่งชาติ'],['2027-12-31','วันสิ้นปี']]};
const BRAND={TQL:'Tranquila Elderly Care',CMNH:'Chiangmai Nursing Homecare'};
const WD=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const hco=()=>st.hco||st.co||(cos()[0]||{}).code||'';
const holOf=(co,y)=>(S().holidays||[]).filter(h=>h.co===co&&String(h.date).slice(0,4)===String(y)).sort((a,b)=>a.date.localeCompare(b.date));
function holGroups(L){const G=[];L.forEach(h=>{const g=G[G.length-1];const prev=g&&g.days[g.days.length-1];
  if(g&&g.name===h.name&&(pd(h.date)-pd(prev))/864e5===1)g.days.push(h.date);else G.push({name:h.name,days:[h.date]})});return G}
const dTh=(s,wd=true)=>{const d=pd(s);return (wd?'วัน'+WD[d.getDay()]+'ที่ ':'')+d.getDate()};
const mTh=s=>TH_M[pd(s).getMonth()][0];
function grpDateFix(g){const a=g.days[0],b=g.days[g.days.length-1];if(a===b)return `${dTh(a)} ${mTh(a)}`;
  return mTh(a)===mTh(b)?`${dTh(a)} – ${dTh(b)} ${mTh(b)}`:`${dTh(a)} ${mTh(a)} – ${dTh(b)} ${mTh(b)}`}
const holLine=g=>{const a=pd(g.days[0]),b=pd(g.days[g.days.length-1]);return `${a.getDate()}${g.days.length>1?'-'+b.getDate():''} ${mTh(g.days[0])} ${be(a.getFullYear())} | ${g.name}`};
function parseHol(txt,y){const out=[],bad=[];
  String(txt||'').split(/\r?\n/).forEach((l,i)=>{if(!l.trim())return;const parts=l.split(/\s*[|\t]\s*/);
    let m=new RegExp(`(\\d{1,2})\\s*(?:[-–]\\s*(?:วัน\\S*ที่\\s*)?(\\d{1,2}))?\\s*(${TH_MRE})\\s*(\\d{4})?`).exec(l.replace(/วัน(จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัส|ศุกร์|เสาร์|อาทิตย์)ที่\s*/g,''));
    let days=[],raw='';
    if(m){const mi=TH_M.findIndex(a=>a.includes(m[3]))+1,yy=m[4]?+m[4]:y,d1=+m[1],d2=m[2]?+m[2]:d1;raw=m[0];for(let d=d1;d<=d2;d++){const x=ymd(yy,mi,d);if(x)days.push(x)}}
    else if((m=/(\d{4})-(\d{2})-(\d{2})(?:\s*(?:ถึง|-|–)\s*(\d{4})-(\d{2})-(\d{2}))?/.exec(l))){raw=m[0];let a=pd(m[1]+'-'+m[2]+'-'+m[3]),b=m[4]?pd(m[4]+'-'+m[5]+'-'+m[6]):a;for(let d=new Date(a);d<=b&&days.length<31;d.setDate(d.getDate()+1))days.push(iso(d))}
    let name=(parts.length>1?parts.find(p=>!new RegExp(TH_MRE).test(p)&&!/\d{4}-\d{2}/.test(p)):l.replace(raw,'')).replace(/วัน(จันทร์|อังคาร|พุธ|พฤหัสบดี|ศุกร์|เสาร์|อาทิตย์)ที่/g,'').replace(/\d+\s*วัน\s*$/,'').replace(/^[\s\d.)]+/,'').trim();
    if(!days.length||!name){bad.push(i+1);return}days.forEach(d=>out.push({date:d,name}))});
  return {out,bad}}
X.views.holidays=function(){const co=hco(),y=st.year,L=holOf(co,y),G=holGroups(L),own=isOwner();
  const wk=L.filter(h=>[0,6].includes(pd(h.date).getDay()));
  return `<h2>วันหยุดประจำปี ${be(y)}</h2><p class="sub">วันหยุดตามประเพณีที่บริษัทประกาศ (กฎหมายกำหนดไม่น้อยกว่า 13 วันต่อปี รวมวันแรงงาน) · เปลี่ยนปีได้ที่ปุ่มปีด้านบน</p>
  <div class="bar"><div class="seg" role="group" aria-label="บริษัท">${cos().map(c=>`<button type="button" data-act="hco" data-k="${esc(c.code)}" aria-pressed="${c.code===co}">${esc(c.code)}</button>`).join('')}</div>
  ${L.length?`<button class="btn" data-act="holDoc">พิมพ์ประกาศ / บันทึกเป็นรูป</button>`:''}</div>
  <div class="cols2"><div><div class="list">${G.map((g,i)=>`<div class="item"><span class="stripe" style="background:var(--brand)"></span><div><div class="t">${i+1}. ${esc(g.name)}</div><div class="d">${grpDateFix(g)} ${be(pd(g.days[0]).getFullYear())}</div></div><div class="acts"><span class="tag">${g.days.length} วัน</span></div></div>`).join('')||`<div class="empty">ยังไม่มีวันหยุดของ ${esc(co)} ปี ${be(y)}</div>`}</div>
  ${L.length?`<p class="sub" style="margin-top:10px">รวม <b>${L.length} วัน</b>${L.length<13?' · <b style="color:#B91C1C">น้อยกว่า 13 วันตามที่กฎหมายกำหนด</b>':''}${wk.length?` · ${wk.length} วันตรงเสาร์-อาทิตย์ ถ้าวันนั้นเป็นวันหยุดประจำสัปดาห์ของพนักงานคนใด ต้องให้หยุดชดเชยวันทำงานถัดไป`:''}</p>`:''}</div>
  ${own?`<form class="panel" data-form="holidays"><input type="hidden" name="co" value="${esc(co)}"><h3 style="margin:0 0 6px">แก้ไขวันหยุด ${esc(co)} ปี ${be(y)}</h3>
   <label class="f">บรรทัดละ 1 รายการ: วันที่ | ชื่อวันหยุด<textarea class="inp" name="text" rows="13" style="font-size:14.5px" placeholder="1-2 มกราคม ${be(y)} | วันขึ้นปีใหม่&#10;13-15 เมษายน ${be(y)} | วันสงกรานต์">${esc(G.map(holLine).join('\n'))}</textarea>
   <span class="hint">ช่วงหลายวันเขียนแบบ 13-15 เมษายน ${be(y)} · ใส่ชื่อวันในสัปดาห์มาด้วยก็ได้ ระบบตัดออกให้</span></label>
   <div class="bar" style="margin:12px 0 0"><button class="btn primary">บันทึกวันหยุด</button>${HOL_PRESET[y]&&!L.length?`<button type="button" class="btn" data-act="holPreset">ใส่ตามประกาศ TQL ปี ${be(y)}</button>`:''}</div></form>`:'<div class="panel"><p class="sub">เฉพาะเจ้าของระบบแก้ไขวันหยุดได้</p></div>'}</div>`};
X.act.hco=b=>{st.hco=b.dataset.k;render()};
X.act.holPreset=()=>{const t=document.querySelector('form[data-form="holidays"] [name=text]');if(t)t.value=holGroups((HOL_PRESET[st.year]||[]).map(([date,name])=>({date,name}))).map(holLine).join('\n')};
X.submit.holidays=async f=>{const o=readForm(f),y=st.year,{out,bad}=parseHol(o.text,be(y));
  if(bad.length)return toast('อ่านไม่ได้บรรทัดที่ '+bad.join(', ')+' · รูปแบบ: 1-2 มกราคม '+be(y)+' | ชื่อวันหยุด');
  const other=out.filter(h=>h.date.slice(0,4)!==String(y));if(other.length)return toast('มีวันที่ไม่ได้อยู่ในปี '+be(y)+': '+fd(other[0].date));
  const seen=new Set(),L=out.filter(h=>!seen.has(h.date)&&seen.add(h.date)).map(h=>({co:o.co,date:h.date,name:h.name}));
  await saveSettings(s=>{s.holidays=(s.holidays||[]).filter(h=>!(h.co===o.co&&String(h.date).slice(0,4)===String(y))).concat(L)},`บันทึกวันหยุดประจำปี ${be(y)} ของ ${o.co} (${L.length} วัน)`)};
function holDocHtml(co,y,opt){const L=holOf(co,y),G=holGroups(L),F=(window.FORMS||{})[co]||{},C=F.co||{},full=(cos().find(c=>c.code===co)||{}).name||C.name||co;
  const sig=opt.sig&&db.logos.sig?`<img src="${esc(db.logos.sig)}" alt="" style="position:absolute;left:50%;transform:translateX(-50%);bottom:4px;height:52px;max-width:180px;object-fit:contain">`:'';
  return `<div class="pg hold" style="min-height:0;border:0;box-shadow:0 2px 14px rgba(0,0,0,.12);font-family:Sarabun,'IBM Plex Sans Thai',sans-serif;font-size:15.5px;padding:44px 56px 56px">
  <div style="text-align:center">${C.logo?`<img src="${esc(C.logo)}" alt="" style="height:64px;object-fit:contain">`:''}<div style="font-size:22px;color:#0e7490;margin-top:6px">${esc(BRAND[co]||full)}</div>
  <h2 style="font-size:24px;margin:18px 0 4px">ประกาศ</h2><h3 style="font-size:19px;margin:0 0 22px">เรื่อง วันหยุดประจำปี ${be(y)}</h3></div>
  <div style="border-top:1px solid #333;padding-top:14px;margin-bottom:10px">บริษัทฯ ขอแจ้งรายละเอียดวันหยุดประจำปี ${be(y)} ของ${esc(full)} ดังนี้</div>
  <table class="htab"><tr><th style="width:36px;text-align:center">ที่</th><th>วันหยุด</th><th>วันที่</th><th style="text-align:right">จำนวน</th></tr>
  ${G.map((g,i)=>`<tr><td style="text-align:center">${i+1}</td><td>${esc(g.name)}</td><td>${grpDateFix(g)}</td><td style="text-align:right;white-space:nowrap">${g.days.length} วัน</td></tr>`).join('')}
  <tr class="tot"><td></td><td></td><td><b>รวมทั้งหมด</b></td><td style="text-align:right"><b>${L.length} วัน</b></td></tr></table>
  ${opt.note?`<p style="margin:14px 0 0;font-size:14px">หมายเหตุ: หากวันหยุดข้างต้นตรงกับวันหยุดประจำสัปดาห์ของพนักงาน ให้หยุดชดเชยในวันทำงานถัดไป</p>`:''}
  <p style="margin:18px 0 0">ประกาศ ณ วันที่ ${esc(FORMS.util.thDate(opt.date))}</p>
  <div style="margin:44px 0 0 auto;width:300px;text-align:center"><div style="position:relative;height:56px">${sig}</div>.........................................................<br>(${esc(C.signer||'')})<br>กรรมการ${esc(full)}</div></div>`}
function holDoc(){const d=$('#dlg'),co=hco(),y=st.year,o=st.holOpt=st.holOpt||{sig:true,note:true,date:todayISO()};d.className='wide';
  d.innerHTML=`<div class="mhead"><h2>ประกาศวันหยุดประจำปี ${be(y)} · ${esc(co)}</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <div class="bar noprint"><label class="f" style="flex:0 1 180px">วันที่ประกาศ<input class="inp" type="date" value="${esc(o.date)}" data-act="holOpt" data-k="date"></label>
  <label class="chk" style="font-size:14px"><input type="checkbox" data-act="holOpt" data-k="sig" ${o.sig?'checked':''}> ใส่ลายเซ็น${db.logos.sig?'':' (ยังไม่ได้อัปโหลด)'}</label>
  <label class="chk" style="font-size:14px"><input type="checkbox" data-act="holOpt" data-k="note" ${o.note?'checked':''}> หมายเหตุหยุดชดเชย</label></div>
  ${holDocHtml(co,y,o)}</div>
  <div class="mfoot"><button type="button" class="btn" data-act="holImg">บันทึกเป็นรูปภาพ</button><button type="button" class="btn primary" data-act="print">พิมพ์ / บันทึก PDF</button></div>`;if(!d.open)d.showModal()}
X.act.holDoc=holDoc;
X.change.holOpt=t=>{st.holOpt[t.dataset.k]=t.type==='checkbox'?t.checked:t.value;holDoc()};
X.act.holImg=async b=>{const el=document.querySelector('#dlg .pg.hold');if(!el)return;const t=b.textContent;b.disabled=true;b.textContent='กำลังสร้างรูป…';
  try{const H=await h2c();await document.fonts.ready;const cv=await H(el,{scale:1654/el.offsetWidth,backgroundColor:'#ffffff',useCORS:true,logging:false});
    const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const name=`holidays-${hco()}-${be(st.year)}.png`;const file=new File([blob],name,{type:'image/png'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name}).catch(()=>{})}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('บันทึกรูปแล้ว: '+name)}}
  catch(e){toast('สร้างรูปไม่สำเร็จ: '+e.message)}finally{b.disabled=false;b.textContent=t}};
css.textContent+=`.htab{width:100%;border-collapse:collapse}.pg .htab th,.pg .htab td{border:0;border-bottom:1px solid #ddd;padding:6px 8px;vertical-align:top}.pg .htab th{color:#0e7490;border-bottom:1px solid #333;font-weight:700}.pg .htab tr.tot td{border-top:2px solid #0e7490;border-bottom:1px solid #0e7490;padding:9px 8px}`;

/* ---------- online leave requests (approval) ---------- */
TABLES.push('leavereqs');if(!db.leavereqs)db.leavereqs=[];HR_TABLES.push('leavereqs');
LEAVE.ordain='ลาบวช';LCOLOR.ordain='var(--c-other)';
const LRT={vacation:'ลาพักร้อน',off:'วันหยุด (OFF)',personal:'ลากิจ',sick:'ลาป่วย',maternity:'ลาคลอด',ordain:'ลาบวช'};
const LRS={pending:['รออนุมัติ','var(--c-personal)'],approved:['อนุมัติแล้ว','var(--c-vacation)'],rejected:['ไม่อนุมัติ','var(--c-sick)'],cancelled:['พนักงานยกเลิก','var(--c-unpaid)']};
function lrC(){const c=db.settings.leaveReq||{};return {cap:c.cap===undefined?1:n(c.cap),capBranch:c.capBranch||{},advance:Object.assign({vacation:7,off:7,personal:7,maternity:30,ordain:30},c.advance||{}),capTypes:c.capTypes||['vacation','off','personal','ordain'],sickCert:c.sickCert===undefined?2:n(c.sickCert),vacMax:c.vacMax===undefined?3:n(c.vacMax),ordain:Object.assign({days:15,paid:true,minYears:1,once:true},c.ordain||{})}}
const lrReqs=()=>db.leavereqs||[];
const lrPend=()=>lrReqs().filter(r=>r.status==='pending'&&(!emp(r.empId)||inCo(emp(r.empId)))).length;
const lrOver=(a1,a2,b1,b2)=>!(String(a2||a1)<String(b1)||String(a1)>String(b2||b1));
function lrOthers(r){const e=emp(r.empId),br=(e&&e.branch)||r.branch||'',out=[];
  db.leaves.forEach(l=>{const x=emp(l.empId);if(l.empId!==r.empId&&!l.reqId&&x&&(x.branch||'')===br&&lrOver(l.start,l.end,r.start,r.end))out.push(`${x.nick||x.name} (${LEAVE[l.type]||l.type} ${fd(l.start)})`)});
  lrReqs().forEach(q=>{const x=emp(q.empId);if(q.id!==r.id&&q.empId!==r.empId&&(q.status==='approved'||q.status==='pending')&&x&&(x.branch||'')===br&&lrOver(q.start,q.end,r.start,r.end))out.push(`${x.nick||x.name} (${LRT[q.type]||q.type} ${fd(q.start)}${q.status==='pending'?' · รออนุมัติ':''})`)});
  return out}
function lrQuotaTxt(r){const e=emp(r.empId);if(!e||r.type==='off')return '';const yy=st.year;st.year=+String(r.start).slice(0,4);const s=summary(e);st.year=yy;
  const q=r.type==='vacation'?s.vacEnt:r.type==='ordain'?lrC().ordain.days:db.settings.quota[r.type];const used=s[r.type]||0;if(q===undefined)return '';
  const after=used+(r.status==='approved'?0:n(r.days));return `ใช้${LEAVE[r.type]}ปี ${be(+String(r.start).slice(0,4))} แล้ว ${fmt(used)} วัน · ถ้าอนุมัติรวม ${fmt(after)}/${q} วัน${after>q?' <b class="over">เกินสิทธิ์</b>':''}`}
function lrWarn(r){const c=lrC(),w=[];
  if(r.type==='sick'&&n(r.days)>=c.sickCert&&!r.fileUrl)w.push(`ลาป่วย ${fmt(n(r.days))} วัน ยังไม่ได้แนบใบรับรองแพทย์`);
  if(r.type==='vacation'&&c.vacMax>0&&n(r.days)>c.vacMax)w.push(`ลาพักร้อน ${fmt(n(r.days))} วัน เกินครั้งละ ${c.vacMax} วัน`);
  if(r.type==='maternity'&&!r.fileUrl)w.push('ยังไม่ได้แนบใบรับรองแพทย์ / ใบนัด');
  const cap=c.capBranch[r.branch||'']!==undefined?n(c.capBranch[r.branch||'']):c.cap,o=lrOthers(r);
  if(c.capTypes.includes(r.type)&&cap>0&&o.length>=cap)w.push(`มีคนในสาขาหยุดช่วงเดียวกัน ${o.length} คน (โควตา ${cap})`);return w}
const _tabsHtml=tabsHtml,_gT=TGROUPS.find(g=>g[0]==='g_time'),_gL=_gT&&_gT[1],_gS=TSHORT.g_time;
tabsHtml=function(){const i=TABS.findIndex(t=>t[0]==='leavereqs'),p=lrPend(),nb=p?`<em class="nb" aria-label="คำขอรออนุมัติ ${p}">${p}</em>`:'';if(i>=0)TABS[i][1]='คำขอลา'+(p?` (${p})`:'');
  if(_gT)_gT[1]=_gL+nb;TSHORT.g_time=_gS+nb;return _tabsHtml()};
{const st2=document.createElement('style');st2.textContent='nav.tabs .nb{display:inline-block;min-width:18px;height:18px;line-height:18px;padding:0 5px;margin-left:4px;border-radius:9px;background:#DC2626;color:#fff;font-size:11px;font-style:normal;font-weight:700;text-align:center;vertical-align:middle}@media screen and (max-width:760px){nav.tabs .tg button{position:relative}nav.tabs .nb{position:absolute;top:2px;right:calc(50% - 22px);margin:0}}';document.head.appendChild(st2)}
TABS.splice(TABS.findIndex(t=>t[0]==='clock'),0,['leavereqs','คำขอลา']);
X.views.leavereqs=function(){const f=st.lrF||'pending',br=st.lrB||'',own=isOwner(),c=lrC();
  let L=lrReqs().filter(r=>{const e=emp(r.empId);return (!e||inCo(e))&&(!br||(e?e.branch:r.branch)===br)&&(f==='all'?String(r.start).slice(0,4)===String(st.year)||r.status==='pending':r.status==='pending')});
  L.sort((a,b)=>f==='pending'?String(a.start).localeCompare(String(b.start)):String(b.createdAt).localeCompare(String(a.createdAt)));
  return `<h2>คำขอลา / จองวันหยุด</h2><p class="sub">พนักงานยื่นจากแอปพนักงาน · อนุมัติแล้วระบบบันทึกเป็นการลาและหักสิทธิ์ให้อัตโนมัติ (วันหยุด OFF ไม่หักสิทธิ์ลา)</p>
  ${own&&!db.settings.leavePolicy?`<div class="panel"><h3 style="margin:0 0 6px">กติกาวันลาใหม่ รอใช้งาน</h3><ul style="margin:0 0 12px;padding-left:20px;line-height:1.7"><li>ลากิจ 3 วัน/ปี แจ้งก่อน 7 วัน</li><li>ลาพักร้อน ครบ 1 ปี 6 วัน · ครบ 3 ปี 7 วัน · ครบ 5 ปี 10 วัน ลาได้ครั้งละไม่เกิน 3 วัน</li><li>ลาป่วย 30 วัน/ปี ลาตั้งแต่ 2 วันต้องมีใบรับรองแพทย์</li></ul><button type="button" class="btn primary" data-act="lrPolicy">ใช้กติกานี้</button></div>`:''}
  <div class="bar"><div class="seg"><button type="button" data-act="lrF" data-k="pending" aria-pressed="${f==='pending'}">รออนุมัติ (${lrPend()})</button><button type="button" data-act="lrF" data-k="all" aria-pressed="${f==='all'}">ทั้งหมดปี ${be(st.year)}</button></div>
  <select class="inp" data-act="lrB" aria-label="สาขา" style="max-width:220px">${branchOpts(br)}</select></div>
  <div class="list">${L.map(r=>{const e=emp(r.empId),S2=LRS[r.status]||[r.status,'var(--c-unpaid)'],o=lrOthers(r),w=r.status==='pending'?lrWarn(r):[],qt=lrQuotaTxt(r);
    return item(LCOLOR[r.type]||'var(--c-other)',`<div class="t">${esc(e?ename(r.empId):'(ไม่พบพนักงาน)')} <span class="tag" style="--tc:${S2[1]}">${S2[0]}</span></div>
    <div class="d"><span class="tag" style="--tc:${LCOLOR[r.type]||'var(--c-other)'}">${LRT[r.type]||esc(r.type)}</span><b>${fd(r.start)}${r.end&&r.end!==r.start?' – '+fd(r.end):''}</b> · ${fmt(n(r.days))} วัน${r.half?' ('+(r.half==='am'?'ครึ่งเช้า':'ครึ่งบ่าย')+')':''} · ${esc((e&&e.branch)||r.branch||'')}</div>
    <div class="d">${r.reason?'เหตุผล: '+esc(r.reason)+' · ':''}ยื่นเมื่อ ${fd(r.createdAt)}${r.lead!==undefined&&r.lead!==''?(n(r.lead)<0?` (ยื่นย้อนหลัง ${-n(r.lead)} วัน)`:` (ล่วงหน้า ${n(r.lead)} วัน)`):''}</div>
    ${qt?`<div class="d">${qt}</div>`:''}
    <div class="d">${o.length?'หยุดช่วงเดียวกันในสาขา: '+o.map(esc).join(', '):'ช่วงนี้ยังไม่มีคนอื่นในสาขาหยุด'}</div>
    ${w.map(x=>`<div class="d"><b class="over">⚠ ${esc(x)}</b></div>`).join('')}
    ${r.decidedAt?`<div class="d">${S2[0]}โดย ${esc(r.decidedBy||'-')} ${fd(r.decidedAt)}${r.decisionNote?' · '+esc(r.decisionNote):''}</div>`:''}`,
    fileLink(r.fileUrl,'ไฟล์แนบ')+(r.status==='pending'?`<button type="button" class="btn small primary" data-act="lrOk" data-id="${esc(r.id)}">อนุมัติ</button><button type="button" class="btn small" data-act="lrNo" data-id="${esc(r.id)}">ไม่อนุมัติ</button>`:''))}).join('')||`<div class="empty">${f==='pending'?'ไม่มีคำขอรออนุมัติ':'ยังไม่มีคำขอ'}</div>`}</div>
  ${own?`<details class="panel" style="margin-top:18px"><summary><b>ตั้งค่าการขอลา</b> <span class="sub">โควตาต่อสาขา · การยื่นล่วงหน้า · ลาบวช</span></summary>
  <form data-form="lrset" class="grid" style="margin-top:12px">
    ${fld('หยุดพร้อมกันได้ต่อสาขาต่อวัน (คน, 0 = ไม่จำกัด)',`<input class="inp" type="number" min="0" name="cap" value="${c.cap}">`)}
    ${fld('ลาป่วยกี่วันขึ้นไปต้องมีใบรับรองแพทย์',`<input class="inp" type="number" min="1" name="sickCert" value="${c.sickCert}">`)}
    ${fld('ลาพักร้อนได้ครั้งละไม่เกิน (วัน, 0 = ไม่จำกัด)',`<input class="inp" type="number" min="0" name="vacMax" value="${c.vacMax}">`)}
    ${fld('โควตาแยกสาขา (บรรทัดละ สาขา=จำนวนคน)',`<textarea class="inp" name="capBranch" rows="3" placeholder="สาขาหางดง=2">${esc(Object.entries(c.capBranch).map(([k,v])=>k+'='+v).join('\n'))}</textarea>`,'full')}
    ${['vacation','off','personal','maternity','ordain'].map(k=>fld(`${LRT[k]} ต้องยื่นล่วงหน้า (วัน)`,`<input class="inp" type="number" min="0" name="adv_${k}" value="${n(c.advance[k])}">`)).join('')}
    ${fld('ประเภทที่นับโควตาสาขา',`<div>${['vacation','off','personal','ordain','sick','maternity'].map(k=>`<label style="margin-right:12px;white-space:nowrap"><input type="checkbox" name="ct_${k}" ${c.capTypes.includes(k)?'checked':''}> ${LRT[k]}</label>`).join('')}</div>`,'full')}
    ${fld('ลาบวชได้ (วัน)',`<input class="inp" type="number" min="0" name="ordDays" value="${c.ordain.days}">`)}
    ${fld('ลาบวช ต้องทำงานครบ (ปี)',`<input class="inp" type="number" min="0" step="0.5" name="ordYears" value="${c.ordain.minYears}">`)}
    ${fld('ลาบวช ค่าจ้าง',`<select class="inp" name="ordPaid"><option value="1">ได้รับค่าจ้าง</option><option value="0" ${c.ordain.paid?'':'selected'}>ไม่ได้รับค่าจ้าง</option></select>`)}
    ${fld('ลาบวช ใช้สิทธิ์ได้',`<select class="inp" name="ordOnce"><option value="1">ครั้งเดียวตลอดการทำงาน</option><option value="0" ${c.ordain.once?'':'selected'}>ไม่จำกัดครั้ง</option></select>`)}
    <div class="full"><button class="btn primary">บันทึกการตั้งค่า</button></div></form></details>`:''}`};
X.act.lrF=b=>{st.lrF=b.dataset.k;render()};
X.change.lrB=t=>{st.lrB=t.value;render()};
function lrDlg(r,ok){const d=$('#dlg');d.className='';
  d.innerHTML=`<form data-form="lrdecide" data-id="${esc(r.id)}"><div class="mhead"><h2>${ok?'อนุมัติ':'ไม่อนุมัติ'}คำขอ</h2><button type="button" class="btn small" data-act="closeAll">ปิด</button></div><div class="mbody">
  <input type="hidden" name="ok" value="${ok?1:0}"><p><b>${esc(ename(r.empId))}</b><br>${LRT[r.type]||esc(r.type)} ${fd(r.start)}${r.end&&r.end!==r.start?' – '+fd(r.end):''}</p>
  ${ok&&r.type!=='off'?fld('จำนวนวันที่นับเป็นวันลา',`<input class="inp" type="number" step="0.5" min="0.5" name="days" value="${esc(r.days)}"><span class="hint">แก้ได้ถ้ามีวันหยุดประจำสัปดาห์หรือวันหยุดประเพณีคั่น</span>`):''}
  ${ok&&r.type!=='off'?`<div class="hint">${lrQuotaTxt(r)}</div>`:''}
  ${fld(ok?'หมายเหตุถึงพนักงาน (ไม่บังคับ)':'เหตุผลที่ไม่อนุมัติ *',`<input class="inp" name="note" ${ok?'':'required'} placeholder="${ok?'':'เช่น ช่วงนี้สาขามีคนหยุดครบแล้ว'}">`)}
  </div><div class="mfoot"><button type="button" class="btn" data-act="closeAll">ยกเลิก</button><button class="btn primary">${ok?'ยืนยันอนุมัติ':'ยืนยันไม่อนุมัติ'}</button></div></form>`;if(!d.open)d.showModal()}
X.act.lrOk=b=>{const r=lrReqs().find(x=>x.id===b.dataset.id);if(r)lrDlg(r,true)};
X.act.lrNo=b=>{const r=lrReqs().find(x=>x.id===b.dataset.id);if(r)lrDlg(r,false)};
X.submit.lrdecide=async f=>{const o=readForm(f),r=lrReqs().find(x=>x.id===f.dataset.id);if(!r)return;if(r.status!=='pending'){$('#dlg').close();return toast('คำขอนี้ถูกพิจารณาหรือยกเลิกไปแล้ว')}
  const ok=o.ok==='1',now=new Date().toISOString(),by=conn.user||'HR',ops=[];
  const req=Object.assign({},r,{status:ok?'approved':'rejected',decidedAt:now,decidedBy:by,decisionNote:o.note||'',updatedAt:now});
  if(ok){if(r.type!=='off'){const days=o.days?String(n(o.days)):r.days;req.days=days;
      const lv={id:uid(),empId:r.empId,type:r.type,start:r.start,end:r.end||r.start,half:r.half||'',days,reason:r.reason||'',fileUrl:r.fileUrl||'',approver:by,note:'จากคำขอออนไลน์'+(o.note?' · '+o.note:''),reqId:r.id,createdAt:now,updatedAt:now};
      req.leaveId=lv.id;ops.push({action:'upsert',table:'leaves',row:lv})}}
  ops.unshift({action:'upsert',table:'leavereqs',row:req});
  ops.push(auditOp(`${ok?'อนุมัติ':'ไม่อนุมัติ'}คำขอ${LRT[r.type]||r.type} ${ename(r.empId)} ${fd(r.start).replace(/<[^>]*>/g,'')}${ok?'':' เหตุผล: '+(o.note||'')}`));
  $('#dlg').close();if(await commit(ops))toast(ok?'อนุมัติแล้ว':'บันทึกไม่อนุมัติแล้ว')};
X.submit.lrset=async f=>{const o=readForm(f),fd2=new FormData(f);const capBranch={};String(o.capBranch||'').split('\n').forEach(l=>{const p=l.split('=');if(p.length===2&&p[0].trim())capBranch[p[0].trim()]=n(p[1])});
  const advance={};['vacation','off','personal','maternity','ordain'].forEach(k=>advance[k]=n(o['adv_'+k]));
  const capTypes=['vacation','off','personal','ordain','sick','maternity'].filter(k=>fd2.get('ct_'+k));
  await saveSettings(s=>{s.leaveReq={cap:n(o.cap),capBranch,advance,capTypes,sickCert:n(o.sickCert)||2,vacMax:n(o.vacMax),ordain:{days:n(o.ordDays),minYears:n(o.ordYears),paid:o.ordPaid==='1',once:o.ordOnce==='1'}}},'บันทึกการตั้งค่าการขอลา')};
X.act.lrPolicy=()=>saveSettings(s=>{const c=lrC();s.quota=Object.assign({},s.quota,{sick:30,personal:3});s.vacationRules=[{min:0,days:0},{min:1,days:6},{min:3,days:7},{min:5,days:10}];s.leaveReq=Object.assign({},c,{advance:Object.assign({},c.advance,{personal:7}),sickCert:2,vacMax:3});s.leavePolicy='2569-12'},'ตั้งกติกาวันลา');
X.labels.leavereq=r=>`คำขอ${LRT[r.type]||r.type} ${ename(r.empId)} ${fd(r.start)}`;
})();
