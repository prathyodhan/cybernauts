import { Router, Request, Response } from 'express';
import db from '../database';
import { User } from '../types';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  db.all('SELECT * FROM users', [], (err: Error | null, rows: User[]) => {
    if (err) {
      return res.status(500).json({ message: 'Error fetching graph data', error: err.message });
    }

    const users = rows.map((row) => ({
      ...row,
      hobbies: JSON.parse(row.hobbies as unknown as string),
      friends: JSON.parse(row.friends as unknown as string),
    }));

    const nodes = users.map((user) => ({
      id: user.id,
      data: { label: `${user.username} (${user.age})` },
      position: { x: Math.random() * 400, y: Math.random() * 400 },
    }));

    const edges = users.flatMap((user) =>
      user.friends.map((friendId: string) => ({
        id: `${user.id}-${friendId}`,
        source: user.id,
        target: friendId,
      }))
    );

    res.json({ nodes, edges });
  });
});

export default router;