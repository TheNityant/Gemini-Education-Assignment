import { createVercelHandler } from '../server/vercel-handler.js';

// A single Node function serves all same-origin API routes; no app.listen().
export default createVercelHandler();
