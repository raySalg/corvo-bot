function validateSupabaseEnv() {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  const errors = [];

  if (!url) {
    errors.push('SUPABASE_URL está vazio. Configure a URL do projeto Supabase.');
  } else if (!url.startsWith('https://') && !url.startsWith('http://')) {
    errors.push('SUPABASE_URL deve começar com https:// ou http://');
  }

  if (!secretKey) {
    errors.push(
      'SUPABASE_SECRET_KEY está vazio. Configure a Secret Key (sb_secret_...) ou SUPABASE_SERVICE_ROLE_KEY do Supabase.',
    );
  } else if (secretKey.startsWith('sb_publishable_')) {
    errors.push(
      'SUPABASE_SECRET_KEY não pode ser uma publishable key (sb_publishable_...). Use a Secret Key (sb_secret_...) no backend.',
    );
  }

  return { url, secretKey, errors };
}

module.exports = { validateSupabaseEnv };
