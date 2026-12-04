import type { Request, Response } from 'express'
import { getApiInfo } from '@/services/root/rootService.js'

export function getRoot(_req: Request, res: Response) {
  res.json(getApiInfo())
}
