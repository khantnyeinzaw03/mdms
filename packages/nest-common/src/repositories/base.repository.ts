import {
  eq,
  type InferInsertModel,
  type InferSelectModel,
  type SQL,
} from 'drizzle-orm';
import type {
  PgColumn,
  PgInsertValue,
  PgTable,
  PgUpdateSetSource,
} from 'drizzle-orm/pg-core';
import type { DbExecutor } from '@mdms/db';

type Row<TTable extends PgTable> = InferSelectModel<TTable>;
type NewRow<TTable extends PgTable> = InferInsertModel<TTable>;

export abstract class BaseRepository<
  TTable extends PgTable & { id: PgColumn },
> {
  constructor(
    protected readonly db: DbExecutor,
    protected readonly table: TTable,
  ) {}

  /** Prefer the explicit transaction when one is running. */
  protected exec(tx?: DbExecutor): DbExecutor {
    return tx ?? this.db;
  }

  async findAll(tx?: DbExecutor): Promise<Row<TTable>[]> {
    const rows = await this.exec(tx)
      .select()
      .from(this.table as PgTable);
    return rows as Row<TTable>[];
  }

  async findById(
    id: string,
    tx?: DbExecutor,
  ): Promise<Row<TTable> | undefined> {
    const rows = await this.exec(tx)
      .select()
      .from(this.table as PgTable)
      .where(eq(this.table.id, id));
    return (rows as Row<TTable>[]).at(0);
  }

  async findOne(
    where: SQL | undefined,
    tx?: DbExecutor,
  ): Promise<Row<TTable> | undefined> {
    const rows = await this.exec(tx)
      .select()
      .from(this.table as PgTable)
      .where(where);
    return (rows as Row<TTable>[]).at(0);
  }

  async create(
    values: NewRow<TTable>,
    tx?: DbExecutor,
  ): Promise<Row<TTable> | undefined> {
    const rows = await this.exec(tx)
      .insert(this.table as PgTable)
      .values(values as PgInsertValue<PgTable>)
      .returning();
    return (rows as Row<TTable>[]).at(0);
  }

  async updateById(
    id: string,
    values: Partial<NewRow<TTable>>,
    tx?: DbExecutor,
  ): Promise<Row<TTable> | undefined> {
    const rows = await this.exec(tx)
      .update(this.table as PgTable)
      .set(values as PgUpdateSetSource<PgTable>)
      .where(eq(this.table.id, id))
      .returning();
    return (rows as Row<TTable>[]).at(0);
  }

  async deleteById(id: string, tx?: DbExecutor): Promise<void> {
    await this.exec(tx).delete(this.table).where(eq(this.table.id, id));
  }
}
