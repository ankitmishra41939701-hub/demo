import { z } from 'zod';
import { ROOM_CODE_PATTERN, normalizeName } from '@bullseye/shared';

const name = z.string().max(200).transform((value, ctx) => {
  const clean = normalizeName(value);
  if (clean) return clean;
  ctx.addIssue({ code: 'custom', message: 'Enter a name of 1 to 20 characters.' });
  return z.NEVER;
});
const code = z.string().regex(ROOM_CODE_PATTERN, 'That room code is not valid.');
const coordinate = z.number().int().min(0).max(10);
const turnAction = {
  actionId: z.string().min(8).max(64),
  turnNumber: z.number().int().positive(),
};

export const schemas = {
  create: z.object({ name }),
  join: z.object({ name, code }),
  reconnect: z.object({ code, token: z.string().min(20).max(100) }),
  ready: z.object({ ready: z.boolean() }),
  move: z.object({ ...turnAction, to: z.object({ row: coordinate, col: coordinate }) }),
  wall: z.object({
    ...turnAction,
    wall: z.object({
      row: coordinate,
      col: coordinate,
      orientation: z.enum(['horizontal', 'vertical']),
    }),
  }),
};
