-- Allow the new reusable Travel quest PDF style. Existing selections are preserved.
begin;
alter table public.company_settings
  drop constraint if exists company_settings_document_template_check;
alter table public.company_settings
  add constraint company_settings_document_template_check
  check (document_template in ('elegant','modern','compact','journey','expedition','brochure','quest'));
commit;
