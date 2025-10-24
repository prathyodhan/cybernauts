import request from 'supertest';
import express from 'express';
import userRoutes from './users';
import db from '../database';

jest.mock('uuid', () => ({
  v4: jest.fn(),
}));

import { v4 as uuidv4 } from 'uuid';

const app = express();
app.use(express.json());
app.use('/api/users', userRoutes);

describe('Users API', () => {
  const user1Id = 'user-1';
  const user2Id = 'user-2';

  beforeAll((done) => {
    db.serialize(() => {
      db.run('DELETE FROM users', done);
    });
  });

  it('should create a new user', async () => {
    (uuidv4 as jest.Mock).mockReturnValue(user1Id);
    const res = await request(app)
      .post('/api/users')
      .send({ username: 'testuser1', age: 25, hobbies: ['reading'] });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe(user1Id);
    expect(res.body.username).toBe('testuser1');
  });

  it('should create a second user', async () => {
    (uuidv4 as jest.Mock).mockReturnValue(user2Id);
    const res = await request(app)
      .post('/api/users')
      .send({ username: 'testuser2', age: 30, hobbies: ['sports', 'reading'] });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe(user2Id);
    expect(res.body.username).toBe('testuser2');
  });

  it('should link two users', async () => {
    const res = await request(app)
      .post(`/api/users/${user1Id}/link`)
      .send({ friendId: user2Id });
    expect(res.status).toBe(200);
  });

  it('should prevent deleting a user with friends', async () => {
    const res = await request(app).delete(`/api/users/${user1Id}`);
    expect(res.status).toBe(409);
  });

  it('should calculate popularity score correctly', async () => {
    const res = await request(app).get(`/api/users`);
    const user1 = res.body.find((u: any) => u.id === user1Id);
    // 1 friend + (1 shared hobby * 0.5) = 1.5
    expect(user1.popularityScore).toBe(1.5);
  });

  it('should unlink two users', async () => {
    const res = await request(app)
      .delete(`/api/users/${user1Id}/unlink`)
      .send({ friendId: user2Id });
    expect(res.status).toBe(200);
  });

  it('should allow deleting a user with no friends', async () => {
    const res = await request(app).delete(`/api/users/${user1Id}`);
    expect(res.status).toBe(204);
  });
});