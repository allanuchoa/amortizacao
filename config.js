const CONFIG = {
  SUPABASE_URL: 'https://bursmepgqsdhfgrpbtrf.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_MVesFKptRAsJjjp9k0AB2g_nKKTL5qM',
  SUPABASE_PROJECT_ID: 'bursmepgqsdhfgrpbtrf',
  PORTAL_URL: 'https://allanuchoa.github.io/portal/'// URL local de teste ou URL do GitHub Pages do portal em prod
};

// Mock bridge: em local a ferramenta abre sem sessao e sem carregar o portal.
// Vale para localhost, 127.x, [::1] e arquivo aberto direto (file://).
// ?mock-bridge=0 desliga, para testar o SSO de verdade. Em prod o host nao e local,
// entao o portao do portal continua valendo mesmo se alguem colar ?mock-bridge na URL.
CONFIG.MOCK_BRIDGE = (!location.hostname ||
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[?::1\]?)$/.test(location.hostname)) &&
  new URLSearchParams(location.search).get('mock-bridge') !== '0';
