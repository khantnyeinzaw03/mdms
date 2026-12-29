import type { InferInsertModel, InferSelectModel, SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { DbExecutor } from '@mdms/db';
import { BaseRepository } from '../repositories/base.repository';

export abstract class BaseService<TTable extends PgTable & { id: PgColumn }> {
  constructor(protected readonly repository: BaseRepository<TTable>) {}

  findAll(tx?: DbExecutor): Promise<InferSelectModel<TTable>[]> {
    return this.repository.findAll(tx);
  }

  findById(
    id: string,
    tx?: DbExecutor,
  ): Promise<InferSelectModel<TTable> | undefined> {
    return this.repository.findById(id, tx);
  }

  findOne(
    where: SQL | undefined,
    tx?: DbExecutor,
  ): Promise<InferSelectModel<TTable> | undefined> {
    return this.repository.findOne(where, tx);
  }

  create(values: InferInsertModel<TTable>, tx?: DbExecutor) {
    return this.repository.create(values, tx);
  }

  updateById(
    id: string,
    values: Partial<InferInsertModel<TTable>>,
    tx?: DbExecutor,
  ) {
    return this.repository.updateById(id, values, tx);
  }

  deleteById(id: string, tx?: DbExecutor) {
    return this.repository.deleteById(id, tx);
  }
}
