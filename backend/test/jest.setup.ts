import { config } from 'dotenv';

config({ path: '.env.test' });
process.env.JWT_SECRET ??= 'local-test-secret-not-for-production';
