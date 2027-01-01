import {useEffect,useState} from "react";
import { request, failureKey, type Row } from "./client";
import { useLanguage, type Key } from "./i18n";
export default function Notifications({admin=false}:{admin?:boolean}) {
 const {t,lang}=useLanguage();
 const copy=lang==="uz"?{title:"Xabarlar",subject:"Sarlavha",body:"Xabar matni",send:"Barchaga yuborish",read:"O‘qildi",reads:"O‘qiganlar",empty:"Xabarlar yo‘q",confirm:"Bu xabar barcha foydalanuvchilarga yuborilsinmi?"}:lang==="ru"?{title:"Уведомления",subject:"Заголовок",body:"Текст",send:"Отправить всем",read:"Прочитано",reads:"Прочтения",empty:"Нет уведомлений",confirm:"Отправить всем пользователям?"}:{title:"Notifications",subject:"Title",body:"Message",send:"Send to everyone",read:"Mark as read",reads:"Reads",empty:"No notifications",confirm:"Send this to all users?"};
 const [rows,set]=useState<Row[]>(),[title,setTitle]=useState(""),[body,setBody]=useState(""),[error,fail]=useState<Key>(),[busy,wait]=useState(false);
 const path=admin?"admin/notifications":"notifications";
 async function load(){try{set(await request(path));}catch(e){fail(failureKey(e));}}
 useEffect(()=>{void load();},[path]);
 async function publish(){ if(!window.confirm(copy.confirm))return; wait(true);fail(undefined);try{await request(path,{title,body});setTitle("");setBody("");await load();}catch(e){fail(failureKey(e));}finally{wait(false);}}
 return <section className="card"><h2>{copy.title}</h2>{admin&&<form onSubmit={e=>{e.preventDefault();void publish();}}>
 <label>{copy.subject}<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>{copy.body}<textarea required maxLength={2000} value={body} onChange={e=>setBody(e.target.value)}/></label>
 <button disabled={busy}>{copy.send}</button></form>}
 {rows?.length===0&&<p>{copy.empty}</p>}
 {rows?.map(r=><article className="notification" key={r.id}><h3>{r.title}</h3><small>{new Date(r.created).toLocaleString(lang)}</small><p>{r.body}</p>
 {admin?<small>{copy.reads}: {r.reads}</small>:!r.read&&<button className="ghost" onClick={async()=>{try{await request("notifications/"+r.id+"/read",{});await load();}catch(e){fail(failureKey(e));}}}>{copy.read}</button>}</article>)}
 {!rows&&!error&&<p>{t("loading")}</p>}{error&&<p role="alert">{t(error)}</p>}</section>;
}
