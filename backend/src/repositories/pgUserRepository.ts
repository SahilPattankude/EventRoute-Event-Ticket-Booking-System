import { QueryExecutor } from '../interfaces/database';
import { CreateUserInput, IUserRepository } from '../interfaces/repositories';
import { User } from '../types/domain';

/**
 * PostgreSQL-backed user repository.
 */
export class PgUserRepository implements IUserRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(_input: CreateUserInput, _executor?: QueryExecutor): Promise<User> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findByEmail(_email: string, _executor?: QueryExecutor): Promise<User | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }

  async findById(_id: string, _executor?: QueryExecutor): Promise<User | null> {
    void this.defaultExecutor;
    throw new Error('Not implemented');
  }
}
