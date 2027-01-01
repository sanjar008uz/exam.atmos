-- Supplemental source-backed academic units. No question banks or offerings created.
-- TDIU 2024 list may require current confirmation, therefore only independently corroborated faculties included.
do $ref$ declare rec record; uid uuid; begin
for rec in select * from (values
('O‘zbekiston davlat jahon tillari universiteti','https://uzswlu.uz/fakultetlar-va-kafedralar',array['Angren','Ingliz filologiyasi','Ingliz tili №1','Ingliz tili №2','Ingliz tili №3','Roman-german filologiyasi','Rus filologiyasi','Sharq filologiyasi','Sirtqi va kechki ta’lim','Tarjimonlik','Xalqaro jurnalistika']),
('Toshkent davlat tibbiyot universiteti','https://tashmeduni.uz/tashkiliy-tuzilma/fakultetlar/',array['1 – Davolash','2 – Davolash','3 – Davolash','Tibbiy profilaktika, jamoat salomatligi va atrof-muhit','Tibbiy-pedagogika, stomatologiya, farmatsiya va pediatriya ishi','Menejment, tibbiy biologiya, biotibbiyot muhandisligi va oliy hamshiralik ishi','1 – Pediatriya ishi','2 – Pediatriya ishi','Tibbiy-pedagogika va davolash','1 – Stomatologiya','2 – Stomatologiya','Xalqaro','Malaka oshirish']),
('Toshkent davlat sharqshunoslik universiteti','https://tsuos.uz/fakultetlar-va-kafedralar/',array['Sharq xalqlari tillari va adabiyoti instituti','Sharq sivilizatsiyasi va falsafa','Tashqi siyosat va xalqaro iqtisodiy munosabatlar instituti','Amaliy fanlar']),
('O‘zbekiston jurnalistika va ommaviy kommunikatsiyalar universiteti','https://new.uzjoku.uz/docs/tuzilma-2026.pdf',array['Jurnalistika','PR va menejment','Xalqaro munosabatlar va ijtimoiy-gumanitar fanlar']),
('Nizomiy Ganjaviy nomidagi O‘zbekiston milliy pedagogika universiteti','https://www.npuu.uz/index.php',array['Aniq fanlar oliy maktabi','Tarix','Tabiiy fanlar oliy maktabi','Professional ta’lim va san’at','Maktabgacha va boshlang‘ich ta’lim oliy maktabi','Filologiya','«Innovatsion pedagogika» qo‘shma ta’lim oliy maktabi','Pedagogika-psixologiya va inklyuziv ta’lim']),
('Jamoat xavfsizligi universiteti','https://mgjxu.uz/ru/menu/bakalavriat',array['Bakalavriat']),
('O‘zbekiston Respublikasi Huquqni muhofaza qilish akademiyasi','https://proacademy.uz/uz-lat',array['Magistratura','Qayta tayyorlash va malaka oshirish']),
('Toshkent davlat iqtisodiyot universiteti','https://tsue.uz/media/uploads/2024/08/20/fakultetlar-joylashuvi.pdf',array['Iqtisodiyot','Menejment','Moliya']),
('Toshkent kimyo-texnologiya instituti','https://new.tkti.uz/uz/posts/navbar/post/noorganik-moddalar-kimyoviy-texnologiyasi-fakultet/',array['Kimyoviy injiniring']),
('Toshkent kimyo-texnologiya instituti','https://new.tkti.uz/uz/posts/navbar/post/oziq-ovqat-mahsulotlari-texnologiyasi-fakulteti/',array['Oziq-ovqat mahsulotlari texnologiyasi'])
) as r(uni,source,names) loop
 select id into uid from universities where name=rec.uni and active;
 if uid is null then raise exception 'Expected university not found: %',rec.uni; end if;
 insert into faculties(university,name,academic_source) select uid,n,rec.source from unnest(rec.names) n
 on conflict(university,name) do update set academic_source=coalesce(faculties.academic_source,excluded.academic_source);
end loop; end $ref$;
