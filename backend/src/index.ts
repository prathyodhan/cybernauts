import express, { Request, Response } from 'express';
import './database'; // This will initialize the database connection
import userRoutes from './routes/users';
import graphRoutes from './routes/graph';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.use('/api/users', userRoutes);
app.use('/api/graph', graphRoutes);

app.get('/', (req: Request, res: Response) => {
  res.send('Server is running!');
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});