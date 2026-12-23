// =====================================================
// Configuração do Supabase (login e contas)
//
// Onde pegar as chaves:
// 1. Crie um projeto grátis em https://supabase.com (botão "New project").
// 2. No projeto, abra Project Settings > API (ou "Data API").
// 3. Copie a "Project URL" para SUPABASE_URL
//    e a chave "anon public" (ou "publishable") para SUPABASE_ANON_KEY.
//
// A chave "anon" pode ficar no site: quem protege os dados são as regras
// (RLS) do arquivo sql/supabase_schema.sql. NUNCA coloque aqui a chave
// "service_role" / "secret".
//
// Enquanto os dois campos estiverem vazios, o site usa o MODO DEMONSTRAÇÃO:
// a conta, o XP e as missões ficam salvos só neste navegador (localStorage).
// =====================================================
window.MUNDO_SETUP_AUTH = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: ""
};
