import {useEffect,useState} from "react";
import { request, failureKey, type Row } from "./client";
import { useLanguage, type Key } from "./i18n";
export default function Notifications({admin=false}:{admin?:boolean}) {
 const {t,lang}=useLanguage();
 const copy=lang==="uz"?{title:"Xabarlar",subject:"Sarlavha",body:"Xabar matni",send:"Barchaga yuborish",read:"O‘qildi",reads:"O‘qiganlar",empty:"Xabarlar yo‘q",confirm:"Bu xabar barcha foydalanuvchilarga yuborilsinmi?"}:lang==="ru"?{title:"Уведомления",subject:"Заголовок",body:"Текст",send:"Отправить всем",read:"Прочитано",reads:"Прочтения",empty:"Нет уведомлений",confirm:"Отправить всем пользователям?"}:{title:"Notifications",subject:"Title",body:"Message",send:"Send to everyone",read:"Mark as read",reads:"Reads",empty:"No notifications",confirm:"Send this to all users?"};
 const [rows,set]=useState<Row[]>(),[title,setTitle]=useState(""),[body,setBody]=useState(""),[error,fail]=useState<Key>(),[busy,wait]=useState(false);
 const path=admin?"admin/notifications":"notifications";
 const [success,setSuccess]=useState(false);
 const [catalog,setCatalog]=useState<Row>(),[audience,setAudience]=useState("all"),[audienceId,setAudienceId]=useState(""),[schedule,setSchedule]=useState("");
 const l=(uz:string,ru:string,en:string)=>lang==="uz"?uz:lang==="ru"?ru:en;
 useEffect(()=>{if(admin)request("catalog").then(setCatalog).catch(e=>fail(failureKey(e)));},[admin]);
 const targets: Row[]=audience==="university"?(catalog?.universities??[]):audience==="faculty"?(catalog?.faculties??[]):audience==="subject"?(catalog?.subjects??[]):[];
 async function load(){try{set(await request(path));}catch(e){fail(failureKey(e));}}
 useEffect(()=>{void load();},[path]);
 async function publish(){ if(!window.confirm(audience==="all"?copy.confirm:l("Tanlangan guruhga xabar yuborilsinmi?","Отправить выбранной группе?","Send to the selected group?")))return; wait(true);fail(undefined);setSuccess(false);try{await request(path,{title,body,audience,audienceId:audience==="all"?null:audienceId,publishAt:schedule?new Date(schedule).toISOString():null});setTitle("");setBody("");setSuccess(true);setSchedule("");await load();}catch(e){fail(failureKey(e));}finally{wait(false);}}
 return <section className="card"><h2>{copy.title}</h2>{admin&&<form onSubmit={e=>{e.preventDefault();void publish();}}>
 <label>{copy.subject}<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>{copy.body}<textarea required maxLength={2000} value={body} onChange={e=>setBody(e.target.value)}/></label>
 <label>{l("Auditoriya","Аудитория","Audience")}<select value={audience} onChange={e=>{setAudience(e.target.value);setAudienceId("");}}><option value="all">{l("Barchasi","Все","Everyone")}</option><option value="university">{t("uni")}</option><option value="faculty">{t("faculty")}</option><option value="subject">{t("subject")}</option></select></label>
 {audience!=="all"&&<label>{l("Guruh","Группа","Group")}<select required value={audienceId} onChange={e=>setAudienceId(e.target.value)}><option value="">{t("notSet")}</option>{targets.map(s=><option key={s.id} value={s.id}>{s.name}{s.university?" · "+s.university:""}</option>)}</select></label>}
 <label>{l("Yuborish vaqti (ixtiyoriy)","Время отправки (необязательно)","Schedule (optional)")}<input type="datetime-local" value={schedule} onChange={e=>setSchedule(e.target.value)}/></label>
 <button disabled={busy||!title.trim()||!body.trim()||(audience!=="all"&&!audienceId)}>{audience==="all"?copy.send:l("Yuborish","Отправить","Send")}</button>{success&&<p role="status" className="notice-ok">{l("Xabar muvaffaqiyatli saqlandi.","Уведомление сохранено.","Announcement saved successfully.")}</p>}</form>}
 {rows?.length===0&&<p>{copy.empty}</p>}
 {rows?.map(r=><article className="notification" key={r.id}><h3>{r.title}</h3><small>{new Date(r.created).toLocaleString(lang)}</small><p>{r.body}</p>
 {admin?<small>{copy.reads}: {r.reads} · {r.audience} · {new Date(r.publish_at).toLocaleString(lang)}</small>:!r.read&&<button className="ghost" onClick={async()=>{try{await request("notifications/"+r.id+"/read",{});await load();}catch(e){fail(failureKey(e));}}}>{copy.read}</button>}</article>)}
 {!rows&&!error&&<p>{t("loading")}</p>}{error&&<p role="alert">{t(error)}</p>}</section>;
}

