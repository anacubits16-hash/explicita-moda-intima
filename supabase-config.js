// ========================================
// CONEXÃO EXPLICITA MODA ÍNTIMA - SUPABASE
// ========================================

const SUPABASE_URL = "https://nyfpmijulqicxkroqiag.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UrOBh3mZmxTdk0hKEZ0rcQ_AcbpdaJD";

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