-- Optional catalog. Only attach the supplied faculty and subjects to TATU.
insert into exam_types(name) values ('University Session Exam') on conflict do nothing;
insert into universities(name) values ('TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti') on conflict do nothing;
insert into faculties(name,university)
select 'AKT sohasi Iqtisodiyot va Menejment',id from universities
where name='TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti'
on conflict do nothing;
insert into subjects(name,faculty,kind)
select title,f.id,e.id from faculties f join universities u on u.id=f.university cross join exam_types e cross join
unnest(array['Iqtisodiy ta''limotlar tarixi','Falsafa','Dinshunoslik','Ingliz tili','Amaliy matematika']) title
where u.name='TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti'
and f.name='AKT sohasi Iqtisodiyot va Menejment' and e.name='University Session Exam'
on conflict do nothing;
