-- Retain the displayed attribution even when a source is subsequently edited.
alter table items add column source_name text, add column citation text;
update items i set source_name=s.name,citation=s.citation
from question_versions v join sources s on s.id=v.source where v.id=i.version;
alter table items alter column source_name set not null, alter column citation set not null;
