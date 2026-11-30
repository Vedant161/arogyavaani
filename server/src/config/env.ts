import dotenv from 'dotenv';
dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || 'arogyavaani-private-docs',
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || 'dev_webhook_secret',
  AI_PROVIDER: process.env.AI_PROVIDER || 'heuristic-fallback',
  AI_API_KEY: process.env.AI_API_KEY || '',
  AI_MODEL: process.env.AI_MODEL || 'gpt-4o-mini',
  MAP_PROVIDER: process.env.MAP_PROVIDER || 'osm',
  ROUTING_PROVIDER: process.env.ROUTING_PROVIDER || 'osrm',
  OSRM_BASE_URL: (process.env.OSRM_BASE_URL || 'https://router.project-osrm.org').replace(/\/$/, ''),
  GEOCODING_PROVIDER: process.env.GEOCODING_PROVIDER || 'nominatim',
  GEOCODING_BASE_URL: (process.env.GEOCODING_BASE_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, ''),
  MAP_API_KEY: process.env.MAP_API_KEY || '',
  JWT_SECRET: process.env.JWT_SECRET || 'arogyavaani-dev-jwt-secret-do-not-use-in-prod',
  get hasSupabase() {
    return Boolean(this.SUPABASE_URL && this.SUPABASE_SERVICE_ROLE_KEY);
  },
  get hasS3() {
    return Boolean(this.AWS_REGION && this.AWS_S3_BUCKET && this.AWS_ACCESS_KEY_ID && this.AWS_SECRET_ACCESS_KEY);
  },
  get hasRazorpay() {
    return Boolean(this.RAZORPAY_KEY_ID && this.RAZORPAY_KEY_SECRET);
  }
};
