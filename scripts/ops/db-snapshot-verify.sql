-- スナップショットと現在の表の照合（件数と内容の md5。内容そのものは表示しない）
-- 反映後に実行すると、既存の表は「一致」、DISCOVERY の追加分だけ差が出る（apps に 1 行、新しい表は対象外）。
select x.s || '.' || x.t as "table",
       (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', x.s, x.t), false, true, '')))[1]::text::int as now_rows,
       (xpath('/row/c/text()', query_to_xml(format('select count(*) c from backup_20261206_dsc.%I', x.s || '__' || x.t), false, true, '')))[1]::text::int as snap_rows,
       (xpath('/row/h/text()', query_to_xml(format('select md5(coalesce(string_agg(z::text, ''|'' order by z::text), '''')) h from %I.%I z', x.s, x.t), false, true, '')))[1]::text
     = (xpath('/row/h/text()', query_to_xml(format('select md5(coalesce(string_agg(z::text, ''|'' order by z::text), '''')) h from backup_20261206_dsc.%I z', x.s || '__' || x.t), false, true, '')))[1]::text as same
  from (select split_part(table_name, '__', 1) s, split_part(table_name, '__', 2) t
          from information_schema.tables where table_schema = 'backup_20261206_dsc' and table_name like '%\_\_%') x
 order by same, 1;
