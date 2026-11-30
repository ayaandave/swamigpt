-- Lets the server take a shared answer down again when someone closes the share sheet without
-- sharing (DELETE /api/share, which first checks the answer's full seal). Browsers still have no access.
grant delete on public.shared_answers to service_role;
