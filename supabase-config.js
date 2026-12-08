
// ========================================
// CONEXÃO EXPLÍCITA MODA ÍNTIMA - SUPABASE
// ========================================

const SUPABASE_URL = "https://nyfpmijulqicxkroqiag.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UrOBh3mZmxTdk0hKEZ0rcQ_AcbpdaJD";

if (!window.supabase) {
    console.error("ERRO: Biblioteca Supabase não carregada!");
} else {
    window.supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true
            }
        }
    );

    console.log("Conexão com Supabase inicializada!");
}
