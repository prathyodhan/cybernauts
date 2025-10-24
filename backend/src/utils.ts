import db from './database';
import { User } from './types';

export const calculatePopularityScore = (user: User, allUsers: User[]): number => {
  const friends = allUsers.filter((u) => user.friends.includes(u.id));
  const uniqueFriends = user.friends.length;

  let sharedHobbies = 0;
  friends.forEach((friend) => {
    const friendHobbies = friend.hobbies as unknown as string[];
    const userHobbies = user.hobbies as unknown as string[];
    sharedHobbies += userHobbies.filter((hobby) => friendHobbies.includes(hobby)).length;
  });

  return uniqueFriends + sharedHobbies * 0.5;
};

export const updateUserPopularityScore = (userId: string) => {
  db.all('SELECT * FROM users', [], (err: Error | null, rows: User[]) => {
    if (err) {
      console.error('Error fetching users for popularity score update', err.message);
      return;
    }

    const users = rows.map((row) => ({
      ...row,
      hobbies: JSON.parse(row.hobbies as unknown as string),
      friends: JSON.parse(row.friends as unknown as string),
    }));

    const user = users.find((u) => u.id === userId);
    if (user) {
      const score = calculatePopularityScore(user, users);
      db.run('UPDATE users SET popularityScore = ? WHERE id = ?', [score, userId]);
    }
  });
};