import { QueryExecutor } from '../interfaces/database';
import { CreateUserInput, IUserRepository } from '../interfaces/repositories';
import { User, UserRole } from '../types/domain';
import { AppError } from '../utils/errors';
import { isPgErrorCode, normalizeEmail } from '../utils/pgHelpers';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date | string;
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
  };
}

/**
 * PostgreSQL-backed user repository.
 */
export class PgUserRepository implements IUserRepository {
  constructor(private readonly defaultExecutor: QueryExecutor) {}

  async create(input: CreateUserInput, executor?: QueryExecutor): Promise<User> {
    const db = executor ?? this.defaultExecutor;
    const normalizedEmail = normalizeEmail(input.email);

    try {
      const result = await db.query<UserRow>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, password_hash, role, created_at`,
        [input.name.trim(), normalizedEmail, input.passwordHash, input.role]
      );
      return mapUserRow(result.rows[0]);
    } catch (error) {
      if (isPgErrorCode(error, '23505')) {
        throw new AppError(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists'
        );
      }
      throw error;
    }
  }

  async findByEmail(email: string, executor?: QueryExecutor): Promise<User | null> {
    const db = executor ?? this.defaultExecutor;
    const normalizedEmail = normalizeEmail(email);

    const result = await db.query<UserRow>(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    return result.rows[0] ? mapUserRow(result.rows[0]) : null;
  }

  async findById(id: string, executor?: QueryExecutor): Promise<User | null> {
    const db = executor ?? this.defaultExecutor;

    const result = await db.query<UserRow>(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users
       WHERE id = $1`,
      [id]
    );

    return result.rows[0] ? mapUserRow(result.rows[0]) : null;
  }
}
