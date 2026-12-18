import { Router } from 'express';

const router = Router();

router.get('/', (_req, res) => res.json({ status: 'ok', app: 'BlinkOpen API' }));

export default router;
