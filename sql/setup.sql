-- ============================================================================
-- Amortização — cadastro no registry e tabela de dados (idempotente)
-- ============================================================================
-- ONDE RODAR: Supabase SQL Editor. Pode re-rodar à vontade.
-- Nada a preencher: o acesso vai para quem tem role 'admin' em public.profiles.
-- CONTRATO RLS: este script só faz INSERT nas tabelas do registry. A única
-- policy criada aqui é a da tabela de dados desta ferramenta e as da pasta de documentos dela.
-- ============================================================================

BEGIN;

-- 1. Registro da ferramenta -------------------------------------------------
INSERT INTO public.applications (slug, name, url, icon, category, is_active, status)
VALUES (
  'amortizacao',
  'Amortização',
  'https://allanuchoa.github.io/amortizacao/',
  'calculator',
  'Commercial',
  true,
  'active'
)
ON CONFLICT (slug) DO UPDATE SET
  name      = EXCLUDED.name,
  url       = EXCLUDED.url,
  icon      = EXCLUDED.icon,
  category  = EXCLUDED.category,
  is_active = EXCLUDED.is_active,
  status    = EXCLUDED.status;

-- 2. Acesso dos administradores ---------------------------------------------
INSERT INTO public.user_applications (user_id, application_id)
SELECT p.id, a.id
FROM   public.profiles p
CROSS  JOIN public.applications a
WHERE  p.role = 'admin'
  AND  a.slug = 'amortizacao'
ON CONFLICT (user_id, application_id) DO NOTHING;

-- 3. Dados: uma linha por contrato ou simulação -----------------------------
CREATE TABLE IF NOT EXISTS public.amortizacao_contratos (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  dados         jsonb       NOT NULL CHECK (jsonb_typeof(dados) = 'object' AND octet_length(dados::text) < 65536),
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS amortizacao_contratos_user_id_idx ON public.amortizacao_contratos (user_id);
COMMENT ON TABLE public.amortizacao_contratos IS 'Amortização: contratos e simulações informados pelo próprio usuário.';

ALTER TABLE public.amortizacao_contratos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.amortizacao_contratos FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.amortizacao_contratos TO authenticated;

-- Mais estrita que o modelo do template: além do vínculo com a ferramenta,
-- cada um só alcança a própria linha. Nem outro usuário vinculado lê os contratos.
DROP POLICY IF EXISTS "Cada usuario so acessa os proprios contratos" ON public.amortizacao_contratos;
CREATE POLICY "Cada usuario so acessa os proprios contratos"
ON public.amortizacao_contratos
FOR ALL
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM   public.user_applications ua
    JOIN   public.applications app ON app.id = ua.application_id
    WHERE  ua.user_id = (SELECT auth.uid())
      AND  app.slug = 'amortizacao'
      AND  app.is_active = true
  )
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM   public.user_applications ua
    JOIN   public.applications app ON app.id = ua.application_id
    WHERE  ua.user_id = (SELECT auth.uid())
      AND  app.slug = 'amortizacao'
      AND  app.is_active = true
  )
);

-- 4. Documentos: bucket privado, uma pasta por usuário ----------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('amortizacao', 'amortizacao', false, 20971520, ARRAY[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO UPDATE SET
  public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Sem UPDATE: documento anexado não é sobrescrito, só lido ou apagado.
DO $$
DECLARE
  regra constant text := $r$
    bucket_id = 'amortizacao'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM   public.user_applications ua
      JOIN   public.applications app ON app.id = ua.application_id
      WHERE  ua.user_id = (SELECT auth.uid())
        AND  app.slug = 'amortizacao'
        AND  app.is_active = true
    )$r$;
BEGIN
  DROP POLICY IF EXISTS "amortizacao documentos ler" ON storage.objects;
  DROP POLICY IF EXISTS "amortizacao documentos anexar" ON storage.objects;
  DROP POLICY IF EXISTS "amortizacao documentos apagar" ON storage.objects;
  EXECUTE 'CREATE POLICY "amortizacao documentos ler" ON storage.objects FOR SELECT TO authenticated USING (' || regra || ')';
  EXECUTE 'CREATE POLICY "amortizacao documentos anexar" ON storage.objects FOR INSERT TO authenticated WITH CHECK (' || regra || ')';
  EXECUTE 'CREATE POLICY "amortizacao documentos apagar" ON storage.objects FOR DELETE TO authenticated USING (' || regra || ')';
END $$;

COMMIT;

-- VERIFICAÇÃO: deve voltar uma linha, com pelo menos 1 em "acessos".
SELECT a.slug, a.url, a.is_active,
       (SELECT count(*) FROM public.user_applications ua WHERE ua.application_id = a.id) AS acessos,
       (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.amortizacao_contratos'::regclass) AS rls_ativa,
       (SELECT NOT public FROM storage.buckets WHERE id = 'amortizacao') AS documentos_privados,
       (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'amortizacao documentos%') AS regras_documentos -- 3
FROM   public.applications a
WHERE  a.slug = 'amortizacao';
