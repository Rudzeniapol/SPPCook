import { TEST_DATABASE_URL } from './global-setup.js';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = 'uploads-test';
// Интеграция включена, но сам HTTP-вызов в тестах подменяется моком.
process.env.NUTRITION_ENABLED = 'true';
