import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { User } from '../types';
import { updateUserPopularityScore } from '../utils';

const router = Router();

router.post('/', (req: Request, res: Response) => {
  const { username, age, hobbies } = req.body;

  if (!username || !age || !hobbies) {
    return res.status(400).json({ message: 'Username, age, and hobbies are required' });
  }

  const newUser: User = {
    id: uuidv4(),
    username,
    age,
    hobbies,
    friends: [],
    createdAt: new Date().toISOString(),
    popularityScore: 0,
  };

  const stmt = db.prepare(
    'INSERT INTO users (id, username, age, hobbies, friends, createdAt, popularityScore) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  stmt.run(
    newUser.id,
    newUser.username,
    newUser.age,
    JSON.stringify(newUser.hobbies),
    JSON.stringify(newUser.friends),
    newUser.createdAt,
    newUser.popularityScore,
    (err: Error | null) => {
      if (err) {
        return res.status(500).json({ message: 'Error creating user', error: err.message });
      }
      res.status(201).json(newUser);
    }
  );
});

router.get('/', (req: Request, res: Response) => {
  db.all('SELECT * FROM users', [], (err: Error | null, rows: User[]) => {
    if (err) {
      return res.status(500).json({ message: 'Error fetching users', error: err.message });
    }
    const users = rows.map((row) => ({
      ...row,
      hobbies: JSON.parse(row.hobbies as unknown as string),
      friends: JSON.parse(row.friends as unknown as string),
    }));
    res.json(users);
  });
});

router.put('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { username, age, hobbies } = req.body;

  if (!username && !age && !hobbies) {
    return res.status(400).json({ message: 'At least one field (username, age, hobbies) must be provided' });
  }

  db.get('SELECT * FROM users WHERE id = ?', [id], (err: Error | null, row: User) => {
    if (err) {
      return res.status(500).json({ message: 'Error finding user', error: err.message });
    }
    if (!row) {
      return res.status(404).json({ message: 'User not found' });
    }

    const updatedUser = {
      ...row,
      username: username || row.username,
      age: age || row.age,
      hobbies: hobbies ? JSON.stringify(hobbies) : row.hobbies as unknown as string,
    };

    db.run(
      'UPDATE users SET username = ?, age = ?, hobbies = ? WHERE id = ?',
      [updatedUser.username, updatedUser.age, updatedUser.hobbies, id],
      (err: Error | null) => {
        if (err) {
          return res.status(500).json({ message: 'Error updating user', error: err.message });
        }
        if (hobbies) {
          const friends = JSON.parse(row.friends as unknown as string);
          updateUserPopularityScore(id);
          friends.forEach((friendId: string) => updateUserPopularityScore(friendId));
        }
        res.json({
            ...updatedUser,
            hobbies: JSON.parse(updatedUser.hobbies as unknown as string),
            friends: JSON.parse(updatedUser.friends as unknown as string)
        });
      }
    );
  });
});

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params;

  db.get('SELECT * FROM users WHERE id = ?', [id], (err: Error | null, row: User) => {
    if (err) {
      return res.status(500).json({ message: 'Error finding user', error: err.message });
    }
    if (!row) {
      return res.status(404).json({ message: 'User not found' });
    }

    const friends = JSON.parse(row.friends as unknown as string);
    if (friends.length > 0) {
      return res.status(409).json({ message: 'User cannot be deleted while still connected as a friend to others' });
    }

    db.run('DELETE FROM users WHERE id = ?', [id], (err: Error | null) => {
      if (err) {
        return res.status(500).json({ message: 'Error deleting user', error: err.message });
      }
      res.status(204).send();
    });
  });
});

router.post('/:id/link', (req: Request, res: Response) => {
  const { id } = req.params;
  const { friendId } = req.body;

  if (!friendId) {
    return res.status(400).json({ message: 'friendId is required' });
  }

  if (id === friendId) {
    return res.status(400).json({ message: 'Cannot link a user to themselves' });
  }

  db.get('SELECT * FROM users WHERE id = ?', [id], (err: Error | null, user: User) => {
    if (err) {
      return res.status(500).json({ message: 'Error finding user', error: err.message });
    }
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    db.get('SELECT * FROM users WHERE id = ?', [friendId], (err: Error | null, friend: User) => {
      if (err) {
        return res.status(500).json({ message: 'Error finding friend', error: err.message });
      }
      if (!friend) {
        return res.status(404).json({ message: 'Friend not found' });
      }

      const userFriends = JSON.parse(user.friends as unknown as string);
      if (userFriends.includes(friendId)) {
        return res.status(409).json({ message: 'Users are already friends' });
      }

      const updatedUserFriends = [...userFriends, friendId];
      const friendFriends = JSON.parse(friend.friends as unknown as string);
      const updatedFriendFriends = [...friendFriends, id];

      db.serialize(() => {
        db.run('UPDATE users SET friends = ? WHERE id = ?', [JSON.stringify(updatedUserFriends), id]);
        db.run('UPDATE users SET friends = ? WHERE id = ?', [JSON.stringify(updatedFriendFriends), friendId], (err: Error | null) => {
          if (err) {
            return res.status(500).json({ message: 'Error linking users', error: err.message });
          }
          updateUserPopularityScore(id);
          updateUserPopularityScore(friendId);
          res.status(200).json({ message: 'Users linked successfully' });
        });
      });
    });
  });
});

router.delete('/:id/unlink', (req: Request, res: Response) => {
  const { id } = req.params;
  const { friendId } = req.body;

  if (!friendId) {
    return res.status(400).json({ message: 'friendId is required' });
  }

  db.get('SELECT * FROM users WHERE id = ?', [id], (err: Error | null, user: User) => {
    if (err) {
      return res.status(500).json({ message: 'Error finding user', error: err.message });
    }
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    db.get('SELECT * FROM users WHERE id = ?', [friendId], (err: Error | null, friend: User) => {
      if (err) {
        return res.status(500).json({ message: 'Error finding friend', error: err.message });
      }
      if (!friend) {
        return res.status(404).json({ message: 'Friend not found' });
      }

      const userFriends = JSON.parse(user.friends as unknown as string);
      if (!userFriends.includes(friendId)) {
        return res.status(409).json({ message: 'Users are not friends' });
      }

      const updatedUserFriends = userFriends.filter((f: string) => f !== friendId);
      const friendFriends = JSON.parse(friend.friends as unknown as string);
      const updatedFriendFriends = friendFriends.filter((f: string) => f !== id);

      db.serialize(() => {
        db.run('UPDATE users SET friends = ? WHERE id = ?', [JSON.stringify(updatedUserFriends), id]);
        db.run('UPDATE users SET friends = ? WHERE id = ?', [JSON.stringify(updatedFriendFriends), friendId], (err: Error | null) => {
          if (err) {
            return res.status(500).json({ message: 'Error unlinking users', error: err.message });
          }
          updateUserPopularityScore(id);
          updateUserPopularityScore(friendId);
          res.status(200).json({ message: 'Users unlinked successfully' });
        });
      });
    });
  });
});

export default router;